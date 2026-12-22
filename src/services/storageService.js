import { requireSupabase, SUPABASE_URL } from './supabase';
import { MAX_IMAGE_BYTES, MAX_TARGET_BYTES, MAX_VIDEO_BYTES } from '../lib/constants';

/**
 * Upload via XHR instead of the Supabase SDK so we get real progress events.
 * The request still uses the signed-in user's JWT and storage RLS policies.
 */
export function uploadFile({ bucket, path, file, contentType, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (!SUPABASE_URL) {
      reject(new Error('Supabase is not configured.'));
      return;
    }

    if (!path || typeof path !== 'string') {
      reject(new Error('The upload destination is missing. Please retry.'));
      return;
    }

    const maxBytes =
      bucket === 'ar-videos'
        ? MAX_VIDEO_BYTES
        : bucket === 'ar-targets'
          ? MAX_TARGET_BYTES
          : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      reject(new Error('That file is too large for upload.'));
      return;
    }

    const client = requireSupabase();
    client.auth
      .getSession()
      .then(({ data, error }) => {
        try {
          if (error || !data.session?.access_token) {
            reject(new Error('Your session expired. Please sign in again.'));
            return;
          }

          startRequest(data.session.access_token);
        } catch (requestError) {
          reject(requestError instanceof Error ? requestError : new Error('The upload could not start.'));
        }
      })
      .catch(() => reject(new Error('Your session expired. Please sign in again.')));

    function startRequest(accessToken) {
      const endpoint = `${SUPABASE_URL}/storage/v1/object/${bucket}/${path
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`;

      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);
      xhr.timeout = 10 * 60 * 1000;
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      xhr.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_ANON_KEY);
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('cache-control', '3600');
      xhr.setRequestHeader('content-type', contentType || file.type || 'application/octet-stream');

      const abortHandler = () => {
        xhr.abort();
        reject(new DOMException('Upload cancelled.', 'AbortError'));
      };
      if (signal) {
        if (signal.aborted) {
          reject(new DOMException('Upload cancelled.', 'AbortError'));
          return;
        }
        signal.addEventListener('abort', abortHandler, { once: true });
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onerror = () => {
        signal?.removeEventListener('abort', abortHandler);
        reject(new Error('The upload could not reach Supabase. Check your connection.'));
      };
      xhr.ontimeout = () => {
        signal?.removeEventListener('abort', abortHandler);
        reject(new Error('The upload took too long and was stopped. Try a smaller file or a faster connection.'));
      };
      xhr.onabort = () => {
        signal?.removeEventListener('abort', abortHandler);
        reject(new DOMException('Upload cancelled.', 'AbortError'));
      };
      xhr.onload = () => {
        signal?.removeEventListener('abort', abortHandler);
        if (xhr.status >= 200 && xhr.status < 300) {
          if (onProgress) onProgress(100);
          resolve({ path, bucket });
          return;
        }
        let message = 'The upload was rejected.';
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.message) message = parsed.message;
          if (parsed?.error) message = parsed.error;
        } catch {
          // Keep the generic message.
        }
        if (xhr.status === 413) message = 'That file is too large for storage.';
        if (xhr.status === 409) message = 'A file already exists at that path. Please retry.';
        if (xhr.status === 401 || xhr.status === 403) {
          message = 'You are not allowed to upload that file. Try signing in again.';
        }
        reject(new Error(message));
      };

      xhr.send(file);
    }
  });
}

export async function getSignedUrls(bucket, paths, expiresIn = 3600) {
  const client = requireSupabase();
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {};
  const { data, error } = await client.storage.from(bucket).createSignedUrls(unique, expiresIn);
  if (error) throw new Error('We could not create preview links.');
  const map = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
  }
  return map;
}

export async function getSignedUrl(bucket, path, expiresIn = 3600) {
  if (!path) return null;
  const map = await getSignedUrls(bucket, [path], expiresIn);
  return map[path] ?? null;
}

export function createExperienceObjectPaths({ userId, experienceId, imageExt = 'jpg', videoExt = 'mp4' }) {
  const folder = `${userId}/${experienceId}`;
  return {
    folder,
    image: `${folder}/original-image.${imageExt}`,
    video: `${folder}/video.${videoExt}`,
    target: `${folder}/target.mind`,
  };
}
