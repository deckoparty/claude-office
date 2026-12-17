import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from './store';
import { Chat } from './components/Chat';
import { Progress } from './components/Progress';
import { Home } from './components/Home';
import { OfficeDesk } from './components/OfficeDesk';
import { OfficeSearch } from './components/OfficeSearch';
import { SpaceBrandRuntime } from './components/SpaceIcon';
import { ProjectMark } from './components/ProjectMark';
import { APP_NAME } from './lib/brand';
import { toruThemeStyle } from './lib/toruTheme';
import { Settings, type ColorMode, type SettingsTab } from './components/Settings';
import { NewSessionDialog } from './components/NewSession';
import { NewDropAction } from './components/NewDropAction';
import { Confirm, type Ask } from './components/Confirm';
import { AskDialog } from './components/AskDialog';
import { EditableText } from './components/EditableText';
import { FolderIcon, SearchIcon, SpaceListIcon, TrashIcon } from './components/Icons';
import { Popover } from './components/Popover';
import { TitleBar } from './components/TitleBar';
import { inTauri, openPath } from './lib/bridge';
import './officeShell.css';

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

const themeKey = 'co-theme-v2';
function restoreTheme(): ColorMode {
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
  } catch { /* Appearance is still usable when storage is unavailable. */ }
  return 'dark';
}

const focusables = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function ModalScope({ children, close, restore }: { children: ReactNode; close: () => void; restore: HTMLElement | null }) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = box.current;
    const dialog = root?.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"], .modal');
    if (!root || !dialog) return;
    // Keep the existing per-dialog role and autofocus. The rest of the shell is inert.
    dialog.setAttribute('aria-modal', 'true');
    if (!dialog.hasAttribute('role')) dialog.setAttribute('role', 'dialog');
    if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
      dialog.setAttribute('aria-label', dialog.querySelector('h3')?.textContent || '대화 상자');
    }
    dialog.tabIndex = -1;
    if (!root.contains(document.activeElement)) (root.querySelector<HTMLElement>('[data-modal-focus]') ?? dialog).focus();
    return () => {
      // The old trigger can disappear if creating or switching a session.
      queueMicrotask(() => {
        if (document.querySelector('.shell-modal')) return;
        if (restore?.isConnected && restore.getClientRects().length) restore.focus();
        else (document.querySelector<HTMLElement>('.tb-title h1') ?? document.querySelector<HTMLElement>('.titlebar button'))?.focus();
      });
    };
  }, [restore]);

  return <div className="shell-modal" ref={box} onKeyDown={event => {
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(box.current?.querySelectorAll<HTMLElement>(focusables) ?? []).filter(el =>
      el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert], [hidden]') &&
      el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    const active = document.activeElement;
    if (!controls.length) { event.preventDefault(); return; }
    const edge = event.shiftKey ? controls.at(-1)! : controls[0];
    const limit = event.shiftKey ? controls[0] : controls.at(-1);
    if (active === limit || !controls.some(el => el === active)) { event.preventDefault(); edge.focus(); }
  }}>{children}</div>;
}

function OfficeRecovery({ retry }: { retry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [folderFailed, setFolderFailed] = useState(false);
  return (
    <main className="office-recovery" aria-labelledby="recovery-title">
      <section>
        <p className="recovery-brand">{APP_NAME}</p>
        <h1 id="recovery-title">저장된 방울을 열지 못했어요.</h1>
        <p>기존 데이터는 그대로 두었습니다. 저장소가 다시 연결되면 재시도해 주세요.</p>
        <div className="actions">
          <button className="primary" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await retry(); } finally { setBusy(false); }
          }}>{busy ? '확인하는 중…' : '다시 시도'}</button>
          {inTauri && <button onClick={async () => {
            setFolderFailed(false);
            try { await openPath(); } catch { setFolderFailed(true); }
          }}>저장 폴더 열기</button>}
        </div>
        {folderFailed && <p role="status">저장 폴더를 열 수 없어요.</p>}
      </section>
    </main>
  );
}

