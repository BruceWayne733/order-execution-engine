import { describe, expect, it } from 'vitest';
import { asNonNegativeNumber } from '../src/utils.js';

describe('utils', () => {
  it('asNonNegativeNumber passes valid numbers', () => {
    expect(asNonNegativeNumber(0)).toBe(0);
    expect(asNonNegativeNumber(1.5)).toBe(1.5);
  });

  it('asNonNegativeNumber throws on invalid', () => {
    expect(() => asNonNegativeNumber(-1)).toThrow();
    expect(() => asNonNegativeNumber(Number.NaN)).toThrow();
  });
});
