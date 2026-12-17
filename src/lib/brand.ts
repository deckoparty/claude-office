import { COLORS, type AgentProfile, type AgentShape } from './persona';

export const APP_NAME = '스페이스';
export const MARK_SIZE = 96;
export const CHARACTER_OUTLINES: Record<AgentShape, string> = {
  round: 'M74 23C96 22 116 38 117 61C120 80 107 99 87 100H62C42 99 30 86 32 66C33 43 49 24 74 23Z',
  drop: 'M73 14C78 13 83 21 92 31C105 43 117 57 116 73C115 91 101 100 85 100H63C44 99 33 88 34 72C35 55 46 41 59 28C67 19 70 15 73 14Z',
  perk: 'M49 42C44 36 40 25 42 16C44 8 50 13 54 17C65 23 68 28 71 34C74 33 80 32 83 34C88 25 96 18 105 16C113 14 114 21 111 28C109 36 104 39 102 43C112 51 119 62 117 75C117 90 103 100 85 100H64C46 100 31 89 32 73C31 60 38 48 49 42Z',
  seed: 'M78 31C99 31 115 47 118 66C121 83 108 98 91 100H58C40 98 28 85 31 69C35 48 55 32 78 31Z',
};

export const SEED_TOP = 'M72 35c-3-6-9-7-13-12 0-3 4-4 7-3 5 1 8 6 10 11 1-9 7-16 17-17 4 0 5 3 3 6-5 6-13 7-18 16Z';

/** Export an icon using only curated paths and palette values. The name is never part of the icon bytes. */
export function iconSvg(profile: Pick<AgentProfile, 'shape' | 'color'>) {
  const path = Object.hasOwn(CHARACTER_OUTLINES, profile.shape) ? CHARACTER_OUTLINES[profile.shape] : CHARACTER_OUTLINES.round;
  const palette = COLORS.find(c => c.id === profile.color) ?? COLORS[0];
  const stem = profile.shape === 'seed' ? `<path d="${SEED_TOP}" fill="${palette.body}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<rect x="3" y="3" width="122" height="122" rx="29" fill="${palette.face}"/>
<g transform="translate(-9 4)">
<ellipse cx="75" cy="103" rx="28" ry="4.3" fill="#000" opacity=".18"/>
${stem}<path d="${path}" fill="${palette.body}"/>
<path d="M46 54c4-9 10-14 18-16" fill="none" stroke="${palette.glint}" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
<g fill="${palette.face}"><rect x="58.4" y="61.8" width="6" height="8.8" rx="3"/><rect x="84.7" y="61.8" width="6" height="8.8" rx="3"/></g>
<path d="M70 75c2.8 3.5 7.2 3.5 10 0" fill="none" stroke="${palette.face}" stroke-width="2.1" stroke-linecap="round"/>
</g></svg>`;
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
