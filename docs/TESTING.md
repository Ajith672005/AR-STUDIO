# Testing

A production app is more than a pretty build. This checklist verifies the flows, the
security boundaries, and the AR-specific invariants.

## 0. Build and static checks

```bash
npm run lint
npm run build
```

Expected: no lint errors; Vite emits `dist/` and reports no unresolved imports. The
MindAR compiler and runtime are separate lazy chunks, so the initial bundle stays small.

## 1. Acceptance matrix

Run with two accounts (A and B) and one private browser window.

### Upload surface

| # | Action | Expected |
| --- | --- | --- |
| 1 | Open `/create` signed out | redirected to `/login`; after login you return to `/create` |
| 2 | Desktop layout | exactly two prominent upload boxes side by side, equal width |
| 3 | Phone layout | boxes stack full width, nothing overflows horizontally |
| 4 | Drag a JPG into the image box | preview, file name, size, dimensions, ratio |
| 5 | Drop a PDF named `photo.jpg` | rejected by magic-byte sniffing |
| 6 | Upload a 20 MB image | friendly size error, no request sent |
| 7 | Upload a 200×200 image | “use at least 480 px” error |
| 8 | Upload a 1200×800 image | crop editor opens automatically |
| 9 | Crop to 4:3 and apply | badge `cropped · 4:3`, dimensions update, frame switches to 4:3 |
| 10 | Reopen crop | editor starts from current ratio; cancel changes nothing |
| 11 | Remove image | preview returns to empty drop zone |
| 12 | Upload an unsupported-ratio video | rejected with the four supported ratios named |
| 13 | Upload a 16:9 video on a 4:3 image | “different proportions” warning; create button disabled until framing chosen |
| 14 | Choose “Fit entire video” | stored fit is `contain`; preview shows letterboxing, not stretching |
| 15 | Choose “Crop to fill” and reposition | offsets persist in the preview and are saved |
| 16 | Change the image crop after choosing video framing | framing decision resets and must be confirmed again |
| 17 | Title over 80 characters | counter turns red; create blocked |
| 18 | Leave title empty | publishes as “Untitled experience” |

### Compilation and publication

| # | Action | Expected |
| --- | --- | --- |
| 19 | Create with a textured image | staged progress: analyse → compile → upload → save → QR |
| 20 | Use a flat colour image | compile fails with the “not enough visual detail” message; nothing published |
| 21 | Close the tab mid-compile | `beforeunload` warning while work is in progress |
| 22 | Force an upload failure (offline mid-upload) | error panel, retry available, partial row/files cleaned up |
| 23 | Inspect Supabase after a failure | no published row; no leftover `processing` row after cleanup |
| 24 | Retry after a failure | a fresh experience id and fresh paths are used |
| 25 | Successful publish | redirect to `/result/:id`; status Published |
| 26 | Result page | image preview, shareable URL, QR canvas, copy and download buttons |
| 27 | Copy URL | clipboard contains exactly the `/ar/<id>` URL |
| 28 | Download QR | PNG downloads and decodes to the same URL |

### Public experience

| # | Action | Expected |
| --- | --- | --- |
| 29 | Open `/ar/<published-id>` in a private window | loads without an account |
| 30 | Open `/ar/<draft-id>` | “out of reach” message, no asset URLs leaked |
| 31 | Open `/ar/not-a-uuid` | invalid-link message, no request to the function |
| 32 | Public page on desktop/TV | QR code visible (large viewport), camera CTA explains the limitation |
| 33 | Public page on a phone with HTTPS | **Start AR** requests the rear camera |
| 34 | Deny camera permission | precise “camera blocked” message and reload option |
| 35 | Allow camera, point at the printed image | scanning hint, then video plane appears over the image |
| 36 | Move away / back | video pauses when lost and resumes when found |
| 37 | Sound, pause, replay, exit controls | all work; exiting restores the intro page |
| 38 | Lock the phone / rotate | layout stays usable; camera recovers or shows a reload option |
| 39 | Signed URL expiry (set `SIGNED_URL_TTL_SECONDS=300`, wait 5 min, press Start AR) | fresh URLs are requested and the experience still starts; reload also works |
| 40 | Delete the experience from account A | public link returns 404 on next request; files removed |

### Auth

| # | Action | Expected |
| --- | --- | --- |
| 41 | Email sign-up with confirmation on | inbox message, resend option, callback returns to app |
| 42 | Email sign-up with confirmation off | immediate session, dashboard |
| 43 | Wrong password | “Email or password is incorrect” (no user enumeration) |
| 44 | Forgot password | neutral confirmation; email link opens `/reset-password` |
| 45 | Expired reset link | explains expiry and links to request a new one |
| 46 | Google OAuth | returns to `/auth/callback` then the intended page |
| 47 | Facebook OAuth | same |
| 48 | Logout | session cleared; protected routes redirect |
| 49 | Deep link `/result/<id>` signed out | login, then back to that result |
| 50 | Deep link `/ar/<id>` | no login required |

## 2. Database and RLS proofs

Run in the Supabase SQL editor as the database owner. Replace UUIDs with real ones.

