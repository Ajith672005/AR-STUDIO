# Auth providers

AR STUDIO uses Supabase Auth. The frontend never stores passwords, never talks to
Google/Facebook directly, and never sees a provider secret.

Supported flows:

- email + password sign-up / sign-in
- email confirmation (on or off)
- password reset by email
- Google OAuth
- Facebook OAuth
- logout
- return to the page the visitor originally asked for (kept 30 minutes in
  `sessionStorage`)

## Redirect URLs

Set these once in *Authentication → URL Configuration*.

Development:

```
http://localhost:5173/**
http://127.0.0.1:5173/**
```

Production (replace the domain):

```
https://arstudio.example.com/**
```

The app uses these exact paths:

| Path | Purpose |
| --- | --- |
| `/auth/callback` | OAuth and sign-up confirmation return target |
| `/reset-password` | password recovery landing page |
| `/dashboard` | default post-auth destination |
| `/create`, `/result/:id` | protected studio pages |

Use the wildcard `/**` during setup, then tighten to the specific paths if you prefer.
Every redirect URL must also be listed by the OAuth provider where applicable.

## Email and password

1. *Authentication → Providers → Email*: enable **Email**.
2. Choose whether **Confirm email** is required.
   - **On**: after sign-up the app shows “Check your inbox”, with a resend button.
   - **Off**: sign-up returns a session immediately and the visitor lands in the studio.
3. *Authentication → Email Templates*: confirm the confirmation and recovery templates
   use `{{ .ConfirmationURL }}`. The app passes the redirect target automatically.
4. Optional: set a custom SMTP provider under *Authentication → SMTP Settings* so mail
   does not come from the shared Supabase sender.

Password rules enforced by the app: at least 8 characters, at least one letter and one
number, at most 72 characters.

### Password reset

1. The visitor opens `/forgot-password` and submits their email.
2. Supabase sends a recovery link that returns to `/reset-password`.
3. `detectSessionInUrl` exchanges the token, the page asks for a new password, then
   redirects to `/dashboard`.

The response is deliberately identical whether or not the account exists.

## Google

### Google Cloud console

1. Create or select a project at <https://console.cloud.google.com>.
2. *APIs & Services → OAuth consent screen*: configure the app name, support email and
   authorised domains. Add test users while the app is in testing mode.
3. *APIs & Services → Credentials → Create credentials → OAuth client ID*:
   - Application type: **Web application**
   - Authorised JavaScript origins:
     - `http://localhost:5173`
     - `https://your-production-domain`
   - Authorised redirect URI:
     - `https://<project-ref>.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret**.

### Supabase

1. *Authentication → Providers → Google*: enable it.
2. Paste the Client ID and Client secret.
3. Save.

### Test

Open `/login`, choose **Sign in with Google**, pick an account, and confirm you return to
`/auth/callback` and then the intended page. If the popup closes without signing in,
check that the redirect URI above matches exactly (no trailing slash).

## Facebook

### Meta for Developers

1. Create an app at <https://developers.facebook.com/apps> with the **Consumer** use case.
2. Add the **Facebook Login** product.
3. In *Facebook Login → Settings → Valid OAuth Redirect URIs* add:
   - `https://<project-ref>.supabase.co/auth/v1/callback`
4. In *App settings → Basic* set:
   - App domains: `your-production-domain` (and `localhost` for development)
   - Privacy policy URL and terms URL (required for public mode)
5. Copy the **App ID** and **App secret**.

### Supabase

1. *Authentication → Providers → Facebook*: enable it.
2. Paste the App ID and App secret.
3. Save.

Facebook requires HTTPS in production and will not redirect to `http://` origins other
than localhost. While the Meta app is in development mode, only app roles/testers can
sign in.

## Production checklist

- Site URL is the production origin, not localhost.
- Redirect URLs include the production `/auth/callback` and `/reset-password`.
- Google authorised origins include the production domain.
- Facebook app domains and redirect URI include the production values.
- `VITE_PUBLIC_APP_URL` matches the production origin so QR codes encode the right
  hostname.
- OAuth providers are enabled in the same Supabase project the frontend points at.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “provider is not enabled” | enable the provider in Supabase and save |
| Redirect lands on localhost in production | update Site URL / Redirect URLs |
| `redirect_uri_mismatch` (Google) | add the exact `https://<ref>.supabase.co/auth/v1/callback` |
| Facebook says URL blocked | add the Supabase callback to Valid OAuth Redirect URIs; use HTTPS |
| Stuck on “Tying the ribbon…” | check the browser console and the Supabase auth logs; the callback has a 15 s timeout with a retry link |
| Session disappears after reload | cookies/storage blocked in private mode, or the project URL changed |
| Email never arrives | check spam, SMTP settings, and the auth rate limits |

## How return-to-page works

`ProtectedRoute` stores the attempted path in `sessionStorage` before redirecting to
`/login`. After password or OAuth sign-in, `AuthCallback` consumes it and navigates
there; otherwise the visitor goes to `/dashboard`. The value is ignored after 30 minutes
to avoid surprising redirects.
