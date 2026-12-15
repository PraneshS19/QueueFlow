import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { Layout } from './layout';
import { useUser } from './providers/data';
const ServicesPage = lazy(() =>
  import('@/features/customer/services').then((m) => ({ default: m.ServicesPage })),
);
const TicketPage = lazy(() =>
  import('@/features/customer/ticket').then((m) => ({ default: m.TicketPage })),
);
const LoginPage = lazy(() =>
  import('@/features/auth/login').then((m) => ({ default: m.LoginPage })),
);
const StaffPage = lazy(() =>
  import('@/features/staff/workspace').then((m) => ({ default: m.StaffPage })),
);
const AdminOverview = lazy(() =>
  import('@/features/admin/overview').then((m) => ({ default: m.AdminOverview })),
);
const TeamPage = lazy(() =>
  import('@/features/admin/team-counters').then((m) => ({ default: m.TeamPage })),
);
const CountersPage = lazy(() =>
  import('@/features/admin/team-counters').then((m) => ({ default: m.CountersPage })),
);
const AnalyticsPage = lazy(() =>
  import('@/features/admin/analytics').then((m) => ({ default: m.AnalyticsPage })),
);
const ManagementPage = lazy(() =>
  import('@/features/admin/management').then((m) => ({ default: m.ManagementPage })),
);
const PredictionsPage = lazy(() =>
  import('@/features/admin/predictions').then((m) => ({ default: m.PredictionsPage })),
);
const DisplayPage = lazy(() =>
  import('@/features/display').then((m) => ({ default: m.DisplayPage })),
);
import { BackToServices, EmptyState } from '@/components/common';
const DesignSystem = import.meta.env.DEV
  ? lazy(() => import('@/features/design-system').then((m) => ({ default: m.DesignSystem })))
  : () => null;
import { Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Compass, LockKeyhole, TriangleAlert } from 'lucide-react';
function Protected({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { data: user, isLoading, error, refetch } = useUser();
  const location = useLocation();
  if (isLoading) return <Loading />;
  if (error && !user)
    return (
      <EmptyState
        level={1}
        title="Let’s reconnect your workspace."
        description="Your session could not be checked. Try again when the connection is available."
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    );
  if (!user)
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  if (admin && user.role !== 'ADMIN') return <Navigate to="/403" replace />;
  return children;
}
export function AppRouter() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/display" element={<DisplayPage />} />
        <Route element={<Layout />}>
          <Route index element={<ServicesPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="join/:serviceId" element={<ServicesPage />} />
          <Route path="ticket" element={<TicketPage />} />
          <Route path="login" element={<LoginPage />} />
          {['/staff', '/staff/counters', '/staff/queue', '/staff/history'].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <Protected>
                  <StaffPage />
                </Protected>
              }
            />
          ))}
          {['/admin'].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <Protected admin>
                  <AdminOverview />
                </Protected>
              }
            />
          ))}
          {['queues', 'services', 'qr-codes', 'settings'].map((section) => (
            <Route
              key={section}
              path={`/admin/${section}`}
              element={
                <Protected admin>
                  <ManagementPage />
                </Protected>
              }
            />
          ))}
          <Route
            path="/admin/staff"
            element={
              <Protected admin>
                <TeamPage />
              </Protected>
            }
          />
          <Route
            path="/admin/counters"
            element={
              <Protected admin>
                <CountersPage />
              </Protected>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <Protected admin>
                <AnalyticsPage />
              </Protected>
            }
          />
          <Route
            path="/admin/predictions"
            element={
              <Protected admin>
                <PredictionsPage />
              </Protected>
            }
          />
          {import.meta.env.DEV && <Route path="design-system" element={<DesignSystem />} />}
          <Route
            path="403"
            element={
              <EmptyState
                level={1}
                title="This workspace is for administrators."
                icon={<LockKeyhole />}
                description="Sign in with an administrator account to access this page."
                action={<BackToServices />}
              />
            }
          />
          <Route
            path="error"
            element={
              <EmptyState
                level={1}
                title="A small bump in the flow."
                icon={<TriangleAlert />}
                description="Something went wrong. Please try again shortly."
                action={<BackToServices />}
              />
            }
          />
          <Route
            path="*"
            element={
              <EmptyState
                level={1}
                title="A little off the beaten path."
                icon={<Compass />}
                description="We couldn’t find this page. Let’s get you back to your day."
                action={<BackToServices />}
              />
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
