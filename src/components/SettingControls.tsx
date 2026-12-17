import { useId, type ReactNode } from 'react';

export function SettingTick({ className }: { className?: string }) {
  return <svg className={className} width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="m3.75 8.25 2.65 2.65 5.85-5.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function SettingSwitch({ title, detail, checked, disabled, onChange, className = '' }: {
  title: ReactNode; detail?: ReactNode; checked: boolean; disabled?: boolean;
  onChange: (value: boolean) => void; className?: string;
}) {
  const id = useId();
  return <label className={'setting-switch ' + className}>
    <span className="setting-switch-copy"><b id={id}>{title}</b>{detail && <small id={id + "-detail"}>{detail}</small>}</span>
    <input className="setting-native-input" type="checkbox" role="switch" aria-labelledby={id} aria-describedby={detail ? id + "-detail" : undefined} checked={checked} disabled={disabled}
      onChange={e => onChange(e.target.checked)} />
    <span aria-hidden="true" className="setting-switch-track"><i /></span>
  </label>;
}
