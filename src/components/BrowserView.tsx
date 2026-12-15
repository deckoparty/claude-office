import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { browserAction, browserGo, browserHide, browserShow, browserUrl, inTauri } from '../lib/bridge';
import { BackIcon, ChevronIcon, IconButton, RefreshIcon } from './Icons';

/** 모달이나 떠 있는 목록이 열려 있는지. 앱 안 브라우저는 화면 맨 위에 겹쳐 그려지므로 그동안 가려야 한다. */
function useOverlayOpen() {
  const [open, setOpen] = useState(() => !!document.querySelector('.overlay, .popover'));
  useEffect(() => {
    const check = () => setOpen(!!document.querySelector('.overlay, .popover'));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return open;
}

/**
 * 미리보기 안의 브라우저. 실제 브라우저(WebView2)가 이 영역 위에 겹쳐 그려지고,
 * 사용자가 직접 조작할 수 있다(로그인 등). Claude 가 하는 브라우저 작업도 같은 화면에 나온다.
 */
export function BrowserView() {
  const box = useRef<HTMLDivElement>(null);
  const typing = useRef(false);
  const [draft, setDraft] = useState('');
  const observed = useRef<string | null>(null);
  const [navigation, setNavigation] = useState(0);
  const [actionError, setActionError] = useState(false);
  const [showError, setShowError] = useState(false);
  const overlay = useOverlayOpen();
  const visible = inTauri && !overlay && !showError;

  // 지금 보고 있는 주소를 따라간다 (Claude 가 이동해도 바뀐다)
  useEffect(() => {
    if (!inTauri) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const url = await browserUrl();
        if (dead) return;
        const next = url === 'about:blank' ? '' : url;
        // The bridge observes destinations, not who clicked or where.
        if (observed.current !== null && observed.current !== next && next) {
          setNavigation(n => n + 1);
          setActionError(false);
        }
        observed.current = next;
        if (!typing.current) setDraft(next);
      } catch { /* Retry on the next sample. */ }
      if (!dead) timer = setTimeout(poll, 1000);
    };
    void poll();
    return () => { dead = true; clearTimeout(timer); };
  }, []);

  // 브라우저를 이 영역 위치에 맞춘다
  useLayoutEffect(() => {
    const hide = () => void browserHide().catch(() => {});
    if (!visible) { hide(); return; }
    let last = '', retired = false;
    const sync = () => {
      const el = box.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
      if (key === last) return;
      last = key;
      void browserShow(r.x, r.y, r.width, r.height).catch(() => {
        if (!retired && key === last) setShowError(true);
      });
    };
    sync();
    const id = setInterval(sync, 250);
    const ro = new ResizeObserver(sync);
    if (box.current) ro.observe(box.current);
    window.addEventListener('resize', sync);
    return () => { retired = true; clearInterval(id); ro.disconnect(); window.removeEventListener('resize', sync); hide(); };
  }, [visible]);

  const run = (action: Promise<void>) => {
    setActionError(false);
    void action.catch(() => setActionError(true));
  };
  const go = () => {
    const t = draft.trim();
    if (!t) return;
    typing.current = false;
    run(browserGo(t));
  };

  return (
    <div className="browserpane">
      <div className="browserbar">
        <IconButton label="뒤로" onClick={() => run(browserAction('back'))}><BackIcon /></IconButton>
        <IconButton label="앞으로" onClick={() => run(browserAction('forward'))}><ChevronIcon /></IconButton>
        <IconButton label="새로고침" onClick={() => run(browserAction('reload'))}><RefreshIcon /></IconButton>
        <input
          className="addr" aria-label="브라우저 주소" autoComplete="off" value={draft} placeholder="주소를 입력하세요" spellCheck={false}
          onFocus={() => { typing.current = true; }}
          onBlur={() => { typing.current = false; }}
          onChange={e => { typing.current = true; setDraft(e.target.value); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') { go(); e.currentTarget.blur(); }
            if (e.key === 'Escape') {
              setDraft(observed.current ?? '');
              setActionError(false);
              e.currentTarget.blur();
            }
          }}
        />
        <button onClick={go} disabled={!draft.trim()}>이동</button>
        {navigation > 0 && <span key={navigation} aria-hidden="true" className="browser-visit" />}
      </div>
      {actionError && <p role="status" className="browser-error">페이지를 열지 못했어요. 주소를 확인해 주세요.</p>}
      <div ref={box} className="browserview">
        {showError && <div className="stage-notice" role="status">
          브라우저를 표시하지 못했어요.
          <button onClick={() => setShowError(false)}>다시 시도</button>
        </div>}
        {!inTauri && <p className="empty">실제 앱에서는 이 자리에 브라우저가 나옵니다.</p>}
      </div>
    </div>
  );
}
