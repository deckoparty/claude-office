import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { OfficeRun, OfficeTurn } from '../lib/officeRuns';
import { lastOfficeScope, officePlan, officeStatus } from '../lib/officeRuns';
import type { Project } from '../types';
import { useStore } from '../store';
import { inTauri } from '../lib/bridge';
import { providerName } from '../lib/providers';
import { Answer } from './Answer';
import { Composer, type Attachment } from './Composer';
import { Popover } from './Popover';
import { Progress } from './Progress';
import { ProjectMark } from './OfficeMarks';
import { PersonalAgent } from './PersonalAgent';
import { pulseColors } from '../lib/pulseColor';
import { agentName, type AgentMood } from '../lib/persona';
import { ChevronIcon, CloseIcon, FolderIcon, ListIcon, PlusIcon, RefreshIcon, ScreenIcon, SearchIcon, ShieldIcon, StopIcon } from './Icons';
import './OfficeDesk.css';

const withoutTurns: OfficeTurn[] = [];
const hhmm = (at: string) => new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
const readableTime = (at: string) => {
  const d = new Date(at);
  if (d.toDateString() === new Date().toDateString()) return hhmm(at);
  return d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
};

interface Props { hidden: boolean; overlay: boolean; onLibrary: () => void; onNew: () => void; onPersona: () => void; onEngines: () => void }
interface StageFocus { project: string; task?: string; name: string; returnTo?: HTMLElement }

