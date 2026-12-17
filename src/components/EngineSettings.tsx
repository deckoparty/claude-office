import { useState } from 'react';
import { inTauri } from '../lib/bridge';
import { allowsDirect, connectionLabel, ENGINES, OFFICE_PROVIDER, providerName } from '../lib/providers';
import { useStore } from '../store';
import { RefreshIcon } from './Icons';

export function EngineSettings() {
  const { agents, settings, setSettings, refreshAgents } = useStore();
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState('');
  const scan = async () => {
    setScanning(true);
    try { await refreshAgents(); setNotice('설치 상태를 다시 확인했어요.'); }
    finally { setScanning(false); }
  };
  return <section className="engine-settings">
    <header className="engine-settings-head">
      <h4>실행기</h4>
      {inTauri && <button type="button" className="engine-rescan" disabled={scanning} onClick={() => void scan()}><RefreshIcon />다시 확인</button>}
    </header>
    <div className="engine-current">
      <div><b>메인 대화</b><small>작업 폴더에서만 제한 실행</small></div>
      <span>{providerName(OFFICE_PROVIDER)}</span>
    </div>
    <fieldset>
      <legend>프로젝트 대화</legend>
      {ENGINES.filter(engine => allowsDirect(engine.id)).map(engine => {
        const installed = agents[engine.id]?.installed;
        const usable = !!installed || !inTauri;
        return <label className="engine-option" key={engine.id} data-selected={settings.provider === engine.id || undefined}>
          <input type="radio" name="direct-engine" aria-label={engine.name} checked={settings.provider === engine.id}
            disabled={!usable} onChange={() => {
              if (!allowsDirect(engine.id)) return;
              try { setSettings({ provider: engine.id }); setNotice(engine.name + '를 프로젝트 대화에 사용해요.'); }
              catch { setNotice('실행기 설정을 저장하지 못했어요.'); }
            }} />
          <span>{engine.name}</span><small>{connectionLabel(engine, agents[engine.id], inTauri)}</small>
        </label>;
      })}
    </fieldset>
    <div className="engine-upcoming">
      {ENGINES.filter(engine => engine.scope === 'discovery').map(engine => (
        <div className="engine-option" key={engine.id}><span>{engine.name}</span>
          <small>{connectionLabel(engine, agents[engine.id], inTauri)}</small></div>
      ))}
    </div>
    <p className="engine-note">{notice || (inTauri ? '설치 여부만 확인해요. 로그인 상태와 사용량은 실행기에서 관리해요.' : '이 화면은 개발 미리보기예요. 실제 실행기를 호출하지 않아요.')}</p>
    <span className="sr-only" role="status">{notice}</span>
  </section>;
}
