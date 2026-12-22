/**
 * Shared HTTP helpers for AR STUDIO edge functions.
 *
 * The browser calls these functions with the anon key + (optionally) a user
 * JWT. APP_ORIGIN is an optional deployment secret that locks CORS down to the
 * production site. It accepts a comma-separated allowlist so more than one
 * origin can be live at once (for example Cloudflare Pages plus the older
 * GitHub Pages URL). When unset it falls back to * so local previews work.
 */
const configuredOrigins = (Deno.env.get('APP_ORIGIN') ?? '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const defaultOrigin = configuredOrigins[0] || '*';

export function corsHeadersFor(request?: Request): Record<string, string> {
  let allowed = defaultOrigin;
  if (configuredOrigins.length > 0 && request) {
    const origin = (request.headers.get('Origin') ?? '').trim().replace(/\/$/, '');
    if (origin && configuredOrigins.includes(origin)) allowed = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-cleanup-secret, x-application-name',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/**
 * Rewrites the CORS origin on every function response to match the request's
 * Origin header (when it is on the allowlist). Wrap each handler with this so
 * multiple live origins can share one project.
 */
export async function withCors(
  request: Request,
  response: Response | Promise<Response>,
): Promise<Response> {
  const resolved = await response;
  const headers = new Headers(resolved.headers);
  const cors = corsHeadersFor(request);
  headers.set('Access-Control-Allow-Origin', cors['Access-Control-Allow-Origin']);
  headers.set('Vary', 'Origin');
  return new Response(resolved.body, {
    status: resolved.status,
    statusText: resolved.statusText,
    headers,
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: corsHeadersFor() });
}

export function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeadersFor(),
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    // The platform appends the real client address, so the first entry can be
    // spoofed by the caller. Trust the last entry instead.
    const parts = forwarded.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}
