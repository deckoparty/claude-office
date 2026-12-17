import { describe, expect, it } from 'vitest';
import type { Project } from '../types';
import { GENERAL_SCOPE, canReadOffice, officePlan, recoverOffice, rootsOverlap, type OfficeTurn } from './officeRuns';

const project = (id: string, name: string): Project => ({ id, name } as Project);
const projects = [project('a', '트윌룸'), project('b', '덱코'), project('c', '덱코랜드')];

describe('main conversation routes through registered project IDs', () => {
  it('splits one user request into multiple isolated task descriptions', () => {
    const plan = officePlan('트윌룸 입고를 확인하고, 덱코에서 결제창을 고쳐 줘.\n덱코랜드는 배포 전에 승인 받아 줘.', projects);
    expect(plan.items.map(r => [r.project, r.review])).toEqual([['a', false], ['b', false], ['c', true]]);
    expect(plan.items[0].request).not.toContain('덱코');
    expect(plan.items[1].request).not.toContain('덱코랜드');
  });
  it('never chooses a made-up or duplicate plain name', () => {
    expect(officePlan('@없는프로젝트 수정', projects).issue).toBe('project-needed');
    expect(officePlan('트윌룸 검수', [...projects, project('d','트윌룸')]).issue).toBe('ambiguous');
    expect(officePlan('트윌룸과 덱코를 서로 비교해 줘.', projects).issue).toBe('ambiguous');
    expect(officePlan('서버 로그 읽어 줘', projects).items[0]).toMatchObject({ mode: 'conversation' });
  });
  it('allows an explicitly picked scope (or a new session), not a prefixed identity', () => {
    expect(officePlan('수정해 줘', projects, 'a').items[0].project).toBe('a');
    expect(officePlan('수정해 줘', projects, 'a/../b').items).toEqual([]);
    expect(officePlan('작게 시작해', projects, null).items[0].mode).toBe('create');
    expect(officePlan('덱코 화면에 대한 의견이라면?', projects, GENERAL_SCOPE).items[0]).toMatchObject({ mode: 'conversation' });
    expect(officePlan('나는 덱코를 좋아한다', projects.slice(0, 1)).items[0].mode).toBe('conversation');
    expect(officePlan('안녕', projects.slice(0, 1)).items[0].mode).toBe('conversation');
    expect(officePlan('안녕', []).items[0].mode).toBe('conversation');
    expect(officePlan('배포 전 보고', projects, 'a').items[0].review).toBe(true);
  });
  it('links an explicit follow-up only when the previous project is unambiguous', () => {
    expect(officePlan('그거 이어서 봐 줘', projects, undefined, 'a').items[0].project).toBe('a');
    expect(officePlan('그거 이어서 봐 줘', projects).items[0].mode).toBe('conversation');
    expect(officePlan('생일 선물을 찾아봐', projects, undefined, 'a').items[0].mode).toBe('conversation');
  });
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

describe('approval holds without an engine', () => {
  it('persists no-engine review but rejects null engines on executable and recoverable tasks', () => {
    const review = { id: 't', project: 'a', title: '정리', request: '배포 확인', at: 'date', provider: null, reviewOnly: true };
    const turn = { id: 'turn', text: '확인', at: 'date', runs: [{ ...review, state: 'review' }] };
    expect(canReadOffice([turn])).toBe(true);
    expect(canReadOffice([{ ...turn, runs: [{ ...review, state: 'queued' }] }])).toBe(false);
    expect(canReadOffice([{ ...turn, runs: [{ ...review, state: 'review', session: 'session' }] }])).toBe(false);
  });
});
