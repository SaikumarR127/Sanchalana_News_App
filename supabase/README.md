# Supabase backend

Project: `https://hwagefgrbsmlikbchwnn.supabase.co` (region chosen at creation).
The apps read the URL and **publishable** key from `apps/mobile/.env.local` and
`apps/admin/.env.local`. The secret key and database password never go in the apps.

## One-time setup (Supabase dashboard → SQL Editor → New query)

1. Paste and run `migrations/0001_schema.sql`: tables, row level security, triggers.
2. Paste and run `seed.sql`: categories, home layout, settings and the sample
   articles and videos. Safe to run again.
3. Run `migrations/0002_reader_accounts.sql` (readers can delete their account).
   Then `migrations/0003_youtube_sync.sql`: every 10 minutes the database adds new
   uploads and Shorts from the YouTube channel in Settings (its public feed, no API
   key). Its last lines run the first import and show the result; the dashboard's
   Settings page shows the status under "YouTube channel".
4. Open `first-admin.sql`, put your own email and name in it, and run it.
5. Open the dashboard (`/admin`), choose **Invited? Create your account** with that
   email, and click the link in the confirmation email.

Invite everyone else from the dashboard's **Users** page; they do step 5 with their
own email.

**One login page for everyone** (`/sign-in` on the main site): readers log in with
email + password (optional, they can read without it). The shared admin username
`admin` (set up with `shared-admin.sql`) or any staff email opens the dashboard at
`/admin`. Usernames are stored as `<username>@sanchalana-news.vercel.app`.

(Unused for now) Google sign-in: Google Cloud project "Sanchalana News", OAuth client "Supabase"
(Web application, redirect URI `https://hwagefgrbsmlikbchwnn.supabase.co/auth/v1/callback`),
enabled under Authentication → Sign In / Providers → Google. While the Google app
is in **Testing**, only Gmails listed under Audience → Test users can sign in.

## Viewer videos (Google Drive)

Signed-in readers record a video or pick one from their gallery (`/record`). The file goes to a
private Google Drive, an admin or editor watches it in the dashboard, and accepting
publishes it. Rejecting deletes the file permanently (it skips Drive's trash).

Set up once, signed in to Google as the account whose Drive will hold the videos:

1. [Google Cloud console](https://console.cloud.google.com): pick or create a project,
   then **APIs & Services → Library → Google Drive API → Enable**.
2. **Google Auth Platform → Audience**: External, then **Publish app**, so it says
   *In production*. While it says *Testing*, the connection stops working every 7 days.
3. **Google Auth Platform → Clients → Create client**: Web application, with the redirect
   URI `https://developers.google.com/oauthplayground`. Keep the client ID and secret.
4. [OAuth Playground](https://developers.google.com/oauthplayground): gear icon →
   **Use your own OAuth credentials** → paste both. Enter the scope
   `https://www.googleapis.com/auth/drive.file` (only files this app creates),
   **Authorize APIs**, sign in, then **Exchange authorization code for tokens**.
5. Vercel → `sanchalana-news-app` → Settings → Environment Variables, Production: add
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` as sensitive, then redeploy.
6. Run `migrations/0004_viewer_videos.sql`, `0005_viewer_kyc.sql`, `0006_kyc_approval.sql`,
   `0007_indexes.sql` (keeps long lists fast) and `0008_kyc_name_change.sql`, in that order, in the SQL Editor.

Before the first video a reader fills in a KYC form (name, mobile number, date of birth, PAN), stored in
`viewer_kyc`. The app checks only the format. An admin then verifies the person in the dashboard
(**Viewer KYC**), and only after that can they upload. Rejected readers can correct their details and
submit again. A waiting reader can correct their name; a verified name is locked. Admins see the full PAN; editors see its last 4 characters next to a video.
Before `0006` the form also took Aadhaar (last 4 digits only); reject such a request to ask for a PAN.

Limits: 50 MB a video (MP4, MOV or WebM), 3 waiting videos per reader. Published videos are
cached by Vercel for a day, so a video deleted after publishing leaves the app at once
but its direct link can work for up to 24 hours. Rejected videos are never public.

## How access works

| Who | Can |
| --- | --- |
| Public app (no sign-in) | Read published articles, visible videos/categories, sent notifications, settings. File a content report. |
| Signed-in reader | Same as the public app, plus delete their own account and, once an admin has verified their KYC, send videos. |
| Reporter | Create stories, edit their own drafts and stories in review, submit for review. |
| Editor | Everything a reporter can, plus publish, breaking, videos, home layout, notifications, reports. |
| Admin | Everything, plus delete stories, staff, viewer KYC, settings, audit log. |

A staff profile is created only after the invited person **confirms** their email,
so nobody can claim an invite for an address they don't own. There is always at
least one active admin. Every staff change is recorded in `audit_log` by triggers.

## Changing the schema later

Add a new numbered file in `migrations/` (for example `0008_push_tokens.sql`) and
run it in the SQL Editor. Don't edit `0001_schema.sql` after it has been run.

`seed.sql` is generated: `node supabase/generate-seed.mjs`.

## Not done yet

- **Push delivery.** Notifications are stored with status "sent", and the app's
  inbox shows them, but nothing reaches phones until FCM and an Edge Function
  are set up (needs a Firebase project).
- **Website sync.** Stories from the website are not imported yet; new ones are written
  in the dashboard. (YouTube videos are imported, see `0003`.)
- **Email.** Supabase's built-in email sender allows only a few emails per hour.
  Before inviting many staff, add your own SMTP under Authentication → Emails.
- **Image uploads.** Cover images are URLs for now (Supabase Storage bucket to come).
