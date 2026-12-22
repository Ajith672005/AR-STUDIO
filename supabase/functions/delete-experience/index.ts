import { fail, json, preflight, readJsonBody, withCors } from '../_shared/http.ts';
import { requireUser, serviceClient } from '../_shared/supabase.ts';
import { allowRequest } from '../_shared/rateLimit.ts';
import { isUuid } from '../_shared/validation.ts';

const BUCKETS = ['ar-images', 'ar-videos', 'ar-targets'] as const;

/**
 * POST /functions/v1/delete-experience  { id }
 *
 * Requires the owner's JWT. Removes the three private objects first, then the
 * row. If a storage delete fails the row is kept so the owner can retry; the
 * public link is unusable the moment the row is gone.
 */
async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return preflight();
  if (request.method !== 'POST') return fail('Use POST for this endpoint.', 405);

  const { user, error: authError } = await requireUser(request);
  if (!user) return fail(authError ?? 'Sign in to continue.', 401);

  const body = await readJsonBody(request);
  const id = body.id;
  if (!isUuid(id)) return fail('That experience id is not valid.', 400);

  const rate = await allowRequest(`delete:${user.id}`, 120, 3600);
  if (!rate.allowed) {
    return fail('Too many delete requests. Wait a little and try again.', 429);
  }

  const client = serviceClient();

  const { data: row, error } = await client
    .from('experiences')
    .select('id,user_id,image_path,video_path,target_path')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('delete lookup failed', error.message);
    return fail('We could not check this experience. Try again.', 500);
  }
  if (!row || row.user_id !== user.id) {
    return fail('This experience does not exist, or it is not yours.', 404);
  }

  const results = await Promise.all(
    BUCKETS.map(async (bucket) => {
      const path =
        bucket === 'ar-images'
          ? row.image_path
          : bucket === 'ar-videos'
            ? row.video_path
            : row.target_path;
      if (!path) return { bucket, ok: true };
      const { error: removeError } = await client.storage.from(bucket).remove([path]);
      if (removeError) console.error('storage remove failed', bucket, removeError.message);
      return { bucket, ok: !removeError };
    }),
  );

  if (results.some((result) => !result.ok)) {
    return fail('The files could not all be removed. Nothing was deleted — try again.', 502);
  }

  const { error: deleteError } = await client.from('experiences').delete().eq('id', id).eq('user_id', user.id);
  if (deleteError) {
    console.error('delete row failed', deleteError.message);
    return fail('The experience could not be removed. Try again.', 500);
  }

  return json({ deleted: true, id });
}

Deno.serve((request) => withCors(request, handle(request)));
