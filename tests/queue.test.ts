import { describe, expect, it } from 'vitest';
import { getOrderQueueOpts } from '../src/queue.js';

describe('queue configuration', () => {
  it('sets attempts=3 and exponential backoff', () => {
    const opts = getOrderQueueOpts();
    expect(opts.defaultJobOptions.attempts).toBe(3);
    expect(opts.defaultJobOptions.backoff.type).toBe('exponential');
  });
});
