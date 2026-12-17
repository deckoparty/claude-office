import { describe, expect, it } from 'vitest';
import { newSpaceIdentity, readSpaceIdentity, spaceIdentityFor, spaceIdentityKey } from './spaceIdentity';

describe('Space SVG identities', () => {
  it.each([
    ['덱코랜드 던전', 'island'], ['DECKOLAND', 'island'], ['덱코 슬라이드', 'layers'],
    ['Ｔｗｉｌｌｒｏｏｍ Work', 'weave'], ['서버 유지보수', 'code'], ['청계 강변', 'pin'], ['작은 팟캐스트', 'sound'],
    ['공간 설계 초안', 'arch'], ['이달 일정', 'lattice'], ['운동 습관', 'signal'], ['화분 돌보기', 'bloom'], ['주말 등산', 'peak'],
  ])('selects a drawable motif for %s', (title, motif) => {
    const mark = newSpaceIdentity('fixed-space-id', title);
    expect(mark).toMatchObject({ version: 1, motif });
    expect(readSpaceIdentity(JSON.parse(JSON.stringify(mark)))).toEqual(mark);
  });

  it('keeps an existing stamp after renaming and uses reproducible varied marks for unclassified names', () => {
    const identity = newSpaceIdentity('keep', '연구');
    expect(spaceIdentityFor({ id: 'keep', name: 'API 서버', identity })).toEqual(identity);
    const unnamed = newSpaceIdentity('unchanged', 'Mars');
    expect(newSpaceIdentity('unchanged', 'Juno')).toEqual(unnamed);
    const signatures = Array.from({ length: 25 }, (_, i) => JSON.stringify(newSpaceIdentity('local-' + i, 'Mars')));
    expect(new Set(signatures).size).toBeGreaterThan(12);
  });

  it('avoids a matching icon in the same library without modifying any existing stamp', () => {
    const used = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const stamp = newSpaceIdentity('space-' + i, '지도 ' + i, used);
      expect(stamp.motif).toBe('pin');
      expect(used.has(spaceIdentityKey(stamp))).toBe(false);
      used.add(spaceIdentityKey(stamp));
    }
    expect(used.size).toBe(8);
  });

  it('rejects unknown or executable data; the fallback only returns whitelisted recipes', () => {
    expect(readSpaceIdentity({ version: 1, motif: '<svg onload=anything>', tone: 'slate' })).toBeUndefined();
    expect(readSpaceIdentity({ version: 1, motif: 'code', tone: 'url(https://example.com)' })).toBeUndefined();
    expect(readSpaceIdentity({ version: 2, motif: 'code', tone: 'slate' })).toBeUndefined();
    expect(readSpaceIdentity({ version: 1, motif: 'code', tone: 'slate', image: '<svg>' })).toEqual({ version: 1, motif: 'code', tone: 'slate' });
    const unsafeTitle = Array.from({ length: 10_000 }, () => '<g id="long-title">').join('');
    expect(spaceIdentityFor({ id: 'untrusted', name: unsafeTitle })).toEqual(newSpaceIdentity('untrusted', unsafeTitle.slice(0, 120)));
  });
});
