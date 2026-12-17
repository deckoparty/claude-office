import { describe, expect, it } from 'vitest';
import { APP_NAME, appDisplayName, iconSvg, iconUrl } from './brand';
import { colorChoices, SHAPES } from './persona';
import { deckoPortrait } from './deckoPortrait';

describe('Toru brand and personal icon', () => {
  it('uses different official layers for six Deckos under every saved dye', () => {
    const pics = SHAPES.flatMap(s => colorChoices(s.id).map(c => {
      const profile = { shape: s.id, color: c.id };
      const { body, face } = deckoPortrait(profile);
      expect(body).toMatch(/^data:image\/webp/);
      expect(face).toMatch(/^data:image\/webp/);
      expect(face).not.toBe(deckoPortrait(profile,true).face);
      return iconSvg(profile);
    }));
    expect(new Set(pics).size).toBe(42);
    expect(pics.every(svg => svg.includes('viewBox="0 0 128 128"') && !svg.includes('<script'))).toBe(true);
  });
  it('names the Korean app and English browser title without changing project terminology', () => {
    expect(APP_NAME).toBe('또르');
    expect(appDisplayName('ko-KR')).toBe('또르');
    expect(appDisplayName('en-US')).toBe('Toru');
    expect(appDisplayName()).toBe('또르');
  });

  it('uses a self-contained data URL, independent of name or provider', () => {
    const raw = { shape:'perk' as const, color:'sage' as const, name:'모아', provider:'codex' };
    const url = iconUrl(raw);
    expect(decodeURIComponent(url)).toContain(deckoPortrait(raw).body);
    expect(decodeURIComponent(url)).not.toContain('모아');
    expect(decodeURIComponent(url)).not.toContain('codex');
    expect(url).toMatch(/^data:image\/svg\+xml/);
  });
});
