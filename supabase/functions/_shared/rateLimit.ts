import { serviceClient } from './supabase.ts';

/**
 * Fixed-window rate limit backed by public.check_rate_limit().
 * Fails open if the limiter itself is unavailable: the storage/DB operations
 * are still protected by auth + RLS, and the limiter is an abuse control.
 */
export async function allowRequest(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; degraded: boolean }> {
  try {
    const client = serviceClient();
    const { data, error } = await client.rpc('check_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) return { allowed: true, degraded: true };
    return { allowed: data === true, degraded: false };
  } catch {
    return { allowed: true, degraded: true };
  }
}
