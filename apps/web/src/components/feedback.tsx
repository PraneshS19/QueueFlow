import { Component, type ReactNode } from 'react';
import { Button } from './ui/button';
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="fatal">
        <h1>Let’s get you back on track.</h1>
        <p>QueueFlow encountered an unexpected error. Your ticket is still saved.</p>
        <Button onClick={() => window.location.reload()}>Reload QueueFlow</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export function Loading() {
  return (
    <div className="skeleton-grid" aria-label="Loading" role="status">
      {[1, 2, 3].map((i) => (
        <div className="skeleton" key={i} />
      ))}
      <span className="sr-only">Loading your queue…</span>
    </div>
  );
}
export function ErrorMessage({ error }: { error: Error | null }) {
  return error ? (
    <div className="error-message" role="alert">
      {error.message}
    </div>
  ) : null;
}
