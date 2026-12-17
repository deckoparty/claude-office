import { useEffect, useState } from 'react';
import { inTauri } from '../lib/bridge';
import { useStore } from '../store';
import { providerName } from '../lib/settings';

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const KIND: Record<string, string> = { five_hour: '5시간', seven_day: '주간', seven_day_opus: '주간 Opus', overage: '초과분' };

function resetText(resetsAt?: number): string {
  if (!resetsAt) return '';
  const s = Math.max(0, resetsAt - Date.now() / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분 뒤 초기화` : `${m}분 뒤 초기화`;
}

/**
 * 하단 사용량 표시줄. 앱 셸에 항상 붙어 있다 — 작업 중에도, 모달이 떠 있을 때도,
 * 한가할 때도 사라지지 않는다 (조건부 렌더링 금지).
 */
export function UsageBar() {
  const { data, session, rateLimits, running, agents, settings, view } = useStore();
  const main = view !== "work";
  const provider = main ? settings.officeProvider : settings.provider;
  const me = provider ? agents[provider] : undefined;
  const installed = main ? me?.office_installed : me?.installed;
  const name = provider ? providerName(provider) : "";
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const busy = data.projects.filter((p) => running.includes(p.id));
  const held = data.office?.flatMap(t => t.runs).filter(r => r.state === 'review').length ?? 0;
  const working = busy.length ? busy.length + '개 작업 중' : '';
  const status = [working, held ? held + '개 검토 대기' : ''].filter(Boolean).join(' · ');
  const total = data.usage.inputTokens + data.usage.outputTokens;
  const limits = provider === 'claude' ? Object.values(rateLimits) : [];

  return (
    <footer className={`usagebar ${busy.length ? 'busy' : ''}`} role="status" aria-live="polite">
      <div className="ub-state">
        <i className="ub-dot" />
        {status ? <b title={busy.map((p) => p.name).join(', ')}>{status}</b>
          : <span>{!inTauri ? '브라우저 미리보기' : !provider ? '실행기 선택 필요' : installed === false ? `${name} 설치 필요` : `${name} 대기 중`}</span>}
      </div>
      <div className="ub-limits">
        {limits.map((l) => {
          const pct = Math.round((l.utilization ?? 0) * 100);
          return (
            <span key={l.kind} className="ub-limit" title={resetText(l.resetsAt)}>
              {KIND[l.kind] ?? l.kind}
              <span className="ub-track"><span style={{ width: `${pct}%` }} className={pct > 85 ? 'hot' : ''} /></span>
              {l.utilization == null ? l.status : `${pct}%`}
            </span>
          );
        })}
      </div>
      <div className="ub-nums">
        <span>이번 실행 <b>{fmt(session.tokens)}</b> 토큰{provider === "claude" && <> · ${session.costUsd.toFixed(3)}</>}</span>
        <span className="ub-dim">누적 {fmt(total)} 토큰 · {data.usage.runs}회</span>
      </div>
    </footer>
  );
}
