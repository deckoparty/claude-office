/**
 * A space stamp is a local drawing, not executable or downloaded artwork.
 * Persist only the versioned recipe. SVG paths and theme colors remain app-owned.
 */
const MOTIFS = ['weave', 'layers', 'island', 'orbit', 'book', 'peak', 'bloom', 'signal', 'prism', 'frame', 'code', 'arch', 'sound', 'pin', 'lattice', 'capsule'] as const;
const TONES = ['jade', 'ochre', 'berry', 'marine', 'lilac', 'fern', 'clay', 'slate'] as const;

export type SpaceMotif = typeof MOTIFS[number];
export type SpaceTone = typeof TONES[number];
export interface SpaceIdentity { version: 1; motif: SpaceMotif; tone: SpaceTone }
export interface SpaceIdentitySource { id: string; name: string; identity?: SpaceIdentity }

const abstracts = ['orbit', 'peak', 'bloom', 'signal', 'prism', 'frame', 'arch', 'lattice', 'capsule'] as const;
const themes: readonly [RegExp, SpaceMotif, readonly [SpaceTone, SpaceTone]][] = [
  [/\b(?:deckoland|game|games|farm|dungeon|island)\b|덱코랜드|게임|던전|농장|마을/, 'island', ['jade', 'fern']],
  [/\b(?:twillroom|fashion|textile|garment)\b|트윌룸|의류|옷장|빈티지|패션|직물/, 'weave', ['lilac', 'berry']],
  [/\b(?:decko|pptx?|slides?|keynote|presentation)\b|덱코|슬라이드|발표|제안서/, 'layers', ['ochre', 'clay']],
  [/\b(?:audio|music|sound|studio|podcast|strings)\b|음악|악보|팟캐스트|스트링스/, 'sound', ['berry', 'lilac']],
  [/\b(?:atlas|map|maps|travel|cheonggye)\b|지도|여행|청계|도시|강변|산책/, 'pin', ['marine', 'jade']],
  [/\b(?:book|study|research|notes|wiki|reading)\b|연구|공부|논문|기록|도서|독서|읽기/, 'book', ['fern', 'slate']],
  [/\b(?:dev|code|sdk|api|server|cli|backend)\b|개발|서버|코드|연동/, 'code', ['slate', 'marine']],
  [/\b(?:design|image|photo|film|render)\b|디자인|사진|영상|렌더/, 'frame', ['clay', 'ochre']],
  [/\b(?:architecture|bridge|building)\b|건축|공간 설계|보행교/, 'arch', ['clay', 'slate']],
  [/\b(?:fitness|habit|health|analytics)\b|운동|습관|건강|통계/, 'signal', ['jade', 'marine']],
  [/\b(?:calendar|roster|schedule)\b|일정|달력|근무표/, 'lattice', ['slate', 'lilac']],
  [/\b(?:flower|flowering|garden)\b|꽃|정원 가꾸기|화분/, 'bloom', ['fern', 'berry']],
  [/\b(?:hike|hiking|mountain)\b|등산|산행|오름/, 'peak', ['fern', 'marine']],
];

/** Accept only the version and app-owned enums; imported data never reaches SVG attributes. */
export function readSpaceIdentity(raw: unknown): SpaceIdentity | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const { version, motif, tone } = raw as Partial<SpaceIdentity>;
  return version === 1 && motif !== undefined && tone !== undefined && MOTIFS.includes(motif) && TONES.includes(tone)
    ? { version, motif, tone } : undefined;
}

function stableHash(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** Compare recipes, not names or assets, when choosing a stamp distinct from another Space. */
export function spaceIdentityKey({ motif, tone }: SpaceIdentity) {
  return motif + ':' + tone;
}

/** Small, synchronous creation step. No path, URL, model invocation, or network access. */
export function newSpaceIdentity(id: string, name: string, used?: ReadonlySet<string>): SpaceIdentity {
  const label = name.slice(0, 120).normalize('NFKC').toLowerCase();
  const seed = stableHash(id.slice(-96));
  const theme = themes.find(([match]) => match.test(label));
  const first: SpaceIdentity = theme
    ? { version: 1, motif: theme[1], tone: theme[2][(seed >>> 7) % 2] }
    : { version: 1, motif: abstracts[seed % abstracts.length], tone: TONES[(seed >>> 11) % TONES.length] };
  if (!used?.has(spaceIdentityKey(first))) return first;

  const palette = [...TONES.slice((seed >>> 11) % TONES.length), ...TONES.slice(0, (seed >>> 11) % TONES.length)];
  const motifs: readonly SpaceMotif[] = theme ? [first.motif] : [first.motif, ...abstracts.filter(motif => motif !== first.motif)];
  const tones = theme ? [...theme[2], ...palette.filter(tone => !theme[2].includes(tone))] : palette;
  for (const motif of motifs) for (const tone of tones) {
    const mark: SpaceIdentity = { version: 1, motif, tone };
    if (!used.has(spaceIdentityKey(mark))) return mark;
  }
  return first; // All recipes in this family are already used. The label still identifies the Space.
}

export function spaceIdentityFor(source: SpaceIdentitySource): SpaceIdentity {
  return readSpaceIdentity(source.identity) ?? newSpaceIdentity(source.id, source.name);
}
