import { describe, expect, it } from 'vitest';
import { contrast, pulseColors } from './pulseColor';
import { colorChoices, SHAPES } from './persona';

describe('Decko-tinted pending pulse', () => {
  it('keeps the selected hue discernible on both composer backgrounds', () => {
    for (const shape of SHAPES) for (const color of colorChoices(shape.id)) {
      const tone = pulseColors({ shape: shape.id, color: color.id });
      expect(contrast(tone.light, '#ffffff')).toBeGreaterThanOrEqual(4);
      expect(contrast(tone.dark, '#232426')).toBeGreaterThanOrEqual(4);
    }
    expect(pulseColors({ shape: 'flat', color: 'original' }))
      .not.toEqual(pulseColors({ shape: 'ray', color: 'original' }));
  });
});
