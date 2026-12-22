import { fail, json, preflight, withCors } from '../_shared/http.ts';
import { serviceClient } from '../_shared/supabase.ts';

const BUCKETS = ['ar-images', 'ar-videos', 'ar-targets'] as const;
const MAX_AGE_HOURS = 2;
const BATCH_LIMIT = 50;

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * POST /functions/v1/cleanup-experiences
 * Header: x-cleanup-secret: <CLEANUP_SECRET>
 *
 * Scheduled housekeeping: removes abandoned processing/failed rows (and their
 * orphaned files) older than two hours. Published experiences are never touched.
 *
 * Schedule it with pg_cron + pg_net or any external scheduler. See docs.
 */
async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return preflight();
  if (request.method !== 'POST') return fail('Use POST for this endpoint.', 405);

  const expected = (Deno.env.get('CLEANUP_SECRET') ?? '').trim();
  if (!expected) {
    return fail('Cleanup is not configured. Set the CLEANUP_SECRET function secret.', 500);
  }
  const provided = (request.headers.get('x-cleanup-secret') ?? '').trim();
  if (!safeEqual(provided, expected)) {
    return fail('Not authorized.', 401);
  }

  const client = serviceClient();
  const cutoff = new Date(Date.now() - MAX_AGE_HOURS * 3600 * 1000).toISOString();

  const { data: rows, error } = await client
    .from('experiences')
    .select('id,user_id,image_path,video_path,target_path,status,created_at')
    .in('status', ['processing', 'failed'])
    .lt('created_at', cutoff)
    .order('created_at', { ascending: true })
    .limit(BATCH_LIMIT);

  if (error) {
    console.error('cleanup lookup failed', error.message);
    return fail('Cleanup could not list stale experiences.', 500);
  }

  let deleted = 0;
  let filesRemoved = 0;

  for (const row of rows ?? []) {
    const paths: Array<{ bucket: string; path: string }> = [
      { bucket: 'ar-images', path: row.image_path },
      { bucket: 'ar-videos', path: row.video_path },
      { bucket: 'ar-targets', path: row.target_path },
    ].filter((entry) => Boolean(entry.path));

    let storageOk = true;
    for (const entry of paths) {
      const { error: removeError } = await client.storage.from(entry.bucket).remove([entry.path]);
      if (removeError) {
        storageOk = false;
        console.error('cleanup remove failed', entry.bucket, entry.path, removeError.message);
      } else {
        filesRemoved += 1;
      }
    }

    if (!storageOk) continue;

    const { error: deleteError } = await client.from('experiences').delete().eq('id', row.id);
    if (deleteError) {
      console.error('cleanup row delete failed', row.id, deleteError.message);
      continue;
    }
    deleted += 1;
  }

  return json({
    scanned: rows?.length ?? 0,
    deleted,
    filesRemoved,
    cutoff,
    batchesRemaining: (rows?.length ?? 0) === BATCH_LIMIT,
  });
}

Deno.serve((request) => withCors(request, handle(request)));
