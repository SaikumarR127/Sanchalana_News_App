# Sanchalana News TV — admin dashboard

Next.js 16 (App Router, Cache Components) + Tailwind 4, on Supabase (Auth,
Postgres with row level security). Changes made here show up in the mobile app.
Database setup is in [`../../supabase/README.md`](../../supabase/README.md).

## Run it

```powershell
cd apps/admin
npm install
npm run dev        # http://localhost:3000/admin
```

Needs `.env.local` with the Supabase URL and publishable key (see `.env.example`).
Staff sign in with email and password. Only people an admin invited (Users page)
get access, after confirming their email.

The dashboard is served under `/admin` (`basePath` in `next.config.ts`). On Vercel
one project, `sanchalana-news-app`, builds both apps as Vercel Services and sends
`/admin/*` here (`vercel.json` at the repo root; deploy with `vercel deploy --prod`
from the repo root), so both live on one domain:
https://sanchalana-news-app.vercel.app and …/admin. Its session is kept
under its own localStorage key, separate from the reader sign-in.

The dashboard is in English and Kannada: use the **ಕನ್ನಡ | EN** switch in the top
bar (or on the sign-in page). All UI text lives in `src/lib/i18n.tsx`; headlines,
video titles and audit log entries are shown as written.

## Pages

| Route | What it does | Roles |
| --- | --- | --- |
| `/` | Overview: counts, stories waiting for review, open reports, current breaking story | all |
| `/articles`, `/articles/[id]` | List, filter, edit; draft → review → published → archived; mark breaking with an expiry | all (reporters: own drafts only) |
| `/videos` | Add by pasting a YouTube URL, feature, hide, set category | admin, editor |
| `/viewer-videos` | Watch videos readers sent; accept to publish, reject to delete permanently from Google Drive | admin, editor |
| `/viewer-kyc` | Verify or reject the identity details readers send before they can upload videos | admin |
| `/home-layout` | Order and show/hide the app's Home sections; category names (EN/KN), order, visibility | admin, editor |
| `/notifications` | Compose, send now, schedule, drafts, history; automatic breaking alerts | admin, editor |
| `/reports` | Reader reports from the app; resolve or dismiss with a correction note | admin, editor |
| `/users` | Invite staff, change roles, deactivate (always keeps one admin) | admin |
| `/audit` | Every change: who, what, when | admin |
| `/settings` | Privacy policy and terms URLs, minimum app version, breaking defaults, sync options | admin |

## Where things are

- `src/lib/store.tsx`: loads the data after sign-in and does **every write** (updates the screen at once, then Supabase; shows an error and reloads if the database refuses).
- `src/lib/supabase.ts`: the Supabase client.
- `src/lib/permissions.ts`: role rules for showing controls; the database enforces the same rules.
- `src/lib/types.ts`: content shapes, mapped from the tables in `supabase/migrations/`.
- `src/components/ClientRoot.tsx`: renders the dashboard only in the browser (`use(browser())`), because the session lives in localStorage.

`next.config.ts` sets `experimental.instantInsights.validationLevel: 'manual-warning'`
for the same reason.

## Not done yet

- "Send now" records the alert and the app's inbox shows it, but nothing is pushed to phones until FCM is set up.
- Website and YouTube sync are not running; cover images are URLs (no upload yet).
- Invites don't send an email by themselves: tell the person to open the dashboard and create their account.
