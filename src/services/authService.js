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

// Absolute URL inside this app. BASE_URL keeps the GitHub Pages subpath
// ('/AR-STUDIO/') attached; it is '/' during local development.
function appUrl(path = '') {
  const base = import.meta.env.BASE_URL || '/';
  return `${window.location.origin}${base}${path.replace(/^\//, '')}`;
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

function accountExistsError() {
  const error = new Error('An account with that email already exists.');
  error.code = 'account_exists';
  return error;
}

export async function signUpWithPassword({ email, password }) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: appUrl('auth/callback'),
      data: { app: 'ar-studio' },
    },
  });
  if (error) {
    const message = String(error.message || '').toLowerCase();
    if (
      error.code === 'user_already_exists' ||
      message.includes('already registered') ||
      message.includes('already exists')
    ) {
      throw accountExistsError();
    }
    throw error;
  }
  // With "Confirm email" turned on, Supabase intentionally returns a fake user
  // with an empty identities array instead of an error for existing emails.
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw accountExistsError();
  }
  return data;
}

export async function resendConfirmation(email) {
  const client = requireSupabase();
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: appUrl('auth/callback') },
  });
  if (error) throw error;
}

export async function sendPasswordReset(email) {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: appUrl('reset-password'),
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
