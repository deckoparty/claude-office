import { unzipSync, type Unzipped } from 'fflate';

// Read only presentation parts. Never evaluate a macro, follow a URL or unpack to disk.
const MB = 1024 * 1024;
const XML = /^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(?:slide\d+\.xml|_rels\/slide\d+\.xml\.rels)|theme\/theme1\.xml)$/;
const MEDIA = /^ppt\/media\/[\w.-]+\.(?:png|jpe?g|gif|webp)$/i;
const invalid = () => new Error('PPTX 내용을 표시할 수 없습니다.');
const tooLarge = () => new Error('미리보기 용량을 넘은 프레젠테이션입니다.');

export function extractDeck(bytes: Uint8Array) {
  if (bytes.length > 25 * MB) throw tooLarge();
  let count = 0, expanded = 0;
  const files = unzipSync(bytes, {
    filter({ name, compression, size, originalSize }) {
      if (++count > 4096) throw tooLarge();
      const xml = XML.test(name);
      if (!xml && !MEDIA.test(name)) return false;
      if ((!compression && size !== originalSize) || !Number.isSafeInteger(originalSize) || originalSize < 0) throw invalid();
      expanded += originalSize;
      if (originalSize > (xml ? 2 : 8) * MB || expanded > 48 * MB) throw tooLarge();
      return true;
    },
  });
  if (!files['ppt/presentation.xml']) throw invalid();
  return files;
}

function parse(bytes: Uint8Array): Document {
  const src = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(src)) throw invalid();
  const doc = new DOMParser().parseFromString(src, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw invalid();
  return doc;
}

type Node = Element | Document;
const all = (el: Node | undefined, tag: string) => el ? Array.from(el.getElementsByTagNameNS('*', tag)) : [];
const first = (el: Node | undefined, tag: string) => el?.getElementsByTagNameNS('*', tag)[0];
const child = (el: Node | undefined, tag: string) => el && Array.from(el.children).find(c => c.localName === tag);
const attr = (el: Element | undefined, name: string) => el?.getAttribute(name) ?? '';
const ref = (el: Element, name: string) => Array.from(el.attributes).find(a => a.prefix && a.localName === name)?.value ?? '';
const num = (el: Element | undefined, name: string) => Math.max(-1e9, Math.min(1e9, Number(attr(el, name)) || 0));
const hex = (str: string) => /^[\da-f]{6}$/i.test(str) ? '#' + str : '';

function relations(files: Unzipped, path: string) {
  const links = new Map<string, string>();
  if (files[path]) {
    for (const rel of all(parse(files[path]), 'Relationship')) {
      if (attr(rel, 'TargetMode').toLowerCase() === 'external') continue;
      const name = attr(rel, 'Target').replace(/^\/?ppt\//, '').replace(/^\.\.\//, '');
      if (/^slides\/slide\d+\.xml$/.test(name) || MEDIA.test('ppt/' + name)) links.set(attr(rel, 'Id'), 'ppt/' + name);
    }
  }
  return links;
}

export interface Deck {
  files: Unzipped;
  paths: string[];
  width: number;
  height: number;
  palette: Map<string, string>;
}

export function readDeck(dataUrl: string): Deck {
  if (dataUrl.length > 35 * MB || !/^data:application\/vnd\.openxmlformats-officedocument\.presentationml\.presentation;base64,/i.test(dataUrl)) throw invalid();
  const raw = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
  const files = extractDeck(bytes);
  const doc = parse(files['ppt/presentation.xml']);
  const links = relations(files, 'ppt/_rels/presentation.xml.rels');
  const ids = all(first(doc, 'sldIdLst'), 'sldId');
  // Respect presentation order, not slide filenames (PowerPoint retains numbers after a move).
  const paths = ids.length && links.size
    ? ids.map(id => links.get(ref(id, 'id'))!).filter(path => path && files[path])
    : Object.keys(files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a,b) => a.localeCompare(b, 'en', { numeric: true }));
  if (!paths.length || paths.length > 512) throw invalid();
  const size = first(doc, 'sldSz');
  const width = num(size, 'cx') || 12192000;
  const height = num(size, 'cy') || 6858000;
  if (width < 100000 || height < 100000) throw invalid();
  const palette = new Map<string, string>();
  if (files['ppt/theme/theme1.xml']) {
    const scheme = first(parse(files['ppt/theme/theme1.xml']), 'clrScheme');
    for (const c of Array.from(scheme?.children ?? [])) {
      const color = hex(attr(first(c, 'srgbClr'), 'val') || attr(first(c, 'sysClr'), 'lastClr'));
      if (color) palette.set(c.localName, color);
    }
  }
  return { files, paths, width, height, palette };
}

