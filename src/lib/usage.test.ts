import { describe, expect, it } from 'vitest';
import { addMeasurement, decodeClaudeLimits, decodeUsage, readUsageSeries, totalTokens } from './usage';

describe('actual usage reports', () => {
  it('distinguishes an explicitly measured zero from unreported tokens', () => {
    expect(decodeUsage('codex', null)).toBeUndefined();
    expect(decodeUsage('gemini', { input_tokens: null, output_tokens: Number.NaN })).toBeUndefined();
    const zero = decodeUsage('codex', { input_tokens: 0, output_tokens: 0 });
    expect(totalTokens(zero)).toBe(0);
    expect(totalTokens(decodeUsage('claude', { input_tokens: 0 }))).toBeUndefined();
    expect(decodeUsage('codex', { input_tokens: 2, output_tokens: 1 })).not.toHaveProperty('costUsd');
  });
  it('adds separate Claude cache buckets once and never double-counts Codex or Gemini', () => {
    const claude = decodeUsage('claude', { input_tokens: 10, output_tokens: 12, cache_read_input_tokens: 70, cache_creation_input_tokens: 20 }, 0);
    expect(claude).toEqual({ inputTokens:100, outputTokens:12, cacheReadTokens:70, cacheWriteTokens:20, costUsd:0 });
    expect(totalTokens(claude)).toBe(112);
    const codex = decodeUsage('codex', { input_tokens: 100, cached_input_tokens: 70, cache_write_input_tokens:12, output_tokens:12, reasoning_output_tokens:4 });
    expect(totalTokens(codex)).toBe(112);
    expect(codex?.cacheReadTokens).toBe(70);
    expect(totalTokens(decodeUsage('gemini', { input_tokens: 100, output_tokens:12, cached: 30 }))).toBe(112);
  });
  it('preserves reported rate window and refuses fabricated utilization', () => {
    expect(decodeClaudeLimits({ status: 'allowed' })).toEqual([]);
    expect(decodeClaudeLimits({ status: 'allowed_warning', utilization: 0.4, resetsAt: 1893456000 }))
      .toEqual([{ kind:'reported', status:'allowed_warning', utilization:.4, resetsAt:1893456000 }]);
    expect(decodeClaudeLimits({ unifiedWindows:{ seven_day:{ status:'rejected', utilization: 9 } } })[0].utilization).toBeUndefined();
  });
  it('does not let older or replayed runs overwrite a newer sample or another engine', () => {
    const first = { runId:'older', requestAt:'2026-12-01T00:00:01Z', usage: { inputTokens:11, outputTokens:9 } };
    const recent = { runId:'recent', requestAt:'2026-12-01T00:00:02Z', usage: { inputTokens:20, outputTokens:10 } };
    const set = addMeasurement(addMeasurement({},'claude',first),'codex',recent);
    expect(addMeasurement(set,'codex',first)).toBe(set);
    expect(addMeasurement(set,'codex',{ ...recent, usage:{ inputTokens:1000, outputTokens:1 }})).toBe(set);
    expect(set.claude?.runId).toBe('older');
    expect(totalTokens(set.codex?.usage)).toBe(30);
    expect(readUsageSeries({ ...set, copilot: recent })).toEqual(set);
  });
});

describe('usage receipts', () => {
  it('accepts two overlapping requests even when they finish out of order, then rejects a replay of either', async () => {
    const { measuredRequest, readUsageReceipts } = await import('./usage');
    const old = 'office_06ec27df-fd4d-4d19-a2ca-681bd065205c';
    const late = 'office_7aae3b54-bac5-4b00-bfe4-901ce62778fa';
    const seen = measuredRequest(measuredRequest([], late), old);
    expect(readUsageReceipts([...seen, 'invalid'])).toEqual([late, old]);
    expect(measuredRequest(seen, old)).toBe(seen);
  });
});
