import type { CSSProperties } from 'react';
import { colorFor, type AgentProfile } from './persona';
import { contrast } from './pulseColor';

export type ToruMode = 'light' | 'dark';

// These are the canvas, raised and recessed surfaces in styles.css. Every accent
// must remain readable on all three and on its own tinted selected surface.
export const TORU_SURFACES = {
  light: ['#eff5f2', '#fbfdfb', '#e7efeb'],
  dark: ['#142124', '#223235', '#101d20'],
} as const;

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function tint(a: string, b: string, amount: number) {
  const to = channels(b);
  return '#' + channels(a).map((v, i) => Math.round(v + (to[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}

export function toruAccent(profile: Pick<AgentProfile, 'shape' | 'color'>, mode: ToruMode) {
  const light = mode === 'light';
  // Character paint stays as-is; interface colors are softened in the same hue family.
  const source = tint(colorFor(profile), light ? '#465e5a' : '#a9bdb8', light ? .16 : .19);
  const [canvas, surface] = TORU_SURFACES[mode];
  const onSolid = light ? '#ffffff' : '#0e2323';
  const anchor = light ? '#123434' : '#effaf7';
  const wash = tint(surface, source, light ? .15 : .135);
  const muted = tint(canvas, source, light ? .094 : .102);
  let solid: string = source;
  for (let step = 0; step <= 100; step++) {
    solid = tint(source, anchor, step / 100);
    if ([...TORU_SURFACES[mode], wash, muted, onSolid].every(against => contrast(solid, against) >= 4.8)) break;
  }
  return { solid, onSolid, wash, muted, hover: tint(solid, anchor, .085) };
}

export function toruThemeStyle(profile: Pick<AgentProfile, 'shape' | 'color'>, mode: ToruMode): CSSProperties {
  const tone = toruAccent(profile, mode);
  const colors: CSSProperties & Record<string, string> = {
    '--accent': tone.solid,
    '--accent-ink': tone.onSolid,
    '--accent-soft': tone.solid,
    '--accent-hover': tone.hover,
    '--accent-wash': tone.wash,
    '--accent-mute': tone.muted,
  };
  return colors;
}
