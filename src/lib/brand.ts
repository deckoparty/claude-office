import { colorFor, type AgentProfile } from './persona';
import { deckoPortrait, PORTRAIT } from './deckoPortrait';

export { APP_NAME, APP_NAME_EN, appDisplayName } from './names';
export const MARK_SIZE = 96;

function mixed(base: readonly number[], hex: string, amount: number) {
  return '#' + base.map((v, i) => Math.round(v * (1 - amount) + Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * amount)
    .toString(16).padStart(2, '0')).join('');
}

/** Draw the same Deckoland silhouette at every size. Light catches one edge;
 * the lower lip gives the colored tile depth without drawing a second logo. */
export function iconSvg(profile: Pick<AgentProfile, 'shape' | 'color'>) {
  const portrait = deckoPortrait(profile);
  const tint = colorFor(profile);
  const tile = mixed([230, 239, 233], tint, .1);
  const edge = mixed([111, 145, 138], tint, .13);
  const lip = mixed([139, 171, 162], tint, .11);
  const light = mixed([254, 255, 251], tint, .05);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">' +
    '<defs>' +
    '<filter id="relief" x="-25%" y="-25%" width="150%" height="160%" color-interpolation-filters="sRGB">' +
    '<feDropShadow dx="0" dy="3" stdDeviation="2.8" flood-color="#243f38" flood-opacity=".33" result="bodyAndCast" />' +
    '<feMorphology in="SourceAlpha" operator="dilate" radius="0.95" result="outerRim"/>' +
    '<feComposite in="outerRim" in2="SourceAlpha" operator="out" result="silhouette"/>' +
    '<feFlood flood-color="#345952" flood-opacity=".55" result="rimInk"/>' +
    '<feComposite in="rimInk" in2="silhouette" operator="in" result="rim"/>' +
    '<feOffset in="SourceAlpha" dx="1.15" dy="1.55" result="insetLight"/>' +
    '<feComposite in="SourceAlpha" in2="insetLight" operator="out" result="upperRim"/>' +
    '<feFlood flood-color="#fbfffb" flood-opacity=".35" result="shine"/>' +
    '<feComposite in="shine" in2="upperRim" operator="in" result="lightLine"/>' +
    '<feOffset in="SourceAlpha" dx="-1.6" dy="-2.35" result="insetShade"/>' +
    '<feComposite in="SourceAlpha" in2="insetShade" operator="out" result="lowerRim"/>' +
    '<feFlood flood-color="#112d2c" flood-opacity=".29" result="shade"/>' +
    '<feComposite in="shade" in2="lowerRim" operator="in" result="shadeLine"/>' +
    '<feMerge><feMergeNode in="bodyAndCast"/><feMergeNode in="rim"/><feMergeNode in="shadeLine"/><feMergeNode in="lightLine"/></feMerge>' +
    '</filter>' +
    '<filter id="cast" x="-35%" y="-100%" width="170%" height="300%"><feGaussianBlur stdDeviation="2.7" /></filter>' +
    '</defs>' +
    '<rect x="3" y="6" width="122" height="119" rx="28" fill="' + lip + '"/>' +
    '<rect x="3" y="3" width="122" height="118" rx="28" fill="' + tile + '"/>' +
    '<rect x="3.8" y="3.8" width="120.4" height="116.4" rx="27.3" fill="none" stroke="' + edge + '" stroke-width="1.5"/>' +
    '<path d="M4.5 39v-7A27.5 27.5 0 0 1 32 4.5h64a27.5 27.5 0 0 1 23.2 12.7" fill="none" stroke="' + light +
      '" opacity=".56" stroke-width="1.3" stroke-linecap="round"/>' +
    '<ellipse cx="66" cy="103" rx="34" ry="5" opacity=".25" fill="' + edge + '" filter="url(#cast)"/>' +
    '<g transform="translate(-4.9 8.1) scale(.937)">' +
    '<image href="' + portrait.body + '" width="' + PORTRAIT.width + '" height="' + PORTRAIT.height + '" filter="url(#relief)"/>' +
    '<image href="' + portrait.face + '" width="' + PORTRAIT.width + '" height="' + PORTRAIT.height + '"/>' +
    '</g></svg>';
}

export const iconUrl = (p: Pick<AgentProfile, 'shape' | 'color'>) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(p));

export async function iconCanvas(profile: Pick<AgentProfile, 'shape' | 'color'>, size = MARK_SIZE) {
  const icon = new Image();
  icon.src = iconUrl(profile);
  await icon.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('아이콘을 그리지 못했어요.');
  context.drawImage(icon, 0, 0, size, size);
  return { canvas, context };
}
