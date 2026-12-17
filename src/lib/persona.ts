/** Identity belongs to the user, not to the process that executed a turn. */
export const SHAPES = [
  { id: 'round', label: '둥근형' }, { id: 'drop', label: '물방울형' },
  { id: 'perk', label: '쫑긋형' }, { id: 'seed', label: '씨앗형' },
] as const;
export type AgentShape = (typeof SHAPES)[number]['id'];

export const COLORS = [
  { id: 'coral', label: '살구', body: '#ef926e', dim: '#d47552', face: '#442719', glint: '#ffd4be' },
  { id: 'sage', label: '새잎', body: '#a6c9a5', dim: '#81aa88', face: '#253f2e', glint: '#e0f5d9' },
  { id: 'lilac', label: '라일락', body: '#beaedd', dim: '#a396c4', face: '#3a2d52', glint: '#ece3fb' },
  { id: 'water', label: '물빛', body: '#98c4d7', dim: '#77a9be', face: '#21434f', glint: '#d4edf6' },
  { id: 'honey', label: '꿀빛', body: '#e7bf76', dim: '#cba356', face: '#593d20', glint: '#ffedc3' },
  { id: 'chalk', label: '분필', body: '#e4dace', dim: '#bbb0a5', face: '#433a2d', glint: '#fff6e8' },
] as const;
export type AgentColor = (typeof COLORS)[number]['id'];
export type AgentMood = 'rest' | 'working' | 'attention';

export interface AgentProfile {
  name: string;
  shape: AgentShape;
  color: AgentColor;
  motion: boolean;
}
export const DEFAULT_PROFILE: AgentProfile = { name: '', shape: 'round', color: 'coral', motion: true };
export const agentName = (agent: AgentProfile) => agent.name || '내 에이전트';

const characters = new Intl.Segmenter('ko', { granularity: 'grapheme' });
export const MAX_AGENT_NAME = 16;
export function sanitizeAgentName(value: string) {
  const safe = value.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.'·-]/gu, '').replace(/ +/g, ' ').trim();
  return [...characters.segment(safe)].slice(0, MAX_AGENT_NAME).map(g => g.segment).join('').trim();
}

export function readAgentProfile(value: unknown): AgentProfile {
  if (typeof value !== 'object' || !value) return { ...DEFAULT_PROFILE };
  const { name, shape, color, motion } = value as Partial<AgentProfile>;
  return {
    name: typeof name === 'string' ? sanitizeAgentName(name) : '',
    shape: SHAPES.some(s => s.id === shape) ? shape! : DEFAULT_PROFILE.shape,
    color: COLORS.some(c => c.id === color) ? color! : DEFAULT_PROFILE.color,
    motion: motion !== false,
  };
}
