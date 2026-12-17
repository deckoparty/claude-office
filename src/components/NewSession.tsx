import { useRef, useState, type FormEvent } from 'react';
import { findPath, needsSessionRun, titleFrom, useStore } from '../store';
import { pickFolder } from '../lib/bridge';
import { STARTERS } from '../lib/profiles';
import { providerName } from '../lib/settings';
import { CloseIcon, FolderIcon, IconButton, PlusIcon } from './Icons';
import { SettingSwitch } from './SettingControls';
import { Select } from './Select';
import './newSession.css';

interface Props { sectionId: string; close: () => void }

export function NewSessionDialog({ sectionId, close }: Props) {
  return (
    <div className="overlay new-session-overlay">
      <SessionForm sectionId={sectionId} close={close} />
    </div>
  );
}

/** The first session and subsequent sessions have one submission path. */
export function SessionForm({ sectionId, close, onManage, onSectionChange }: {
  sectionId: string;
  close?: () => void;
  onManage?: () => void;
  onSectionChange?: (id: string) => void;
}) {
  const { data, settings, createSession } = useStore();
  const [selection, setSection] = useState(sectionId);
  const selected = onSectionChange ? sectionId : selection;
  const section = data.sections.find(s => s.id === selected)?.id || sectionId || data.sections[0]?.id || '';
  const [draftSection, setNewSec] = useState<string | null>(null);
  const newSec = data.sections.length ? draftSection : draftSection ?? '';
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [folder, setFolder] = useState<string>();
  const [ignoredPath, setIgnoredPath] = useState<string>();
  const [cont, setCont] = useState(true);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const inferred = findPath(prompt);
  const linked = folder || (ignoredPath !== inferred ? inferred : undefined);
  const autoTitle = titleFrom(prompt, linked);
  const hasText = !!prompt.trim();
  const willRun = needsSessionRun(prompt, linked);
  const resume = !!linked && willRun && settings.provider === 'claude';
  const ready = (hasText || !!folder) && (newSec !== null ? !!newSec.trim() : !!section);
  const locked = busy || picking;

  const chooseFolder = async () => {
    setPicking(true); setError('');
    try {
      const path = await pickFolder();
      if (path?.trim()) setFolder(path.trim());
    } catch {
      setError('폴더 선택기를 열지 못했어요. 경로를 요청에 직접 적어 주세요.');
    } finally { setPicking(false); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || locked) return;
    setBusy(true); setError('');
    try {
      const request = { sectionId: section, newSectionName: newSec?.trim(), title, prompt,
        folder: folder ?? (inferred && !linked ? '' : undefined), continuePrev: resume && cont };
      await createSession(request);
      close?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '스페이스를 만들지 못했어요. 작업 폴더를 확인하고 다시 시도해 주세요.');
      setBusy(false);
    }
  };

  return (
    <form className={close ? 'modal new-session-form' : 'new-session-form first-session'} onSubmit={submit}
      aria-labelledby="new-session-heading" role={close ? 'dialog' : undefined} aria-modal={close ? true : undefined}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return;
        if (locked) return;
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); e.currentTarget.requestSubmit(); }
        if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); close?.(); }
      }}>
      <header>
        {close ? <h2 id="new-session-heading">새 스페이스</h2> : <h1 id="new-session-heading">어떤 작업을 맡길까요?</h1>}
        {close && <button type="button" className="iconbtn" aria-label="닫기" disabled={locked} onClick={close}><CloseIcon /></button>}
      </header>
      <fieldset disabled={locked}>
        <div className="session-paper">
          <textarea ref={input} autoFocus={!!close} value={prompt} onChange={e => { setPrompt(e.target.value); setError(''); }}
            placeholder="하고 싶은 작업을 적거나 기존 폴더를 연결하세요." aria-label="작업 요청" />
          <div className="session-paper-tools">
            <button className="session-folder" type="button" onClick={chooseFolder} title={linked} aria-label={linked ? '연결 폴더 변경' : '폴더 연결'}>
              <FolderIcon /><span dir="auto">{linked || '폴더 연결'}</span>
            </button>
            {linked && <IconButton label="폴더 연결 해제" onClick={() => { setFolder(undefined); setIgnoredPath(inferred); setError(''); }}><CloseIcon /></IconButton>}
            <span className="session-provider">{providerName(settings.provider)}</span>
          </div>
        </div>
        <div className="session-hints">
          <div className="session-examples" aria-hidden={hasText || !!folder}>{STARTERS.map(t =>
            <button key={t.title} type="button" onClick={() => { setPrompt(t.prompt); input.current?.focus(); }}>{t.title}</button>)}</div>
          {resume ? <SettingSwitch className="session-resume" title="이 폴더의 이전 Claude 대화 이어가기" checked={cont} onChange={setCont} />
            : linked ? <small>{willRun ? '연결한 폴더에서 작업을 시작해요.' : '요청 없이 폴더만 열어요.'}</small>
            : hasText && <small>Ctrl / ⌘ + Enter로 시작</small>}
        </div>
        <div className="session-settings">
          <label>스페이스 이름<input value={title} onChange={e => setTitle(e.target.value)} placeholder={hasText || linked ? autoTitle : '첫 요청에서 자동으로 정해요'} /></label>
          <div className="session-section">섹션
            <div>
              {newSec === null ? <>
                <Select value={section} options={data.sections.map(s => ({ value: s.id, label: s.name }))} label="섹션 선택" onChange={onSectionChange || setSection} />
                <IconButton label="섹션 추가" onClick={() => setNewSec('')}><PlusIcon /></IconButton>
              </> : <>
                <input autoFocus aria-label="새 섹션 이름" value={newSec} onChange={e => setNewSec(e.target.value)} placeholder="새 섹션 이름"
                  onKeyDown={e => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Escape' && data.sections.length) { e.stopPropagation(); setNewSec(null); }
                    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); input.current?.focus(); }
                  }} />
                {!!data.sections.length && <IconButton label="섹션 추가 취소" onClick={() => setNewSec(null)}><CloseIcon /></IconButton>}
              </>}
            </div>
          </div>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer>
        {onManage && <button type="button" className="desk-manage" disabled={locked} onClick={onManage}><FolderIcon />섹션 관리</button>}
        {close && <button type="button" onClick={close} disabled={locked}>취소</button>}
        <button className="primary" type="submit" disabled={!ready || locked} aria-keyshortcuts="Control+Enter Meta+Enter">
          {busy ? '여는 중…' : linked && !willRun ? '폴더 열기' : '시작'}
        </button>
      </footer>
    </form>
  );
}
