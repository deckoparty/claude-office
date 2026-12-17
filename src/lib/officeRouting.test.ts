import { describe, expect, it } from 'vitest';
import { planConversation } from './officeRouting';
import { GENERAL_SCOPE, type OfficeRun, type OfficeTurn } from './officeRuns';

const catalog = [
  {id:'cloth',name:'트윌룸',goal:'중고 의류 입고 검수'},
  {id:'slides',name:'덱코',goal:'슬라이드 요금제와 구독 결제'},
  {id:'game',name:'덱코랜드',goal:'친구 협동 던전 전투'},
];
const run = (id: string, project: string|null):OfficeRun => ({
  id,project,title:'작업',request:'검수',provider:'claude',state:'done',at:'2026-12-17T00:00:00Z',
});
const turn = (runs: OfficeRun[]):OfficeTurn => ({id:'last',at:'',text:'지난 대화',runs});

describe('the main conversation coordinator', () => {
  it('sends independent questions and tasks only to the conversation or their registered Drops', () => {
    const plan=planConversation('안녕. 트윌룸 입고를 확인하고, 덱코에서 결제창을 고쳐 줘.\n덱코랜드는 배포 전에 승인 받아 줘.',catalog);
    expect(plan.tasks.map(t=>[t.project,t.review])).toEqual([[undefined,false], ['cloth',false], ['slides',false], ['game',true]]);
    expect(plan.tasks[0].request).toBe('안녕.');
    expect(plan.tasks[1].request).not.toContain('덱코');
    expect(plan.tasks[2].request).not.toContain('덱코랜드');
    expect(plan.holds).toEqual([]);
  });

  it('routes everyday language from distinctive local terms without requiring an @', () => {
    expect(planConversation('입고 검수 목록을 정리해 줘.',catalog).tasks[0]?.project).toBe('cloth');
    expect(planConversation('덱코의 타이틀을 고쳐 줘.',catalog).tasks[0]?.project).toBe('slides');
    expect(planConversation('던전 전투 이펙트를 개선해 줘.',catalog).tasks[0]?.project).toBe('game');
    expect(planConversation('덱코랜드는 어떤 게임인지 설명해 줘.',catalog).tasks[0]?.mode).toBe('conversation');
    expect(planConversation('비 오는 날 뭐 하지?',catalog).tasks[0]?.mode).toBe('conversation');
    expect(planConversation('재미있는 농담 하나 만들어 줘.',catalog).tasks[0]?.mode).toBe('conversation');
  });

  it('asks only for unresolved targets and never assigns a cross-project task or outside folder', () => {
    const plan=planConversation('입고 검수를 개선해 줘.\n덱코와 덱코랜드를 비교하고 알맞게 수정해 줘.',catalog);
    expect(plan.tasks.map(t=>t.project)).toEqual(['cloth']);
    expect(plan.holds[0]?.options).toEqual(['slides','game']);
    expect(planConversation('트윌룸에서 /Users/Someone/Desktop 찾아봐.',catalog).tasks).toEqual([]);
    expect(planConversation('@임의키 빌드해 줘.',catalog).holds[0]?.kind).toBe('choose');
    expect(planConversation('@트윌룸과 @임의키 빌드해 줘.',catalog).holds[0]?.kind).toBe('choose');
    expect(planConversation("트윌룸에서 '/Users/Someone/Desktop'을 확인해 줘.",catalog).tasks).toEqual([]);
    expect(planConversation('트윌룸 입고 검수해 줘.',[...catalog,{id:'another',name:'트윌룸',goal:''}]).holds[0]?.kind).toBe('choose');
    expect(planConversation('트윌룸 수정해 줘.',catalog,[],'cloth/../slides').invalid).toBe('scope');
  });

  it('proposes but never creates a new Drop in the parser; external intents stay gated', () => {
    expect(planConversation('새 날씨 달력 앱을 만들어 줘.',catalog)).toEqual({
      tasks:[],holds:[{kind:'new',title:'날씨 달력 앱',request:'새 날씨 달력 앱을 만들어 줘.'}],
    });
    expect(planConversation('기존 작업에서 파일을 고쳐 줘.',catalog).holds[0]?.kind).toBe('choose');
    expect(planConversation('덱코랜드 PR 병합해 줘.',catalog).tasks[0]?.review).toBe(true);
    expect(planConversation('덱코를 아무 도구 없이 설명해 줘.',catalog,[],GENERAL_SCOPE).tasks[0]?.mode).toBe('conversation');
  });

  it('learns recurring local subjects only from repeated explicit assignments', () => {
    const emptyCatalog=catalog.map(p=>({...p,goal:''}));
    const history=[
      turn([{...run('one','cloth'),routedBy:'named',request:'트윌룸 입고 검수 버튼을 개선해 줘'}]),
      turn([{...run('two','cloth'),routedBy:'confirmed',request:'입고 검수 시안을 정리해 줘'}]),
    ];
    expect(planConversation('입고 검수 화면 개선해 줘',emptyCatalog,history.slice(0,1)).holds[0]?.kind).toBe('choose');
    expect(planConversation('입고 검수 화면 개선해 줘',emptyCatalog,history).tasks[0]).toMatchObject({project:'cloth',routedBy:'history'});
    expect(planConversation('입고 검수 화면 개선해 줘',emptyCatalog,[...history,turn([
      {...run('three','slides'),routedBy:'named',request:'덱코 입고 검수 테스트해 줘'},
    ])]).holds[0]?.options).toEqual(['cloth','slides']);
  });

  it('links only an intentional continuation to the exact prior task, never by tab or the last random job', () => {
    const saved=[turn([run('work','cloth')])];
    expect(planConversation('그거 이어서 검토해 줘.',catalog,saved).tasks[0]).toMatchObject({project:'cloth',follow:'work'});
    expect(planConversation('트윌룸 새 재고 화면을 고쳐 줘.',catalog,saved).tasks[0]?.follow).toBeUndefined();
    expect(planConversation('이어서 정리해 줘.',catalog,[...saved,turn([run('ordinary',null)])]).holds[0]?.kind).toBe('choose');
    expect(planConversation('이어서 정리해 줘.',catalog,[turn([run('x','cloth'),run('y','game')])]).holds[0]?.kind).toBe('choose');
  });
});
