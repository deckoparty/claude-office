import { useEffect, useRef, useState } from 'react';
import { type OfficeProposal } from '../lib/officeRuns';
import type { Project } from '../types';
import { useStore } from '../store';
import { ChevronIcon, FolderLinkIcon, SearchIcon } from './Icons';
import { NewDropMark } from './NewDropAction';
import { Popover } from './Popover';
import { ProjectMark } from './ProjectMark';
import './OfficeRoutingCard.css';

export function OfficeRoutingCard({ turn, item, projects, onMenu, blockMenu, onComplete }: {
  turn: string; item: OfficeProposal; projects: Project[]; onMenu: (open: boolean) => void; blockMenu: boolean; onComplete: (byKeyboard: boolean) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement|null>(null);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState('');
  const busy = useRef(false);
  const menu = item.kind === 'choose' && !item.reservation;
  const known = new Set(item.options ?? []);
  const display = [...projects].sort((a,b)=>Number(known.has(b.id))-Number(known.has(a.id)) || a.name.localeCompare(b.name,'ko'))
    .filter(p=>!query.trim() || p.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const close = (restore = false) => {
    if (restore) anchor?.focus();
    setAnchor(null); onMenu(false);
  };
  useEffect(() => { if (blockMenu && anchor) close(); }, [blockMenu,anchor]);
  useEffect(() => () => { onMenu(false); }, []);
  if (item.state === 'resolved' || item.state === 'dismissed') return null;

  const resolve = async (project?: string, byKeyboard = false) => {
    if (busy.current) return;
    busy.current = true; setPending(true); setNote(''); close(true);
    try { await useStore.getState().resolveProposal(turn,item.id,project); onComplete(byKeyboard); }
    catch (error) { setNote(error instanceof Error ? error.message : '작업을 시작하지 못했어요. 다시 시도해 주세요.'); }
    finally { busy.current = false; setPending(false); }
  };
  const dismiss = async (byKeyboard: boolean) => {
    if (busy.current) return;
    busy.current = true; setPending(true); setNote(''); close();
    try { await useStore.getState().dismissProposal(turn,item.id); onComplete(byKeyboard); }
    catch { setNote('보류하지 못했어요. 다시 시도해 주세요.'); }
    finally { busy.current = false; setPending(false); }
  };
  const n = item.kind==='new';
  const target=projects.find(p=>p.id===item.reservation?.project);
  return <section className="office-routing-card" aria-label={n ? '새 방울 제안' : '작업 방울 확인'}>
    <span className="routing-mark" aria-hidden="true">{n ? <NewDropMark /> : <FolderLinkIcon />}</span>
    <div className="routing-details">
      <strong>{n ? `‘${item.title ?? '새 작업'}’ 방울을 만들까요?` : target
        ? `‘${target.name}’에서 이 일을 맡길까요?` : '어느 방울의 일인가요?'}</strong>
      {!n && <p>{item.request}</p>}
      {!n && (item.options?.length ?? 0)>1 && <p>고른 방울 안에서만 작업해요.</p>}
      {note && <p role="alert" className="routing-error">{note}</p>}
      {!note && pending && <p role="status">{n ? '방울을 준비하고 있어요.' : '작업 방울을 확인하고 있어요.'}</p>}
      <div className="routing-actions">
        <button type="button" className="routing-primary" disabled={pending}
          aria-haspopup={menu ? 'dialog' : undefined} aria-expanded={menu ? !!anchor : undefined}
          onClick={e => menu ? anchor ? close() : (setQuery(''), setAnchor(e.currentTarget),onMenu(true)) : void resolve(undefined,e.detail===0)}>
          {item.reservation ? '이어서 시작' : n ? '만들고 시작' : '방울 고르기'}{menu && <ChevronIcon />}
        </button>
        {item.state==='waiting' && <button type="button" className="routing-secondary" disabled={pending} onClick={e => void dismiss(e.detail===0)}>나중에</button>}
      </div>
    </div>
    {anchor && !blockMenu && <Popover anchor={anchor} onClose={() => close(true)} minWidth={246} adaptive focusWithin floating>
      <section className="routing-picker" role="dialog" aria-label="이 요청의 방울">
        {projects.length>4 && <label><SearchIcon /><input type="search" aria-label="방울 찾기" value={query}
          placeholder="방울 찾기" onChange={e => setQuery(e.target.value)} /></label>}
        {display.map(p=><button type="button" key={p.id} onClick={e=>void resolve(p.id,e.detail===0)}><ProjectMark space={p} size={20}/><span>{p.name}</span></button>)}
        {!display.length && <p>{projects.length ? '일치하는 방울이 없어요.' : '아직 방울이 없어요.'}</p>}
      </section>
    </Popover>}
  </section>;
}
