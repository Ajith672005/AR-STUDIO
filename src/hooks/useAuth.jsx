import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    let settled = false;

    const finish = (nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (!settled) {
        settled = true;
        setLoading(false);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => finish(data.session))
      .catch(() => finish(null));

    // Never trap the UI on a slow network.
    const safety = window.setTimeout(() => {
      if (mounted && !settled) {
        settled = true;
        setLoading(false);
      }
    }, 8000);

    const unsubscribe = authService.onAuthStateChange((_event, nextSession) => {
      finish(nextSession);
    });

    return () => {
      mounted = false;
      window.clearTimeout(safety);
      unsubscribe();
    };
  }, []);

  const logout = useCallback(async () => {
    await authService.signOut();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isConfigured: isSupabaseConfigured,
      logout,
    }),
    [session, loading, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
