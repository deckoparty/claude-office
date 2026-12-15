import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '../types';
import { lastInterruption, progressLabel } from './chatStatus';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
const { useStore } = await import('../store');
const { currentDraftId, updateDraft, readDraft } = await import('./chatDrafts');
const at = '2026-12-16T01:00:00Z';
const project = (id = 'p'): Project => ({
  id, sectionId: 's', name: '메모', goal: '', dir: 'projects/demo', imported: false,
  phase: 'plan', suggestions: [], staff: {}, sessionId: '', createdAt: at, updatedAt: at,
  messages: [{ id: 'first', role: 'user', text: '검토', at }],
  activity: [
    { id: 'a', req: 'r', at, kind: 'text', label: '요청: 검토' },
    { id: 'b', req: 'r', at, kind: 'error', label: '사용자가 중지했습니다' },
  ],
});
const current = () => useStore.getState().data.projects[0];
const setProjects = (...projects: Project[]) => useStore.setState(s => ({ data: { ...s.data, projects } }));

describe('대화별 미전송 초안', () => {
  beforeEach(() => { setProjects(); setProjects(project(), project('other')); });

  it('대화를 바꾸고 다시 열었을 때 작성 중인 글과 파일을 복원하지만 디스크에 기록하지 않는다', () => {
    const key = currentDraftId(current());
    const file = new File(['draft'], '초안.txt');
    updateDraft(key, { text: '작성 중', pending: [{ id: 'f', file }] });
    expect(readDraft(currentDraftId(project('other'))).text).toBe('');
    useStore.getState().newChat('p');
    const next = currentDraftId(current());
    expect(readDraft(next).pending).toEqual([]);
    updateDraft(next, { text: '다른 초안' });
    useStore.getState().openChat('p', current().history![0].id);
    expect(readDraft(currentDraftId(current())).pending[0].file).toBe(file);
    expect(readDraft(key).text).toBe('작성 중');
    useStore.getState().newChat('p');
    expect(readDraft(currentDraftId(current())).text).toBe('다른 초안');
    expect(JSON.stringify(useStore.getState().data)).not.toMatch(/초안|작성 중/);
  });

  it('대화나 세션이 삭제되면 해당 초안만 비운다', () => {
    const key = currentDraftId(current());
    updateDraft(key, { text: 'A' });
    useStore.getState().newChat('p');
    const next = currentDraftId(current());
    updateDraft(next, { text: 'B' });
    useStore.getState().deleteChat('p', current().history![0].id);
    expect(readDraft(key).text).toBe('');
    expect(readDraft(next).text).toBe('B');
    setProjects();
    expect(readDraft(next).text).toBe('');
  });
});

describe('마지막 요청 상태', () => {
  it('다른 대화에 같은 요청이 있어도 중단 안내를 옮기지 않는다', () => {
    const p = project();
    expect(lastInterruption(p)).toBe('stopped');
    p.messages[0].at = '2026-12-16T00:50:00Z';
    expect(lastInterruption(p)).toBeUndefined();
    p.messages[0].at = at;
    p.activity[0].req = 'previous';
    expect(lastInterruption(p)).toBeUndefined();
  });

  it('오류처럼 보이는 일반 답변과 실행 실패를 구분한다', () => {
    const p = project();
    p.messages.push({ id: 'm2', role: 'assistant', at, text: '오류: 연결 실패' });
    p.activity[1].label = '실패';
    expect(lastInterruption(p)).toBeUndefined();
    p.activity[1].detail = '연결 실패';
    expect(lastInterruption(p)).toBe('failed');
    p.activity.push({ id: 'end', at, kind: 'done', label: '완료' });
    expect(lastInterruption(p)).toBeUndefined();
  });

  it('작업 표시에는 명령이나 주소 대신 도구의 목적과 활동 인원만 보여 준다', () => {
    const p = project();
    p.activity.push({ id: 't', at, kind: 'tool', label: '긴 명령', tool: 'Bash' });
    expect(progressLabel(p)).toBe('명령 실행 중');
    p.activity.push({ id: 'w', at, kind: 'tool', label: 'https://example.org', tool: 'WebFetch' });
    expect(progressLabel(p)).toBe('웹 확인 중');
    p.staff.design = { status: 'working', last: '', task: '비공개', actions: 1 };
    expect(progressLabel(p)).toBe('팀원 1명 작업 중');
  });
});
