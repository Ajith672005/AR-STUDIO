# AR STUDIO

Turn one image and one video into a shareable WebAR experience.

AR STUDIO compiles your image into a MindAR tracking target in the browser, stores the
image, video and target in private Supabase buckets, and gives you a link plus a QR code.
Visitors point a phone at the printed image and the video appears over it — no app, no
headset, no account.

```
image + video  →  crop to 1:1 / 4:3 / 9:16 / 16:9  →  compile .mind  →  publish
                                                                        ↓
                                              /ar/<id>  +  QR  +  copy link
```

## What is included

- Hand-made graph-paper design: cream paper, serif headings, handwritten notes, thin
  borders, restrained shadows. No glassmorphism, neon or generic SaaS gradients.
- Exactly two equally weighted upload boxes (image + video), stacked on mobile.
- Exactly four AR frames: `1:1`, `4:3`, `9:16`, `16:9`. Unsupported image ratios open a
  crop editor. Different image/video ratios trigger a cover/contain decision.
- In-browser MindAR compilation from the final crop. Publication is blocked if
  compilation fails or any stored file is missing.
- Email/password auth, Google and Facebook OAuth, password reset, protected studio
  routes, return-to-intended-page after sign-in.
- Private storage buckets with owner-only paths, RLS, signed URLs, and service-role
  logic isolated inside edge functions.
- Public `/ar/:id` page with camera AR, sound/pause/replay controls, and a QR fallback
  for TVs and desktops without a camera.
- QR encodes exactly `https://your-domain/ar/EXPERIENCE_ID`; downloadable PNG and
  copied link.
- Responsive from small phones to TVs; reduced-motion and safe-area support.

## Stack

| Layer | Choice |
| --- | --- |
| UI | React 18.3, Vite 5.4, Tailwind CSS 3.4, React Router 6 |
| Forms | React Hook Form + Zod |
| Icons / type | Lucide, Fraunces, Inter, Caveat |
| AR | `mind-ar` 1.2.5 image tracking + in-browser compiler, Three.js 0.160 |
| Media | HTML5 `<video>`, Canvas, `qrcode` |
| Backend | Supabase Auth, Postgres (RLS), Storage, Edge Functions (Deno) |
| Hosting | Vercel (config included) |

## Quick start

```bash
# 1. Install (Node 20+)
npm install

# 2. Environment
cp .env.example .env
#   add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Database, buckets, policies, edge functions
supabase link --project-ref <your-project-ref>
supabase db push
supabase functions deploy get-experience publish-experience delete-experience cleanup-experiences

# 4. Run
npm run dev
```

Open `http://localhost:5173`, create an account, and make your first experience.

Full walkthroughs:

- [Setup](docs/SETUP.md) — Supabase project, migrations, env, first run
- [Auth providers](docs/AUTH_PROVIDERS.md) — email, Google, Facebook, reset flow
- [Deployment](docs/DEPLOYMENT.md) — Vercel, function secrets, cleanup schedule, domains
- [Testing](docs/TESTING.md) — acceptance matrix, RLS and edge-function checks
- [Security](docs/SECURITY.md) — trust boundaries, policies, invariants

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | frontend build | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | frontend build | Public anon key (RLS protects data) |
| `VITE_PUBLIC_APP_URL` | frontend build, optional | Canonical origin for links/QR. Empty = `window.location.origin` |
| `APP_ORIGIN` | edge function secret, optional | Locks function CORS to your site. Empty = `*` |
| `SIGNED_URL_TTL_SECONDS` | edge function secret, optional | Asset URL lifetime, default `21600` (6 h; 5 min–24 h) |
| `CLEANUP_SECRET` | edge function secret | Required by `cleanup-experiences` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | injected by Supabase | Never present in the frontend |

`.env.example` documents the frontend values. Function secrets are set with
`supabase secrets set`, never committed.

## Project structure

```
src/
  ar/                 MindAR session, camera lifecycle, Three.js video shader
  components/         Design-system components, uploads, crop editors, QR card
  hooks/              Auth context, public experience fetch, document title
  lib/                Ratios, validation, file sniffing, crop math, errors
  pages/              Home, auth pages, create, dashboard, result, /ar/:id, 404
  services/           Supabase, auth, experiences, storage, compiler, QR
supabase/
  config.toml         Edge function JWT settings
  functions/          get-experience, publish-experience, delete-experience, cleanup
  migrations/         Schema, RLS, buckets, storage policies, rate limiting
docs/                 Setup, auth, deployment, testing, security
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint over `src/`, `vite.config.js`, config files |

## How publishing works

1. The browser validates the image/video, crops the image to a supported ratio and
   compiles the final crop to a `.mind` target with MindAR's official compiler.
2. The image, video and target upload to `ar-images`, `ar-videos`, `ar-targets` under
   `<user_id>/<experience_id>/` using the signed-in user's JWT and storage RLS.
3. A row is inserted with `status = 'processing'` and the frozen aspect ratio, video fit
   and crop settings.
4. `publish-experience` verifies ownership, metadata, path shape and that **all three**
   objects exist, then sets `status = 'published'` and `published_at`. Direct clients
   cannot make this transition — a database trigger rejects it.
5. The result page renders the link and QR. `/ar/:id` reads only through
   `get-experience`, which returns short-lived signed URLs for published rows.
6. Deletion goes through `delete-experience` so storage is cleaned up. Abandoned drafts
   are removed by `cleanup-experiences` (see deployment docs).

## Notes and limits

- Camera AR requires HTTPS (or localhost) and a phone/tablet browser. On a TV or
  desktop without a camera, the public page shows a QR code to scan with a phone.
- Images: JPG, PNG, WebP up to 15 MB, at least 480 px on the short edge, and within 0.5%
  of one of the four ratios (otherwise crop). Videos: MP4/WebM up to 120 MB, at least
  240 px on the short edge, one of the four ratios.
- The final image crop is used as the tracking target and is capped at 1600 px on the
  long edge for compilation. The original upload is never modified.
- MindAR compilation downloads a ~1.6 MB compiler lazily; keep the tab open while it
  runs. Flat, blurry or very low-contrast images can fail the feature check and are
  rejected before anything is published.
