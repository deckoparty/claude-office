import type { Project } from '../types';
import type { SpaceIdentity } from './spaceIdentity';
import type { DesignComparison } from './designComparison';
import { allowsDirect, type Provider } from './providers';

export type OfficeState = 'queued' | 'running' | 'done' | 'error' | 'stopped' | 'interrupted' | 'review';
export interface OfficeRun {
  id: string;
  project: string | null; // A real stored space ID, or no space.
  title: string;
  /** A reply keeps the Space stamp even if its source record is removed. */
  identity?: SpaceIdentity;
  request: string;
  provider: Provider | null; // Review-only turns can exist without an engine.
  state: OfficeState;
  at: string;
  execution?: string;
  session?: string;
  cursor?: number;
  answer?: string;
  design?: DesignComparison;
  note?: string;
  retry?: boolean;
  reviewOnly?: boolean;
  files?: { name: string; path: string }[];
}
export interface OfficeTurn {
  id: string;
  text: string;
  at: string;
  runs: OfficeRun[];
  /** A status question is answered from local records, without invoking a worker. */
  summary?: string;
}
export const GENERAL_SCOPE = '@general' as const;
export interface OfficePlanItem {
  project?: string;
  /** No ID is never inferred as a new space. Creation is explicit. */
  mode: 'space' | 'create' | 'conversation';
  request: string;
  review: boolean;
}
export interface OfficePlan {
  items: OfficePlanItem[];
  /** No execution before the person resolves conflicting scopes. */
  issue?: 'ambiguous' | 'project-needed' | 'too-many';
}

export const officeStatus: Record<OfficeState, string> = {
  queued: '대기 중', running: '진행 중', done: '완료', error: '실행 실패',
  stopped: '중지됨', interrupted: '복구 대기', review: '실행 전 검토',
};
export const MAX_OFFICE_PARALLEL = 2;
const EXTERNAL = /배포|공개|판매\s*(?:시작|활성)|운영\s*(?:반영|적용|서버)|릴리[스즈]|발행|삭제|게시|업로드|발송|결제\s*(?:활성|실행|진행)|구매|승인|\b(?:push|deploy|publish|upload|production|purchase|release|delete)\b/iu;

/** This is for presentation only. A miss never grants the worker more tools. */
export const needsReview = (text: string) => EXTERNAL.test(text);
const normalized = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
const rxEscape = (s: string) => s.replace(/[|\\{}()[\]^$+*?.-]/g, '\\$&');

/**
 * Resolve explicit @ names and plain, whole project names with common Korean particles.
 * Resolve against local IDs only, never provider output or a path supplied in chat.
 * Mark quoted names as ambiguous when the whole prompt needs multiple scopes.
 */
export function officePlan(text: string, projects: Project[], selection?: string | null, previous?: string): OfficePlan {
  const input = text.trim().normalize('NFC');
  const fail = (issue: OfficePlan['issue']): OfficePlan => ({ items: [], issue });
  const item = (mode: OfficePlanItem['mode'], project?: string): OfficePlan => ({
    items: [{ mode, project, request: input, review: mode !== 'conversation' && needsReview(input) }],
  });
  if (selection === GENERAL_SCOPE) return item('conversation');
  if (selection === null) return item('create');
  if (selection) return projects.some(p => p.id === selection)
    ? item('space', selection)
    : fail('project-needed');
  const aliases = projects.map(p => ({ project: p.id, name: normalized(p.name) })).filter(p => !!p.name)
    .sort((a, b) => b.name.length - a.name.length);
  const atSplitter = /(?<=\S)[\t ]+(?=@)/u;
  const clauses = input.split(/\n+|;\s*|,\s+|(?<=[.?!])\s+|(?<=하고)\s+|(?<=고)\s+그리고\s+/u)
    .flatMap(t => t.split(atSplitter)).map(t => t.trim()).filter(Boolean);
  const items: OfficePlanItem[] = [];
  const currentProjects = new Set<string>();
  let current: string | undefined;
  let preamble: string[] = [];
  for (const clause of clauses) {
    const label = normalized(clause);
    const mentions: { start: number; end: number; project: string }[] = [];
    for (const alias of aliases) {
      const token = rxEscape(alias.name);
      const rx = new RegExp(
        '(?<![\\p{L}\\p{N}_/@])@?' + token +
        '(?=$|[^\\p{L}\\p{N}_]|(?:에서|에게|으로|부터|까지|이랑|하고|이랑|이|가|은|는|을|를|과|와|도|의|로|에)(?:$|[^\\p{L}\\p{N}_]))', 'gu');
      for (const m of label.matchAll(rx)) {
        const start = m.index!, end = start + m[0].length;
        if (!mentions.some(x => x.start === start && x.end > end))
          mentions.push({ start, end, project: alias.project });
      }
    }
    const ids = [...new Set(mentions.map(m => m.project))];
    const contextual = mentions.filter(m => m.start === 0 || label[m.start] === '@');
    if (contextual.length && ids.length > 1) return fail('ambiguous');
    if (!contextual.length && /^@\S/u.test(label)) return fail('project-needed');
    if (contextual[0]) current = contextual[0].project;
    if (!current) { preamble.push(clause); continue; }
    if (preamble.length && currentProjects.size) return fail('ambiguous');
    currentProjects.add(current);
    const item = items.find(i => i.project === current);
    const wholeClause = [...preamble, clause].join('\n');
    preamble = [];
    if (item) {
      item.request += '\n' + wholeClause;
      item.review ||= needsReview(wholeClause);
    } else items.push({ mode: 'space', project: current, request: wholeClause, review: needsReview(wholeClause) });
  }
  if (!items.length) {
    const linked = previous && /^(?:아까|방금|이어서|그거|그것|그 작업|계속|한 번 더)(?:$|[^\p{L}\p{N}])/u.test(input)
      ? projects.find(p => p.id === previous) : undefined;
    return linked ? item('space', linked.id) : item('conversation');
  }
  if (items.length > 6) return fail('too-many');
  return { items };
}

