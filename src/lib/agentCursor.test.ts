import { afterEach, describe, expect, it, vi } from 'vitest';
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

// Execute the serialized browser callback without requiring Playwright in the test suite.
function browserFixture(reduced: boolean) {
  vi.useFakeTimers();
  const { page, handle } = fixture();
  const animate = vi.fn();
  const create = () => ({
    style: { setProperty(name: string, value: string) { Object.assign(this, { [name]: value }); } },
    setAttribute: vi.fn(), append: vi.fn(), remove: vi.fn(), animate,
    attachShadow() { return this; },
  });
  const root = { ...create(), querySelector: () => root.append.mock.lastCall?.[0] };
  vi.stubGlobal('document', { documentElement: root, createElement: create, createElementNS: create });
  vi.stubGlobal('innerWidth', 320);
  vi.stubGlobal('innerHeight', 480);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  handle.evaluate.mockImplementation(async (fn, point) => fn(root, point));
  const click = new Function(agentCursorGuide() + 'return agentClick;')() as typeof agentClick;
  return { root, animate, click: (x: number, y: number) => click(page, x, y) };
}

describe('click feedback in the observed page', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('keeps the arrow tip anchored at the lower right without animating reduced motion', async () => {
    const { click, root, animate } = browserFixture(true);
    await click(319, 479);
    const [host] = root.append.mock.calls[0];
    const [ink] = host.append.mock.calls[0];
    const [, arrow, label] = ink.append.mock.calls[0];
    expect(host.style).toMatchObject({ left: '319px', top: '479px', 'pointer-events': 'none' });
    expect(arrow.style).toMatchObject({ transform: 'scale(-1,-1)', transformOrigin: '2px 2px' });
    expect(label.style).toMatchObject({ right: '15px', bottom: '15px' });
    expect(animate).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(host.remove).toHaveBeenCalledOnce();
  });

  it('replaces the previous mark immediately and cleans up even without animation support', async () => {
    const { click, root, animate } = browserFixture(false);
    await click(1, 2);
    expect(animate).toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    animate.mockImplementationOnce(() => { throw new Error('Animation unavailable'); });
    await click(3, 4);
    const [[first], [second]] = root.append.mock.calls;
    expect(first.remove).toHaveBeenCalledOnce();
    vi.advanceTimersToNextTimer();
    expect(second.remove).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(second.remove).toHaveBeenCalledOnce();
  });
});
