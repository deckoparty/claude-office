import { useEffect, useState } from 'react';
import { useStore } from './store';
import { UsageBar } from './components/UsageBar';
import { Chat } from './components/Chat';
import { Progress } from './components/Progress';
import { Home } from './components/Home';
import { Settings } from './components/Settings';
import { NewSessionDialog } from './components/NewSession';
import { Confirm, type Ask } from './components/Confirm';
import { AskDialog } from './components/AskDialog';
import { EditableText } from './components/EditableText';
import { FolderIcon, IconButton, PlusIcon, TrashIcon } from './components/Icons';
import { Popover } from './components/Popover';
import { TitleBar } from './components/TitleBar';
import { inTauri, openPath } from './lib/bridge';

function useNarrow(query: string) {
  const [media] = useState(() => window.matchMedia(query));
  const [matches, setMatches] = useState(media.matches);
  useEffect(() => {
    const update = () => setMatches(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [media]);
  return matches;
}

export default function App() {
  const { ready, init, data, running, view, activeId, goHome, openSession, deleteSession, renameSession, browserFocus } = useStore();
  const [newIn, setNewIn] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('co-theme-v2') ?? 'dark');
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [sessions, setSessions] = useState<HTMLElement | null>(null);
  const [rail, setRail] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const compact = useNarrow('(width < 1120px)');
  const phone = useNarrow('(width < 760px)');
  const chatOpen = phone && expanded;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('co-theme-v2', theme);
  }, [theme]);
  useEffect(() => { void init(); }, [init]);
  useEffect(() => { setSessions(null); setMenu(null); setExpanded(false); }, [activeId, view, compact, phone]);
  useEffect(() => { setExpanded(false); }, [browserFocus]);

  if (!ready) return <div className="boot">Claude Office를 여는 중…</div>;

  const today = data.today.map((id) => data.projects.find((p) => p.id === id)).filter((p) => !!p);
  const project = today.find((p) => p.id === activeId) ?? today[0];
  const sectionName = (id: string) => data.sections.find((s) => s.id === id)?.name ?? '';
  const inWork = view === 'work' && !!project;
  const docked = !compact && (rail ?? today.length > 1);
  const panelOpen = docked || !!sessions;
  const overlay = !!(settings || newIn || ask || project?.ask?.length || menu || sessions);
  const sessionList = inWork && (
    <aside className="sidebar" aria-label="오늘 작업">
      <div className="grouphead"><span>오늘 작업</span>
        <IconButton label="새 세션" onClick={() => { setSessions(null); setNewIn(project.sectionId); }}><PlusIcon /></IconButton>
      </div>
      <div className="groups">
        {today.map((p) => (
          <button key={p.id} className="proj" aria-current={p.id === project.id} onClick={() => { setSessions(null); openSession(p.id); }}>
            <span>{p.name}</span>
            <small>{sectionName(p.sectionId)}{running.includes(p.id) && <span className="proj-running">작업 중</span>}</small>
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <div className="shell">
      <TitleBar
        onBack={inWork ? goHome : undefined}
        onSettings={() => setSettings(true)}
        navigation={inWork && <>
          <button className="iconbtn" type="button" title="세션 목록" aria-label="세션 목록" aria-expanded={panelOpen}
            onClick={e => compact ? setSessions(sessions ? null : e.currentTarget) : setRail(!docked)}>
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="2" y="3" width="16" height="14" rx="2.5" /><path d="M8 3v14" />
            </svg>
          </button>
          {sessions && <Popover anchor={sessions} onClose={() => setSessions(null)}>{sessionList}</Popover>}
          {!panelOpen && <IconButton label="새 세션" onClick={() => setNewIn(project.sectionId)}><PlusIcon /></IconButton>}
        </>}
        title={inWork && <>
          <span className="tb-section">{sectionName(project.sectionId)}</span>
          <EditableText key={project.id} as="h1" value={project.name} onSave={(v) => renameSession(project.id, v)} />
          <button type="button" className="iconbtn" title="세션 관리" aria-label="세션 관리" aria-expanded={!!menu}
            onClick={e => setMenu(menu ? null : e.currentTarget)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <circle cx="2.5" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="13.5" cy="8" r="1.3"/>
            </svg>
          </button>
          {menu && <Popover anchor={menu} onClose={() => setMenu(null)} align="right">
            <div className="session-options">
              {project.imported && <p className="path">{project.dir}</p>}
              {inTauri && <button onClick={() => { setMenu(null); void openPath(project.dir); }}><FolderIcon />폴더 열기</button>}
              <button className="danger" onClick={() => {
                setMenu(null);
                setAsk({ message: `'${project.name}' 세션을 목록에서 지울까요? 폴더의 파일은 남습니다.`, yes: '삭제', onYes: () => deleteSession(project.id) });
              }}><TrashIcon />세션 삭제</button>
            </div>
          </Popover>}
        </>}
      />

      {inWork ? (
        <div className={`app${docked ? ' with-rail' : ''}${phone ? chatOpen ? ' chat-expanded' : ' chat-docked' : ''}`}>
          {docked && sessionList}
          <main className="center" hidden={chatOpen}>
            <Progress key={project.id} project={project} hidden={chatOpen || overlay} />
          </main>
          <Chat project={project} expanded={chatOpen} onExpand={phone ? () => setExpanded(!expanded) : undefined} />
        </div>
      ) : (
        <Home onNew={setNewIn} onAsk={setAsk} />
      )}

      <UsageBar />
      {settings && <Settings close={() => setSettings(false)} theme={theme} setTheme={setTheme} />}
      {inWork && project.ask?.length ? <AskDialog key={`${project.id}:${project.ask.map((f) => f.label).join('|')}`} project={project} /> : null}
      {ask && <Confirm ask={ask} close={() => setAsk(null)} />}
      {newIn && <NewSessionDialog sectionId={newIn} close={() => setNewIn(null)} />}
    </div>
  );
}
