# Sanchalana News TV — mobile app

Expo (SDK 58) + React Native + TypeScript, built from the wireframe and the
architecture proposal. Content comes from Supabase (see `../../supabase/README.md`);
the app reads it with the publishable key in `.env.local` (see `.env.example`).

## Run it

```powershell
cd apps/mobile
npm install
npx expo start          # scan the QR code with Expo Go on Android
npx expo start --web    # browser preview at http://localhost:8081
```

Before release, push notifications need a development build (`npx eas-cli@latest build --profile development`),
because Expo Go on Android no longer supports remote push.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app/(tabs)/` | Home, News, Shorts, Profile tabs |
| `src/app/article/[id].tsx` | Article detail (publisher, author, date, source, report link) |
| `src/app/video/[id].tsx`, `videos.tsx` | YouTube player screen, all videos |
| `src/app/notifications.tsx` | Bell inbox, opt-in banner |
| `src/app/saved.tsx`, `display.tsx`, `sign-in.tsx`, `report.tsx`, `legal/[doc].tsx` | Profile sub-screens |
| `src/data/api.ts` | **The only data entry point.** Supabase queries (published content only) |
| `src/data/supabase.ts` | The Supabase client |
| `src/data/types.ts` | Content shapes the screens use |
| `src/data/sample/` | The sample articles and videos (from sanchalananews.com and YouTube, 2026-12-11) that `supabase/seed.sql` is generated from; not bundled in the app |
| `src/state/` | Saved items, likes, read notifications, language, theme, text size (stored on the device) and the alert opt-in flow |
| `src/components/youtube/` | YouTube player: WebView on Android, iframe on web |
| `src/i18n/strings.ts` | Kannada and English UI text |

## Not done yet

- Sign-in buttons are disabled; account deletion only clears data stored on the phone.
- "Allow" asks the OS for notification permission but does not register a push token yet.
- The privacy policy and terms links stay hidden until the URLs are set in the admin dashboard's Settings.
- The app icon and splash image are still Expo's defaults.
