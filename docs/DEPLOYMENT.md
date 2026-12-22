# Deployment

Two pieces deploy separately:

1. **Supabase** — database migration, storage buckets, edge functions, secrets.
2. **Frontend** — static Vite build on Vercel (or any static host with SPA fallback).

## 1. Supabase

### Apply the migration

```bash
supabase link --project-ref <project-ref>
supabase db push
```

This runs `supabase/migrations/20260112090000_init_ar_studio.sql`. It is idempotent for
buckets and policies, but review it before applying to an existing project.

### Deploy edge functions

```bash
supabase functions deploy get-experience
supabase functions deploy publish-experience
supabase functions deploy delete-experience
supabase functions deploy cleanup-experiences
```

`supabase/config.toml` sets the correct JWT mode:

- `get-experience`, `cleanup-experiences`: `verify_jwt = false`
- `publish-experience`, `delete-experience`: `verify_jwt = true`

If you deploy from the dashboard instead, keep those settings. `get-experience` still
works with JWT verification on because the anon key is a valid JWT, but `cleanup` must
have it off (it uses a shared secret header).

### Function secrets

```bash
supabase secrets set APP_ORIGIN=https://arstudio.example.com
supabase secrets set SIGNED_URL_TTL_SECONDS=21600
supabase secrets set CLEANUP_SECRET="$(openssl rand -hex 32)"
```

| Secret | Required | Meaning |
| --- | --- | --- |
| `APP_ORIGIN` | recommended | Exact frontend origin for CORS. Omit for `*`. |
| `SIGNED_URL_TTL_SECONDS` | optional | Asset link lifetime; 300–86400, default 21600 |
| `CLEANUP_SECRET` | yes, for cleanup | Long random string sent in `x-cleanup-secret` |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by the platform. Never set
them in `.env` or the frontend.

### Verify functions

```bash
curl -i -X POST "https://<ref>.supabase.co/functions/v1/get-experience" \
  -H "apikey: <anon-key>" \
  -H "Content-Type: application/json" \
  -d '{"id":"00000000-0000-4000-8000-000000000000"}'
```

Expected: `404` with `{"error":"This experience is not published or does not exist."}`.
A malformed id returns `400`. An allow-listed origin receives
`Access-Control-Allow-Origin`.

## 2. Frontend on Vercel

The repository includes `vercel.json`:

- framework `vite`
- build `npm run build`
- output `dist`
- SPA rewrite to `index.html`
- security headers (`nosniff`, referrer policy, frame options, camera permission)

### Steps

1. Push the repository to GitHub/GitLab.
2. In Vercel: **Add New → Project**, import the repository.
3. Framework preset: Vite. Build command and output are already configured.
4. Add environment variables:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   VITE_PUBLIC_APP_URL=https://your-production-domain
   ```

5. Deploy.
6. Add the production domain to:
   - Supabase *Authentication → URL Configuration* (`Site URL` and redirect URLs)
   - Google OAuth authorised origins
   - Facebook app domains / redirect URIs
7. Re-deploy after changing any `VITE_*` value — Vite inlines them at build time.

### Canonical links and QR codes

`VITE_PUBLIC_APP_URL` is the single source of truth for share links. If it is set, QR
codes encode `<VITE_PUBLIC_APP_URL>/ar/<id>` even when you preview the app on another
hostname. If it is empty, the current `window.location.origin` is used — correct for
local development and preview deployments, risky for production aliases.

### Other hosts

Any static host works if it:

- serves `dist/`
- rewrites unknown paths to `/index.html` (React Router)
- serves HTTPS (required for the camera)

Netlify `_redirects` example:

```
/*  /index.html  200
```

## 3. Cleanup schedule

Abandoned drafts (closed tab before publishing, failed uploads) should not live forever.
`cleanup-experiences` deletes `processing` / `failed` rows older than two hours, together
with their files. It never touches published experiences.

### pg_cron + pg_net

Enable both extensions in *Database → Extensions*, then run once in the SQL editor:

```sql
select cron.schedule(
  'ar-studio-cleanup',
  '17 * * * *', -- hourly at :17
  $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/cleanup-experiences',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-secret', '<CLEANUP_SECRET>'
    ),
    body := '{}'::jsonb
  );
  $$
);
```

Check the schedule:

```sql
select jobid, jobname, schedule, active from cron.job;
```

Manual test:

```bash
curl -i -X POST "https://<ref>.supabase.co/functions/v1/cleanup-experiences" \
  -H "x-cleanup-secret: <CLEANUP_SECRET>" \
  -H "Content-Type: application/json" -d '{}'
```

Expected: `200` with `{ "scanned": n, "deleted": n, "filesRemoved": n, ... }`.

### External scheduler

Any cron runner can POST the same request. Keep the secret in the runner's secret store.
The function processes at most 50 rows per call; run it hourly.

## 4. Operational limits

| Control | Default | Where to change |
| --- | --- | --- |
| Public reads | 180 / minute / IP | `supabase/functions/get-experience/index.ts` |
| Publish | 30 / hour / user | `publish-experience/index.ts` |
| Delete | 120 / hour / user | `delete-experience/index.ts` |
| Signed asset TTL | 21600 s (6 h) | `SIGNED_URL_TTL_SECONDS` |
| Image upload | 15 MB | migration + `src/lib/constants.js` |
| Video upload | 120 MB | migration + `src/lib/constants.js` |
| Target upload | 80 MB | migration |
| Cleanup age | 2 h | `cleanup-experiences/index.ts` |

Storage limits must stay in sync between the bucket configuration and the client-side
validator. The migration sets the buckets; the constants set the friendly pre-flight
check.

## 5. Post-deploy smoke test

- [ ] `/` loads with fonts and the graph-paper texture.
- [ ] Sign-up, email confirmation (if enabled), login, logout.
- [ ] Google and Facebook sign-in return to the intended page.
- [ ] Password reset email arrives and updates the password.
- [ ] Upload an unsupported-ratio image → crop editor opens.
- [ ] Upload a 4:3 image and 16:9 video → cover/contain warning appears.
- [ ] Create → compile → publish → result page shows QR and link.
- [ ] Public link opens in a private window with no account.
- [ ] Camera AR works over HTTPS on a phone.
- [ ] TV/desktop public page shows the QR fallback.
- [ ] QR decodes to exactly `https://<domain>/ar/<id>`.
- [ ] Delete removes the row and all three files; the public link returns 404.
- [ ] `get-experience` cannot return a non-published row.
- [ ] Direct anon table reads return nothing.
- [ ] A signed-in user cannot publish by calling the table directly.

## 6. Rollback

Frontend: promote the previous Vercel deployment.

Database: migrations are forward-only. To remove the feature, drop the four edge
functions, then (only if you intend to delete data):

```sql
drop function if exists public.check_rate_limit(text, integer, integer);
drop table if exists public.rate_limits;
drop table if exists public.experiences;
```

Delete the three storage buckets only after confirming they contain nothing you need.