export default function App() {
  const { ready, loadError, init, data, running, view, workFrom, activeId, settings: preferences, goHome, goLibrary, openSession, deleteSession, renameSession, browserFocus, dismissAsk } = useStore();
  const [usageOverlay, setUsageOverlay] = useState(false);
  const [engineOverlay, setEngineOverlay] = useState(false);
  const [newSpace, setNewSpace] = useState<{ section?: string; target?: 'folder' } | null>(null);
  const [freshDrop, setFreshDrop] = useState<string | null>(null);
  const startNew = (section?: string, target?: 'folder') => setNewSpace({ section, target });
  const searchButton = useRef<HTMLButtonElement>(null);
  const librarySearch = useRef<HTMLInputElement>(null);
  const libraryHeading = useRef<HTMLHeadingElement>(null);
  const [settings, setSettings] = useState<SettingsTab | null>(null);
  const confirmedClose = useRef(false);
  const closePrompt = useRef(false);
  const [projectSearch, setProjectSearch] = useState<HTMLButtonElement | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [theme, setTheme] = useState<ColorMode>(restoreTheme);
  const lastShellFocus = useRef<HTMLElement | null>(null);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [sessions, setSessions] = useState<HTMLElement | null>(null);
  const [rail, setRail] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const compact = useNarrow('(width < 1120px)');
  const phone = useNarrow('(width < 760px)');
  const focusFreshChat = view === 'work' && !!freshDrop && freshDrop === activeId;
  const chatOpen = focusFreshChat || (phone && expanded);

  const systemDark = useNarrow('(prefers-color-scheme: dark)');
  const mode = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
  }, [mode]);
  useEffect(() => {
    try { localStorage.setItem(themeKey, theme); } catch { /* Optional persistence. */ }
  }, [theme]);
  useEffect(() => { void init(); }, [init]);
  useEffect(() => {
    if (!inTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void import('@tauri-apps/api/window').then(async ({ getCurrentWindow }) => {
      if (disposed) return;
      const window = getCurrentWindow();
      const off = await window.onCloseRequested(event => {
        const state = useStore.getState();
        if (confirmedClose.current || !state.ready) return;
        event.preventDefault();
        if (closePrompt.current) return;
        const leave = async () => {
          await useStore.getState().retrySave();
          if (useStore.getState().saveError) { closePrompt.current = false; useStore.getState().goHome(); return; }
          confirmedClose.current = true;
          try { await window.close(); } catch { confirmedClose.current = false; }
          finally { closePrompt.current = false; }
        };
        closePrompt.current = true;
        const general = state.data.office?.some(t => t.runs.some(r => r.project === null && r.state === 'running'));
        const activeCount = state.running.length + (general ? 1 : 0);
        if (!activeCount) { void leave(); return; }
        setAsk({ message: `실행 중인 요청 ${activeCount}개가 있어요. 닫으면 멈추고, 다시 열었을 때 이어갈 수 있어요. 계속 실행하려면 이 창을 최소화하세요.`,
          yes: '기록 저장 후 종료', no: '계속 작업', onYes: () => { void leave(); } });
      });
      if (disposed) off(); else unlisten = off;
    }).catch(() => {});
    return () => { disposed = true; unlisten?.(); };
  }, []);

  useEffect(() => { setSessions(null); setMenu(null); setExpanded(false); setProjectSearch(null); setEngineOverlay(false); }, [activeId, view, compact, phone]);
  useEffect(() => { if (view !== 'work' || activeId !== freshDrop) setFreshDrop(null); }, [activeId, view, freshDrop]);
  useEffect(() => { setExpanded(false); }, [browserFocus]);
  useLayoutEffect(() => {
    if (view === 'library') libraryHeading.current?.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => {
    const search = (e: KeyboardEvent) => {
      if (!ready || e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || e.shiftKey
        || (!e.metaKey && !e.ctrlKey) || e.key.toLowerCase() !== 'k' || document.querySelector('.shell-modal')) return;
      if (view === 'library') {
        e.preventDefault();
        (librarySearch.current ?? libraryHeading.current)?.focus();
      } else if (searchButton.current) {
        e.preventDefault();
        setMenu(null); setSessions(null);
        setProjectSearch(searchButton.current);
        searchButton.current.parentElement?.querySelector<HTMLInputElement>('.office-project-picker input')?.focus();
      }
    };
    document.addEventListener('keydown', search);
    return () => document.removeEventListener('keydown', search);
  }, [ready, view]);

  if (loadError) return <OfficeRecovery retry={init} />;
  if (!ready) return <div className="boot" role="status">{APP_NAME}를 여는 중…</div>;

  const today = data.today.map((id) => data.projects.find((p) => p.id === id)).filter((p) => !!p);
  const project = data.projects.find((p) => p.id === activeId);
  const sectionName = (id: string) => data.sections.find((s) => s.id === id)?.name ?? '';
  const inWork = view === 'work' && !!project;
  const docked = !compact && (rail ?? (!focusFreshChat && today.length > 1));
  const panelOpen = docked || !!sessions;
  // Do not interrupt a user dialog with an agent's information prompt.
  const modal = ask ? 'confirm' : newSpace !== null ? 'new' : settings ? 'settings' : inWork && project.ask?.length ? 'information' : null;
  const backToList = inWork && workFrom === 'library';
  const overlay = !!(modal || menu || sessions || projectSearch || usageOverlay || engineOverlay);
  const closeModal = () => {
    if (modal === 'confirm') { setAsk(null); closePrompt.current = false; }
    if (modal === 'new') setNewSpace(null);
    if (modal === 'settings') setSettings(null);
    if (modal === 'information' && project) dismissAsk(project.id);
  };
  const sessionList = inWork && (
    <aside className="sidebar" id="work-sessions" aria-label="오늘 작업">
      <div className="grouphead"><span>오늘 작업</span>
        <NewDropAction iconOnly onClick={() => { setSessions(null); startNew(); }} />
      </div>
      <div className="groups">
        {today.map((p) => (
          <button key={p.id} className="proj" aria-current={p.id === project.id} onClick={() => { sessions?.focus(); setSessions(null); openSession(p.id); }}>
            <ProjectMark space={p} size={21} /><span>{p.name}</span>
            <small>{sectionName(p.sectionId)}{running.includes(p.id) && <span className="proj-running">작업 중</span>}</small>
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <div className="shell" style={toruThemeStyle(preferences.persona, mode)} onFocusCapture={e => {
      if (e.target instanceof HTMLElement && !e.target.closest('.shell-modal')) lastShellFocus.current = e.target;
    }}>
      <SpaceBrandRuntime />
      <div className="shell-context" inert={modal ? true : undefined}>
        <TitleBar onUsageOverlay={setUsageOverlay}
          onBack={view !== 'home' ? backToList ? goLibrary : goHome : undefined}
          backTo={backToList ? '방울 목록' : '대화'}
          onSettings={() => { setSessions(null); setMenu(null); setProjectSearch(null); setSettings('general'); }}
          navigation={<>
            {view === 'home' && <button type="button" className="tb-nav tb-spaces" onClick={goLibrary}>
              <SpaceListIcon /><span>방울 목록</span>
            </button>}
            {inWork && <>
              <button className="iconbtn" type="button" title="오늘 작업 목록" aria-label="오늘 작업 목록" aria-expanded={panelOpen}
                aria-controls={panelOpen ? 'work-sessions' : undefined}
                onClick={e => { setMenu(null); setProjectSearch(null); if (compact) setSessions(sessions ? null : e.currentTarget); else setRail(!docked); }}>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="3" width="16" height="14" rx="2.5" /><path d="M8 3v14" />
                </svg>
              </button>
              {sessions && <Popover anchor={sessions} focusWithin adaptive onClose={() => setSessions(null)}>{sessionList}</Popover>}
              {!panelOpen && <NewDropAction iconOnly onClick={() => startNew()} />}
            </>}
            {view !== 'library' && <button ref={searchButton} type="button" className="iconbtn" aria-label="방울 검색" title="방울 검색"
              aria-keyshortcuts="Meta+k Control+k" aria-expanded={!!projectSearch}
              onClick={e => { setMenu(null); setSessions(null); setProjectSearch(projectSearch ? null : e.currentTarget); }}><SearchIcon /></button>}
            {projectSearch && <OfficeSearch anchor={projectSearch} projects={data.projects} close={() => setProjectSearch(null)}
              onNew={() => { projectSearch.focus(); setProjectSearch(null); startNew(); }}
              open={id => { setProjectSearch(null); openSession(id); }} />}
          </>}
          title={inWork && <>
            {sectionName(project.sectionId) && <span className="tb-section">{sectionName(project.sectionId)}</span>}
            <ProjectMark space={project} size={19} />
            <EditableText key={project.id} as="h1" value={project.name} onSave={(v) => renameSession(project.id, v)} />
            <button type="button" className="iconbtn" title="방울 관리" aria-label="방울 관리" aria-expanded={!!menu}
              onClick={e => { setSessions(null); setMenu(menu ? null : e.currentTarget); }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <circle cx="2.5" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="13.5" cy="8" r="1.3"/>
              </svg>
            </button>
            {menu && <Popover anchor={menu} focusWithin onClose={() => setMenu(null)} align="right">
              <div className="session-options">
                {project.imported && <p className="path">{project.dir}</p>}
                {inTauri && <button onClick={() => { menu.focus(); setMenu(null); void openPath(project.dir); }}><FolderIcon />폴더 열기</button>}
                <button className="danger" onClick={() => {
                  menu.focus(); setMenu(null);
                  setAsk({ message: `'${project.name}' 방울을 목록에서 지울까요? 폴더의 파일은 남습니다.`, yes: '삭제', onYes: () => deleteSession(project.id) });
                }}><TrashIcon />방울 삭제</button>
              </div>
            </Popover>}
          </>}
        />

        <OfficeDesk hidden={view !== 'home'} overlay={overlay} onLibrary={goLibrary} onPersona={() => setSettings('agent')} onEngines={() => setSettings('engines')} onNew={() => startNew(undefined, 'folder')} />
        <Home hidden={view !== 'library'} headingRef={libraryHeading} searchRef={librarySearch} onNew={startNew} onAsk={setAsk} />
        {inWork ? (
          <div className={`app${docked ? ' with-rail' : ''}${chatOpen ? ' chat-expanded' : phone ? ' chat-docked' : ''}`}>
            {docked && sessionList}
            <main className="center" hidden={chatOpen}>
              <Progress key={project.id} project={project} hidden={chatOpen || overlay} />
            </main>
            <Chat project={project} onEngineOverlay={setEngineOverlay} onEngineSettings={() => setSettings('engines')} expanded={chatOpen} focusOnOpen={focusFreshChat && !modal} onExpand={phone || focusFreshChat ? () => {
              setFreshDrop(null); setExpanded(!chatOpen);
              if (chatOpen && !phone) requestAnimationFrame(() => document.querySelector<HTMLElement>('.work-stage button')?.focus());
            } : undefined} />
          </div>
        ) : null}

        <div className="shell-floats" />
      </div>
      {modal && <ModalScope key={modal} close={closeModal} restore={lastShellFocus.current}>
        {modal === 'settings' && settings && <Settings close={closeModal} theme={theme} setTheme={setTheme} initial={settings} />}
        {modal === 'information' && project && <AskDialog key={`${project.id}:${project.ask?.map(f => f.label).join('|')}`} project={project} />}
        {modal === 'confirm' && ask && <Confirm ask={ask} close={closeModal} />}
        {modal === 'new' && newSpace && <NewSessionDialog sectionId={newSpace.section} focusTarget={newSpace.target}
          close={closeModal} onCreated={id => { setFreshDrop(id); closeModal(); }} />}
      </ModalScope>}
    </div>
  );
}
