import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { consumePostAuthPath } from '../services/authService';

export default function AuthCallback() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);

  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : search);
  const oauthError = params.get('error_description') || params.get('error');

  useEffect(() => {
    if (!loading && user) {
      navigate(consumePostAuthPath('/dashboard'), { replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 15000);
    return () => window.clearTimeout(timer);
  }, []);

  if (oauthError) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <TriangleAlert size={22} className="mx-auto text-danger" />
        <h1 className="mt-4 font-display text-3xl">The door didn’t open.</h1>
        <p className="mt-3 text-sm text-muted">
          That sign-in link returned an error. Try again, or log in with your email and password.
        </p>
        <Link to="/login" className="btn btn-primary mt-6 w-full py-3">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <LoaderCircle size={22} className="mx-auto animate-spin text-clay" />
      <h1 className="mt-4 font-display text-3xl">Tying the ribbon…</h1>
      <p className="mt-2 text-sm text-muted">Finishing secure sign-in. One moment.</p>
      {(timedOut || !loading) && !user && (
        <div className="mt-8 border border-line bg-paper p-5 text-left">
          <p className="text-xs text-muted">
            This is taking longer than expected. The link may have expired. You can try signing in again.
          </p>
          <Link to="/login" className="btn btn-ghost mt-4 w-full py-2.5 text-xs">
            Return to login
          </Link>
        </div>
      )}
    </div>
  );
}
