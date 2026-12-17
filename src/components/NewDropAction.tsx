import './NewDropAction.css';

export function NewDropMark() {
  return <svg className="new-drop-mark" width="33" height="33" viewBox="0 0 32 32"
    fill="none" aria-hidden="true" focusable="false">
    <circle cx="14.2" cy="16.7" r="9.45" fill="var(--new-drop-glass)" />
    <path className="new-drop-edge" d="M23.5 17.7a9.4 9.4 0 1 1-8.2-10.33"
      stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    <path className="new-drop-reflection" d="M8.12 15.32a6.18 6.18 0 0 1 3.16-3.93"
      stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    <path className="new-drop-plus" d="M23.85 3.9v8.8m-4.4-4.4h8.8"
      stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
  </svg>;
}

export function NewDropAction({ onClick, label = '새 방울', iconOnly = false }: {
  onClick: () => void; label?: string; iconOnly?: boolean;
}) {
  return <button type="button" className={iconOnly ? 'new-drop-action new-drop-compact' : 'new-drop-action'}
    aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} aria-haspopup="dialog" onClick={onClick}>
    {!iconOnly && <span className="new-drop-label">{label}</span>}
    <NewDropMark />
  </button>;
}
