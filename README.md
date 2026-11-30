# Gagananchal App

The Gagananchal (गगनांचल) reader app for ICCR: Android and iPhone apps for reading the journal's issues like a book, with an admin panel to add new issues.

| Folder | What it is |
| --- | --- |
| [`backend/`](backend/) | Laravel 13 admin panel + API: issue management, in-browser PDF → page image conversion, import from iccr.gov.in |
| [`app/`](app/) | React Native (Expo SDK 58) app for Android and iPhone: shelf with filters, page-turn reader, bookmarks, 4 themes, Hindi/English, new-issue alerts |

Backend setup and server deployment: [backend/README.md](backend/README.md). App development, builds and store submission: [app/README.md](app/README.md).

Never commit `.env` files or database passwords.
