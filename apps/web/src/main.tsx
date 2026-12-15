import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from '@/components/feedback';
import { DataSync } from '@/app/providers/data';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@/styles/globals.css';
import { AppRouter } from '@/app/router';
// Deliver committed queue updates without background-tab timer clamping.
notifyManager.setScheduler(queueMicrotask);
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 5000 } } });
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <DataSync>
          <MotionConfig reducedMotion="user">
            <BrowserRouter>
              <AppRouter />
            </BrowserRouter>
          </MotionConfig>
        </DataSync>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
