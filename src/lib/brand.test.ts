import { describe, expect, it } from 'vitest';
import { APP_NAME, iconSvg, iconUrl } from './brand';
import { COLORS, SHAPES } from './persona';

describe('Space brand and personal icon', () => {
  it('renders one static distinct icon for every curated pair', () => {
    const pics = SHAPES.flatMap(s => COLORS.map(c => iconSvg({ shape: s.id, color: c.id })));
    expect(APP_NAME).toBe('스페이스');
    expect(new Set(pics).size).toBe(24);
    expect(pics.every(svg => svg.includes('viewBox="0 0 128 128"') && !svg.includes('<script'))).toBe(true);
  });
  it('uses a self-contained data URL, independent of name or provider', () => {
    const raw = { shape:'perk' as const, color:'sage' as const, name:'모아', provider:'codex' };
    const url = iconUrl(raw);
    expect(decodeURIComponent(url)).toContain('#a6c9a5');
    expect(decodeURIComponent(url)).not.toContain('모아');
    expect(decodeURIComponent(url)).not.toContain('codex');
    expect(url).toMatch(/^data:image\/svg\+xml/);
  });
});
