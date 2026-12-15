// @vitest-environment jsdom
import { createElement } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../src/features/auth/login';
import { api } from '../src/services/api';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('rejects invalid credentials before submitting a sign-in request', async () => {
  vi.spyOn(api, 'me').mockResolvedValue(null);
  const login = vi.spyOn(api, 'login');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(MemoryRouter, null, createElement(LoginPage)),
    ),
  );
  fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'invalid' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Sign in to workspace' }).closest('form')!);
  expect(await screen.findByText(/invalid email/i)).toBeTruthy();
  expect(login).not.toHaveBeenCalled();
  client.clear();
});
