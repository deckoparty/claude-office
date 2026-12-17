import { useState } from 'react';
import { useStore } from '../store';
import { inTauri, openPath } from '../lib/bridge';
import { APP_NAME } from '../lib/names';
import { AgentSettings } from './AgentSettings';
import { EngineSettings } from './EngineSettings';
import { SettingSwitch, SettingTick } from './SettingControls';
import { FolderIcon } from './Icons';
import './SpaceSettings.css';

const TABS = [
  { id: 'agent', name: '내 에이전트' }, { id: 'engines', name: '엔진' },
  { id: 'general', name: '일반' }, { id: 'store', name: '저장·복구' },
] as const;
export type SettingsTab = (typeof TABS)[number]['id'];
export type ColorMode = 'system' | 'light' | 'dark';
const THEMES: { id: ColorMode; name: string }[] = [
  { id: 'system', name: '시스템' }, { id: 'light', name: '밝게' }, { id: 'dark', name: '어둡게' },
];

export function Settings({ close, theme, setTheme, initial = 'general' }: { close: () => void; theme: ColorMode; setTheme: (t: ColorMode) => void; initial?: SettingsTab }) {
  const { data, settings, setSettings, goHome } = useStore();
  const [tab, setTab] = useState<SettingsTab>(initial);
  const [storageNotice, setStorageNotice] = useState('');
  const notClaude = settings.engine !== 'claude' && !data.projects.some(p => p.engine === 'claude' || p.agent === 'claude');
  const pending = data.office?.flatMap(t => t.runs).filter(r => r.state === 'interrupted').length ?? 0;

  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
    <div className="modal settings office-settings space-settings" role="dialog" aria-label="설정">
      <nav className="setnav" aria-label="설정 항목">
        <h3>{APP_NAME} 설정</h3>
        {TABS.map(t => <button key={t.id} className={tab === t.id ? 'on' : ''}
          aria-current={tab === t.id || undefined} data-modal-focus={tab === t.id || undefined}
          onClick={() => setTab(t.id)}>{t.name}</button>)}
      </nav>

      <div className="setbody">
        <div className="settings-panel" data-group={tab} key={tab}>
          {tab === 'agent' && <AgentSettings profile={settings.persona} save={persona => setSettings({ persona })} close={close} />}
          {tab === 'engines' && <EngineSettings />}
          {tab === 'general' && <section className="space-general">
            <h4>일반</h4>
            <h5 id="appearance-heading">화면 모드</h5>
            <div className="themes" role="group" aria-labelledby="appearance-heading">
              {THEMES.map(t => <button key={t.id} className={`theme ${t.id} ${theme === t.id ? 'on' : ''}`} aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
                <span className="swatch" aria-hidden="true"><i /><i /></span>
                <span className="theme-caption"><b className="theme-name">{t.name}</b>{theme === t.id && <SettingTick />}</span>
              </button>)}
            </div>
            <h5>작업</h5>
            <SettingSwitch title="절약 모드" detail="추론 수준을 낮춰요. Claude는 실행당 $0.50로 제한돼요."
              checked={settings.saver} onChange={saver => setSettings({ saver })} />
            <SettingSwitch title="방울 대화에서 팀으로 작업"
              detail={notClaude ? '방울 실행기가 Claude일 때만 사용할 수 있어요.' : '큰 일을 여러 에이전트에게 나눠 맡겨요.'}
              checked={settings.team && !notClaude} disabled={notClaude} onChange={team => setSettings({ team })} />
          </section>}
          {tab === 'store' && <section className="space-storage">
            <h4>저장·복구</h4>
            <div className="space-store-row">
              <div><b>저장 위치</b><small>{inTauri ? '문서 / ClaudeOffice' : '이 브라우저의 미리보기 데이터'}</small></div>
              {inTauri && <button type="button" onClick={() => {
                setStorageNotice(''); void openPath().catch(() => setStorageNotice('저장 폴더를 열지 못했어요.'));
              }}><FolderIcon />폴더 열기</button>}
            </div>
            {!!storageNotice && <p role="status">{storageNotice}</p>}
            <div className="space-store-row">
              <div><b>복구 대기</b><small>{pending ? `다시 이어갈 수 있는 작업 ${pending}개` : '복구할 작업이 없어요.'}</small></div>
              {!!pending && <button type="button" onClick={() => { close(); goHome(); }}>메인 대화에서 보기</button>}
            </div>
            <p className="settings-detail">실행 중인 앱을 최소화하면 작업이 계속돼요. 앱을 완전히 닫으면 작업을 멈추고, 다시 열었을 때 저장된 요청부터 이어갈 수 있어요.</p>
          </section>}
        </div>
        {tab !== "agent" && <footer className="settings-footer"><button type="button" onClick={close}>닫기</button></footer>}
      </div>
    </div>
  </div>;
}