### Anon cannot read experiences

```sql
begin;
set local role anon;
select count(*) from public.experiences;
rollback;
```

Expected: permission denied or zero rows. No anon grant exists in the migration.

### A user sees only their own rows

```sql
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '<user-a-uuid>', 'role', 'authenticated')::text,
  true
);
select id, user_id, status from public.experiences;
rollback;
```

Expected: only rows where `user_id = '<user-a-uuid>'`.

### A client cannot publish

```sql
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '<user-a-uuid>', 'role', 'authenticated')::text,
  true
);
update public.experiences
set status = 'published'
where id = '<experience-uuid>';
rollback;
```

Expected:

```
ERROR: Experiences are published by the AR STUDIO service.
```

### A client cannot swap asset paths or published_at

```sql
update public.experiences
set image_path = user_id::text || '/' || id::text || '/original-image.png'
where id = '<experience-uuid>';
```

Expected: `Asset paths are immutable.` The same applies to `published_at`.

### Storage isolation

Using two real user JWTs:

```bash
# user A tries to upload into user B's folder — must be rejected
curl -i -X POST "https://<ref>.supabase.co/storage/v1/object/ar-images/<user-b-uuid>/<id>/original-image.jpg" \
  -H "Authorization: Bearer <user-a-access-token>" \
  -H "apikey: <anon-key>" \
  -H "Content-Type: image/jpeg" \
  --data-binary @sample.jpg
```

Expected: `403` (new row violates row-level security policy).

Signing a URL through the SDK for another user's path must also fail because the select
policy checks the first folder segment.

## 3. Edge function contracts

### get-experience

```bash
curl -s -X POST "https://<ref>.supabase.co/functions/v1/get-experience" \
  -H "apikey: <anon-key>" -H "Content-Type: application/json" \
  -d '{"id":"<published-id>"}' | jq
```

Expected shape:

```json
{
  "experience": {
    "id": "...",
    "title": "...",
    "aspectRatio": "16:9",
    "videoFit": "contain",
    "cropSettings": { "version": 1, "offsetX": 0, "offsetY": 0 },
    "status": "published",
    "createdAt": "...",
    "updatedAt": "...",
    "publishedAt": "..."
  },
  "assets": {
    "imageUrl": "https://...signed...",
    "videoUrl": "https://...signed...",
    "targetUrl": "https://...signed..."
  },
  "expiresAt": "..."
}
```

Checks:

- unpublished id → `404`
- malformed id → `400`
- more than 180 calls/minute from one IP → `429`
- response never includes `user_id`, `image_path`, `video_path` or `target_path`

### publish-experience

- no Authorization header → `401`
- user B publishing user A's id → `404`
- row missing one of the three objects → `409`
- already published → `200` with `alreadyPublished: true`
- success → `200` and `status = published`, `published_at` set

### delete-experience

- user B deleting user A's id → `404`
- success → `{ "deleted": true }`; row gone; all three objects gone
- storage failure → `502` and the row is retained

### cleanup-experiences

- wrong/missing `x-cleanup-secret` → `401`
- no secret configured → `500`
- correct secret → counts; only `processing`/`failed` rows older than 2 h are removed

## 4. QR exactness

1. Download the QR from the result page.
2. Decode it with any scanner or:

```bash
# requires zbar-tools
zbarimg ar-studio-xxxxxxxx-qr.png
```

Expected output is exactly:

```
https://<your-domain>/ar/<experience-id>
```

No query string, no trailing slash, no extra path segment. Set `VITE_PUBLIC_APP_URL` in
production so preview deployments still produce canonical codes.

## 5. Responsive and device checks

| Viewport | What to verify |
| --- | --- |
| 360×640 phone | no horizontal scroll; uploads stack; crop editor fits and scrolls; bottom AR bar respects safe area |
| 768×1024 tablet | two-column create layout once space allows; dialogs within viewport |
| 1280×800 laptop | hero composition, two equal upload cards, result grid |
| 1920×1080 TV | public page shows the QR panel; text remains legible at distance |
| Tall 9:16 phone | 9:16 crop editor is usable, not a thin sliver |
| Landscape phone during AR | camera canvas fills screen; controls remain reachable |

Also test with 200% browser zoom and `prefers-reduced-motion: reduce`.

## 6. Failure and recovery

- Block the Supabase domain in DevTools → publish shows a connection error and cleans up.
- Revoke the session mid-upload → sign-in error, no published row.
- Fill storage quota → upload error surfaces the storage message.
- Kill the network after publish → result page may fail, but the dashboard still shows the
  published row and the public link works.
- Delete while the public page is open → an open page may keep working with its signed
  URLs until they expire; a reload returns 404. This is expected for signed-URL delivery.

## 7. Logs to watch

- Supabase *Functions → Logs*: publish/delete failures, signing errors, rate-limit RPC
  failures (the limiter fails open by design).
- *Auth → Logs*: provider errors, expired tokens, email delivery.
- Browser console: no uncaught exceptions on any page; MindAR warnings are acceptable but
  camera permission errors must be handled by the UI.
