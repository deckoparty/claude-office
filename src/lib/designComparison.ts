import type { Activity, OfficeData } from '../types';

const marker = 'toru-design-v1';
const opening = new RegExp('(?:^|\\r?\\n)```' + marker + '(?:[ \\t]*(?:\\r?\\n|$))');
const fenced = /^(\r?\n)?```toru-design-v1[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/;
const prefix = 'output/design-variants/';
const minted = /^(?:office|req)_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const filename = /^[a-z\d][a-z\d_-]{0,69}\.png$/i;
const risky = /(?:^|[-_])(?:auth|credentials?|password|private|secrets?|token)(?=$|[-_])/i;
const digest = /^[a-f0-9]{64}$/;

export interface DesignIdea { label: string; path: string; caption?: string }
export interface VerifiedIdea extends DesignIdea { sha256: string }
export interface DesignComparison {
  title: string;
  options: VerifiedIdea[];
  choice?: { sha256: string; path: string; at: string };
}

/** This is presentation syntax, not a tool, executable directive or authority. */
export function designGuide(request: string, id: string) {
  if (!minted.test(id) || !/(?:시안|대안|디자인|콘셉트|컨셉|팔레트|레이아웃|화면.*비교|\bdesign\b|\bmockups?\b|\bconcepts?\b|\bvariants?\b)/iu.test(request)) return '';
  const dir = prefix + id;
  return `
시각 시안 2~3개를 비교해 달라는 요청에서, 현재 도구로 실제 PNG를 만들 수 있을 때만 사용: 이 방울 작업 폴더의 ${dir}/ 아래에 각각 영문 파일명 .png (8MB 이하)로 저장한다. 외부 링크와 민감 화면은 넣지 않는다. 최종 답 끝에 다음과 같은 형식과 필요한 2~3개 옵션만 연결한다. 실제 PNG를 만들지 못했으면 블록 없이 사실만 답한다. 선택은 기록이며 파일 적용/배포와 무관하다.
\`\`\`${marker}
{"title":"다크모드 배경","options":[{"label":"흑연","path":"${dir}/graphite.png","caption":"따뜻한 먹색"},{"label":"안개","path":"${dir}/mist.png","caption":"옅은 보랏빛"}]}
\`\`\`
`;
}

const plain = (s: unknown, max: number) => typeof s === 'string' && s.trim() === s && s.length > 0 && s.length <= max
  && !/[\p{C}\p{Zl}\p{Zp}<>]/u.test(s);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const keys = (obj: Record<string, unknown>, accepted: string[]) => Object.keys(obj).every(k => accepted.includes(k));

export function safeDesignPath(value: unknown): value is string {
  if (typeof value !== 'string' || !value.startsWith(prefix) || !value.endsWith('.png')) return false;
  const [run, name, ...rest] = value.slice(prefix.length).split('/');
  return minted.test(run) && !!name && !rest.length && filename.test(name) && !risky.test(name.slice(0, -4));
}

function readOffer(value: unknown, verified = false) {
  if (!record(value) || !keys(value, verified ? ['title', 'options', 'choice'] : ['title', 'options'])
    || !plain(value.title, 60) || !Array.isArray(value.options) || value.options.length < 2 || value.options.length > 3) return;
  const options: DesignIdea[] = [];
  for (const option of value.options) {
    if (!record(option) || !keys(option, verified ? ['label', 'caption', 'path', 'sha256'] : ['label', 'caption', 'path'])
      || !plain(option.label, 38) || !safeDesignPath(option.path)
      || option.caption !== undefined && !plain(option.caption, 96)
      || verified && (typeof option.sha256 !== 'string' || !digest.test(option.sha256))) return;
    options.push({ label: option.label as string, path: option.path, ...(option.caption ? { caption: option.caption as string } : {}),
      ...(verified ? { sha256: option.sha256 } : {}) });
  }
  const distinct = (ss: string[]) => new Set(ss.map(s => s.normalize('NFC').toLocaleLowerCase())).size === options.length;
  if (!distinct(options.map(o => o.path)) || !distinct(options.map(o => o.label))) return;
  return { title: value.title as string, options };
}

