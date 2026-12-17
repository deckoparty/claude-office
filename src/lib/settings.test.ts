import { describe, expect, it } from 'vitest';
import { readSettings } from './settings';

describe('saved engine choice', () => {
  it('never defaults a fresh main conversation to Claude', () => {
    expect(readSettings(null).officeProvider).toBeNull();
    expect(readSettings({ persona: { name: '모아' } }).officeProvider).toBeNull();
  });
  it('migrates known old choices, keeps explicit opt-out and separates project-only engines', () => {
    expect(readSettings({ provider: 'codex' })).toMatchObject({ provider: 'codex', officeProvider: 'codex' });
    expect(readSettings({ provider: 'claude' }).officeProvider).toBe('claude');
    expect(readSettings({ provider: 'gemini' })).toMatchObject({ provider: 'gemini', officeProvider: null });
    expect(readSettings({ provider: 'claude', officeProvider: null }).officeProvider).toBeNull();
    expect(readSettings({ provider: 'gemini', officeProvider: 'codex' })).toMatchObject({ provider: 'gemini', officeProvider: 'codex' });
    for (const id of ['pi', 'copilot', 'cursor', 'gemini', 'codex --sandbox danger-full-access', '__proto__']) {
      expect(readSettings({ provider: 'claude', officeProvider: id }).officeProvider).toBeNull();
    }
  });
});
