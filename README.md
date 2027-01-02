# Gagananchal App

The Gagananchal (गगनांचल) reader app for ICCR: Android and iPhone apps for reading the journal's issues like a book, with an admin panel to add new issues.

| Folder | What it is |
| --- | --- |
| [`backend/`](backend/) | Laravel 13 admin panel + API: issue management, in-browser PDF → page image conversion, import from iccr.gov.in |
| [`app/`](app/) | React Native (Expo SDK 58) app for Android and iPhone: Home · Form · Institutions · Profile tabs, page-turn reader, bookmarks, 4 themes, Hindi/English, new-issue alerts, login by e-mail OTP, location on Android (switched off for now) |
| `gaganchal_form/api/` (separate portal, not in this repo) | JSON API added to the Hindi scholars' form portal so the app's Form tab can use it |

Backend setup and server deployment: [backend/README.md](backend/README.md). App development, builds and store submission: [app/README.md](app/README.md).

Never commit `.env` files or database passwords.

## Version 1.4.1 (December 2026)

- **Smriti Ke Sandarbh Se: Admin → Smriti → Add entries.** Several entries at once, each one a page range of an issue already in the app, of one big PDF, or a small PDF of its own (author, category and year are read from the file name). No volume, issue number, month or date. New fields: country, author in Hindi, name of the special issue. An entry without a title is called after its country.
- **Topics: Admin → Entries → By topic → Add many topics at once**, one on each line as `Hindi | English`.
- The app shows the author in the chosen language, the special issue and the year (the country too, when it is not already the title).

## Version 1.4 (December 2026)

- **Login is by e-mail OTP only.** SMS OTP was removed. App 1.3.0 and older keep working: they ask for the e-mail address too.
- **Feedback and suggestions** (Profile tab) on any of the last three published issues. Admin → Feedback shows, filters, exports and deletes it.
- **My submissions** lists entries for an issue, entries on a topic, and feedback, with everything written in each form.
- The **name** (and mobile number) typed in any form also updates the reader's profile.
- **Every issue opening the same pages** is fixed: Apache's cache on the ICCR server mixed up the API's addresses, so the backend now marks every reply `no-store` (`backend/app/Http/Middleware/NeverCache.php`). Keep it.
- **Zoom** buttons in the reader, and pinch directly on the page.

## Version 1.5 (January 2027)

- **Topic of an issue**: Admin → Entries → By issue. Each two-month issue can have one fixed topic; everything sent for it comes under that topic.
- **General section** in the Submit tab ("हिन्दी साहित्य / कला / संस्कृति आलेख एवं कविताएँ"): no issue or topic to choose. Switch in Admin → Entries.
- **Articles** typed in the app must have 3000–5000 words (`min_words`, `max_words` in `backend/config/gagananchal.php`); poems and attached files are not limited.
- Last dates: app 1.5 has no place of its own for them, so the server adds them to the topic text. The Information Form is switched off.

## Version 1.2 (December 2026)

- **Likes, comments, share** on every issue and Smriti entry. Comments show at once; readers can report and block, three reports hide a comment, and the admin can remove comments, block readers and edit the word list (Admin → Comments).
- **Entries** (articles and poems) come in two separate ways: **by issue** (two months, no topic) and **by topic** (no months). Admin → Entries has a page for each, and switches that show or hide "Send an article or poem" and "Information Form" in the app. Open entries show a banner on Home and a dot on the Submit tab, and can send a notification. Past months close by themselves (India time).
- **Smriti Ke Sandarbh Se**: Admin → Smriti. The entries are PDFs in the `issues` table with a `section`.
- **Login** by e-mail OTP. Android needs login to open (asking for location is switched off for now: `ASK_LOCATION` in `app/src/lib/config.ts`); iPhone asks for login only to interact.
- **Notifications on Android** need `app/google-services.json` (from Firebase) in the build and the FCM V1 service-account key on expo.dev (`eas credentials`). Check with Admin → Notifications → Send test.

Upload sizes: the server's PHP needs `upload_max_filesize` of at least 10M and `post_max_size` of at least 12M for entries with files.
