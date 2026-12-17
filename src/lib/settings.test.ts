import { describe, expect, it } from 'vitest';
import { readSettings } from './settings';

describe('saved engine choice', () => {
  it('never defaults a fresh main conversation to Claude', () => {
    expect(readSettings(null).engine).toBeNull();
    expect(readSettings({ persona: { name: '모아' } }).engine).toBeNull();
  });
  it('migrates known old choices, keeps explicit opt-out and separates project-only engines', () => {
    expect(readSettings({ engine: null, officeProvider: 'claude', provider: 'codex' }).engine).toBeNull();
    expect(readSettings({ engine: 'codex', officeProvider: 'claude' }).engine).toBe('codex');
    expect(readSettings({ provider: 'codex' })).toMatchObject({ engine: 'codex' });
    expect(readSettings({ provider: 'claude' }).engine).toBe('claude');
    expect(readSettings({ provider: 'gemini' })).toMatchObject({ engine: null });
    expect(readSettings({ provider: 'claude', officeProvider: null }).engine).toBeNull();
    expect(readSettings({ provider: 'gemini', officeProvider: 'codex' })).toMatchObject({ engine: 'codex' });
    for (const id of ['pi', 'copilot', 'cursor', 'gemini', 'codex --sandbox danger-full-access', '__proto__']) {
      expect(readSettings({ provider: 'claude', officeProvider: id }).engine).toBeNull();
    }
  });
});