export function OfficeDesk({ hidden, overlay, onLibrary, onNew, onPersona, onEngines }: Props) {
  const turns = useStore(s => s.data.office ?? withoutTurns);
  const projects = useStore(s => s.data.projects);
  const profile = useStore(s => s.settings.persona);
  const engine = useStore(s => s.settings.officeProvider);
  const installed = useStore(s => engine ? s.agents[engine]?.office_installed : undefined);
  const engineLabel = engine ? providerName(engine) : '실행기 선택';
  const { submitOffice, resumeOffice, stopOffice, retrySave, saveError } = useStore();
  const [text, setText] = useState('');
  const [scope, setScope] = useState<string | null>();
  const [error, setError] = useState('');
  const [scopeMenu, setScopeMenu] = useState<HTMLButtonElement | null>(null);
  const [scopeFilter, setScopeFilter] = useState('');
  const [sending, setSending] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<StageFocus>();
  const [expanded, setExpanded] = useState(false);
  const [userFollowing, setUserFollowing] = useState(true);
  const field = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stageClose = useRef<HTMLButtonElement>(null);
  const moving = useRef(false);
  const current = stage && projects.find(p => p.id === stage.project);
  const movingStage = !!stage && !!current;
  const empty = !turns.length && !movingStage;
  const busy = turns.some(t => t.runs.some(r => r.state === 'running'));
  const hasAttention = turns.some(t => t.runs.some(r => r.state === 'review' || r.state === 'interrupted' || r.state === 'error'));
  const mood: AgentMood = busy ? 'working' : hasAttention ? 'attention' : 'rest';
  const displayName = agentName(profile);
  const previous = lastOfficeScope(turns);
  const matched = useMemo(() => text.trim() ? officePlan(text, projects, scope, previous) : undefined, [projects, text, scope, previous]);
  const resolved = Array.from(new Set(matched?.items.map(i => i.project).filter(Boolean)));
  const chosen = scope === null ? '새 프로젝트' : projects.find(p => p.id === scope)?.name;
  const recent = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const narrow = useRef(false);
  const [small, setSmall] = useState(() => matchMedia('(max-width: 855px)').matches);
  useEffect(() => {
    const media = matchMedia('(max-width: 855px)');
    const update = () => { narrow.current = media.matches; setSmall(media.matches); };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (hidden) {
      setScopeMenu(null);
      setStage(undefined);
      setExpanded(false);
    }
  }, [hidden]);
  useEffect(() => {
    if (hidden || !matchMedia('(pointer: fine)').matches) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body && !document.querySelector('.shell-modal')) field.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [hidden]);

  useLayoutEffect(() => {
    if (!userFollowing || !scroll.current || !content.current || hidden || (movingStage && (small || expanded))) return;
    const el = scroll.current;
    const follow = () => el.scrollTo({ top: el.scrollHeight });
    follow();
    const ro = new ResizeObserver(follow);
    ro.observe(content.current);
    return () => ro.disconnect();
  }, [hidden, userFollowing, empty, movingStage, expanded, small]);

  const closeStage = () => {
    const old = stage?.returnTo;
    setStage(undefined); setExpanded(false);
    requestAnimationFrame(() => (old?.isConnected ? old : field.current)?.focus());
  };
  useEffect(() => {
    if (!movingStage) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && e.keyCode !== 229 && !overlay
        && document.activeElement?.closest('.office-preview') && !document.querySelector('.popover, .overlay')) {
        e.preventDefault(); closeStage();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [stage, overlay, movingStage]);

  const openStage = (r: OfficeRun, source: HTMLElement) => {
    if (!projects.some(p => p.id === r.project)) return;
    setStage({ task: r.id, project: r.project, name: r.title, returnTo: source });
    if (narrow.current || expanded) requestAnimationFrame(() => stageClose.current?.focus());
  };

  const add = (added: File[]) => {
    if (sending) return;
    const good = added.filter(f => f.size <= 25 * 1024 * 1024);
    setFiles(prev => [...prev, ...good.map(file => ({ file, id: crypto.randomUUID() }))].slice(0, 10));
    if (good.length !== added.length) setError('25MB가 넘는 파일은 첨부하지 않았어요.');
    else if (files.length + added.length > 10) setError('한 요청에 파일 10개까지 첨부할 수 있어요.');
  };

  const submit = async () => {
    if (!text.trim()) { setError('파일과 함께 맡길 일을 적어 주세요.'); return; }
    if (moving.current) return;
    moving.current = true;
    setSending(true); setError('');
    try {
      await submitOffice(text, scope, files.map(f => f.file));
      setText(''); setFiles([]); setScope(undefined); setUserFollowing(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { moving.current = false; setSending(false); }
  };

  const pick = (id?: string | null) => { setScope(id); setScopeMenu(null); setError(''); field.current?.focus(); };
  const prepareReview = (r: OfficeRun) => {
    setScope(r.project);
    setText('현재 작업 폴더에서 변경한 파일을 검토하고, 확인한 내용과 남은 확인을 정리해 줘.');
    setError('');
    field.current?.focus();
  };
  const chatHidden = movingStage && (small || expanded);
  const canPreview = (r: OfficeRun) => projects.some(p => p.id === r.project);
  const stagedRun = stage?.task ? turns.flatMap(t => t.runs).find(r => r.id === stage.task) : undefined;
  const draft = <div className={'office-compose' + (dragging ? ' dropping' : '') + (empty ? ' hero-compose' : '')}
    onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } }}
    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
    onDrop={e => { e.preventDefault(); setDragging(false); add([...e.dataTransfer.files]); }}>
    {saveError && <div className="office-notice" role="alert"><span>기록을 저장하지 못했어요.</span><button onClick={() => void retrySave()}>저장 다시 시도</button></div>}
    {error && <div className="office-notice" role="alert"><span>{error}</span>
      <button type="button" className="iconbtn" aria-label="알림 닫기" onClick={() => setError('')}><CloseIcon /></button></div>}
    <Composer fieldRef={field} value={text} onChange={s => { setText(s); if (error) setError(''); }} provider={engineLabel}
      providerControl={<button className="office-engine-control" type="button"
        aria-label={engine ? `실행기 설정 · ${engineLabel}` : '실행기 선택'} title={!inTauri ? '이 화면은 브라우저 미리보기예요' : undefined}
        onClick={onEngines}>{engineLabel}{engine && inTauri && installed === false && <span className="office-engine-missing">설치 필요</span>}<ChevronIcon /></button>}
      active={false} sending={sending} pendingWork={busy} pulseTone={pulseColors(profile)} attachments={files} onFiles={add} onRemove={id => setFiles(prev => prev.filter(f => f.id !== id))}
      onSend={() => void submit()} onStop={() => {}} placeholder={empty ? '어떤 작업을 맡길까요? 여러 프로젝트를 한 번에 적어도 돼요.' : '새 일을 맡기거나, 진행 중인 작업에 대해 물어보세요'}
      scopeControl={<button type="button" className="office-scope" aria-label={chosen ? `대상 프로젝트: ${chosen}` : '대상 프로젝트 선택'}
        aria-expanded={!!scopeMenu} disabled={sending} onClick={e => { setScopeFilter(''); setScopeMenu(scopeMenu ? null : e.currentTarget); }}>
        <span>@</span>{chosen || '프로젝트'}<ChevronIcon />
      </button>} />
    {!!resolved.length && !chosen && <div className="office-resolved" aria-label="감지된 프로젝트">
      {resolved.map(id => {
        const name = projects.find(p => p.id === id)?.name ?? '';
        return <span key={id}><ProjectMark name={name} />{name}</span>;
      })}
    </div>}
  </div>;

  return <main hidden={hidden} className={'office-desk' + (movingStage ? ' with-stage' : '') + (chatHidden ? ' stage-full' : '')} aria-label="메인 대화">
    {movingStage && current && <section className="office-preview" aria-label={`${current.name} 작업 화면`}>
      <header className="office-preview-title"><ProjectMark name={current.name} /><b>{current.name}</b>
        {!small && <button type="button" className="iconbtn" onClick={() => setExpanded(v => !v)} aria-label={expanded ? '대화 함께 보기' : '작업 화면 크게 보기'} aria-pressed={expanded}><ScreenIcon /></button>}
        <button ref={stageClose} type="button" className="iconbtn" aria-label="작업 화면 닫기" title="작업 화면 닫기" onClick={closeStage}><CloseIcon /></button>
      </header>
      <Progress project={current} hidden={hidden || overlay || !!scopeMenu} requestId={stagedRun?.execution} officeScope />
    </section>}
    <section hidden={chatHidden} className={`chat office-thread${empty ? ' fresh' : ''}`} aria-label="메인 대화와 작업">
      {empty ? <div className="office-start">
        <button type="button" className="office-persona-hero" onClick={onPersona} aria-label="내 에이전트 꾸미기" title="내 에이전트 꾸미기">
          <PersonalAgent profile={profile} mood={mood} reactive />
          <span>{displayName}</span>
        </button>
        <h1>무엇을 맡길까요?</h1>
        {draft}
        {recent.length > 0 && <section className="office-recent" aria-label="최근 작업">
          <header><b>최근 작업</b><button type="button" onClick={onLibrary}>전체 기록 <ChevronIcon /></button></header>
          {recent.map(p => <button type="button" className="office-recent-row" key={p.id} onClick={() => useStore.getState().openSession(p.id)}>
            <ProjectMark name={p.name} /><span>{p.name}</span>
            {(p.messages.findLast(m => m.role === 'user')?.text || p.activity.at(-1)?.label) && <small>{(p.messages.findLast(m => m.role === 'user')?.text || p.activity.at(-1)?.label || '').replace(/^요청: /, '')}</small>}
            <time dateTime={p.updatedAt}>{readableTime(p.updatedAt)}</time><ChevronIcon />
          </button>)}
        </section>}
      </div> : <>
        <header className="office-thread-title">
          <button type="button" className="office-persona-compact" aria-label="내 에이전트 꾸미기" title="내 에이전트 꾸미기" onClick={onPersona}>
            <PersonalAgent profile={profile} mood={mood} size="inline" reactive />
            <span><b>{displayName}</b><small>{mood === 'working' ? '작업 중' : mood === 'attention' ? '확인할 일 있음' : '메인 대화'}</small></span>
          </button>
        </header>
        <div ref={scroll} className="office-scroll" onScroll={e => {
          const el = e.currentTarget;
          if (el.clientHeight) setUserFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < 42);
        }}>
          <div ref={content} className="office-messages" role="log" aria-label="대화 기록" aria-live="polite" aria-relevant="additions">
            {turns.map(turn => <article key={turn.id} className="office-turn">
              <div className="office-user"><TurnText turn={turn} /></div>
              <div className="office-speaker"><strong>{displayName}</strong><time dateTime={turn.at}>{hhmm(turn.at)}</time></div>
              {turn.summary && <p className="office-summary">{turn.summary}</p>}
              <ul className="office-tasks">{turn.runs.map(r => <OfficeTask key={r.id} run={r}
                picked={stage?.task === r.id} canPreview={canPreview(r)} onPreview={openStage}
                onStop={stopOffice} onResume={resumeOffice} onPrepare={prepareReview} latest={turn.id === turns.at(-1)?.id} />)}</ul>
            </article>)}
            {!turns.length && <p className="office-detached-empty">현재 작업 화면을 보면서 새 일을 맡길 수 있어요.</p>}
          </div>
        </div>
        {!userFollowing && <button type="button" className="office-jump" onClick={() => {
          if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; setUserFollowing(true);
        }}>최신 대화로 <ChevronIcon /></button>}
        {draft}
      </>}
    </section>
    {scopeMenu && !hidden && !chatHidden && <Popover anchor={scopeMenu} onClose={() => setScopeMenu(null)} minWidth={246} focusWithin>
      <div className="office-project-picker">
        <label><SearchIcon /><input type="search" aria-label="프로젝트 찾기" value={scopeFilter} onChange={e => setScopeFilter(e.target.value)}
          placeholder="프로젝트 찾기" /></label>
        {!scopeFilter && <button onClick={() => pick(undefined)} aria-current={scope === undefined}>입력에서 찾기</button>}
        {projects.filter(p => p.name.toLocaleLowerCase().includes(scopeFilter.trim().toLocaleLowerCase())).map(p =>
          <button type="button" key={p.id} aria-current={scope === p.id} onClick={() => pick(p.id)}><ProjectMark name={p.name} />{p.name}</button>)}
        {!scopeFilter && <><button type="button" onClick={() => pick(null)} aria-current={scope === null}><PlusIcon />새 프로젝트로 작업</button>
          <button type="button" onClick={() => { setScopeMenu(null); onNew(); }}><FolderIcon />기존 폴더 연결</button></>}
        {!!scopeFilter && !projects.some(p => p.name.toLocaleLowerCase().includes(scopeFilter.trim().toLocaleLowerCase())) && <p>이 이름의 프로젝트가 없어요.</p>}
      </div>
    </Popover>}
  </main>;
}

