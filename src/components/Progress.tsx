import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { Answer } from './Answer';
import { buildJournal } from '../lib/journal';
import type { Project } from '../types';
import { Team } from './Team';
import { WorkStage } from './WorkStage';
import { conversationEngine } from '../lib/providers';
import { ChevronIcon } from './Icons';


const TAG: Record<string, string> = { Write: '작성', Edit: '수정', Read: '읽기', Bash: '실행', WebFetch: '웹', WebSearch: '웹', Glob: '검색', Grep: '검색', Agent: '위임' };
const STATUS: Record<string, string> = { running: '진행 중', done: '완료', error: '오류', stopped: '중지됨' };
const time = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** 진행 = 업무일지: 요청마다 한 일을 묶어 보여 준다. 화살표로 펼치면 정리한 내용과 세부 내역이 나온다. */
function Journal({ project, busy, requestId }: { project: Project; busy: boolean; requestId?: string }) {
  const team = useStore((s) => s.settings.team && conversationEngine(s.settings.engine, project) === 'claude');
  const entries = useMemo(() => buildJournal(requestId ? project.activity.filter(a => a.req === requestId) : project.activity, busy), [project.activity, busy, requestId]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { setOpen({}); }, [project.id]);

  return (
    <div className="feed">
      {team && <Team project={project} />}
      {entries.length === 0 && <p className="empty">대화에서 요청을 보내면 작업 과정이 여기에 표시됩니다.</p>}
      <ol className="journal">
        {entries.map((e, i) => {
          const isOpen = open[e.key] ?? i === 0;
          return (
            <li key={e.key} className={`jentry ${e.status} ${isOpen ? 'open' : ''}`}>
              <button className="jhead" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [e.key]: !isOpen })}>
                <span className="chev"><ChevronIcon /></span>
                <span className="jtitle">{e.title}</span>
                <span className="jstate">{e.status === 'running' && <i className="ub-dot" />}{STATUS[e.status]}</span>
              </button>
              <div className="jsub">
                <time>{time(e.at)}</time>
                {e.files.length > 0 && <span>파일 {e.files.length}개</span>}
                {e.runs > 0 && <span>명령 {e.runs}번</span>}
                {e.steps.length > 0 && !e.files.length && !e.runs && <span>작업 {e.steps.length}건</span>}
              </div>
              {isOpen && (
                <div className="jbody">
                  {e.summary && <div className="jsummary">{e.status === 'done' ? <Answer text={e.summary} summary openInOffice={!requestId} /> : e.summary}</div>}
                  {e.status === 'running' && !e.summary && <p className="jsummary dim">{e.steps.at(-1)?.label ?? '작업 중'}</p>}
                  {e.files.length > 0 && <p className="jfiles">{e.files.map((f) => <code key={f}>{f}</code>)}</p>}
                  {e.steps.length > 0 && (
                    <ol className="jsteps">
                      {e.steps.map((a) => (
                        <li key={a.id}>
                          <span className="tag">{TAG[a.tool ?? ''] ?? '작업'}</span>
                          <span className="jlabel">{a.label}</span>
                          <time>{new Date(a.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time>
                        </li>
                      ))}
                    </ol>
                  )}
                  {e.steps.length === 0 && !e.summary && e.status !== 'running' && <p className="jsummary dim">기록된 작업이 없습니다.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Progress({ project, hidden, requestId, officeScope }: { project: Project; hidden?: boolean; requestId?: string; officeScope?: boolean }) {
  const busy = useStore((s) => s.running.includes(project.id));
  return <WorkStage key={project.id} project={project} busy={busy} hidden={hidden} officeScope={officeScope}
    journal={<Journal project={project} busy={busy} requestId={requestId} />} />;
}
