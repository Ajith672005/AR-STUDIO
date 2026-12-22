import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { rememberPostAuthPath } from '../services/authService';
import { SetupNotice } from './SetupNotice';
import { LoadingScreen } from './LoadingScreen';

export default function ProtectedRoute({ children }) {
  const { user, loading, isConfigured } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return (
      <div className="px-5 py-16 sm:px-8">
        <SetupNotice />
      </div>
    );
  }

  if (loading) return <LoadingScreen label="Checking your studio key…" />;

  if (!user) {
    const target = `${location.pathname}${location.search}`;
    rememberPostAuthPath(target);
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: target, message: 'Sign in first — then we will take you straight to the studio.' }}
      />
    );
  }

  return children ?? <Outlet />;
}