function TurnText({ turn }: { turn: OfficeTurn }) {
  const titles = [...new Set(turn.runs.map(r => r.title))].sort((a, b) => b.length - a.length);
  const matches = titles.filter(n => n.length > 0);
  if (!matches.length) return turn.text;
  const rx = new RegExp('(@?(?:' + matches.map(n => n.replace(/[|\\{}()[\]^$+*?.-]/g, '\\$&')).join('|') + '))', 'gu');
  return turn.text.split(rx).map((part, i) => {
    const name = part.replace(/^@/, '');
    return matches.includes(name)
      ? <span className="office-mention" key={i}><ProjectMark name={name} />{name}</span>
      : part;
  });
}

interface TaskProps {
  run: OfficeRun; canPreview: boolean; picked: boolean; latest: boolean;
  onPreview: (r: OfficeRun, source: HTMLElement) => void;
  onStop: (id: string) => void;
  onResume: (id: string) => Promise<void>;
  onPrepare: (r: OfficeRun) => void;
}
function OfficeTask({ run, picked, canPreview, onPreview, onStop, onResume, onPrepare, latest }: TaskProps) {
  const [detail, setDetail] = useState<boolean | undefined>();
  const details = detail ?? (latest && (run.state === 'review' || run.state === 'error' || run.state === 'interrupted'));
  const state = run.note === '중지 중…' ? run.note : officeStatus[run.state];
  const pending = run.state === 'queued' || run.state === 'running';
  const canResume = !run.reviewOnly && canPreview && ['interrupted', 'error', 'stopped'].includes(run.state);
  const request = run.request.replace(/\s+/g, ' ').trim();
  const leadingName = request.replace(/^@/, '');
  const shortRequest = leadingName.startsWith(run.title) ? leadingName.slice(run.title.length)
    .replace(/^(?:(?:에서|에게|으로|는|은|을|를|가|이|의)\s+|\s+)/u, '') || request : request;
  const logLabel = '작업 상세: ' + run.title;
  return <li className="office-task" data-state={run.state}>
    <div className="office-task-row" data-picked={picked || undefined}>
      <button type="button" className="office-task-title" aria-label={logLabel} aria-expanded={details} onClick={() => setDetail(!details)}>
        <ProjectMark name={run.title} /><b>{run.title}</b><span title={shortRequest}>{shortRequest}</span>
        <span className="office-task-state">{run.state === 'running' && <i />}{state}</span><ChevronIcon />
      </button>
      {run.execution && canPreview && run.state !== 'review' && <button type="button" className="iconbtn office-see-stage" aria-label={`${run.title} 작업 화면 보기`}
        aria-pressed={picked} title="작업 화면 보기" onClick={e => onPreview(run, e.currentTarget)}><ScreenIcon /></button>}
      {pending && <button type="button" disabled={run.note === '중지 중…'} className="iconbtn" aria-label={`${run.title} 작업 중지`}
        title="이 작업만 중지" onClick={() => onStop(run.id)}><StopIcon /></button>}
    </div>
    {details && <div className="office-task-detail">
      {run.state === 'review' ? <div className="office-review">
        <b><ShieldIcon />외부 작업은 실행하지 않았어요</b>
        <p>{shortRequest}</p>
        <div className="office-detail-actions"><button onClick={() => setDetail(false)}>보류</button>
          <button onClick={() => onStop(run.id)}>요청 취소</button>
          {canPreview && <button className="office-primary" onClick={() => onPrepare(run)}>로컬 점검 요청 작성</button>}</div>
      </div> : <>
        {detail === true && <><p className="office-run-original">{run.request}</p>{run.provider && <span className="office-used-engine">{providerName(run.provider)}</span>}</>}
        {!!run.note && <p className="office-run-note" role={run.state === 'error' ? 'alert' : undefined}>{run.note}</p>}
        {run.answer && (detail === true || run.state === 'done') && <Answer text={run.answer} openInOffice={false} />}
        {run.answer && detail !== true && run.state !== 'done' && <button className="office-partial" onClick={() => setDetail(true)}>저장된 답변 보기</button>}
        {(canResume || details && !!run.execution && canPreview) && <div className="office-detail-actions">
          {details && run.execution && canPreview && <button onClick={e => onPreview(run, e.currentTarget)}><ListIcon />작업 화면과 기록</button>}
          {canResume && <button className="office-primary" type="button" onClick={() => void onResume(run.id)}><RefreshIcon />
            {run.state === 'interrupted' || run.state === 'stopped' ? '작업 이어가기' : '다시 시도'}</button>}
        </div>}
      </>}
    </div>}
  </li>;
}