function color(el: Element | undefined, deck: Deck) {
  const scheme = attr(first(el, 'schemeClr'), 'val').replace(/^tx/, 'dk').replace(/^bg/, 'lt');
  return hex(attr(first(el, 'srgbClr'), 'val')) || deck.palette.get(scheme);
}

function mediaSource(bytes: Uint8Array, path: string) {
  const ext = path.split('.').at(-1)!.toLowerCase().replace(/^jpg$/, 'jpeg');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return 'data:image/' + ext + ';base64,' + btoa(binary);
}

/** Convert explicit Open XML drawing values to inert React data, never raw markup. */
export function readSlide(deck: Deck, index: number) {
  const path = deck.paths[index];
  const doc = parse(deck.files[path]);
  const links = relations(deck.files, path.replace('slides/', 'slides/_rels/') + '.rels');
  const sources = new Map<string, string>();
  const shapes = Array.from(first(doc, 'spTree')?.children ?? []).filter(el => ['pic','sp','cxnSp'].includes(el.localName));
  if (shapes.length > 1000) throw tooLarge();
  const layers = shapes.map(shape => {
    const props = child(shape, 'spPr');
    const transform = child(props, 'xfrm');
    const offset = child(transform, 'off'), extent = child(transform, 'ext');
    const title = /title/i.test(attr(first(shape, 'ph'), 'type'));
    const text = all(child(shape, 'txBody'), 'p').map(p => all(p, 't').map(t => t.textContent).join('')).join('\n');
    const style = first(shape, 'rPr') ?? first(shape, 'defRPr');
    const blip = first(shape, 'blip');
    const image = blip && links.get(ref(blip, 'embed'));
    if (image && MEDIA.test(image) && deck.files[image] && !sources.has(image)) sources.set(image, mediaSource(deck.files[image], image));
    // EMUs → viewBox units. Layout-only placeholders fall back to a heading/body layout.
    return {
      x: offset ? num(offset, 'x') : deck.width * .06, y: offset ? num(offset, 'y') : deck.height * (title ? .08 : .28),
      w: extent ? Math.max(0, num(extent, 'cx')) : deck.width * .88, h: extent ? Math.max(0, num(extent, 'cy')) : deck.height * (title ? .18 : .65),
      angle: num(transform, 'rot') / 60000, geometry: attr(child(props, 'prstGeom'), 'prst'),
      fill: color(child(props, 'solidFill'), deck), stroke: color(child(child(props, 'ln'), 'solidFill'), deck),
      text, ink: color(child(style, 'solidFill'), deck),
      font: Math.max(100, Math.min(20000, num(style, 'sz') || (title ? 3200 : 1800))) * 127,
      bold: attr(style,'b') === '1' || title,
      align: attr(first(shape, 'pPr'), 'algn'), anchor: attr(first(shape, 'bodyPr'), 'anchor'),
      image: image && sources.get(image),
    };
  });
  return { layers, background: color(first(doc, 'bg'), deck) ?? '#ffffff' };
}

export function changedPage(before: Deck, next: Deck): number | undefined {
  for (let i = 0; i < next.paths.length; i++) {
    const a = before.files[before.paths[i]], b = next.files[next.paths[i]];
    if (!a || a.length !== b.length || a.some((byte, j) => byte !== b[j])) return i;
  }
}
