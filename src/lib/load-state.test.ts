import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfficeData } from '../types';
import * as bridge from './bridge';

const KEY = 'claude-office/state-v2';
const storage = new Map<string, string>();
const getItem = vi.fn((key: string) => storage.get(key) ?? null);
const setItem = vi.fn((key: string, value: string) => void storage.set(key, value));
vi.stubGlobal('localStorage', { getItem, setItem });
const { useStore } = await import('../store');
const get = useStore.getState;
const saved: OfficeData = {
  version: 3, sections: [{ id: 's', name: '꼭 지킬 기록' }], projects: [{
    id: 'keep', sectionId: 's', name: '작업', goal: '', dir: 'projects/keep', imported: false, phase: 'plan',
    suggestions: [], staff: {}, sessionId: 'preserved-id', messages: [{ id: 'm', role: 'user', text: '작업 기록', at: '' }],
    activity: [], createdAt: '', updatedAt: '',
  }],
  today: ['keep'], usage: { inputTokens: 100, outputTokens: 50, cacheTokens: 0, runs: 2, costUsd: .01 },
};

beforeEach(() => {
  vi.useFakeTimers();
  storage.clear();
  getItem.mockClear();
  setItem.mockClear();
  useStore.setState({
    data: { ...saved, sections: [{ id: 'initial', name: '기본' }], projects: [], today: [] },
    ready: false, loadError: false,
  });
});
afterEach(async () => {
  await vi.runOnlyPendingTimersAsync();
  vi.useRealTimers();
});

describe('boot recovery without overwriting the session file', () => {
  it.each(['', 'null', '{', '[]', '{"version":9,"projects":[]}', '{"version":3}', '{"version":3,"projects":{}}', '{"version":3,"projects":[null]}'])(
    'keeps stored bytes when startup cannot read %s', async raw => {
      storage.set(KEY, raw);
      const initial = get().data;
      await get().init();
      expect(get()).toMatchObject({ ready: false, loadError: true });
      expect(get().data).toBe(initial);
      await vi.advanceTimersByTimeAsync(1000);
      expect(setItem).not.toHaveBeenCalled();
      expect(storage.get(KEY)).toBe(raw);
    },
  );

  it('recovers on retry without rewriting valid saved bytes', async () => {
    const status = vi.spyOn(bridge, 'agentStatus');
    try {
      const raw = JSON.stringify(saved);
      storage.set(KEY, raw);
      getItem.mockImplementationOnce(() => { throw Error('temporary read failure'); });
      await get().init();
      expect(get()).toMatchObject({ ready: false, loadError: true });
      expect(status).not.toHaveBeenCalled();
      const retry = get().init();
      expect(get().init()).toBe(retry);
      await retry;
      expect(get()).toMatchObject({ ready: true, loadError: false });
      expect(get().data.today).toEqual(saved.today);
      expect(get().data.projects[0]).toMatchObject(saved.projects[0]);
      expect(get().data.usage).toEqual(saved.usage);
      await vi.advanceTimersByTimeAsync(1000);
      expect(setItem).not.toHaveBeenCalled();
      expect(storage.get(KEY)).toBe(raw);
    } finally {
      status.mockRestore();
    }
  });

  it('writes defaults only when the key is actually absent', async () => {
    await get().init();
    expect(get()).toMatchObject({ ready: true, loadError: false });
    await vi.advanceTimersByTimeAsync(300);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.get(KEY)!)).toMatchObject({ version: 3, projects: [] });
  });
});
