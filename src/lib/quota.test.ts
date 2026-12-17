import { describe, it, expect } from 'vitest';
import { liveQuota, readCodexQuota, quotaTimeline, remainingQuota, windowLabel } from './quota';
const now = 1_800_000_000;
const first = { usedPercent:26, minutes:300, resetsAt:now + 300 };
const weekly = { usedPercent:7, minutes:10080, resetsAt:now + 5000 };

describe('quota from verified source',() => {
  it('distinguishes all used, none used, invalid and expired, without interpreting token counts',() => {
    const sample = readCodexQuota({observedAt:now,windows:[{...weekly,usedPercent:0},{...first,usedPercent:100}]},now);
    expect(liveQuota(sample,now).map(w=>remainingQuota(w.usedPercent))).toEqual([0,100]);
    expect(liveQuota(sample,now + 300).map(w=>w.minutes)).toEqual([10080]);
    expect(liveQuota(sample,now + 720)).toEqual([]);
    expect(readCodexQuota({observedAt:now,windows:[{...first,usedPercent:101}]},now)?.windows).toEqual([]);
    expect(readCodexQuota({ observedAt:now, usage:{inputTokens:3000} },now)).toBeUndefined();
    expect([windowLabel(300),windowLabel(10080),windowLabel(15)]).toEqual(['5시간','7일','15분']);
  });
  it('keeps exact observations only, draws reset boundaries only if a sample crossed an actual reset, and keeps window periods separate',() => {
    const current = { ...first, usedPercent:9, resetsAt:now + 500 };
    const result = readCodexQuota({observedAt:now+320,windows:[current],history:[
      {observedAt:now,windows:[first,weekly]},
      {observedAt:now+299,windows:[{...first,resetsAt:now+311}]},
      {observedAt:now+320,windows:[current]},
      {observedAt:now+321,windows:[weekly]},
    ]},now+320)!;
    expect(quotaTimeline(result.history,300).map(x=>[x.usedPercent,x.reset])).toEqual([[26,false],[26,false],[9,true]]);
    expect(quotaTimeline(result.history,10080).map(x=>x.usedPercent)).toEqual([7]);
  });
  it('keeps measured zero daily but discards invalid dates and values',() => {
    expect(readCodexQuota({observedAt:now,windows:[],daily:[
      {date:'2026-11-30',tokens:0},{date:'2026-02-30',tokens:1},{date:'2026-12-17',tokens:'122'},{date:'2026-12-02',tokens:5}
    ]},now)?.daily).toEqual([{date:'2026-11-30',tokens:0},{date:'2026-12-02',tokens:5}]);
  });
});
