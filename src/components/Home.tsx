import { SettingTick } from './SettingControls';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { useStore } from '../store';
import { CloseIcon, FolderIcon, IconButton, PlusIcon, SearchIcon, SpaceListIcon, TrashIcon } from './Icons';
import { ProjectMark } from './ProjectMark';
import { Popover } from './Popover';
import { Select } from './Select';
import type { Ask } from './Confirm';
import type { Project, Section } from '../types';
import './sessionHome.css';

export function sessionsInScope(projects: Project[], query: string, section: string) {
  const term = query.normalize().trim().toLocaleLowerCase();
  return projects.filter(p => (!section || p.sectionId === section) && p.name.normalize().toLocaleLowerCase().includes(term))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export function chooseScope(ids: string[], visible: Project[]) {
  const picked = new Set(ids);
  const all = visible.every(p => picked.has(p.id));
  visible.forEach(p => all ? picked.delete(p.id) : picked.add(p.id));
  return [...picked];
}

function Stamp({ project }: { project: Project }) {
  const date = new Date(project.updatedAt);
  if (!Number.isFinite(date.getTime())) return null;
  const now = new Date();
  const today = date.toDateString() === now.toDateString();
  const stamp = today ? date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    : date.toLocaleDateString('ko-KR', { year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined, month: 'short', day: 'numeric' });
  return <time dateTime={project.updatedAt} title={date.toLocaleString('ko-KR')}>{stamp}</time>;
}

function GroupMenu({ name, onRename, onDelete, sections, move }: {
  name: string; onRename: () => void; onDelete: () => void; sections?: Section[]; move?: (id: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const close = () => { setAnchor(null); anchor?.focus(); };
  const action = (label: ReactNode, fn: () => void, className?: string) =>
    <button type="button" className={className} onClick={() => { close(); fn(); }}>{label}</button>;
  return <>
    <button type="button" className="iconbtn" aria-label={name + ' 관리'} title="관리" aria-expanded={!!anchor}
      onClick={e => setAnchor(anchor ? null : e.currentTarget)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
        <circle cx="3.5" cy="9" r="1.25" /><circle cx="9" cy="9" r="1.25" /><circle cx="14.5" cy="9" r="1.25" />
      </svg>
    </button>
    {anchor && <Popover anchor={anchor} onClose={close} align="right">
      <div className="desk-menu" onBlur={e => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== anchor) setAnchor(null);
      }}>
        {action('이름 바꾸기', onRename)}
        {move && !!sections?.length && <div><small>섹션으로 이동</small>
          {sections.map(s => <button type="button" key={s.id} onClick={() => { close(); move(s.id); }}><FolderIcon />{s.name}</button>)}
        </div>}
        {action(<><TrashIcon />삭제</>, onDelete, 'danger')}
      </div>
    </Popover>}
  </>;
}

function NameField({ name, submit, cancel }: { name: string; submit: (value: string) => void; cancel: () => void }) {
  return <form className="desk-name" onSubmit={e => {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('name') ?? '').trim();
    if (value) submit(value);
  }} onKeyDown={e => { if (!e.nativeEvent.isComposing && e.key === 'Escape') cancel(); }}>
    <input defaultValue={name} name="name" required pattern=".*\S.*" aria-label={name ? '이름 바꾸기' : '새 섹션 이름'}
      placeholder="섹션 이름" autoFocus onFocus={e => e.target.select()} />
    <button type="submit">{name ? '저장' : '추가'}</button>
    <IconButton label="취소" onClick={cancel}><CloseIcon /></IconButton>
  </form>;
}

interface Props {
  hidden?: boolean;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  searchRef?: RefObject<HTMLInputElement | null>;
  onNew: (sectionId: string) => void;
  onAsk: (a: Ask) => void;
}

export function Home({ hidden, headingRef, searchRef, onNew, onAsk }: Props) {
  const { data, running, openSession, startWork, addSection, renameSection, deleteSection, moveSession, renameSession, deleteSession } = useStore();
  const [picked, setPicked] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [editing, edit] = useState<string | null>(null);
  const [scope, setScope] = useState('');
  const [query, setQuery] = useState('');
  const [manage, setManage] = useState(false);
  useEffect(() => { if (hidden) { setManage(false); edit(null); } }, [hidden]);
  const group = data.sections.find(s => s.id === scope);
  const available = new Set(data.projects.map(p => p.id));
  const ids = picked.filter(id => available.has(id));
  const chosenIds = new Set(ids);
  const counts = new Map<string, number>();
  for (const p of data.projects) counts.set(p.sectionId, (counts.get(p.sectionId) || 0) + 1);
  const size = (id: string) => id ? counts.get(id) || 0 : data.projects.length;
  const current = sessionsInScope(data.projects, query, scope);
  const n = current.filter(p => chosenIds.has(p.id)).length;
  const select = (id: string) => { setScope(id); setQuery(''); edit(null); };
  const groups = [{ id: '', name: '모든 스페이스' }, ...data.sections];
  const section = group?.id ?? data.sections[0]?.id ?? '';
  const toggleSelection = () => { setSelecting(!selecting); setPicked([]); };

  const empty = !data.projects.length;
  const welcome = empty && !manage;
  const removeSession = (p: Project) => onAsk({
    message: (running.includes(p.id) ? '진행 중인 작업이 중지됩니다. ' : '') + '‘' + p.name + '’ 스페이스와 대화 기록을 삭제할까요? 폴더와 파일은 남습니다.',
    yes: '삭제', onYes: () => { deleteSession(p.id); setPicked(ids.filter(id => id !== p.id)); },
  });
  const removeGroup = (g: Section, list: Project[]) => onAsk({
    message: (list.some(p => running.includes(p.id)) ? '진행 중인 작업이 중지됩니다. ' : '') +
      '‘' + g.name + '’ 섹션' + (list.length ? '과 스페이스 ' + list.length + '개의 대화 기록' : '') + '을 삭제할까요? 폴더와 파일은 남습니다.',
    yes: '삭제', onYes: () => { deleteSection(g.id); if (scope === g.id) select(''); },
  });
  return (
    <main className="office-home" hidden={hidden} aria-labelledby="spaces-heading" id="space-library">
      {welcome ? <div className="home-board desk-zero">
        <header className="desk-head">
          <h1 ref={headingRef} tabIndex={-1} id="spaces-heading">스페이스 목록</h1>
          {!!data.sections.length && <button className="desk-quiet" onClick={() => setManage(true)}>섹션 관리</button>}
        </header>
        <section className="desk-blank" aria-labelledby="space-empty-heading">
          <span className="desk-empty-mark"><SpaceListIcon /></span>
          <h2 id="space-empty-heading">아직 스페이스가 없어요</h2>
          <p>작업별로 대화와 파일을 한곳에 모아두세요.</p>
          <button type="button" className="primary" onClick={() => onNew(section)}><PlusIcon />새 스페이스</button>
        </section>
      </div> : <div className={manage ? 'home-board manage-only' : 'home-board'}>
        <header className="desk-head">
          <h1 ref={headingRef} tabIndex={-1} id="spaces-heading">{manage ? '섹션 관리' : '스페이스 목록'}</h1>
          {manage ? <button className="desk-quiet" onClick={() => { edit(null); setManage(false); }}>목록으로</button>
            : <button className="primary" onClick={() => onNew(section)}><PlusIcon />새 스페이스</button>}
        </header>
        {!manage && <div className="desk-scope">
          <Select value={scope} options={groups.map(g => ({ value: g.id, label: g.name + ' (' + size(g.id) + ')' }))}
            label="표시할 섹션" onChange={select} />
          <button onClick={() => { edit(null); setManage(true); }}>섹션 관리</button>
        </div>}
        <nav className="desk-groups" aria-label="섹션">
          {(manage ? data.sections : groups).map(g => {
            return <div key={g.id} className="desk-group" data-current={g.id === scope || undefined}>
              {editing === g.id ? <NameField name={g.name} submit={v => { renameSection(g.id, v); edit(null); }} cancel={() => edit(null)} />
                : <>
                  <button className="desk-choose" aria-pressed={scope === g.id} onClick={() => { select(g.id); setManage(false); }}>
                    {g.id && <FolderIcon />}<span>{g.name}</span><small>{size(g.id)}</small>
                  </button>
                  {g.id && <GroupMenu name={g.name} onRename={() => edit(g.id)} onDelete={() => removeGroup(g, data.projects.filter(p => p.sectionId === g.id))} />}
                </>}
            </div>;
          })}
          {editing === 'add' ? <NameField name="" submit={v => { select(addSection(v)); setManage(false); }} cancel={() => edit(null)} />
            : <button className="desk-add" onClick={() => edit('add')}><PlusIcon />섹션 추가</button>}
        </nav>
        {!manage && <section className="desk-main" aria-label="스페이스 목록">
            <div className="desk-tools">
              <div className="desk-filter">
                <label>
                  <SearchIcon />
                  <input ref={searchRef} type="search" aria-label="스페이스 검색" aria-keyshortcuts="Meta+k Control+k"
                    placeholder="스페이스 검색" value={query} onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => { if (!e.nativeEvent.isComposing && e.key === 'Escape') setQuery(''); }} />
                </label>
                {query && <IconButton label="검색 지우기" onClick={() => { setQuery(''); searchRef?.current?.focus(); }}><CloseIcon /></IconButton>}
              </div>
              {current.length > 0 || selecting ? <button type="button" className="desk-quiet" aria-pressed={selecting}
                onClick={toggleSelection}>{selecting ? '선택 끝내기' : '선택'}</button> : null}
            </div>
            {selecting && <div className="desk-selection">
              <label className="desk-check"><input className="setting-native-input" type="checkbox" aria-label="표시된 스페이스 모두 선택" disabled={!current.length}
                checked={!!current.length && n === current.length} ref={el => { if (el) el.indeterminate = n > 0 && n < current.length; }}
                onChange={() => setPicked(chooseScope(ids, current))} /><span aria-hidden="true"><SettingTick /></span></label>
              <small role="status">{ids.length ? '선택 ' + ids.length + '개' : '모두 선택'}</small>
              {ids.length > 0 && <>
                <button className="desk-clear" onClick={() => setPicked([])}>해제</button>
                <button className="desk-open" onClick={() => { startWork(ids); toggleSelection(); }}>선택한 스페이스 열기</button>
              </>}
            </div>}
            <ul className="desk-list">
              {current.map(p => {
                const active = running.includes(p.id), pending = !!p.ask?.length;
                const state = pending ? '입력 필요' : active ? '작업 중' : p.activity.at(-1)?.kind === 'error' ? '중단됨' : '';
                const chosen = selecting && chosenIds.has(p.id);
                return <li key={p.id} data-picked={chosen || undefined}>
                  {selecting && <label className="desk-check"><input className="setting-native-input" type="checkbox" aria-label={p.name + ' 선택'} checked={chosen}
                    onChange={() => setPicked(chooseScope(ids, [p]))} /><span aria-hidden="true"><SettingTick /></span></label>}
                  {editing === p.id ? <NameField name={p.name} submit={v => { renameSession(p.id, v); edit(null); }} cancel={() => edit(null)} /> : <>
                    <button className="desk-session" onClick={() => { if (selecting) setPicked(chooseScope(ids, [p])); else openSession(p.id); }}>
                      <ProjectMark space={p} size={29} /><span className="desk-title">{p.name}</span>
                      <span className="desk-detail">
                        {state && <span data-state={active && !pending ? 'live' : 'attention'}>{state}</span>}
                        {data.sections.find(s => s.id === p.sectionId)?.name}
                      </span>
                      <Stamp project={p} />
                    </button>
                    {!selecting && <GroupMenu name={p.name} onRename={() => edit(p.id)} onDelete={() => removeSession(p)}
                      sections={data.sections.filter(s => s.id !== p.sectionId)} move={v => moveSession(p.id, v)} />}
                  </>}
                </li>;
              })}
            </ul>
            {!current.length && <div className="desk-none">
              {query ? <><p>일치하는 스페이스가 없어요.</p><button onClick={() => setQuery('')}>검색 지우기</button></>
                : <button onClick={() => onNew(scope)}><PlusIcon />이 섹션에 새 스페이스 만들기</button>}
            </div>}
        </section>}
      </div>}
    </main>
  );
}
