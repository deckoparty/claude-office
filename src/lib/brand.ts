import { colorFor, type AgentProfile } from './persona';
import { deckoPortrait, PORTRAIT } from './deckoPortrait';

export { APP_NAME, APP_NAME_EN, appDisplayName } from './names';
export const MARK_SIZE = 96;

function frameColor(profile: Pick<AgentProfile, 'shape' | 'color'>) {
  const tint = colorFor(profile);
  return '#' + [39, 34, 31].map((base, i) =>
    Math.round(base * .83 + Number.parseInt(tint.slice(1+i*2, 3+i*2), 16) * .17).toString(16).padStart(2,'0')
  ).join('');
}

/** The same locally baked layers are used by the profile, favicon and runtime
 * shell icon. The profile name and tool configuration never enter the bytes. */
export function iconSvg(profile: Pick<AgentProfile, 'shape' | 'color'>) {
  const portrait = deckoPortrait(profile);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<rect x="3" y="3" width="122" height="122" rx="29" fill="${frameColor(profile)}"/>
<g transform="translate(-3 10) scale(.893)">
<image href="${portrait.body}" width="${PORTRAIT.width}" height="${PORTRAIT.height}"/>
<image href="${portrait.face}" width="${PORTRAIT.width}" height="${PORTRAIT.height}"/>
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
