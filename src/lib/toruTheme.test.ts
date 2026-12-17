import { describe, expect, it } from 'vitest';
import { colorChoices, colorFor, SHAPES } from './persona';
import { contrast } from './pulseColor';
import { TORU_SURFACES, toruAccent } from './toruTheme';

describe('Toru personal motif colors', () => {
  it.each(['light', 'dark'] as const)('holds text and focus contrast in %s for every Deckoland choice', mode => {
    for (const shape of SHAPES) for (const color of colorChoices(shape.id)) {
      const { solid, onSolid, hover, wash, muted } = toruAccent({ shape: shape.id, color: color.id }, mode);
      for (const surface of [...TORU_SURFACES[mode], wash, muted]) expect(contrast(solid, surface)).toBeGreaterThanOrEqual(4.8);
      expect(contrast(onSolid, solid)).toBeGreaterThanOrEqual(4.8);
      expect(contrast(onSolid, hover)).toBeGreaterThanOrEqual(4.8);
    }
  });

  it('treats the default mascot pigment as a reference, not a literal UI color', () => {
    const toru = { shape: 'drop', color: 'original' } as const;
    for (const mode of ['light', 'dark'] as const) {
      const palette = toruAccent(toru, mode);
      expect(palette.solid).not.toBe(colorFor(toru));
      expect(palette.wash).not.toBe(palette.solid);
      expect(palette.muted).not.toBe(palette.wash);
    }
  });

  it('keeps both a distinct tint and a contrasting action color when the user changes the agent', () => {
    const a = toruAccent({ shape: 'drop', color: 'original' }, 'light');
    const b = toruAccent({ shape: 'ray', color: 'lilac' }, 'light');
    expect(a.solid).not.toBe(b.solid);
    expect(a.wash).not.toBe(b.wash);
  });
});
