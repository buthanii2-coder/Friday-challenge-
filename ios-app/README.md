# تحدي الجمعة · iPhone app (by Abdelaziz Alkindi)

Capacitor 9 shell that opens the live site (https://buthanii2-coder.github.io/Friday-challenge-/) inside a native iOS app,
so the daily questions show up without app updates. Offline it shows `www/offline.html`.

- Bundle ID: `com.abdelazizalkindi.fridaychallenge`, name «تحدي الجمعة».
- The app adds `FridayChallengeApp` to the user agent; the site's `app.js` treats that as the installed app
  (no "install the app" button or iPhone guide, home tab on game pages).
- Icon and splash: `assets/` → `npx capacitor-assets generate --ios --iconBackgroundColor '#111111' --splashBackgroundColor '#111111'`.
- Build + upload: GitHub Actions workflow `ios-testflight.yml` (manual run, secrets listed in the file).
- Local build on a Mac: `npm ci && npx cap sync ios && npx cap open ios` (needs Node 24 and Xcode 26).
