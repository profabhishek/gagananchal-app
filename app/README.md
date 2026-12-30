# Gagananchal – Mobile app (Android + iPhone)

React Native app built with **Expo SDK 58** and Expo Router. It reads issues from the backend API (`../backend`) and shows them as a book with a real page-turn effect.

## What's inside

The bottom menu has four tabs: **Home · Form · Institutions · Profile**. Every tab's top bar shows the ICCR logo on the left and the State Emblem (Ministry of External Affairs) on the right. Tapping a logo opens that website in the phone's browser.

| Screen | What it does |
| --- | --- |
| Home (`src/app/(tabs)/index.tsx`) | Latest issue, "continue reading", search, filters for year, volume and special issues, and the cover grid (2 columns on phones, up to 5 on tablets). Works offline using the last saved list. |
| Form (`src/app/(tabs)/form.tsx`) | The Hindi scholars' information form, rebuilt as native screens. It talks to `gaganchal_form/api/` and follows the same rules as the website: e-mail OTP after a CAPTCHA, the same fields and checks, up to N attachments (PDF/JPG/PNG), and the duplicate rules. It returns the Registration ID. |
| Institutions (`src/app/(tabs)/institutions.tsx`) | Hindi institutions from Admin → Institutions, with search, category chips, and website / e-mail / call / map buttons. Works offline. |
| Profile (`src/app/(tabs)/profile.tsx`) | Account, bookmarks, feedback on the last three issues (`src/app/feedback.tsx`), my submissions (`src/app/my-entries.tsx`), 4 looks, Hindi/English, new-issue alerts, about, log out, delete account. |
| Reader (`src/app/issue/[id].tsx`) | Page-turn reader: one page on phones, two-page spread on tablets and in landscape. Swipe or tap the sides to turn. Zoom with the + and − buttons, two fingers or a double tap. Grid of all pages, bookmarks, and it remembers your page. |
| Bookmarks (`src/app/bookmarks.tsx`) | Saved pages across all issues. |
| Welcome (`src/app/welcome.tsx`) | **Android only.** Login with an e-mail OTP, then the location permission (with an explanation first). The app stays on this screen until both are done. If location is refused for good, it offers **Open settings**; if the phone's GPS is off, it offers **Turn on location**. |

**Android vs iPhone:** Android readers must log in and allow location (`LOGIN_REQUIRED` / `LOCATION_REQUIRED` in `src/lib/auth.tsx` and `src/lib/location.tsx`). iPhone readers are never asked for either, so the app keeps to Apple's rules (no forced login, no Sign in with Apple needed). The server counts their installs and notes the city from the connection.

- The page-turn engine is [StPageFlip](https://github.com/Nodlik/StPageFlip) (MIT licence). It runs inside a WebView: see `src/reader/reader-html.ts`. Only the pages near the current one are downloaded.
- Addresses are in `app.json` → `expo.extra`: `apiUrl` (default `https://iccr.gov.in/gagananchal-app/api/v1`), `formApiUrl` (`https://iccr.gov.in/gaganchal_form/api/`), `iccrUrl`, `meaUrl`, `privacyUrl`, `accountDeletionUrl`, `googleWebClientId`.
- Location is read only while the app is open, never in the background. Background location is removed from the Android manifest.

## Google login setup (Android)

1. In Google Cloud (ICCR's account): **APIs & Services → OAuth consent screen**. Set it up as *External* with the app name, ICCR logo, support e-mail and privacy policy link.
2. **Credentials → Create OAuth client ID → Web application**. Copy its client ID into **both**:
   - `app/app.json` → `expo.extra.googleWebClientId`
   - the server `.env` → `GAGAN_GOOGLE_CLIENT_IDS`
3. **Credentials → Create OAuth client ID → Android**, package `in.gov.iccr.gagananchal`, once for each SHA-1:
   - the EAS key: `npx eas-cli@latest credentials -p android` → *Keystore* shows the SHA-1;
   - Google Play's app-signing key: Play Console → *Test and release → App integrity → App signing key certificate*.

   The Android client IDs are not typed anywhere. Google only checks that they exist.
4. Build again (`eas build`). While `googleWebClientId` is empty, the Google button is hidden and readers log in with an e-mail OTP.

## Google Play checklist

- **Sign-in details** (earlier called App access): login is required. Give the reviewer test e-mail address and OTP (`GAGAN_TEST_EMAIL` / `GAGAN_TEST_OTP` on the server).
- **Data safety:** collected: name, e-mail, phone number, precise location, approximate location, app interactions (install). Purpose: app functionality and analytics. Not shared, and deletion can be requested.
- **Account deletion URL:** `https://iccr.gov.in/gagananchal-app/account-deletion`. Deletion is also available in the app (Profile → Delete my account).
- **Location permission:** foreground only. The app shows its own explanation screen before Android's permission prompt.
- **Privacy policy:** must mention the login data and location collected by the app.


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
