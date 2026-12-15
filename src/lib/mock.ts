import type { ChatRequest, FileEntry } from './bridge';

/** 브라우저 미리보기용: Claude 를 부르지 않고 팀이 일하는 모습과 사용량을 흉내 낸다. */
export async function mockChat(req: ChatRequest): Promise<void> {
  const wait = (ms: number) =>
    new Promise<void>((res, rej) => {
      const t = setTimeout(res, ms);
      req.signal?.addEventListener('abort', () => (clearTimeout(t), rej(new Error('사용자가 작업을 중지했습니다.'))), { once: true });
    });
  req.onSession?.('mock-session');
  if (import.meta.env.DEV && req.prompt.includes('작업 화면 데모')) {
    const { runDemo } = await import('./workDemo');
    return runDemo(req, wait);
  }
  if (/코드 예시|마크다운 예시/.test(req.prompt)) {
    await wait(300);
    req.onText?.(['## 완료한 작업 세기', '', '작업 목록에서 `done`이 참인 항목만 셉니다.', '',
      '```ts', 'const tasks = [{ done: true }, { done: false }];',
      'const count = tasks.filter(task => task.done).length;', '```', '',
      '> 이 예시에서 **count**는 1입니다.'].join('\n'));
    return;
  }
  if (/로그인|계정/.test(req.prompt)) {
    req.onText?.('[[PHASE:plan]]\n(미리보기) 로그인 정보가 필요해요.\n[[ASK: 아이디 | 비밀번호!]]');
    return;
  }
  req.onText?.('[[PHASE:plan]]\n요청을 **기획과 설계**로 나눠 정리할게요.');
  await wait(500);
  req.onDelegate?.({ id: 'a1', description: '기획자: 요구사항 정리' });
  req.onDelegate?.({ id: 'a2', description: '설계자: 구조 초안' });
  await wait(600);
  req.onTool?.({ tool: 'Write', detail: 'docs/01-PLAN.md', label: '01-PLAN.md 만들기', parent: 'a1' });
  req.onTool?.({ tool: 'Read', label: 'README.md 읽기', parent: 'a2' });
  await wait(700);
  req.onTool?.({ tool: 'Write', detail: 'docs/02-DESIGN.md', label: '02-DESIGN.md 만들기', parent: 'a2' });
  req.onDelegateDone?.('a1');
  await wait(500);
  req.onDelegateDone?.('a2');
  req.onRateLimit?.({ kind: 'five_hour', status: 'allowed', utilization: 0.11 });
  req.onRateLimit?.({ kind: 'seven_day', status: 'allowed', utilization: 0.05 });
  req.onUsage?.({ inputTokens: 1200, outputTokens: 340, cacheTokens: 800, costUsd: 0.012 });
  req.onText?.([
    '## 작업 계획', '',
    '| 문서 | 확인할 내용 |', '| --- | --- |',
    '| `01-PLAN.md` | 목표와 우선순위 |',
    '| `02-DESIGN.md` | 화면 구성과 이동 순서 |', '',
    '먼저 **핵심 기능 한 가지**를 정하면 첫 화면을 구체화할 수 있어요.', '',
    '다음으로 설계를 진행할까요?',
    '[[NEXT: 설계로 넘어가줘 | 기획을 더 다듬어줘]]',
  ].join('\n'));
}
async function demoFiles(project: string) {
  if (import.meta.env.DEV) return (await import('./workDemo')).sessions.get(project);
}
export const mockFiles = async (project = ''): Promise<FileEntry[]> => {
  const demo = await demoFiles(project);
  if (demo) return Array.from(demo, ([path, file]) => ({ path, modified: file.modified, size: file.text.length, is_dir: false }));
  return [
    { path: 'docs', is_dir: true, size: 0, modified: 100 },
    { path: 'docs/01-PLAN.md', is_dir: false, size: 600, modified: 100 },
    { path: 'docs/02-DESIGN.md', is_dir: false, size: 800, modified: 100 },
    { path: 'output', is_dir: true, size: 0, modified: 300 },
    { path: 'output/velog-post.md', is_dir: false, size: 900, modified: 300 },
    { path: 'output/live.png', is_dir: false, size: 4000, modified: 500 },
  ];
};
export async function mockRead(p: string, project = '') {
  const demo = await demoFiles(project);
  if (demo?.has(p)) return demo.get(p)!.text;
  return p.startsWith('output/') ? '# 자동 작성한 글\n\n게시: https://velog.io/@me/example-post\n\n오늘 정리한 내용입니다.\n\n- 첫째 항목\n- 둘째 항목' : `# ${p}\n\n(미리보기 모의 내용)`;
}
export async function mockDataUrl(p: string, project = '') {
  const demo = await demoFiles(project);
  const svg = demo?.get(p)?.text ?? '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#e8e6dc"/><text x="160" y="95" text-anchor="middle" fill="#6b6a64" font-size="14">미리보기 그림</text></svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
