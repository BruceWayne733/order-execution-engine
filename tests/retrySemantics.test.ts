import { describe, expect, it } from 'vitest';
import { isFinalAttempt } from '../src/queue.js';

describe('retry semantics helper', () => {
  it('treats attemptsMade as 0-based and final attempt as attempts-1', () => {
    expect(isFinalAttempt(0, 3)).toBe(false);
    expect(isFinalAttempt(1, 3)).toBe(false);
    expect(isFinalAttempt(2, 3)).toBe(true);
  });

  it('is resilient to weird values', () => {
    expect(isFinalAttempt(0, 1)).toBe(true);
    expect(isFinalAttempt(5, 3)).toBe(true);
  });
});
