# Security

AR STUDIO stores private user media and publishes only deliberately published
experiences. The design assumes the browser is untrusted.

## Trust boundaries

| Zone | Can do | Cannot do |
| --- | --- | --- |
| Browser (anon key) | sign in, read own rows, upload own paths, call functions | read other users' rows, publish, read another user's files, use the service role |
| Edge functions | verify JWTs, use service role, sign URLs, flip status | be reached without the platform-injected secrets |
| Database (RLS) | enforce ownership and state transitions | be bypassed by the anon/authenticated roles |
| Storage | serve private objects via signed URLs only | be listed or read by non-owners |

The `service_role` key exists only inside the Supabase edge runtime. It never appears in
`VITE_*` variables, the client bundle, logs, or this repository.

## Database protections

`public.experiences`:

- primary key `id` (client-generated UUID so the storage folder is known before upload)
- `user_id` references `auth.users` with `on delete cascade`
- ratio constraint: `1:1`, `4:3`, `9:16`, `16:9`
- fit constraint: `cover`, `contain`
- status constraint: `draft`, `processing`, `published`, `failed`, `archived`
- title length 1–80
- path shape constraints tying every path to `<user_id>/<id>/...`

Indexes support the dashboard (`user_id, created_at desc`) and housekeeping
(`status, created_at desc`).

### RLS

- `select` / `insert` / `update`: `auth.uid() = user_id`
- `delete`: owner **and** `status <> 'published'` — published removals must use the
  delete function so storage is cleaned up
- no policy for `anon`; the table grant is revoked from `anon`

### Write guard

A `before insert or update` trigger:

- forces new client rows to start as `draft` or `processing`
- prevents clients from setting `published_at`
- prevents changing `id`, `user_id`, or any of the three asset paths
- prevents the `processing → published` transition unless the JWT role is
  `service_role`

This means even a forged direct PostgREST call with a valid user JWT cannot publish an
experience whose files were never verified.

### Rate limits

`public.rate_limits` has RLS enabled, no policies, and all grants revoked. Only the
`SECURITY DEFINER` function `check_rate_limit()` can touch it, and execute is granted to
`service_role` alone. Edge functions apply:

- public reads: 180/minute/IP
- publish: 30/hour/user
- delete: 120/hour/user

The limiter fails open if the RPC is unavailable, so a limiter outage cannot take down
the app; auth, ownership checks and storage policies still apply.

## Storage

Three private buckets: `ar-images`, `ar-videos`, `ar-targets`.

- object path: `<auth.uid()>/<experience_id>/<fixed-name>`
- policies: owner-only `select`, `insert`, `delete`
- **no update policy** — objects are never replaced in place
- MIME allow-lists and byte limits enforced by the bucket
- public visitors never receive bucket credentials; `get-experience` issues signed URLs
  with a 300 s–24 h TTL (default 1 h)

Because signed URLs are bearer tokens, anyone holding one can fetch that object until it
expires. The public page is therefore as shareable as its link, which is the intended
product behavior.

## Publishing gate

`publish-experience` checks, in order:

1. valid user JWT
2. UUID shape
3. per-user rate limit
4. row exists and `user_id` matches the JWT
5. status is not `archived`
6. aspect ratio and video fit are in the allowed sets
7. all three paths exactly match the `<user>/<experience>/...` pattern, including fixed
   filenames (`original-image.*`, `video.*`, `target.mind`)
8. all three objects exist in their buckets (service-role list)
9. only then: `status = published`, `published_at = now()`

Compilation happens in the browser before upload; there is no code path that publishes a
row without a successfully compiled target.

## Input handling

- File type is sniffed from magic bytes, not the filename or browser MIME alone.
- Image/video dimensions and sizes are validated before upload.
- Titles are trimmed, length-capped and rendered through React (escaped by default).
- The public getter whitelists fields; storage paths and user ids never leave the server.
- Edge functions parse JSON defensively and return generic errors without stack traces.
- Media is served from the Supabase storage origin, not the app origin, and responses use
  `X-Content-Type-Options: nosniff`.

## CORS and headers

- `APP_ORIGIN` locks function CORS to the production origin. It defaults to `*` for local
  development.
- Vercel sends `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and a
  camera-only `Permissions-Policy`.
- Camera access requires HTTPS; the UI refuses to start AR on insecure origins.

## Deletion and retention

- `delete-experience` removes all three objects first, then the row, and refuses to
  report success if storage deletion fails.
- `cleanup-experiences` removes abandoned `processing`/`failed` rows after two hours.
  It is protected by a constant-time comparison of `CLEANUP_SECRET`.
- Deleting an auth user cascades to their experience rows; run a storage sweep for their
  prefix if you need the files gone immediately.

## Key rotation

1. Rotate the Supabase anon key if it is abused. Update `VITE_SUPABASE_ANON_KEY` and
   redeploy; no data access changes because RLS is unchanged.
2. Rotating the service role key is handled by Supabase; functions pick up the new value
   on the next invocation. Never copy it anywhere.
3. Rotate `CLEANUP_SECRET` with `supabase secrets set` and update the scheduler.
4. If a signed URL leaks, reduce `SIGNED_URL_TTL_SECONDS` and/or delete the experience.
5. Revoke sessions in *Authentication → Users* if an account is compromised.

## Out of scope / accepted risks

- No moderation of user-published media. Add a review queue or content scanning before
  opening the product to the public.
- No custom domain restriction on signed URLs; the TTL is the control.
- No per-user storage quota beyond bucket limits. Monitor usage in Supabase.
- The rate limiter is per IP/user fixed-window, not a WAF. Put Cloudflare or your host's
  protections in front of it for serious abuse.
