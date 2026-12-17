import { useEffect, useId, useState } from 'react';
import { inTauri } from '../lib/bridge';
import { useStore } from '../store';
import { allowsDirect, conversationEngine, providerName, type Provider } from '../lib/providers';
import { totalTokens } from '../lib/usage';
import { CloseIcon, UsageIcon } from './Icons';
import { Popover } from './Popover';
import './UsageBar.css';

const number = new Intl.NumberFormat('ko-KR');
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
const time = new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const windows: Record<string, string> = { five_hour: '5시간', seven_day: '7일', seven_day_opus: '7일 · Opus', overage: '추가 사용량' };

function useEngineSelection() {
  const main = useStore(s => s.view !== 'work');
  const engine = useStore(s => main ? s.settings.engine : conversationEngine(s.settings.engine, s.data.projects.find(p => p.id === s.activeId)));
  const installation = useStore(s => !engine ? undefined : main ? s.agents[engine]?.office_installed : s.agents[engine]?.installed);
  return { engine, installation };
}

function TokenValue({ value }: { value?: number }) {
  return <span>{value === undefined ? '미제공' : number.format(value)}</span>;
}

/** Account limits are supplied opportunistically by the CLI, not polled or estimated. */
export function UsageControl({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const { engine } = useEngineSelection();
  const byEngine = useStore(s => s.data.usageByEngine);
  const source = useStore(s => s.rateLimits);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const labelId = useId();
  const [filter, setFilter] = useState<Provider | null>(null);
  const chosen = engine ? providerName(engine) : '실행기 선택';
  const chosenTotal = totalTokens(engine ? byEngine?.[engine]?.usage : undefined);
  const selected = filter ?? engine;
  const sample = selected ? byEngine?.[selected] : undefined;
  const total = totalTokens(sample?.usage);
  const otherReports = Object.keys(byEngine ?? {}).filter(allowsDirect).filter(p => p !== engine);
  const limits = selected === 'claude' ? Object.values(source).filter(x => !x.resetsAt || x.resetsAt * 1000 > clock) : [];
  useEffect(() => {
    if (!anchor) return;
    setClock(Date.now());
    const timer = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [anchor]);
  useEffect(() => { onOpenChange?.(!!anchor); }, [anchor, onOpenChange]);
  const close = (restore = false) => {
    if (restore) anchor?.focus();
    setAnchor(null);
  };
  return <>
    <button className="usage-trigger" type="button" aria-haspopup="dialog" aria-expanded={!!anchor}
      aria-label={`사용량 보기 · ${chosen}${chosenTotal !== undefined ? ' · ' + number.format(chosenTotal) + ' 토큰' : ''}`}
      title="사용량 보기" onClick={e => { setFilter(null); setAnchor(anchor ? null : e.currentTarget); }}>
      <UsageIcon /><span>{chosen}</span>{chosenTotal !== undefined && <b>{compact.format(chosenTotal)}</b>}
    </button>
    {anchor && <Popover anchor={anchor} onClose={() => close()} align="right" minWidth={294} focusWithin>
      <section className="usage-panel" role="dialog" aria-labelledby={labelId}>
        <header><h2 id={labelId}>사용량</h2>
          <button type="button" className="iconbtn" aria-label="사용량 닫기" onClick={() => close(true)}><CloseIcon /></button>
        </header>
        <div className="usage-engine"><b>{selected ? providerName(selected) : chosen}</b>
          <small>{selected && selected !== engine ? '다른 실행기 기록' : engine ? '선택한 실행기' : '메인 대화'}</small></div>
        {!!otherReports.length && <div className="usage-switch" aria-label="사용량 실행기 선택">
          {engine && <button type="button" aria-pressed={selected === engine} onClick={() => setFilter(null)}>{chosen}</button>}
          {otherReports.map(p => <button type="button" key={p} aria-pressed={selected === p} onClick={() => setFilter(p)}>{providerName(p)}</button>)}
        </div>}
        {sample ? <>
          <p className="usage-subtitle">최근 측정된 요청 · <time dateTime={sample.requestAt}>{time.format(new Date(sample.requestAt))}</time></p>
          <dl className="usage-breakdown">
            <div><dt>입력</dt><dd><TokenValue value={sample.usage.inputTokens} /></dd></div>
            <div><dt>출력</dt><dd><TokenValue value={sample.usage.outputTokens} /></dd></div>
            <div><dt>총 토큰</dt><dd><TokenValue value={total} /></dd></div>
          </dl>
          {!!(sample.usage.cacheReadTokens || sample.usage.cacheWriteTokens) && <p className="usage-note">
            입력에 포함된 캐시
            {sample.usage.cacheReadTokens !== undefined && ' · 읽기 ' + number.format(sample.usage.cacheReadTokens)}
            {sample.usage.cacheWriteTokens !== undefined && ' · 쓰기 ' + number.format(sample.usage.cacheWriteTokens)}
          </p>}
          {sample.usage.costUsd !== undefined && <p className="usage-note">실행기 보고 비용 · ${sample.usage.costUsd.toFixed(3)}</p>}
        </> : <p className="usage-empty">{!inTauri ? '브라우저 미리보기에는 실제 사용량이 없어요.' :
          !engine ? '실행기를 고른 뒤 요청을 보내면 여기에 표시해요.' : '이 실행기에서 받은 토큰 기록이 아직 없어요.'}</p>}
        {!!limits.length && <section className="usage-limits" aria-label="실행기가 보고한 한도">
          <h3>실행기가 보고한 한도</h3>
          {limits.map(l => {
            const percent = l.utilization === undefined ? undefined : Math.round(l.utilization * 100);
            return <div key={l.kind} className="usage-limit">
              <div><b>{windows[l.kind] ?? '계정 한도'}</b>
                <span>{percent !== undefined ? percent + '%' : l.status === 'rejected' ? '한도 도달' : l.status === 'allowed_warning' ? '한도 임박' : '사용률 미제공'}</span></div>
              {percent !== undefined && <progress aria-label={(windows[l.kind] ?? '계정 한도') + ' 사용률'} max={100} value={percent} />}
              {l.resetsAt && <small>{time.format(new Date(l.resetsAt * 1000))} 초기화</small>}
            </div>;
          })}
        </section>}
      </section>
    </Popover>}
  </>;
}

/** Only activity status stays in the footer; usage lives in the upper toolbar. */
export function UsageBar() {
  const { engine, installation } = useEngineSelection();
  const running = useStore(s => s.running.length);
  const turns = useStore(s => s.data.office);
  const runs = turns?.flatMap(t => t.runs) ?? [];
  const general = runs.some(r => r.project === null && r.state === 'running');
  const review = runs.filter(r => r.state === 'review').length;
  const statuses = [running ? `작업 ${running}개 진행 중` : '', general ? '답변 중' : '', review ? `검토 대기 ${review}개` : ''].filter(Boolean);
  const status = statuses.join(' · ') || (!inTauri ? '브라우저 미리보기' : !engine ? '실행기를 선택해 주세요' : installation === false ? '실행기 설치 필요' : '대기 중');
  return <footer className="space-status" data-busy={running || general || undefined} role="status" aria-live="polite">
    <i aria-hidden="true" /><span>{status}</span>
  </footer>;
}
