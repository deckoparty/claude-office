import { describe, expect, it, vi } from 'vitest';
import { agentClick, agentCursorGuide } from './agentCursor';

function fixture() {
  const handle = { evaluate: vi.fn().mockResolvedValue(undefined), dispose: vi.fn().mockResolvedValue(undefined) };
  const page = { evaluateHandle: vi.fn().mockResolvedValue(handle), mouse: { click: vi.fn().mockResolvedValue(undefined) } };
  return { page, handle };
}

describe('agent browser cursor', () => {
  it('marks the exact point only after the single click succeeds', async () => {
    const { page, handle } = fixture();
    const run = new Function(agentCursorGuide() + 'return agentClick;')() as typeof agentClick;
    await run(page, 28, 73);
    expect(page.mouse.click).toHaveBeenCalledExactlyOnceWith(28, 73);
    expect(handle.evaluate).toHaveBeenCalledExactlyOnceWith(expect.any(Function), { x: 28, y: 73 });
    expect(page.mouse.click.mock.invocationCallOrder[0]).toBeLessThan(handle.evaluate.mock.invocationCallOrder[0]);
    expect(handle.dispose).toHaveBeenCalledOnce();
  });

  it('does not mark failed input or attempt a second click after navigation', async () => {
    const { page, handle } = fixture();
    page.mouse.click.mockRejectedValueOnce(new Error('click failed'));
    await expect(agentClick(page, 2, 3)).rejects.toThrow('click failed');
    expect(handle.evaluate).not.toHaveBeenCalled();
    expect(handle.dispose).toHaveBeenCalledOnce();
    handle.evaluate.mockRejectedValueOnce(new Error('execution context destroyed'));
    await expect(agentClick(page, 2, 3)).resolves.toBeUndefined();
    expect(page.mouse.click).toHaveBeenCalledTimes(2);
    expect(handle.dispose).toHaveBeenCalledTimes(2);
  });
});
