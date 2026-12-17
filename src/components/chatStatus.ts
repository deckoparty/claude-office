import type { ChatMessage, Project } from '../types';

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

/** Older transcripts store the exception as a legacy assistant bubble. Keep
 * the failure marker, but never replay process output (including in history). */
export function failureReply(project: Project, message: ChatMessage): string | undefined {
  if (message.role !== 'assistant' || !message.text.startsWith('오류: ')) return;
  const time = Date.parse(message.at);
  if (project.activity.some(event => event.kind === 'error' && event.label === '실패' &&
    message.text === '오류: ' + event.detail && Math.abs(time - Date.parse(event.at)) < 1000)) {
    return '실행을 완료하지 못했어요. 연결을 확인해 주세요.';
  }
}
