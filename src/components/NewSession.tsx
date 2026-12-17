import { useRef, useState, type FormEvent } from 'react';
import { useStore } from '../store';
import { inTauri, pickFolder } from '../lib/bridge';
import { CloseIcon, FolderLinkIcon, PlusIcon } from './Icons';
import './newSession.css';

interface Props {
  sectionId?: string;
  close: () => void;
  onCreated: (id: string) => void;
  focusTarget?: 'folder';
}

export function canCreateSpace(title: string) {
  return !!title.trim();
}

export function NewSessionDialog({ sectionId, close, onCreated, focusTarget }: Props) {
  const createDrop = useStore(s => s.createDrop);
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const action = useRef<'pick' | 'create' | null>(null);
  const folderButton = useRef<HTMLButtonElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const folderName = folder?.split(/[\\/]/).filter(Boolean).at(-1);
  const locked = busy || picking;

  const chooseFolder = async () => {
    if (action.current || !inTauri) return;
    action.current = 'pick';
    setPicking(true); setError('');
    try {
      const path = await pickFolder();
      if (path) setFolder(path);
    } catch {
      setError('폴더 선택기를 열지 못했어요. 다시 시도하거나 폴더 없이 만들 수 있어요.');
    } finally {
      action.current = null;
      setPicking(false);
      requestAnimationFrame(() => folderButton.current?.focus({ preventScroll: true }));
    }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canCreateSpace(title) || action.current) return;
    action.current = 'create';
    setBusy(true); setError('');
    try {
      const drop = await createDrop({ sectionId, title, folder });
      onCreated(drop.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '방울을 만들지 못했어요.');
      requestAnimationFrame(() => (folder ? folderButton.current : name.current)?.focus({ preventScroll: true }));
    } finally {
      action.current = null;
      setBusy(false);
    }
  };

  return <div className="overlay new-session-overlay">
    <form className="modal new-session-form" onSubmit={submit} aria-labelledby="new-session-heading" role="dialog" aria-modal="true"
      aria-busy={busy || undefined}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.key === 'Escape') {
          e.preventDefault(); e.stopPropagation();
          if (!action.current) close();
        } else if (!action.current && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault(); e.currentTarget.requestSubmit();
        }
      }}>
      <header>
        <h2 id="new-session-heading">새 방울</h2>
        <button type="button" className="iconbtn" aria-label="닫기" disabled={locked} onClick={close}><CloseIcon /></button>
      </header>
      <div className="session-creation">
        <label className="session-name" htmlFor="new-drop-name">방울 이름</label>
        <input id="new-drop-name" ref={name} value={title} readOnly={busy} autoComplete="off"
          autoFocus={!inTauri || focusTarget !== 'folder'} data-modal-focus={!inTauri || focusTarget !== 'folder' ? true : undefined}
          onChange={e => { setTitle(e.target.value); setError(''); }} placeholder="예: 다음 발표 자료" />
        <div className="session-folders" role="group" aria-labelledby="new-drop-folders">
          <div id="new-drop-folders" className="session-folder-heading">작업 폴더 <span>선택</span></div>
          {inTauri ? <div className="session-folder-row" data-linked={!!folder || undefined}>
            <button ref={folderButton} className="session-folder" type="button" disabled={locked}
              autoFocus={focusTarget === 'folder'} data-modal-focus={focusTarget === 'folder' ? true : undefined}
              onClick={chooseFolder} title={folder} aria-label={folder ? '작업 폴더 변경' : '작업 폴더 연결'}>
              <FolderLinkIcon />
              <span className="session-folder-copy">
                <b dir="auto">{picking ? '폴더 선택 중…' : folderName || '이 컴퓨터에서 폴더 연결'}</b>
                {folder && <small dir="auto">{folder}</small>}
              </span>
              {folder ? <span className="session-folder-change">변경</span> : <PlusIcon />}
            </button>
            {folder && <button type="button" className="iconbtn" disabled={locked} aria-label="작업 폴더 연결 해제"
              onClick={() => { setFolder(undefined); setError(''); folderButton.current?.focus(); }}><CloseIcon /></button>}
          </div> : <p className="session-folder-unavailable">데스크톱 앱에서 연결할 수 있어요.</p>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      <footer>
        <button type="button" disabled={locked} onClick={close}>취소</button>
        <button className="primary" type="submit" disabled={!canCreateSpace(title) || locked} aria-keyshortcuts="Control+Enter Meta+Enter">
          {busy ? '만드는 중…' : '만들기'}
        </button>
      </footer>
    </form>
  </div>;
}
