import { describe, expect, it } from 'vitest';
import { canTransition, estimateWait, joinSchema } from './index.js';
describe('queue contracts', () => {
  it('accounts for counter capacity and busy workload', () => {
    expect(estimateWait(8, 2, 2, 5)).toBe(23);
    expect(estimateWait(0, 2, 0, 5)).toBe(0);
    expect(estimateWait(4, 0, 0, 5)).toBeNull();
  });
  it('permits only valid transitions', () => {
    expect(canTransition('WAITING', 'CALLED')).toBe(true);
    expect(canTransition('CALLED', 'SERVING')).toBe(true);
    expect(canTransition('CALLED', 'NO_SHOW')).toBe(true);
    expect(canTransition('WAITING', 'COMPLETED')).toBe(false);
    expect(canTransition('COMPLETED', 'WAITING')).toBe(false);
  });
  it('rejects missing idempotency and service', () => {
    expect(joinSchema.safeParse({ serviceId: '', idempotencyKey: 'bad' }).success).toBe(false);
  });
});
