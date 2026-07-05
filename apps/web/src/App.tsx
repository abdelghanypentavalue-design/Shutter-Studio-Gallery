import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuthStore, useAppStore } from '@/stores';
import { DashboardLayout } from '@/components/layout/Sidebar';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastContainer } from '@/components/ui/Toast';
import { LoginPage } from '@/pages/LoginPage';
import { toast } from '@/stores/toast';
import { useAuthHydrated } from '@/hooks/useAuthHydrated';

const CinematicIntro = lazy(() =>
  import('@/components/intro/CinematicIntro').then((m) => ({ default: m.CinematicIntro }))
);
const OverviewPage = lazy(() => import('@/pages/dashboard/OverviewPage').then((m) => ({ default: m.OverviewPage })));
const EventsPage = lazy(() => import('@/pages/dashboard/EventsPage').then((m) => ({ default: m.EventsPage })));
const CreateEventPage = lazy(() => import('@/pages/dashboard/CreateEventPage').then((m) => ({ default: m.CreateEventPage })));
const EditEventPage = lazy(() => import('@/pages/dashboard/EditEventPage').then((m) => ({ default: m.EditEventPage })));
const AnalyticsPage = lazy(() => import('@/pages/dashboard/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SettingsPage = lazy(() => import('@/pages/dashboard/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const PublicGalleryPage = lazy(() => import('@/pages/PublicGalleryPage').then((m) => ({ default: m.PublicGalleryPage })));

const DASHBOARD_PATHS = ['/dashboard', '/login', '/'];

function isPublicGalleryPath(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  return segments.length === 2 && !segments[0].startsWith('dashboard');
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="w-8 h-8 border-2 border-neon-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute() {
  const hydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!hydrated) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function SessionGuard() {
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    const onUnauthorized = () => {
      logout();
      toast.error('Session expired', 'Please sign in again.');
      navigate('/login', { replace: true });
    };
    window.addEventListener('ssg:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ssg:unauthorized', onUnauthorized);
  }, [logout, navigate]);

  return null;
}

function HomeRedirect() {
  const hydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!hydrated) return <PageLoader />;
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

function AppRoutes() {
  const location = useLocation();
  const { introComplete, setIntroComplete } = useAppStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const showWelcomeIntro =
    !introComplete &&
    !isAuthenticated &&
    !isPublicGalleryPath(location.pathname) &&
    (location.pathname === '/' || location.pathname === '/login' || DASHBOARD_PATHS.includes(location.pathname));

  if (showWelcomeIntro) {
    return (
      <Suspense fallback={<PageLoader />}>
        <CinematicIntro onComplete={() => setIntroComplete(true)} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<OverviewPage />} />
            <Route path="/dashboard/events" element={<EventsPage />} />
            <Route path="/dashboard/events/new" element={<CreateEventPage />} />
            <Route path="/dashboard/events/:id/edit" element={<EditEventPage />} />
            <Route path="/dashboard/analytics" element={<AnalyticsPage />} />
            <Route path="/dashboard/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="/:clientSlug/:eventSlug" element={<PublicGalleryPage />} />
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionGuard />
        <AppRoutes />
        <ToastContainer />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
