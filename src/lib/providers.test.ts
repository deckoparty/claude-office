import { describe, expect, it } from 'vitest';
import { allowsDirect, allowsOffice, connectionLabel, engineFor } from './providers';

describe('execution scopes stay separate from engine discovery', () => {
  it('allows existing engines only in documented scopes', () => {
    expect(allowsOffice('claude')).toBe(true);
    for (const engine of ['codex', 'gemini']) {
      expect(allowsDirect(engine)).toBe(true);
      expect(allowsOffice(engine)).toBe(false);
    }
    for (const engine of ['pi', 'copilot', 'cursor', 'claude --unsafe', '__proto__']) {
      expect(allowsDirect(engine)).toBe(false);
      expect(allowsOffice(engine)).toBe(false);
    }
  });
  it('never presents a PATH hit as sign-in or supports a future engine', () => {
    expect(connectionLabel(engineFor('claude')!, { installed: true }, true)).toBe('설치 감지');
    expect(connectionLabel(engineFor('copilot')!, { installed: true }, true)).toBe('설치 감지 · 연결 준비 중');
    expect(connectionLabel(engineFor('cursor')!, { installed: false }, false)).toBe('연결 준비 중');
    expect(connectionLabel(engineFor('codex')!, { installed: false }, false)).toBe('미리보기');
  });
});
