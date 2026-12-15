import { expect, it, vi } from 'vitest';
import type { ChatRequest } from './bridge';
import { mockChat, mockDataUrl, mockFiles, mockRead } from './mock';

const request = (project: string) => ({
  runId: 'demo', provider: 'claude', project, prompt: '작업 화면 데모',
  guide: '', allowed: '', tools: '', effort: 'low', maxBudget: 0, onTool: vi.fn(),
} satisfies ChatRequest);

it('changes real preview inputs one by one and isolates them by session folder', async () => {
  vi.useFakeTimers();
  try {
    const req = request('walk');
    const demo = mockChat(req);
    await vi.advanceTimersByTimeAsync(0);
    expect((await mockFiles(req.project)).map(file => file.path)).toEqual(['src/route.ts']);
    await vi.advanceTimersByTimeAsync(2000);
    expect(await mockRead('src/route.ts', req.project)).toContain('duration:');
    await vi.advanceTimersByTimeAsync(2600);
    expect(decodeURIComponent(await mockDataUrl('output/seoul.svg', req.project))).toContain('<circle');
    await vi.runAllTimersAsync();
    await demo;
    expect(await mockRead('output/index.html', req.project)).toContain('walk.css');
    expect(await mockRead('output/walk.css', req.project)).toContain('#f8f3e9');
    expect(req.onTool.mock.calls.at(-1)?.[0]).toMatchObject({ tool: 'Edit', detail: 'output/walk.css' });
    expect(await mockFiles('another')).not.toContainEqual(expect.objectContaining({ path: 'output/index.html' }));
  } finally {
    vi.useRealTimers();
  }
});

it('uses actual session paths for delegated writes in the ordinary browser mock', async () => {
  vi.useFakeTimers();
  try {
    const req = { ...request('project'), prompt: '설계해 줘' };
    const work = mockChat(req);
    await vi.runAllTimersAsync();
    await work;
    const writes = req.onTool.mock.calls.map(([tool]) => tool).filter(tool => tool.tool === 'Write');
    expect(writes.map(tool => tool.detail)).toEqual(['docs/01-PLAN.md', 'docs/02-DESIGN.md']);
  } finally {
    vi.useRealTimers();
  }
});
