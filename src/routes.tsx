import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { saveConsent } from './api/profiles';
import AppShell from './components/AppShell';
import { useToast } from './components/Toast';
import { CONSENT_VERSION, needsConsent } from './legal/version';
import { useProfile } from './hooks/useProfile';
import { useSession } from './hooks/useSession';
import AuthCallback from './pages/AuthCallback';
import Login from './pages/Login/Login';
import CommunityDish from './pages/Community/CommunityDish';
import DietPage from './pages/Diets/DietPage';
import DietsHome from './pages/Diets/DietsHome';
import PeopleSearch from './pages/Social/PeopleSearch';
import Profile from './pages/Social/Profile';
import ProfileEdit from './pages/Social/ProfileEdit';
import Foods from './pages/Foods/Foods';
import CheckIn from './pages/CheckIn/CheckIn';
import Grocery from './pages/Plan/GroceryList';
import Plan from './pages/Plan/Plan';
import Today from './pages/Today/Today';
import Weight from './pages/Weight/Weight';
import About from './pages/Legal/About';
import Disclaimer from './pages/Legal/Disclaimer';
import Privacy from './pages/Legal/Privacy';
import Terms from './pages/Legal/Terms';
import Onboarding from './pages/Onboarding/Onboarding';
import StepConsent from './pages/Onboarding/StepConsent';
import Parq from './pages/Training/Parq';
import PickTemplate from './pages/Training/PickTemplate';
import Progress from './pages/Training/Progress';
import TrainingGate from './pages/Training/TrainingGate';
import TrainingHome from './pages/Training/TrainingHome';
import WorkoutLogger from './pages/Training/WorkoutLogger';
import Anime from './pages/Settings/Anime';
import AvatarEditor from './pages/Settings/AvatarEditor';
import DeleteAccount, { Goodbye } from './pages/Settings/DeleteAccount';
import ExportData from './pages/Settings/ExportData';
import Reminders from './pages/Settings/Reminders';
import Settings from './pages/Settings/Settings';

const Components = lazy(() => import('./pages/Dev/Components'));

function Loading() {
  return <p className="p-4 text-text dark:text-text-dark">Loading…</p>;
}

function RequireSession() {
  const { session, loading } = useSession();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}

// Asks for consent again, before anything else, when the legal text changed.
function ReConsent({ userId }: { userId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [value, setValue] = useState({ agreed: false, reminders: false });
  const [saving, setSaving] = useState(false);

  async function agree() {
    setSaving(true);
    try {
      const { error } = await saveConsent(userId, CONSENT_VERSION);
      if (error) {
        toast.show("Couldn't save. Check internet and try again.", 'error');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['profile', userId] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-4 px-4 py-4 text-text dark:text-text-dark">
      <StepConsent
        value={value}
        onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
        onNext={() => void agree()}
        saving={saving}
        intro="Our privacy policy or terms changed. Please read and agree again to keep using the app."
      />
      <Link to="/settings/delete-account" className="min-h-[44px] text-sm underline">
        I do not agree: delete my account
      </Link>
    </main>
  );
}

function RequireProfile() {
  const { session } = useSession();
  const { pathname } = useLocation();
  const { data: profile, isPending, isError } = useProfile(session?.user.id);
  if (isPending) return <Loading />;
  if (isError)
    return <p className="p-4">Couldn't load your profile. Check internet and refresh.</p>;
  if (!profile) return <Navigate to="/onboarding" replace />;
  if (
    session &&
    needsConsent(profile.consent_version) &&
    !pathname.startsWith('/settings/delete-account')
  ) {
    return <ReConsent userId={session.user.id} />;
  }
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
      <Route path="/goodbye" element={<Goodbye />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/disclaimer" element={<Disclaimer />} />
      <Route path="/about" element={<About />} />
      <Route element={<RequireSession />}>
        <Route path="/onboarding" element={<OnboardingGate />} />
        <Route element={<RequireProfile />}>
          <Route element={<AppShell />}>
            <Route path="/today" element={<Today />} />
            <Route path="/foods" element={<Foods />} />
            <Route path="/community/:id" element={<CommunityDish />} />
            <Route path="/diets" element={<DietsHome />} />
            <Route path="/diets/:id" element={<DietPage />} />
            <Route path="/people" element={<PeopleSearch />} />
            <Route path="/u/:id" element={<Profile />} />
            <Route path="/plan" element={<Plan />} />
            <Route path="/plan/grocery" element={<Grocery />} />
            <Route path="/weight" element={<Weight />} />
            <Route path="/checkin" element={<CheckIn />} />
            <Route path="/training/parq" element={<Parq />} />
            <Route path="/training" element={<TrainingGate />}>
              <Route index element={<TrainingHome />} />
              <Route path="pick" element={<PickTemplate />} />
              <Route path="progress" element={<Progress />} />
              <Route path="workout/:sessionId" element={<WorkoutLogger />} />
            </Route>
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/profile" element={<ProfileEdit />} />
            <Route path="/settings/export" element={<ExportData />} />
            <Route path="/settings/anime" element={<Anime />} />
            <Route path="/settings/anime/avatar" element={<AvatarEditor />} />
            <Route path="/settings/reminders" element={<Reminders />} />
            <Route path="/settings/delete-account" element={<DeleteAccount />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/today" replace />} />
    </Routes>
  );
}
