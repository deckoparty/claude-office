import { useState } from 'react';
import { inTauri } from '../lib/bridge';
import { allowsDirect, allowsOffice, connectionLabel, ENGINES, providerName } from '../lib/providers';
import { useStore } from '../store';
import { SettingTick } from './SettingControls';
import { ChevronIcon, RefreshIcon } from './Icons';

export function EngineSettings() {
  const { agents, settings, setSettings, refreshAgents } = useStore();
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState('');
  const scan = async () => {
    setScanning(true);
    try { await refreshAgents(); setNotice('설치 상태를 다시 확인했어요.'); }
    catch { setNotice('설치 상태를 확인하지 못했어요.'); }
    finally { setScanning(false); }
  };
  return <section className="engine-settings">
    <header className="engine-settings-head">
      <h4>실행기</h4>
      {inTauri && <button type="button" className="engine-rescan" disabled={scanning} onClick={() => void scan()}><RefreshIcon />다시 확인</button>}
    </header>
    <fieldset>
      <legend>메인 대화</legend>
      <div className="engine-set-note">{settings.officeProvider
        ? '새 요청부터 적용돼요. 진행 중이거나 다시 여는 작업은 원래 실행기를 유지해요.'
        : 'Claude 없이도 시작할 수 있어요. 새 요청에 쓸 실행기를 골라 주세요.'}</div>
      {ENGINES.filter(engine => allowsOffice(engine.id)).map(engine => {
        const id = engine.id;
        const installed = agents[id]?.office_installed;
        return <label className="engine-option" key={id} data-selected={settings.officeProvider === id || undefined}>
          <input className="setting-native-input" type="radio" name="office-engine" aria-label={engine.name} checked={settings.officeProvider === id}
            disabled={inTauri && !installed} onChange={() => {
              if (!allowsOffice(id)) return;
              try { setSettings({ officeProvider: id }); setNotice(engine.name + '를 메인 대화에 사용해요.'); }
              catch { setNotice('실행기 설정을 저장하지 못했어요.'); }
            }} />
          <span aria-hidden="true" className="engine-mark"><SettingTick /></span>
          <span className="engine-label">{engine.name}</span><small>{inTauri && agents[id]?.installed && installed === false && id === "codex"
            ? "네이티브 CLI 필요" : connectionLabel(engine, installed === undefined ? undefined : { installed }, inTauri)}</small>
        </label>;
      })}
    </fieldset>
    <label className="engine-project-choice">
      <span><b>스페이스 대화</b><small>스페이스를 직접 열었을 때 사용하는 실행기</small></span>
      <span className="engine-select"><select aria-label="스페이스 대화 실행기" value={settings.provider} onChange={e => {
        if (!allowsDirect(e.target.value)) return;
        try { setSettings({ provider: e.target.value }); setNotice(providerName(e.target.value) + '를 스페이스 대화에 사용해요.'); }
        catch { setNotice('실행기 설정을 저장하지 못했어요.'); }
      }}>
        {ENGINES.filter(e => allowsDirect(e.id)).map(engine => (
          <option value={engine.id} key={engine.id} disabled={inTauri && agents[engine.id]?.installed !== true}>
            {engine.name}{inTauri && !agents[engine.id]?.installed ? ' · 설치 필요' : ''}
          </option>
        ))}
      </select><ChevronIcon /></span>
    </label>
    <div className="engine-upcoming" aria-label="연결 준비 중">
      {ENGINES.filter(engine => engine.scope === 'discovery').map(engine => (
        <div className="engine-option" key={engine.id}><span>{engine.name}</span>
          <small>{connectionLabel(engine, agents[engine.id], inTauri)}</small></div>
      ))}
    </div>
    <p className="engine-note" role="status">{notice || (inTauri
      ? '설치 여부만 표시해요. 로그인과 사용량은 각 실행기에서 확인할 수 있어요.'
      : '브라우저 미리보기에서는 실제 실행기를 호출하지 않아요.')}</p>
  </section>;
}
