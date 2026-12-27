<p align="center">
  <img src="apps/mobile/public/logo.webp" alt="Sanchalana News TV logo" width="180" />
</p>

# Sanchalana News TV

A Kannada and English news app: a viewer app for readers and an admin dashboard for the
newsroom, both on one website and one database.

| | Link |
| --- | --- |
| Viewer app | https://sanchalana-news-app.vercel.app |
| Admin dashboard | https://sanchalana-news-app.vercel.app/admin (staff only) |

## Contents

- [What it does](#what-it-does)
- [How it is built](#how-it-is-built)
- [Project structure](#project-structure)
- [Run it on your computer](#run-it-on-your-computer)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Staff roles](#staff-roles)
- [Viewer videos and KYC](#viewer-videos-and-kyc)
- [Checks and tests](#checks-and-tests)
- [Deploy](#deploy)
- [Not done yet](#not-done-yet)
- [Common problems](#common-problems)

## What it does

### Viewer app

- **Home, News, Shorts and Profile** tabs, with breaking news and videos from the YouTube channel.
- **Kannada or English**, chosen on the first visit and changeable at any time.
- **No login needed to read.** An account is only needed to send videos.
- Save stories and videos, share them, change the text size, and use dark mode.
- **Send your video:** record one or pick one from the gallery (after identity approval).
- Report a mistake in a story, and delete your own account.
- Works on phones and on wide desktop screens.

### Admin dashboard

- Write, review, publish and archive stories, and mark one as breaking news with an end time.
- Add YouTube videos by link. New channel uploads and Shorts are imported every 10 minutes.
- Choose the order of the Home page sections and the news categories.
- Approve or reject viewers' identity details (KYC) and the videos they send.
- Write notifications, handle reader reports, invite staff and set their roles.
- An activity log of who changed what, and when.
- Available in Kannada and English.

## How it is built

| Part | Technology |
| --- | --- |
| Viewer app | Expo SDK 58, React Native, Expo Router, TypeScript (exported as a website) |
| Admin dashboard | Next.js 16, React 19, Tailwind CSS 4, TypeScript |
| Database and login | Supabase (Postgres with row level security, Auth) |
| Viewers' videos | A private Google Drive |
| Hosting | Vercel: one project serves both apps |

```mermaid
flowchart LR
  R[Reader] --> V[Viewer app, /]
  S[Newsroom staff] --> A[Admin dashboard, /admin]
  V --> D[(Supabase)]
  A --> D
  Y[YouTube channel] -->|every 10 minutes| D
  V -->|asks for an upload link| P[Video API, /admin/api]
  A -->|watch, accept, reject| P
  P --> G[Google Drive]
```

Both apps talk to Supabase directly from the browser with its **publishable** key. What each
person may read or change is enforced by the rules inside the database, not only by hiding buttons.

## Project structure

```text
apps/
  mobile/               Viewer app (Expo)
    src/app/            Screens; each file is a page
    src/components/     Shared interface parts
    src/data/           Loads content from Supabase
    src/i18n/           Kannada and English text
    public/             Page template, logo and link preview picture
  admin/                Admin dashboard (Next.js)
    src/app/            Pages, and the API for viewers' videos
    src/components/     Shared interface parts
    src/lib/            Data, permissions, translations
supabase/
  migrations/           Database changes, run in number order
  tests/                Database tests
  seed.sql              Sample content
vercel.json             Puts both apps on one website
```

More detail: [viewer app](apps/mobile/README.md) · [dashboard](apps/admin/README.md) ·
[database](supabase/README.md)

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 or newer, [Git](https://git-scm.com), and a Supabase
project (see [Database setup](#database-setup)). These commands are for Windows PowerShell.

**1. Get the code and install both apps**

```powershell
git clone https://github.com/SaikumarR127/Sanchalana_News_App.git
cd Sanchalana_News_App
npm --prefix apps/mobile install
npm --prefix apps/admin install
```

**2. Create the two settings files**, then open them and fill in your values

```powershell
Copy-Item apps/mobile/.env.example apps/mobile/.env.local
Copy-Item apps/admin/.env.example apps/admin/.env.local
```

**3. Start both apps**, each in its own terminal window

```powershell
npm --prefix apps/mobile run web -- --port 8081
```

```powershell
npm --prefix apps/admin run dev
```

**4. Open them**

- Viewer app: http://localhost:3000
- Admin dashboard: http://localhost:3000/admin

Port 3000 shows the viewer app only while both are running, the same way the live site does.
The viewer app alone is at http://localhost:8081.

> A local copy uses whichever Supabase project is in your settings files. If that is the live
> project, changes you make locally are real changes.

## Environment variables

Settings files (`.env.local`) are never uploaded to GitHub. On the live site the same names are
set in Vercel, under **Settings → Environment Variables**.

| Name | Used by | What it is |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Viewer app | Supabase project address |
| `EXPO_PUBLIC_SUPABASE_KEY` | Viewer app | Supabase publishable key |
| `NEXT_PUBLIC_SUPABASE_URL` | Dashboard | The same address |
| `NEXT_PUBLIC_SUPABASE_KEY` | Dashboard | The same publishable key |
| `GOOGLE_CLIENT_ID` | Video API | Google connection for viewers' videos |
| `GOOGLE_CLIENT_SECRET` | Video API | **Secret** |
| `GOOGLE_REFRESH_TOKEN` | Video API | **Secret** |

Names starting with `EXPO_PUBLIC_` or `NEXT_PUBLIC_` are visible to anyone who opens the site.
Never put a secret in one, and never use Supabase's secret key in either app.

## Database setup

For a new Supabase project, in **SQL Editor → New query**, run these in order:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/seed.sql` (sample stories, categories and settings)
3. `supabase/migrations/0002` to `0008`, in number order
4. `supabase/first-admin.sql`, after putting your own email and name in it

Then open `/admin`, choose **Invited? Create your account**, and confirm your email.

The [database guide](supabase/README.md) explains each step, including the Google Drive setup.

## Staff roles

| Role | Can do |
| --- | --- |
| Reporter | Write stories, edit their own drafts, send them for review |
| Editor | Everything a reporter can, plus publish, videos, viewers' videos, Home layout, notifications and reports |
| Admin | Everything, plus staff, viewer KYC, settings, the activity log and deleting stories |

Staff can join only when an admin has invited their email address.

## Viewer videos and KYC

1. The viewer creates an account and fills in their name, mobile number, date of birth and PAN.
2. They see a "thank you" screen while an admin checks the details in **Viewer KYC**. Until then they can
   correct their name there; once verified, it is locked.
3. Once approved, they can send videos: MP4, MOV or WebM, up to 50 MB each, with up to 3 waiting at a time.
4. The video goes to a private Google Drive. An admin or editor watches it in the dashboard.
5. Accepting publishes it. Rejecting deletes it permanently.

The app checks only that a PAN has the right format; a person has to verify it.

> KYC details are personal data. Never put real ones in this repository, in test files or in screenshots.

## Checks and tests

Run these before sending a change:

```powershell
npm --prefix apps/admin run typecheck
npm --prefix apps/admin run lint
npm --prefix apps/mobile run lint
npm --prefix apps/mobile exec -- tsc --noEmit -p apps/mobile
node apps/mobile/src/data/kyc.test.mjs
```

The database tests use a temporary database on your computer, never the real one:

```powershell
cd supabase/tests
npm install --no-save @electric-sql/pglite
node viewer-videos.test.mjs
node indexes.test.mjs
```

## Deploy

Every push to the `main` branch updates the live site automatically. One Vercel project,
`sanchalana-news-app`, is connected to this repository and builds both apps. If a build fails,
the live site stays as it was. To undo a bad update, open **Deployments** in Vercel, choose the
last good one, and use **Instant Rollback**.

Pushes to other branches get their own preview link. Previews cannot load content until the
Supabase settings are also added for the **Preview** environment in Vercel.

Database changes are separate: run any new file from `supabase/migrations/` in the Supabase SQL
Editor **before** deploying the code that needs it.

## Not done yet

- **Phone notifications.** They appear in the app's inbox, but are not delivered to phones yet.
- **Importing stories from the website.** Stories are written in the dashboard for now.
- **Uploading cover photos.** Stories use a picture's web address.
- **Privacy policy and terms.** The app shows a placeholder until their links are added in the dashboard's Settings.
- **Email limits.** Supabase's built-in sender allows only a few emails an hour; add your own email service before inviting many people.
- **App store versions.** The viewer runs as a website; the Android and iPhone apps have not been released.

## Common problems

| Problem | What to do |
| --- | --- |
| `localhost:3000` shows an error, but `/admin` works | Start the viewer app too (port 8081) |
| Content does not load | Check the Supabase address and key in both `.env.local` files, then restart |
| "Port 3000 is in use" | Close the other terminal that is running the dashboard |
| The live site still shows the old version | Reload the page |
| Confirmation email does not arrive | Check spam, then wait an hour: the built-in sender has a low limit |
| Sending a video fails on your computer | Add the three `GOOGLE_` values to `apps/admin/.env.local` |
