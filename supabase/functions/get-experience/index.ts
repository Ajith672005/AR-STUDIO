import { clientIp, fail, json, preflight, readJsonBody, withCors } from '../_shared/http.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { allowRequest } from '../_shared/rateLimit.ts';
import {
  isExpectedImagePath,
  isExpectedTargetPath,
  isExpectedVideoPath,
  isUuid,
} from '../_shared/validation.ts';
import { serializeExperience } from '../_shared/serialize.ts';

const BUCKET_IMAGES = 'ar-images';
const BUCKET_VIDEOS = 'ar-videos';
const BUCKET_TARGETS = 'ar-targets';

function signedTtl(): number {
  // Six hours by default: an AR visit (including a long video) can outlast a
  // short-lived link, and range requests fail once the signature expires.
  const raw = Number(Deno.env.get('SIGNED_URL_TTL_SECONDS') ?? '21600');
  return Number.isFinite(raw) && raw >= 300 && raw <= 86400 ? Math.round(raw) : 21600;
}

/**
 * POST /functions/v1/get-experience  { id }
 *
 * The only public read path. Returns signed asset URLs only for published
 * experiences. Never accepts a user JWT requirement and never exposes storage
 * paths, user ids, or service credentials.
 */
async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return preflight();
  if (request.method !== 'POST') return fail('Use POST for this endpoint.', 405);

  const body = await readJsonBody(request);
  const id = body.id;
  if (!isUuid(id)) return fail('That experience id is not valid.', 400);

  const rate = await allowRequest(`public-get:${clientIp(request)}`, 180, 60);
  if (!rate.allowed) {
    return fail('Too many requests. Wait a minute and try again.', 429);
  }

  const client = serviceClient();

  const { data: row, error } = await client
    .from('experiences')
    .select(
      'id,user_id,title,image_path,video_path,target_path,aspect_ratio,video_fit,crop_settings,status,created_at,updated_at,published_at',
    )
    .eq('id', id)
    .eq('status', 'published')
    .maybeSingle();

  if (error) {
    console.error('get-experience query failed', error.message);
    return fail('This experience could not be loaded right now. Try again.', 500);
  }
  if (!row) {
    return fail('This experience is not published or does not exist.', 404);
  }

  const valid =
    isExpectedImagePath(row.image_path, row.user_id, row.id) &&
    isExpectedVideoPath(row.video_path, row.user_id, row.id) &&
    isExpectedTargetPath(row.target_path, row.user_id, row.id);
  if (!valid) {
    console.error('get-experience rejected inconsistent paths', row.id);
    return fail('This experience is not available.', 409);
  }

  const ttl = signedTtl();

  const [image, video, target] = await Promise.all([
    client.storage.from(BUCKET_IMAGES).createSignedUrl(row.image_path, ttl),
    client.storage.from(BUCKET_VIDEOS).createSignedUrl(row.video_path, ttl),
    client.storage.from(BUCKET_TARGETS).createSignedUrl(row.target_path, ttl),
  ]);

  if (image.error || video.error || target.error || !image.data || !video.data || !target.data) {
    console.error('get-experience signing failed', {
      image: image.error?.message,
      video: video.error?.message,
      target: target.error?.message,
    });
    return fail('The experience files are not available yet. Try again in a moment.', 503);
  }

  return json({
    experience: serializeExperience(row),
    assets: {
      imageUrl: image.data.signedUrl,
      videoUrl: video.data.signedUrl,
      targetUrl: target.data.signedUrl,
    },
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
  });
}

Deno.serve((request) => withCors(request, handle(request)));
