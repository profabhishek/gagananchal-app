# Gagananchal – Mobile app (Android + iPhone)

React Native app built with **Expo SDK 58** and Expo Router. It reads issues from the backend API (`../backend`) and shows them as a book with a real page-turn effect.

## What's inside

| Screen | What it does |
| --- | --- |
| Shelf (`src/app/index.tsx`) | Latest issue, "continue reading", search, filters for year, volume and special issues, and the cover grid (2 columns on phones, up to 5 on tablets). Works offline using the last saved list. |
| Reader (`src/app/issue/[id].tsx`) | Page-turn reader: one page on phones, two-page spread on tablets and in landscape. Swipe or tap the sides to turn, tap the middle for the bars, double-tap to zoom (pinch and pan). Grid of all pages, bookmarks, and it remembers your page. |
| Bookmarks (`src/app/bookmarks.tsx`) | Saved pages across all issues. |
| Settings (`src/app/settings.tsx`) | 4 looks (Heritage, Minimal, Festive, ICCR), Hindi/English, new-issue alerts, about. |

- The page-turn engine is [StPageFlip](https://github.com/Nodlik/StPageFlip) (MIT licence). It runs inside a WebView: see `src/reader/reader-html.ts`. Only the pages near the current one are downloaded.
- The API address is in `app.json` → `expo.extra.apiUrl` (default `https://iccr.gov.in/gagananchal-app/api/v1`).

## Run it on your phone while developing

**Expo Go can't load data from iccr.gov.in.** It ignores the app's certificate fix (see "SSL certificate note" below), so use a **development build**: your own version of Expo Go with the fix inside. Build it once:

```powershell
cd app
npm install
npx eas-cli@latest build -p android --profile development
```

Install that APK on the phone. From then on, for live reload:

```powershell
npx expo start
```

Open the development build on the phone and choose your PC (same Wi-Fi) or scan the QR code with it. You only need a new development build when native settings or packages change, for example `app.json` plugins or a new Expo package.

## Test builds for the client

```powershell
npx eas-cli@latest build -p android --profile preview   # gives an .apk link anyone can install
npx eas-cli@latest build -p ios --profile preview       # needs the Apple account and the test iPhone registered
```

## Store builds (no Mac needed)

```powershell
npx eas-cli@latest build -p android --profile production   # .aab for Google Play
npx eas-cli@latest build -p ios --profile production       # signed in the cloud
npx eas-cli@latest submit -p android
npx eas-cli@latest submit -p ios
```

## Push notifications ("new issue" alerts)

1. `eas init` adds the `projectId`. Without it, the app just skips notifications.
2. **Android:** create a Firebase project under ICCR's Google account, add the Android app `in.gov.iccr.gagananchal`, and upload its FCM V1 service-account key in Expo → Project → Credentials.
3. **iPhone:** `eas build` creates the push key when you agree to the prompt (it needs the Apple developer account).
4. On the server, set `GAGAN_PUSH_ENABLED=true`. The server must be able to reach `exp.host`.

## SSL certificate note (Android)

iccr.gov.in's public load balancer sends its certificate without the intermediate **Sectigo Public Server Authentication CA DV R36**. Browsers fill the gap, but Android apps fail with *"Trust anchor for certification path not found"*.

The app therefore bundles that intermediate (`certs/sectigo_dv_r36.pem`, valid until 2036). The config plugin `plugins/with-extra-trust-anchors.js` adds it as an extra trust anchor next to the phone's normal ones.

- This works in real builds (`eas build`), **not in Expo Go**, which can't use custom native settings.
- The proper fix is for NIC to serve the full chain on the load balancer. Once they do, the bundled certificate is harmless.

## Checks

```powershell
npx tsc --noEmit
npx expo lint
```

If you update `page-flip`, run `node scripts/build-reader-lib.js` to re-embed it.

## App details

- Name on the phone: गगनांचल
- Android package / iOS bundle ID: `in.gov.iccr.gagananchal`
- Icon and splash: `assets/images/` (made from the Tiro Devanagari Hindi font, SIL Open Font License)
