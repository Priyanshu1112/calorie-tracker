import { Navigate } from 'react-router-dom';
import { useSession } from '../hooks/useSession';

// supabase-js reads the tokens from the URL; once the session is known, the guards route on.
export default function AuthCallback() {
  const { session, loading } = useSession();
  if (loading) return <p className="p-4">Signing you in…</p>;
  return <Navigate to={session ? '/today' : '/login'} replace />;
}
