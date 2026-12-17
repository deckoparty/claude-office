import { describe, expect, it } from 'vitest';
import { agentName, DEFAULT_PROFILE, MAX_AGENT_NAME, readAgentProfile, sanitizeAgentName } from './persona';

describe('personal agent identity', () => {
  it('uses a private local default independent of an engine', () => {
    expect(readAgentProfile(null)).toEqual(DEFAULT_PROFILE);
    expect(readAgentProfile({})).toEqual({ name: '또르', shape: 'drop', color: 'original', motion: true });
    expect(agentName(readAgentProfile({}))).toBe('또르');
    expect(readAgentProfile({ name: '', shape: 'round', color: 'sage', motion: false })).toEqual({ name: '또르', shape: 'round', color: 'sage', motion: false });
    expect(readAgentProfile({ name:' 모아 ', shape:'drop', color:'sage' })).toEqual({ name:'모아', shape:'drop', color:'sage', motion:true });
  });
  it('sanitizes hidden formatting and counts composed Hangul as one letter', () => {
    expect(sanitizeAgentName('  모아\u202E\u0000  Agent  ')).toBe('모아 Agent');
    expect(sanitizeAgentName('가'.repeat(30))).toBe('가'.repeat(MAX_AGENT_NAME));
    expect(sanitizeAgentName('><&\\/"=:;')).toBe('');
  });
  it('maps an old seed to Deckoland’s flat Decko without losing the name, dye or motion choice', () => {
    expect(readAgentProfile({ shape:'seed', color:'lilac', name:'모아', motion:false }))
      .toEqual({ shape:'flat', color:'lilac', name:'모아', motion:false });
    expect(readAgentProfile({ shape:'ray', color:'original' }).shape).toBe('ray');
  });
  it('does not accept arbitrary shape or style values', () => {
    expect(readAgentProfile({ motion: false }).motion).toBe(false);
    expect(readAgentProfile({ name:5, shape:'__proto__', color:'url(example)' })).toEqual(DEFAULT_PROFILE);
  });
});