export function lastOfficeScope(turns: OfficeTurn[] = []): string | undefined {
  const latest = turns.findLast(t => !!t.runs.length);
  const ids = new Set(latest?.runs.map(r => r.project));
  return ids.size === 1 ? ([...ids][0] ?? undefined) : undefined;
}

export function asksForOfficeStatus(text: string) {
  return /^(?:(?:지금|현재)\s*)?(?:뭐\s*하고\s*있어|뭐해|어떻게\s*되고\s*있어|진행\s*(?:상황|상태)|작업\s*(?:현황|상태)|남은\s*(?:일|작업))(?:\s*(?:알려\s*줘|보여\s*줘|어때))?[?!.\s]*$/iu.test(text.trim());
}

export function summarizeOffice(turns: OfficeTurn[] = []) {
  const byProject = new Map<string, OfficeRun>();
  for (const turn of turns) for (const run of turn.runs) if (run.project !== null) byProject.set(run.project, run);
  if (!byProject.size) return '아직 맡은 작업이 없어요.';
  const latest = [...byProject.values()].slice(-12);
  return latest.map(r => r.title + ' · ' + officeStatus[r.state]).join('\n');
}

export function canReadOffice(value: unknown): value is OfficeTurn[] {
  if (!Array.isArray(value)) return false;
  const str = (s: unknown) => typeof s === 'string';
  const optional = (s: unknown) => s === undefined || str(s);
  const turns = new Set<string>(), runs = new Set<string>(), executions = new Set<string>();
  const unique = (xs: Set<string>, id: string) => !xs.has(id) && !!xs.add(id);
  return value.every(t => t && str(t.id) && unique(turns, t.id) && str(t.text) && str(t.at)
    && optional(t.summary) && Array.isArray(t.runs)
    && (t.runs.length > 0 || typeof t.summary === 'string' && t.summary.trim().length > 0) && t.runs.every((r: OfficeRun) => r && str(r.id)
    && unique(runs, r.id) && (r.project === null || str(r.project) && !!r.project) && str(r.title) && str(r.request) && str(r.at)
    && (r.project !== null || !r.files?.length)
    && Object.hasOwn(officeStatus, r.state) && (allowsDirect(r.provider) || (r.provider === null && r.reviewOnly === true
      && (r.state === 'review' || r.state === 'stopped') && !r.execution && !r.session))
    && optional(r.answer) && optional(r.note) && optional(r.session) && optional(r.execution)
    && (r.cursor === undefined || (Number.isSafeInteger(r.cursor) && r.cursor >= 0))
    && (r.retry === undefined || typeof r.retry === 'boolean')
    && (r.reviewOnly === undefined || typeof r.reviewOnly === 'boolean')
    && (r.files === undefined || Array.isArray(r.files) && r.files.every(f => f && str(f.name) && str(f.path)
      && /^attachments\/[^/\\]+$/.test(f.path) && !['.','..'].includes(f.path.slice('attachments/'.length))))
    && (!r.execution || /^office_[a-f0-9-]{36}$/.test(r.execution) && unique(executions, r.execution))
    && (r.state !== 'running' || !!r.execution)));
}

/** Interruption is not failure, and neither authorizes a fresh run. */
export function recoverOffice(office: OfficeTurn[], alive: ReadonlySet<string>): OfficeTurn[] {
  return office.map(t => ({ ...t, runs: t.runs.map(r => {
    if (!['queued', 'running'].includes(r.state) || (r.execution && alive.has(r.execution))) return r;
    return { ...r, state: 'interrupted', note: r.state === 'queued'
      ? '앱이 닫히기 전 시작하지 않았어요.' : '실행이 끊겼어요. 저장된 대화와 작업 파일은 남아 있어요.' };
  }) }));
}

/** Conservative JS check for a single scheduler. Native execution also locks the canonical path. */
export function rootsOverlap(a: string, b: string) {
  const clean = (s: string) => s.replaceAll('\\','/').replace(/\/+$/, '').normalize('NFC').toLocaleLowerCase();
  const x = clean(a), y = clean(b);
  return x === y || x.startsWith(y + '/') || y.startsWith(x + '/');
}