export function publicDesignText(answer: string) {
  const start = opening.exec(answer);
  return start ? answer.slice(0,start.index).trimEnd() : answer;
}
export function readDesignComparison(value: unknown): DesignComparison | undefined {
  const raw = readOffer(value, true);
  if (!raw) return;
  const options = raw.options as VerifiedIdea[];
  if (new Set(options.map(o => o.sha256)).size !== options.length) return;
  const choice = (value as Record<string, unknown>).choice;
  const selection = record(choice) && keys(choice,['sha256','path','at'])
      && options.some(o => o.sha256 === choice.sha256 && o.path === choice.path)
      && typeof choice.at === 'string' && choice.at.length <= 32 && Number.isFinite(Date.parse(choice.at))
    ? { sha256: choice.sha256 as string, path: choice.path as string, at: choice.at } : undefined;
  return { title: raw.title, options, ...(selection ? { choice: selection } : {}) };
}

export interface DesignReceipt { sha256: string; data?: string }
type Inspect = (project: string, path: string, check: { reported?: string; runFolder?: string; sha256?: string }) => Promise<DesignReceipt>;
export async function finishDesign(answer: string, scope: { project: string; requestId: string; activity: Activity[] } | undefined,
  inspect: Inspect): Promise<{text: string; design?: DesignComparison}> {
  const text = publicDesignText(answer);
  const start = opening.exec(answer);
  if (!scope || !start) return { text };
  const fencedPart = answer.slice(start.index).trim();
  const raw = fencedPart.length < 3800 ? fenced.exec(fencedPart)?.[2] : undefined;
  let offer: ReturnType<typeof readOffer>;
  try { if (raw) offer = readOffer(JSON.parse(raw)); } catch { /* Invalid answer metadata stays inert. */ }
  if (!offer) return { text };
  if (!minted.test(scope.requestId) || !offer.options.every(o => o.path.startsWith(prefix + scope.requestId + '/'))) {
    return { text: [text, '이 요청에서 만든 시안 파일을 모두 확인하지 못했어요.'].filter(Boolean).join('\n\n') };
  }
  const events = scope.activity.filter(a => a.req === scope.requestId && a.kind === 'tool');
  const ready = await Promise.all(offer.options.map(async idea => {
    // Bind every option to an observed write in this exact request. The native
    // bridge then checks the full canonical path and snapshots the bytes' hash.
    const writes = [...new Set(events.filter(a => (a.tool === 'Write' || a.tool === 'Edit') && typeof a.detail === 'string' && a.detail.length <= 1800)
      .flatMap(a => {
        const actual = a.detail!.replaceAll('\\','/');
        return actual === idea.path || actual.endsWith('/' + idea.path) ? [a.detail!] : [];
      }).reverse())].slice(0,3);
    for (const reported of writes) {
      try {
        const receipt = await inspect(scope.project, idea.path, { reported });
        if (receipt && digest.test(receipt.sha256)) return { ...idea, sha256: receipt.sha256 };
      } catch { /* Missing, changed or outside the workspace: not a candidate. */ }
    }
    if (events.some(a => a.tool === 'Bash')) {
      // Binary files created in this uniquely assigned directory can be proven
      // without interpreting commands or widening tool access.
      try {
        const receipt = await inspect(scope.project, idea.path, { runFolder: scope.requestId });
        if (receipt && digest.test(receipt.sha256)) return { ...idea, sha256: receipt.sha256 };
      } catch { /* No attributed, validated output. */ }
    }
    return undefined;
  }));
  const missed = { text: [text, '이 요청에서 만든 시안 파일을 모두 확인하지 못했어요.'].filter(Boolean).join('\n\n') };
  if (ready.some(o => !o)) return missed;
  const options = ready.filter((o): o is VerifiedIdea => !!o);
  if (new Set(options.map(o => o.sha256)).size !== options.length) return missed;
  return { text, design: { title: offer.title, options } };
}

export type DesignTarget = { source: 'main'|'drop'; project: string; id: string };

/** Never follow a stored folder or scope from the agent's body. Main cards are
 * owned by one Office receipt; Drop cards by one message of its open chat. */
export function designRecord(data: OfficeData, ref: DesignTarget) {
  const project = data.projects.find(p => p.id === ref.project);
  if (!project) return;
  const subject = ref.source === 'main'
    ? data.office?.flatMap(t => t.runs).find(r => r.id === ref.id && r.project === project.id && r.state === 'done')
    : project.messages.find(m => m.id === ref.id && m.role === 'assistant');
  const design = readDesignComparison(subject?.design);
  return subject && design ? { project, subject, design } : undefined;
}

export function isDesignPng(result: DesignReceipt | undefined, sha256: string): result is DesignReceipt & {data: string} {
  return result?.sha256 === sha256 && typeof result.data === 'string'
    && result.data.length < 11_200_000 && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(result.data);
}
