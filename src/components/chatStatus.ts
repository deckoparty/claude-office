import type { Project } from '../types';

// The activity log is shared between chats. Never show a stopped request
// belonging to a different conversation after a history switch.
export function lastInterruption(project: Project) {
  const event = project.activity.at(-1);
  if (event?.kind !== 'error' || !event.req) return;
  const request = project.activity.findLast(a => a.req === event.req && a.kind === 'text' && a.label.startsWith('요청: '));
  const user = project.messages.findLast(m => m.role === 'user');
  if (!user || !request || request.label !== '요청: ' + user.text.slice(0, 300)) return;
  const delay = Date.parse(request.at) - Date.parse(user.at);
  if (!(delay >= 0 && delay < 1000)) return;
  if (event.label === '사용자가 중지했습니다') return 'stopped';
  const reply = project.messages.at(-1);
  if (reply?.role === 'assistant' && reply.text === '오류: ' + event.detail) return 'failed';
}

// Do not duplicate raw commands, paths, search queries or URLs from the log.
export function progressLabel(project: Project) {
  const working = Object.values(project.staff).filter(s => s.status === 'working').length;
  if (working) return '팀원 ' + working + '명 작업 중';
  const event = project.activity.at(-1);
  if (event?.kind === 'tool') {
    switch (event.tool) {
      case 'Read': case 'Grep': case 'Glob': return '파일 확인 중';
      case 'Write': case 'Edit': return '파일 편집 중';
      case 'WebFetch': case 'WebSearch': return '웹 확인 중';
      case 'Bash': return '명령 실행 중';
    }
  }
  return project.messages.at(-1)?.role === 'user' ? '답변 대기 중' : '작업 중';
}
