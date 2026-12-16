# Gagananchal App

The Gagananchal (गगनांचल) reader app for ICCR: Android and iPhone apps for reading the journal's issues like a book, with an admin panel to add new issues.

| Folder | What it is |
| --- | --- |
| [`backend/`](backend/) | Laravel 13 admin panel + API: issue management, in-browser PDF → page image conversion, import from iccr.gov.in |
| [`app/`](app/) | React Native (Expo SDK 58) app for Android and iPhone: Home · Form · Institutions · Profile tabs, page-turn reader, bookmarks, 4 themes, Hindi/English, new-issue alerts, Android login (Google / mobile OTP) with location |
| `gaganchal_form/api/` (separate portal, not in this repo) | JSON API added to the Hindi scholars' form portal so the app's Form tab can use it |

Backend setup and server deployment: [backend/README.md](backend/README.md). App development, builds and store submission: [app/README.md](app/README.md).

Never commit `.env` files or database passwords.
