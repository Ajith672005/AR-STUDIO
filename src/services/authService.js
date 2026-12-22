import { requireSupabase } from './supabase';

const POST_AUTH_KEY = 'ar-studio:post-auth';
const POST_AUTH_AT_KEY = 'ar-studio:post-auth-at';

export function rememberPostAuthPath(path) {
  try {
    if (path && path !== '/login' && path !== '/register' && path !== '/auth/callback') {
      sessionStorage.setItem(POST_AUTH_KEY, path);
      sessionStorage.setItem(POST_AUTH_AT_KEY, String(Date.now()));
    }
  } catch {
    // sessionStorage can be unavailable in private modes.
  }
}

export function consumePostAuthPath(fallback = '/dashboard') {
  try {
    const stored = sessionStorage.getItem(POST_AUTH_KEY);
    const at = Number(sessionStorage.getItem(POST_AUTH_AT_KEY) || 0);
    sessionStorage.removeItem(POST_AUTH_KEY);
    sessionStorage.removeItem(POST_AUTH_AT_KEY);
    // Ignore stale redirects after 30 minutes.
    if (stored && Date.now() - at < 30 * 60 * 1000) return stored;
  } catch {
    // Ignore.
  }
  return fallback;
}

export async function getSession() {
  const client = requireSupabase();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthStateChange(callback) {
  const client = requireSupabase();
  const { data } = client.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}

export async function signInWithPassword({ email, password }) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUpWithPassword({ email, password }) {
  const client = requireSupabase();
  const origin = window.location.origin;
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { app: 'ar-studio' },
    },
  });
  if (error) throw error;
  return data;
}

export async function resendConfirmation(email) {
  const client = requireSupabase();
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw error;
}

export async function sendPasswordReset(email) {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password) {
  const client = requireSupabase();
  const { data, error } = await client.auth.updateUser({ password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function getAccessToken() {
  const client = requireSupabase();
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}
