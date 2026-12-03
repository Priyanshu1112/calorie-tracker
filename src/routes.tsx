import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import { useProfile } from './hooks/useProfile';
import { useSession } from './hooks/useSession';
import AuthCallback from './pages/AuthCallback';
import Login from './pages/Login/Login';
import Weight from './pages/Weight/Weight';
import Onboarding from './pages/Onboarding/Onboarding';
import Settings from './pages/Settings/Settings';

const Components = lazy(() => import('./pages/Dev/Components'));

function Loading() {
  return <p className="p-4 text-text dark:text-text-dark">Loading…</p>;
}

// Placeholders until each screen's own task replaces them.
function Placeholder({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-4">
      <h1 className="text-[28px] font-semibold">{title}</h1>
    </main>
  );
}

function RequireSession() {
  const { session, loading } = useSession();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function RequireProfile() {
  const { session } = useSession();
  const { data: profile, isPending, isError } = useProfile(session?.user.id);
  if (isPending) return <Loading />;
  if (isError)
    return <p className="p-4">Couldn't load your profile. Check internet and refresh.</p>;
  if (!profile) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

function OnboardingGate() {
  const { session } = useSession();
  const { data: profile, isPending } = useProfile(session?.user.id);
  if (isPending) return <Loading />;
  if (profile) return <Navigate to="/today" replace />;
  return <Onboarding />;
}

function LoginRoute() {
  const { session, loading } = useSession();
  if (loading) return <Loading />;
  if (session) return <Navigate to="/today" replace />;
  return <Login />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      {import.meta.env.DEV && (
        <Route
          path="/dev/components"
          element={
            <Suspense fallback={<Loading />}>
              <Components />
            </Suspense>
          }
        />
      )}
      <Route element={<RequireSession />}>
        <Route path="/onboarding" element={<OnboardingGate />} />
        <Route element={<RequireProfile />}>
          <Route element={<AppShell />}>
            <Route path="/today" element={<Placeholder title="Today" />} />
            <Route path="/foods" element={<Placeholder title="Foods" />} />
            <Route path="/weight" element={<Weight />} />
            <Route path="/checkin" element={<Placeholder title="Check-in" />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/today" replace />} />
    </Routes>
  );
}
