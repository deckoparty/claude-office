import type { RunOptions } from './profiles';
import { DEFAULT_PROFILE, readAgentProfile, type AgentProfile } from './persona';

import { allowsDirect, type Provider } from './providers';
export { providerName, type Provider } from './providers';

export interface Settings extends RunOptions {
  provider: Provider;
  persona: AgentProfile;
}

const KEY = 'claude-office/settings';
export const DEFAULT_SETTINGS: Settings = { team: false, saver: true, provider: 'claude', persona: DEFAULT_PROFILE };

export function loadSettings(): Settings {
  try {
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings;
    return { team: s.team === true, saver: s.saver !== false,
      provider: allowsDirect(s.provider) ? s.provider : DEFAULT_SETTINGS.provider,
      persona: readAgentProfile(s.persona) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** 요청 한 번에 쓸 수 있는 최대 비용(USD)과 노력 수준 */
export const limitsFor = (s: RunOptions) => ({ effort: s.saver ? 'low' : 'medium', maxBudget: s.saver ? 0.5 : 2 });
