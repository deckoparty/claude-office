import { Answer } from './Answer';
import { useLayoutEffect, useRef, useState } from 'react';
import { chatOf, useStore } from '../store';
import type { Project } from '../types';
import { providerName } from '../lib/settings';
import { saveAttachment } from '../lib/bridge';
import { ChevronIcon, IconButton, ListIcon, PlusIcon, TrashIcon } from './Icons';
import { Composer, type Attachment } from './Composer';
import { Popover } from './Popover';

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const MAX_FILES = 10;
const MAX_BYTES = 25 * 1024 * 1024;

/** 현재 대화 + 지난 대화 목록. 고르면 그 대화로 바뀐다. */
function ChatList({ project, anchor, close }: { project: Project; anchor: HTMLElement; close: () => void }) {
  const { openChat, deleteChat, running } = useStore();
  const busy = running.includes(project.id);
  const current = project.messages.length ? chatOf(project) : null;
  const past = project.history ?? [];
  return (
    <Popover anchor={anchor} onClose={close} align="right" minWidth={260}>
      <div className="chatlist">
        {current && (
          <div className="chatrow cur">
            <span className="ct">{current.title}</span>
            <small>현재 대화 · 메시지 {project.messages.length}개</small>
          </div>
        )}
        {past.map((c) => (
          <div key={c.id} className="chatrow">
            <button className="pick" disabled={busy} title={busy ? '작업 중에는 바꿀 수 없어요' : undefined} onClick={() => { openChat(project.id, c.id); close(); }}>
              <span className="ct">{c.title}</span>
              <small>{when(c.updatedAt)} · 메시지 {c.messages.length}개</small>
            </button>
            <IconButton label="대화 삭제" danger onClick={() => deleteChat(project.id, c.id)}><TrashIcon /></IconButton>
          </div>
        ))}
        {!current && past.length === 0 && <p className="none">아직 대화가 없습니다</p>}
      </div>
    </Popover>
  );
}

interface ChatProps {
  project: Project;
  expanded?: boolean;
  onExpand?: () => void;
}

export function Chat(props: ChatProps) {
  // A file save can outlive the active session. Never clear the next session's draft.
  return <Conversation key={props.project.id} {...props} />;
}

function Conversation({ project, expanded, onExpand }: ChatProps) {
  const { send, stop, running, agents, settings, newChat } = useStore();
  const [text, setText] = useState('');
  const [list, setList] = useState(false);
  const [pending, setPending] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState('');
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState(false);
  const listBtn = useRef<HTMLSpanElement>(null);
  const active = running.includes(project.id);
  const busy = active || sending;
  const viewport = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [away, setAway] = useState(false);
  const latest = () => {
    following.current = true;
    setAway(false);
    const el = viewport.current!;
    el.scrollTop = el.scrollHeight;
  };
  const lastUser = project.messages.findLast(m => m.role === 'user');
  useLayoutEffect(latest, [project.id, project.messages[0]?.id, lastUser?.id]);
  useLayoutEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(() => {
      if (following.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);
  const add = (files: File[]) => {
    if (sending) return;
    const ok: Attachment[] = [];
    let skipped = '';
    for (const f of files) {
      if (pending.length + ok.length >= MAX_FILES) { skipped = `한 번에 ${MAX_FILES}개까지 올릴 수 있어요.`; break; }
      if (f.size > MAX_BYTES) { skipped = `${f.name} 은(는) 25MB 를 넘어 올릴 수 없어요.`; continue; }
      ok.push({ id: `${f.name}-${f.size}-${Math.random()}`, file: f });
    }
    setNotice(skipped);
    if (ok.length) setPending((p) => [...p, ...ok]);
  };
  const submit = async () => {
    if ((!text.trim() && !pending.length) || busy) return;
    setSending(true);
    setNotice('');
    try {
      const files: { name: string; path: string }[] = [];
      for (const p of pending) files.push({ name: p.file.name, path: await saveAttachment(project.dir, p.file) });
      setPending([]);
      const t = text.trim();
      setText('');
      void send(project.id, t, { files });
    } catch (e) {
      setNotice(`파일을 저장하지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSending(false);
    }
  };
  const empty = project.messages.length === 0;
  const count = (project.history?.length ?? 0) + (empty ? 0 : 1);

  return (
    <section
      className={`chat ${over ? 'dropping' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(!sending); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
    >
      <header className="panehead">
        {onExpand ? (
          <button className="expand-chat" aria-expanded={expanded} aria-controls="transcript" onClick={onExpand}>
            <ChevronIcon />{expanded ? '작업 화면으로' : '대화 보기'}
          </button>
        ) : <b>대화</b>}
        <span className="panetools">
          <span ref={listBtn} className="anchor">
            <IconButton label={`대화 목록 (${count})`} onClick={() => { if (!sending) setList((v) => !v); }}><ListIcon /></IconButton>
          </span>
          <IconButton label="새 대화" onClick={() => { if (!empty && !busy) newChat(project.id); }}><PlusIcon /></IconButton>
        </span>
      </header>
      {list && listBtn.current && <ChatList project={project} anchor={listBtn.current} close={() => setList(false)} />}
      <div id="transcript" className="msgs" ref={viewport} onScroll={({ currentTarget: el }) => {
        following.current = el.scrollHeight - el.clientHeight - el.scrollTop < 36;
        setAway(!following.current);
      }}>
        <div className="thread">
        {empty && <p className="empty">요청을 적어 시작하세요. 파일이나 그림은 끌어다 놓거나 붙여넣을 수 있어요.</p>}
        {project.messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.role === 'assistant' ? <Answer text={m.text} /> : m.text}
            {m.files && m.files.length > 0 && <div className="msgfiles">{m.files.map((f) => <span key={f.path} className="filechip" title={f.path}>{f.name}</span>)}</div>}
          </div>
        ))}
        </div>
      </div>
      {away && <button className="jump" onClick={latest}>최신 메시지로</button>}
      {!busy && project.suggestions.length > 0 && (
        <div className="suggest">
          {project.suggestions.map((s) => (
            <button key={s} className="chip" onClick={() => void send(project.id, s)}>{s}</button>
          ))}
        </div>
      )}
      {notice && <p className="notice" role="alert">{notice}</p>}
      <Composer
        value={text}
        onChange={setText}
        active={active}
        sending={sending}
        provider={agents[settings.provider]?.installed ? providerName(settings.provider) : '미리보기'}
        attachments={pending}
        onFiles={add}
        onRemove={(id) => setPending((items) => items.filter((item) => item.id !== id))}
        onSend={submit}
        onStop={() => stop(project.id)}
      />
    </section>
  );
}
