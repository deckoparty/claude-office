import { type AgentColor, type AgentProfile, type AgentShape } from './persona';

// Standalone mode and runtime icons work offline. These are compact, locally
// baked images (see docs/deckoland-portraits.md), not a network asset library.
const images = import.meta.glob<string>('../assets/decko/*.webp', { eager: true, query: '?inline', import: 'default' });
const asset = (id: string) => images[`../assets/decko/${id}.webp`];
export const PORTRAIT = { width: 150, height: 119 } as const;

export function deckoPortrait(profile: Pick<AgentProfile, 'shape' | 'color'>, attention = false) {
  const shape: AgentShape = asset(profile.shape + '-eyes') ? profile.shape : 'round';
  const color: AgentColor = asset(shape + '-' + profile.color) ? profile.color : 'original';
  return {
    body: asset(shape + '-' + color)!,
    face: asset(shape + (attention ? '-notice' : '-eyes'))!,
  };
}
