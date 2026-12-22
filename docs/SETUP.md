# Setup

This guide takes a blank machine to a working local studio. You need Node.js 20+, a
free Supabase account, and the Supabase CLI.

## 1. Prerequisites

```bash
node --version        # 20 or newer (22 LTS recommended)
npm --version
supabase --version    # install: https://supabase.com/docs/guides/cli
```

If the CLI is not installed:

```bash
# macOS
brew install supabase/tap/supabase
# Windows (Scoop)
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase
# npm fallback
npm install -g supabase
```

## 2. Create the Supabase project

1. Open <https://supabase.com/dashboard> and create a project.
2. Wait for the database to finish provisioning.
3. Copy **Project URL** and **anon public key** from
   *Project Settings → API*.
4. Copy the **project ref** from the URL (`https://supabase.com/dashboard/project/<ref>`).

> Never copy the `service_role` key into the frontend or `.env`. It is only used inside
> the deployed edge functions, where Supabase injects it automatically.

## 3. Apply the database migration

The migration creates:

- `public.experiences` with constraints, indexes and an `updated_at` trigger
- RLS policies (owners only; no anon access)
- a write-guard trigger that prevents clients from publishing or swapping asset paths
- private buckets `ar-images`, `ar-videos`, `ar-targets` with owner-folder policies
- `public.rate_limits` and the service-role-only `check_rate_limit()` function

### Option A — CLI (recommended)

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

### Option B — SQL editor

Open *SQL Editor* in the dashboard and run the contents of
`supabase/migrations/20260112090000_init_ar_studio.sql`.

### Verify

In the SQL editor:

```sql
select id, public, file_size_limit
from storage.buckets
where id in ('ar-images', 'ar-videos', 'ar-targets');

select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename = 'experiences';

select policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'experiences';
```

You should see three private buckets, `rowsecurity = true`, and four policies.

## 4. Configure auth URLs

In *Authentication → URL Configuration*:

| Setting | Value |
| --- | --- |
| Site URL | `http://localhost:5173` for development |
| Redirect URLs | `http://localhost:5173/**` and `http://127.0.0.1:5173/**` |

Add your production origin later (see [Deployment](DEPLOYMENT.md)). Details for each
provider are in [Auth providers](AUTH_PROVIDERS.md).

## 5. Frontend environment

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
# optional canonical origin for links and QR codes
# VITE_PUBLIC_APP_URL=https://arstudio.example.com
```

Restart the dev server after changing `.env`.

## 6. Install and run

```bash
npm install
npm run dev
```

Open <http://localhost:5173>.

If Supabase is not configured, auth and studio pages show a setup notice instead of
pretending to work. That is intentional.

## 7. Deploy the edge functions locally (optional but useful)

```bash
supabase functions serve get-experience --no-verify-jwt
supabase functions serve publish-experience
supabase functions serve delete-experience
supabase functions serve cleanup-experiences --no-verify-jwt
```

Or serve all at once:

```bash
supabase functions serve
```

Set local secrets in `supabase/functions/.env`:

```dotenv
APP_ORIGIN=http://localhost:5173
CLEANUP_SECRET=local-only-secret
SIGNED_URL_TTL_SECONDS=21600
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by the local runtime.

## 8. First experience

1. Create an account (or confirm your email, depending on your auth settings).
2. Open **Studio**.
3. Upload an image. If its ratio is not one of the four, the crop editor opens.
4. Upload a video. If the ratios differ, choose **Crop to fill** or **Fit entire video**.
5. Press **Create my AR experience**.
6. On the result page, open the public link and test it on a phone. Scan the QR code.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| “AR STUDIO is not connected to Supabase” | empty/placeholder env values | set `.env`, restart dev server |
| `relation "experiences" does not exist` | migration not applied | `supabase db push` |
| Upload returns 403 | storage policy or wrong path | confirm paths are `<uid>/<experience_id>/...`; re-run migration |
| Publish returns 409 | one of the three objects is missing | rebuild the experience; check function logs |
| Publish returns 401 | expired session | sign in again |
| Camera never starts | not HTTPS or permission denied | use localhost or HTTPS; allow camera |
| Compile fails with “not enough visual detail” | flat/blurry image | use a sharper, textured image |
| `npm.ps1 cannot be loaded` (Windows) | PowerShell script policy | run `npm.cmd` or use Command Prompt |
| MindAR native `canvas` build error | npm ran dependency scripts | keep the provided `.npmrc` (`ignore-scripts=true`) |

More checks: [Testing](TESTING.md).
