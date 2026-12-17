import { useRef, useState, type FormEvent } from 'react';
import { findPath, needsSessionRun, titleFrom, useStore } from '../store';
import { pickFolder } from '../lib/bridge';
import { providerName } from '../lib/settings';
import { ChevronIcon, CloseIcon, FolderLinkIcon, IconButton, PlusIcon } from './Icons';
import { SettingSwitch } from './SettingControls';
import { Select } from './Select';
import './newSession.css';

interface Props { sectionId: string; close: () => void; focusTarget?: 'folder' }

export function canCreateSpace(title: string, prompt: string, folder?: string) {
  return !!(title.trim() || prompt.trim() || folder);
}

export function NewSessionDialog({ sectionId, close, focusTarget }: Props) {
  const { data, settings, createSession } = useStore();
  const [selection, setSection] = useState(sectionId);
  const [draftSection, setNewSec] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [folder, setFolder] = useState<string>();
  const [ignoredPath, setIgnoredPath] = useState<string>();
  const [cont, setCont] = useState(true);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const folderButton = useRef<HTMLButtonElement>(null);
  const section = data.sections.find(s => s.id === selection)?.id ?? data.sections[0]?.id ?? '';
  const newSec = data.sections.length ? draftSection : draftSection ?? '';
  const inferred = findPath(prompt);
  const linked = folder || (ignoredPath !== inferred ? inferred : undefined);
  const savedName = prompt.trim() || linked ? titleFrom(prompt, linked) : '';
  const folderName = linked?.split(/[\\/]/).filter(Boolean).at(-1);
  const willRun = needsSessionRun(prompt, linked);
  const resume = !!linked && willRun && settings.engine === 'claude';
  const ready = (!willRun || !!settings.engine) && canCreateSpace(title, prompt, linked) && (newSec !== null ? !!newSec.trim() : !!section);
  const locked = busy || picking;

  const chooseFolder = async () => {
    setPicking(true); setError('');
    try {
      const path = await pickFolder();
      if (path?.trim()) setFolder(path.trim());
    } catch {
      setError('폴더 선택기를 열지 못했어요. 경로를 첫 요청에 직접 적어 주세요.');
    } finally {
      setPicking(false);
      requestAnimationFrame(() => folderButton.current?.focus({ preventScroll: true }));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || locked || submitting.current) return;
    submitting.current = true;
    setBusy(true); setError('');
    try {
      await createSession({ sectionId: section, newSectionName: newSec?.trim(), title, prompt,
        folder: folder ?? (inferred && !linked ? '' : undefined), continuePrev: resume && cont });
      close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '방울을 만들지 못했어요.');
    } finally { submitting.current = false; setBusy(false); }
  };

  return <div className="overlay new-session-overlay">
    <form className="modal new-session-form" onSubmit={submit} aria-labelledby="new-session-heading" role="dialog" aria-modal="true"
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.key === 'Escape') {
          e.preventDefault(); e.stopPropagation();
          if (!locked && !submitting.current) close();
        } else if (!locked && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault(); e.currentTarget.requestSubmit();
        }
      }}>
      <header>
        <h2 id="new-session-heading">새 방울</h2>
        <button type="button" className="iconbtn" aria-label="닫기" disabled={locked} onClick={close}><CloseIcon /></button>
      </header>
      <fieldset disabled={locked}>
        <div className="session-settings">
          <label>방울 이름
            <input value={title} autoFocus={focusTarget !== 'folder'} data-modal-focus={focusTarget !== 'folder' ? true : undefined}
              onChange={e => setTitle(e.target.value)} placeholder={savedName || '예: 다음 발표 자료'} />
          </label>
          <div className="session-section"><span>섹션</span>
            <div>
              {newSec === null ? <>
                <Select value={section} options={data.sections.map(s => ({ value: s.id, label: s.name }))} label="섹션 선택" onChange={setSection} />
                <IconButton label="섹션 추가" onClick={() => setNewSec('')}><PlusIcon /></IconButton>
              </> : <>
                <input autoFocus aria-label="새 섹션 이름" value={newSec} onChange={e => setNewSec(e.target.value)}
                  placeholder="새 섹션 이름" />
                {!!data.sections.length && <IconButton label="섹션 추가 취소" onClick={() => setNewSec(null)}><CloseIcon /></IconButton>}
              </>}
            </div>
          </div>
        </div>
        <div className="session-folder-row">
          <button ref={folderButton} className="session-folder" type="button" autoFocus={focusTarget === 'folder'} data-modal-focus={focusTarget === 'folder' ? true : undefined}
            data-linked={!!linked || undefined} onClick={chooseFolder} title={linked} aria-label={linked ? '연결 폴더 변경' : '폴더 연결'}>
            <FolderLinkIcon />
            <span className="session-folder-copy">
              <b dir="auto">{folderName || '기존 폴더 연결'}</b>
              {linked && <small dir="auto">{linked}</small>}
            </span>
            {linked ? <span className="session-folder-change">변경</span> : <ChevronIcon />}
          </button>
          {linked && <IconButton label="폴더 연결 해제" onClick={() => { folderButton.current?.focus(); setFolder(undefined); setIgnoredPath(inferred); }}><CloseIcon /></IconButton>}
        </div>
        <label className="session-task-label" htmlFor="space-first-task">첫 요청 <span>선택</span></label>
        <div className="session-paper">
          <textarea id="space-first-task" value={prompt} onChange={e => { setPrompt(e.target.value); setError(''); }}
            placeholder="만들자마자 맡길 일이 있으면 적어 주세요." aria-label="첫 요청 (선택)" />
          {willRun && <div className="session-paper-tools"><span>{settings.engine ? '만들고 바로 실행' : '먼저 설정에서 기본 엔진을 골라 주세요.'}</span>{settings.engine && <b>{providerName(settings.engine)}</b>}</div>}
        </div>
        {resume && <SettingSwitch className="session-resume" title="이 폴더의 이전 Claude 대화 이어가기" checked={cont} onChange={setCont} />}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={locked} onClick={close}>취소</button>
        <button className="primary" type="submit" disabled={!ready || locked} aria-keyshortcuts="Control+Enter Meta+Enter">
          {busy ? '만드는 중…' : willRun ? '만들고 시작' : '만들기'}
        </button>
      </footer>
    </form>
  </div>;
}
