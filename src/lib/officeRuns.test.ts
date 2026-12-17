import { describe, expect, it } from 'vitest';
import { canReadOffice, recoverOffice, rootsOverlap, type OfficeTurn } from './officeRuns';

describe('saved runs keep the same scope', () => {
  it('shares the same lock for alias-looking and nested working folders', () => {
    expect(rootsOverlap('C:\\Dev\\Test', 'c:/dev/test/foo/')).toBe(true);
    expect(rootsOverlap('a', 'ab')).toBe(false);
    expect(rootsOverlap('projects/abc', 'projects/def')).toBe(false);
  });
  it('preserves queued vs completed and reattaches existing native runs only', () => {
    const execution = 'office_d8ba33b0-4cdc-4b83-a3df-cd8705adb386';
    const t: OfficeTurn = { id: 'turn', text: '요청', at: 'date', runs: [
      { id: '1', project: 'a', title: 'a', request: 'a', provider: 'claude', state: 'running', at: 'date', execution },
      { id: '2', project: 'b', title: 'b', request: 'b', provider: 'claude', state: 'queued', at: 'date' },
      { id: '3', project: 'c', title: 'c', request: 'c', provider: 'claude', state: 'done', at: 'date' },
    ] };
    expect(canReadOffice([t])).toBe(true);
    expect(canReadOffice([{ ...t, runs: [{ ...t.runs[0], state: 'constructor' }] }])).toBe(false);
    expect(canReadOffice([{ ...t, runs: [t.runs[0], { ...t.runs[0], id:'2' }] }])).toBe(false);
    expect(recoverOffice([t], new Set([execution]))[0].runs.map(r => r.state)).toEqual(['running','interrupted','done']);
    expect(recoverOffice([t], new Set())[0].runs.map(r => r.state)).toEqual(['interrupted','interrupted','done']);
  });
});

describe('persisted route consent', () => {
  const ready = { id:'t', text:'날씨 앱 만들어 줘', at:'date', runs:[], proposals:[
    {id:'idea',request:'날씨 앱 만들어 줘', title:'날씨 앱', kind:'new', state:'waiting'},
  ] };
  const reservation = { project:'drop',task:'future',provider:'codex' };
  it('only restores action with an explicit durable reservation and matching saved run', () => {
    expect(canReadOffice([ready])).toBe(true);
    expect(canReadOffice([{...ready,proposals:[{...ready.proposals[0],state:'reserved'}]}])).toBe(false);
    expect(canReadOffice([{...ready,proposals:[{...ready.proposals[0],state:'reserved',reservation}]}])).toBe(true);
    expect(canReadOffice([{...ready,proposals:[{...ready.proposals[0],state:'resolved',reservation}]}])).toBe(false);
    expect(canReadOffice([{...ready,proposals:[ready.proposals[0],ready.proposals[0]]}])).toBe(false);
  });
});

describe('approval holds without an engine', () => {
  it('persists no-engine review but rejects null engines on executable and recoverable tasks', () => {
    const review = { id: 't', project: 'a', title: '정리', request: '배포 확인', at: 'date', provider: null, reviewOnly: true };
    const turn = { id: 'turn', text: '확인', at: 'date', runs: [{ ...review, state: 'review' }] };
    expect(canReadOffice([turn])).toBe(true);
    expect(canReadOffice([{ ...turn, runs: [{ ...review, state: 'queued' }] }])).toBe(false);
    expect(canReadOffice([{ ...turn, runs: [{ ...review, state: 'review', session: 'session' }] }])).toBe(false);
  });
});
