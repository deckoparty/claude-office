import type { RunOptions } from './profiles';
import { DEFAULT_PROFILE, readAgentProfile, type AgentProfile } from './persona';

import { allowsOffice, type OfficeProvider } from './providers';
export { providerName, type Provider } from './providers';

export interface Settings extends RunOptions {
  /** Default for new conversation turns. Active and resumed threads keep their receipts. */
  engine: OfficeProvider | null;
  persona: AgentProfile;
}

const KEY = 'claude-office/settings';
export const DEFAULT_SETTINGS: Settings = { team: false, saver: true, engine: null, persona: DEFAULT_PROFILE };

export function readSettings(value: unknown): Settings {
  if (!value || typeof value !== 'object') return DEFAULT_SETTINGS;
  const raw = value as Record<string, unknown>;
  // Preserve an older saved choice, but don't silently bind a fresh install to Claude.
  const saved = Object.hasOwn(raw, 'engine') ? raw.engine : Object.hasOwn(raw, 'officeProvider') ? raw.officeProvider : raw.provider;
  return { team: raw.team === true, saver: raw.saver !== false,
    engine: allowsOffice(saved) ? saved : null,
    persona: readAgentProfile(raw.persona) };
}

export function loadSettings(): Settings {
  try { return readSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null')); }
  catch { return DEFAULT_SETTINGS; }
}
export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** 요청 한 번에 쓸 수 있는 최대 비용(USD)과 노력 수준 */
export const limitsFor = (s: RunOptions) => ({ effort: s.saver ? 'low' : 'medium', maxBudget: s.saver ? 0.5 : 2 });
