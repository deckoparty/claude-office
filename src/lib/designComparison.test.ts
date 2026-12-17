import { describe, expect, it, vi } from 'vitest';
import { designGuide, designRecord, finishDesign, isDesignPng, publicDesignText, readDesignComparison, safeDesignPath } from './designComparison';
import type { Activity, OfficeData } from '../types';
const run = 'office_142b3a02-66e0-486e-9d13-58c77087dcfa';
const another = 'office_242b3a02-66e0-486e-9d13-58c77087dcfa';
const folder = 'output/design-variants/' + run;
const sha = (i:number) => String(i).repeat(64);
const ideas = [{label:'따뜻한 흑연',path:folder + '/a.png',caption:'따뜻한 먹색'},
  {label:'물가의 밤',path:folder + '/b.png'}, {label:'보랏빛 안개',path:folder + '/c.png'}];
const title = '어두운 배경 세 가지';
const scope = { project:'one',requestId:run,activity:ideas.map((idea, i): Activity => ({
  id:'a'+i,at:'2026-12-17T00:00:00Z',req:run,kind:'tool',tool:'Write',label:'파일 저장',detail:idea.path,
})) };
const options = ideas.map((o,i) => ({...o,sha256:sha(i+1)}));
const design = {title, options};
const reply = (options:unknown = ideas, extra = {}) => '세 가지 시안을 준비했어요.\n\n' + '```toru-design-v1\n' + JSON.stringify({title,options,...extra}) + '\n```';

describe('private design comparisons', () => {
  it('gives only a requested design run its own immutable output folder', () => {
    expect(designGuide('현재 상태를 알려줘',run)).toBe('');
    expect(designGuide('시안 3개를 보여줘',another)).not.toContain(folder + '/');
    expect(designGuide('디자인 시안 3개를 보여줘',run)).toContain(folder + '/graphite.png');
    expect(designGuide('시안 3개를 보여줘','../../root')).toBe('');
  });

  it('never renders structured paths as answer text, including unfinished streams', () => {
    expect(publicDesignText(reply())).toBe('세 가지 시안을 준비했어요.');
    expect(publicDesignText('문장\n```toru-design-v1\n{"title"')).toBe('문장');
    expect(publicDesignText('문장\n```js\na()\n```')).toContain('a()');
  });

  it('requires three different local write receipts and exact raster fingerprints', async () => {
    const inspect = vi.fn(async (_p:string,path:string) => ({sha256:sha(ideas.findIndex(i=>i.path===path)+1)}));
    const complete = await finishDesign(reply(), scope, inspect);
    expect(complete).toEqual({text:'세 가지 시안을 준비했어요.',design});
    expect(inspect).toHaveBeenCalledWith('one',ideas[2].path,{reported:ideas[2].path});
    inspect.mockClear();
    const noStage = await finishDesign(reply(), undefined, inspect);
    expect(noStage.design).toBeUndefined();
    expect(inspect).not.toHaveBeenCalled();
    const foreign = await finishDesign(reply(), {...scope, activity:scope.activity.map(a=>({...a,req:another}))}, inspect);
    expect(foreign.design).toBeUndefined();
    expect(inspect).not.toHaveBeenCalled();
  });

  it('a binary-output receipt can only try the current run folder, even with a real tool event', async () => {
    const inspect = vi.fn(async (_p:string,path:string) => ({sha256:sha(ideas.findIndex(i=>i.path===path)+1)}));
    const throughRendering = {...scope,activity:[{...scope.activity[0],tool:'Bash',detail:'not read by the review pipeline'}]};
    expect((await finishDesign(reply(), throughRendering, inspect)).design).toEqual(design);
    expect(inspect).toHaveBeenCalledWith('one',ideas[2].path,{runFolder:run});
    inspect.mockClear();
    const fabricated = ideas.map(idea=>({...idea,path:idea.path.replace(run,another)}));
    expect((await finishDesign(reply(fabricated), throughRendering, inspect)).design).toBeUndefined();
    expect(inspect).not.toHaveBeenCalled();
  });

  it('rejects duplicate or unsafe paths, unknown keys and same-bytes options', async () => {
    expect(safeDesignPath(folder + '/abc-3.png')).toBe(true);
    for (const suffix of ['../a.png','a.png?q=1','a.svg','a.png%20','A\\a.png','token-dump.png','a.b.png','a/.png']) {
      expect(safeDesignPath(folder + '/' + suffix)).toBe(false);
    }
    expect(safeDesignPath('https://example.com/a.png')).toBe(false);
    const inspect = vi.fn(async () => ({sha256:sha(2)}));
    expect((await finishDesign(reply([ideas[0],ideas[0]]), scope, inspect)).design).toBeUndefined();
    expect((await finishDesign(reply(ideas,{project:'steal-other',autoApply:true}), scope, inspect)).design).toBeUndefined();
    expect(inspect).not.toHaveBeenCalled();
    expect((await finishDesign(reply(), scope, inspect)).design).toBeUndefined();
    expect(inspect).toHaveBeenCalledTimes(3);
  });

  it('does not transfer a manifest across workspaces or into another saved conversation', () => {
    const data = {
      projects: [{id:'one',messages:[{id:'m',role:'assistant',design}],history:[{messages:[{id:'old',role:'assistant',design}]}]},
        {id:'other',messages:[{id:'m',role:'user',design}]}],
      office:[{runs:[{project:'one',id:'o',state:'done',design},{project:'other',id:'stopped',state:'stopped',design}]}],
    } as unknown as OfficeData;
    expect(designRecord(data,{source:'drop',project:'one',id:'m'})?.design).toEqual(design);
    expect(designRecord(data,{source:'main',project:'one',id:'o'})?.design).toEqual(design);
    for (const p of [{source:'main',project:'other',id:'o'}, {source:'main',project:'other',id:'stopped'},
      {source:'drop',project:'other',id:'m'}, {source:'drop',project:'one',id:'old'}, {source:'main',project:'one',id:'m'}] as const)
      expect(designRecord(data,p)).toBeUndefined();
  });

  it('checks the exact version and only allows inert PNG data to be placed on the screen', () => {
    expect(isDesignPng({sha256:sha(1),data:'data:image/png;base64,YQ=='},sha(2))).toBe(false);
    expect(isDesignPng({sha256:sha(2),data:'data:image/svg+xml;base64,YQ=='},sha(2))).toBe(false);
    expect(isDesignPng({sha256:sha(2),data:'https://example.com/a.png'},sha(2))).toBe(false);
    expect(isDesignPng({sha256:sha(2),data:'data:image/png;base64,YQ=='},sha(2))).toBe(true);
    expect(readDesignComparison({...design,choice:{sha256:sha(1),path:ideas[1].path,at:'2026-12-17T00:00:00Z'}})?.choice).toBeUndefined();
  });
});
