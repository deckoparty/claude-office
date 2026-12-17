import { expect, it } from 'vitest';
import { conversationFadeDepth } from './conversationScroll';
it('keeps the first line intact at the top and caps the fade during a long scroll', () => {
  expect([0, -7, NaN, Infinity].map(conversationFadeDepth)).toEqual([0,0,0,0]);
  expect([1, 16.3, 29.7, 34, 1886].map(conversationFadeDepth)).toEqual([1,16,30,34,34]);
});
