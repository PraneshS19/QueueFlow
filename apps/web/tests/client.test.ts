// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../src/services/api';
afterEach(() => vi.unstubAllGlobals());
it('accepts a valid empty ticket or anonymous session response', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async () => Response.json(null)),
  );
  await expect(request('/tickets/current')).resolves.toBeNull();
  await expect(request('/auth/me')).resolves.toBeNull();
});
it('surfaces server validation messages', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ error: 'Service is paused.' }, { status: 409 })),
  );
  await expect(request('/services/admissions/status')).rejects.toThrow('Service is paused.');
});
