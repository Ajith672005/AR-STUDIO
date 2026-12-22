import { createClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const looksPlaceholder =
  !url ||
  !anonKey ||
  url.includes('YOUR-PROJECT') ||
  anonKey.includes('YOUR-PUBLIC-ANON-KEY');

function buildClient() {
  if (looksPlaceholder) return null;
  try {
    return createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Implicit flow keeps email confirmation and password-reset links usable
        // when the email is opened on a different device than the one that
        // started the flow. PKCE would require the code verifier in that
        // browser's storage and would fail with a confusing error otherwise.
        flowType: 'implicit',
        storageKey: 'ar-studio-auth',
      },
      global: {
        headers: { 'x-application-name': 'ar-studio' },
      },
    });
  } catch (error) {
    // A malformed project URL should show the setup notice, not a blank page.
    console.error('Supabase client could not be created', error);
    return null;
  }
}

export const supabase = buildClient();

export const isSupabaseConfigured = Boolean(supabase);

export const SUPABASE_URL = url;

export class ConfigError extends Error {
  constructor(message = 'AR STUDIO is not connected to Supabase yet.') {
    super(message);
    this.name = 'ConfigError';
    this.code = 'config';
  }
}

export function requireSupabase() {
  if (!supabase) {
    throw new ConfigError(
      'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.',
    );
  }
  return supabase;
}
