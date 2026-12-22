import { createClient } from 'jsr:@supabase/supabase-js@2';

/**
 * Service-role client. Never expose this key to the browser — it is injected
 * into the edge runtime by Supabase and only used inside these functions.
 */
export function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    throw new Error('Supabase service credentials are not available in this function.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-application-name': 'ar-studio-edge' } },
  });
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization') ?? '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function requireUser(request: Request) {
  const token = bearerToken(request);
  if (!token) return { user: null, error: 'Sign in to continue.' as const };

  const client = serviceClient();
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    return { user: null, error: 'Your session has expired. Sign in again.' as const };
  }
  return { user: data.user, error: null };
}
