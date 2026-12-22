import { fail, json, preflight, readJsonBody, withCors } from '../_shared/http.ts';
import { requireUser, serviceClient } from '../_shared/supabase.ts';
import { allowRequest } from '../_shared/rateLimit.ts';
import {
  isAspectRatio,
  isExpectedImagePath,
  isExpectedTargetPath,
  isExpectedVideoPath,
  isUuid,
  isVideoFit,
} from '../_shared/validation.ts';
import { serializeExperience, type ExperienceRow } from '../_shared/serialize.ts';

const BUCKETS = {
  image: 'ar-images',
  video: 'ar-videos',
  target: 'ar-targets',
} as const;

async function objectExists(
  client: ReturnType<typeof serviceClient>,
  bucket: string,
  path: string,
): Promise<boolean> {
  const folder = path.slice(0, path.lastIndexOf('/'));
  const filename = path.slice(path.lastIndexOf('/') + 1);
  const { data, error } = await client.storage.from(bucket).list(folder, {
    limit: 100,
    search: filename,
  });
  if (error) {
    console.error('storage list failed', bucket, error.message);
    return false;
  }
  return (data ?? []).some((item) => item.name === filename);
}

/**
 * POST /functions/v1/publish-experience  { experienceId }
 *
 * Requires the owner's JWT. Verifies the row, its aspect/fit metadata, that all
 * three objects exist under <user>/<experience>/, and only then flips the
 * status to published. A failed compilation or missing file can never publish.
 */
async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return preflight();
  if (request.method !== 'POST') return fail('Use POST for this endpoint.', 405);

  const { user, error: authError } = await requireUser(request);
  if (!user) return fail(authError ?? 'Sign in to continue.', 401);

  const body = await readJsonBody(request);
  const experienceId = body.experienceId;
  if (!isUuid(experienceId)) return fail('That experience id is not valid.', 400);

  const rate = await allowRequest(`publish:${user.id}`, 30, 3600);
  if (!rate.allowed) {
    return fail('You have published a lot in a short time. Wait a little, then try again.', 429);
  }

  const client = serviceClient();

  const { data: row, error } = await client
    .from('experiences')
    .select('*')
    .eq('id', experienceId)
    .maybeSingle<ExperienceRow>();

  if (error) {
    console.error('publish lookup failed', error.message);
    return fail('We could not check this experience. Try again.', 500);
  }
  if (!row || row.user_id !== user.id) {
    return fail('This experience does not exist, or it is not yours.', 404);
  }
  if (row.status === 'archived') {
    return fail('This experience has been archived and cannot be published.', 409);
  }
  if (row.status === 'published' && row.published_at) {
    // Idempotent: a retried request should still reach /result.
    return json({ experience: serializeExperience(row), alreadyPublished: true });
  }

  if (!isAspectRatio(row.aspect_ratio)) {
    return fail('The aspect ratio on this experience is not supported.', 422);
  }
  if (!isVideoFit(row.video_fit)) {
    return fail('The video fit setting on this experience is not valid.', 422);
  }
  if (
    !isExpectedImagePath(row.image_path, user.id, experienceId) ||
    !isExpectedVideoPath(row.video_path, user.id, experienceId) ||
    !isExpectedTargetPath(row.target_path, user.id, experienceId)
  ) {
    console.error('publish rejected unexpected paths', { id: experienceId, user: user.id });
    return fail('The stored file paths do not match this experience. Recreate it and try again.', 409);
  }

  const [hasImage, hasVideo, hasTarget] = await Promise.all([
    objectExists(client, BUCKETS.image, row.image_path),
    objectExists(client, BUCKETS.video, row.video_path),
    objectExists(client, BUCKETS.target, row.target_path),
  ]);

  if (!hasImage || !hasVideo || !hasTarget) {
    return fail(
      'Some files are still missing (image, video or compiled target). Publish was stopped — rebuild the experience.',
      409,
    );
  }

  const { data: updated, error: updateError } = await client
    .from('experiences')
    .update({ status: 'published', published_at: new Date().toISOString() })
    .eq('id', experienceId)
    .eq('user_id', user.id)
    .select('*')
    .maybeSingle<ExperienceRow>();

  if (updateError || !updated) {
    console.error('publish update failed', updateError?.message);
    return fail('The experience could not be published. Try again.', 500);
  }

  return json({ experience: serializeExperience(updated) });
}

Deno.serve((request) => withCors(request, handle(request)));
