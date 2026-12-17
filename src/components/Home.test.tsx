import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Home, chooseScope, sessionsInScope } from './Home';
import { NewSessionDialog } from './NewSession';
import type { Project } from '../types';

function project(id: string, sectionId: string, name: string, day: number): Project {
  return {
    id, sectionId, name, goal: '', dir: 'projects/' + id, imported: false, phase: 'plan',
    suggestions: [], staff: {}, sessionId: '', messages: [], activity: [], createdAt: '',
    updatedAt: '2026-12-0' + day + 'T12:00:00Z',
  };
}
const a = project('1', 's', '서울 Office', 1);
const b = project('2', 's', '서울 OFFICE 행사', 3);
const c = project('3', 't', '서울 Office 제안서', 2);

describe('작업실', () => {
  it('첫 실행은 빈 목록이나 모달 대신 바로 요청을 받는다', () => {
    const home = renderToStaticMarkup(<Home onAsk={() => {}} onNew={() => {}} />);
    expect(home).toContain('aria-label="작업 요청"');
    expect(home).not.toContain('role="dialog"');
    expect(home).not.toContain('aria-label="스페이스 검색"');
    expect(home).toMatch(/type="submit"[^>]+disabled/);
  });

  it('작업 중에 만드는 새 세션은 같은 입력을 모달에서 받는다', () => {
    const popup = renderToStaticMarkup(<NewSessionDialog sectionId="s" close={() => {}} />);
    expect(popup).toContain('role="dialog"');
    expect(popup).toContain('aria-label="작업 요청"');
    expect(popup).toContain('aria-label="폴더 연결"');
  });

  it('정규화된 한글과 영문으로 검색하고 원본을 바꾸지 않고 최근 작업순으로 연다', () => {
    const data = [a, b, c];
    expect(sessionsInScope(data, ' 서울 office '.normalize('NFD'), 's')).toEqual([b, a]);
    expect(sessionsInScope(data, '', '')).toEqual([b, c, a]);
    expect(data).toEqual([a, b, c]);
  });

  it('검색 결과 전체 선택과 해제가 다른 섹션의 선택을 바꾸지 않는다', () => {
    const selected = [c.id, a.id];
    const all = chooseScope(selected, [a, b]);
    expect(all).toEqual([c.id, a.id, b.id]);
    expect(chooseScope(all, [b, a])).toEqual([c.id]);
    expect(chooseScope(selected, [])).toEqual(selected);
    expect(selected).toEqual([c.id, a.id]);
  });
});
