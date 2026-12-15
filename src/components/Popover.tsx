import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Keep a nested panel by its trigger, including window resizing and list updates. */
export function Popover({ anchor, onClose, children, align = 'left', minWidth, focusWithin = false }: {
  anchor: HTMLElement; onClose: () => void; children: ReactNode; align?: 'left' | 'right'; minWidth?: number; focusWithin?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const popup = box.current;
    if (!popup) return;
    const place = () => {
      const a = anchor.getBoundingClientRect();
      const w = popup.offsetWidth;
      const naturalHeight = Math.min(320, popup.scrollHeight + 2);
      const below = window.innerHeight - a.bottom - 14;
      const above = a.top - 14;
      const up = below < naturalHeight && above > below;
      const height = Math.max(0, Math.min(320, up ? above : below));
      const left = Math.max(8, Math.min(align === 'right' ? a.right - w : a.left, window.innerWidth - w - 8));
      const top = up ? Math.max(8, a.top - Math.min(height, naturalHeight) - 6) : a.bottom + 6;
      const width = Math.min(Math.max(0, window.innerWidth - 16), Math.max(minWidth ?? 0, anchor.offsetWidth));
      setPos(current => current?.left === left && current.top === top && current.width === width && current.height === height
        ? current : { left, top, width, height });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(anchor);
    ro.observe(popup);
    const content = popup.firstElementChild;
    if (content) ro.observe(content);
    window.addEventListener('resize', place);
    return () => { ro.disconnect(); window.removeEventListener('resize', place); };
  }, [anchor, align, minWidth]);

  const placed = !!pos;
  useLayoutEffect(() => {
    const popup = box.current;
    if (!placed || !focusWithin || !popup || popup.contains(document.activeElement)) return;
    const first = popup.querySelector<HTMLElement>('[aria-current="true"], button:not([disabled]), a[href], input:not([disabled])');
    // Prefer the current session, without changing Select's own arrow-key mode.
    (popup.querySelector<HTMLElement>('[aria-current="true"]') ?? first ?? popup).focus();
  }, [placed, focusWithin]);

  useEffect(() => {
    const outside = (target: EventTarget | null) => target instanceof Node && !box.current?.contains(target) && !anchor.contains(target);
    const down = (e: PointerEvent) => { if (outside(e.target)) onClose(); };
    const focus = (e: FocusEvent) => { if (focusWithin && outside(e.target)) onClose(); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return;
      const active = document.activeElement;
      if (document.querySelectorAll('.popover').length > 1 && active && outside(active)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
      if (anchor.isConnected) anchor.focus();
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', key, true);
    };
  }, [anchor, onClose, focusWithin]);

  return (
    <div ref={box} className="popover" tabIndex={focusWithin ? -1 : undefined} style={{
      left: pos?.left ?? 0, top: pos?.top ?? 0, minWidth: pos?.width ?? minWidth, maxHeight: pos?.height,
      visibility: placed ? 'visible' : 'hidden',
    }}>{children}</div>
  );
}
