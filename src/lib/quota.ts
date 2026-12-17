export interface QuotaWindow {
  usedPercent: number;
  minutes: number;
  resetsAt: number;
}
export interface QuotaPoint {
  observedAt: number;
  windows: QuotaWindow[];
}
export interface UsageDay { date: string; tokens: number }
export interface CodexQuota extends QuotaPoint {
  history: QuotaPoint[];
  daily?: UsageDay[];
}
export const QUOTA_MAX_AGE = 12 * 60;
export const remainingQuota = (usedPercent: number) => 100 - usedPercent;
const record = (val: unknown): Record<string, unknown> => val && typeof val === 'object' ? val as Record<string, unknown> : {};
const count = (val: unknown): number | undefined => typeof val === 'number' && val >= 0 && Number.isSafeInteger(val) ? val : undefined;

function quotaWindow(value: unknown, observedAt: number): QuotaWindow | undefined {
  const row = record(value);
  const usedPercent = count(row.usedPercent), minutes = count(row.minutes), resetsAt = count(row.resetsAt);
  if (usedPercent === undefined || usedPercent > 100 || !minutes || minutes > 44640 ||
      resetsAt === undefined || resetsAt <= observedAt || resetsAt - observedAt > (minutes + 60) * 60) return;
  return { usedPercent, minutes, resetsAt };
}

function quotaPoint(value: unknown, now: number): QuotaPoint | undefined {
  const row = record(value), observedAt = count(row.observedAt);
  if (!observedAt || observedAt > now + 5 || now - observedAt > 7 * 86400 || !Array.isArray(row.windows)) return;
  const windows = row.windows.slice(0, 2).map(l => quotaWindow(l, observedAt)).filter((l): l is QuotaWindow => !!l)
    .sort((a, b) => a.minutes - b.minutes);
  return { observedAt, windows: windows.filter((l,i) => l.minutes !== windows[i-1]?.minutes) };
}

export function readCodexQuota(value: unknown, now = Math.floor(Date.now() / 1000)): CodexQuota | undefined {
  const row = record(value), point = quotaPoint(row, now);
  if (!point) return;
  const history = Array.isArray(row.history) ? row.history.slice(-96).map(p => quotaPoint(p, now))
    .filter((p): p is QuotaPoint => !!p?.windows.length && p.observedAt <= point.observedAt)
    .sort((a,b) => a.observedAt - b.observedAt).filter((p, i, all) => p.observedAt !== all[i-1]?.observedAt) : [];
  const daily = Array.isArray(row.daily) ? row.daily.slice(-14).flatMap(d => {
    const entry = record(d), date = entry.date, tokens = count(entry.tokens);
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || tokens === undefined) return [];
    const day = new Date(date + 'T00:00:00Z');
    return Number.isFinite(+day) && day.toISOString().slice(0,10) === date ? [{ date, tokens }] : [];
  }).sort((a,b) => a.date.localeCompare(b.date)) : undefined;
  return { ...point, history, daily };
}

export function liveQuota(snapshot: QuotaPoint | undefined, now: number) {
  if (!snapshot || snapshot.observedAt > now + 5 || now - snapshot.observedAt >= QUOTA_MAX_AGE) return [];
  return snapshot.windows.filter(l => l.resetsAt > now);
}

export interface QuotaBar extends QuotaWindow {
  observedAt: number;
  reset: boolean;
}
/** Only the same quota window may share a timeline; no gaps or resets invent observations. */
export function quotaTimeline(points: QuotaPoint[], minutes: number): QuotaBar[] {
  const measured = points.flatMap(point => {
    const window = point.windows.find(item => item.minutes === minutes);
    return window ? [{ ...window, observedAt:point.observedAt }] : [];
  }).slice(-18);
  return measured.map((entry,i) => ({ ...entry, reset: i > 0 && measured[i - 1].resetsAt <= entry.observedAt }));
}
export function windowLabel(minutes: number) {
  if (minutes % 1440 === 0) return `${minutes / 1440}일`;
  if (minutes % 60 === 0) return `${minutes / 60}시간`;
  return `${minutes}분`;
}
