# Gagananchal App – Backend (Laravel 13, PHP 8.3)

Admin panel + read-only API for the Gagananchal mobile app.

- **Admin:** `/admin` — one login. Add, edit, delete and publish issues; convert PDFs; import the issues from iccr.gov.in.
- **API (used by the app):** `/api/v1/issues`, `/api/v1/issues/{id}`, `/api/v1/filters`, `POST /api/v1/devices`.
- **PDF conversion happens in the admin's browser** (PDF.js). The server only stores the page images, so nothing besides PHP is needed on the server.

## How an issue flows

1. Admin → **Add new issue** → fill in the details → Save.
2. Choose the PDF → **Convert chosen PDF**. About 1–2 minutes for 200 pages; keep the tab open.
3. **Publish**, with "notify readers" ticked for a new issue.

The app picks it up the next time a reader opens it. There's no app store update.

---

## Run it on your computer (Windows, XAMPP)

Needs **PHP 8.3 or newer**. Check with `php -v`. XAMPP 8.2 is too old: install the 8.3 XAMPP or a separate PHP 8.3.

```powershell
cd C:\xampp\htdocs\home\gagananchal\backend
copy .env.example .env
```

Edit `.env`:
- Set `DB_HOST`, `DB_DATABASE`, `DB_USERNAME` and `DB_PASSWORD` to a local MySQL database.
- Or, for a quick try, use `DB_CONNECTION=sqlite` and delete the other `DB_` lines.
- Keep `APP_URL=http://localhost:8000`.

```powershell
php artisan key:generate
php artisan migrate
php artisan storage:link
php artisan gagan:admin you@example.com
php artisan serve
```

The `gagan:admin` command asks you for a password. Then open http://localhost:8000/admin.

The included `vendor/` folder has production packages only. To run the tests, first run `composer install` (it adds the test tools), then `php artisan test`.

---

## Put it on the ICCR server (NGC, RHEL + Apache)

The Drupal site lives in `/var/www/html/iccr_web`, which is the website root. The Laravel code goes **outside** it. Only two links go inside it.

| What | Where on the server | URL |
| --- | --- | --- |
| Laravel code | `/var/www/gagananchal-app` | — (never reachable from a browser) |
| Admin + API | link `/var/www/html/iccr_web/gagananchal-app` → `/var/www/gagananchal-app/public` | `https://iccr.gov.in/gagananchal-app` |
| Page images | `/var/www/gagananchal-files`, linked as `/var/www/html/iccr_web/gagananchal-files` | `https://iccr.gov.in/gagananchal-files` |

The images need about 3–4 GB for the 56 existing issues, plus about 50 MB per new issue. Check with `df -h /var`. If `/var` is tight, put `gagananchal-files` on a bigger partition and change the paths below.

Commands that change files outside your home folder need `sudo`.

### 1. Copy the code

Upload the `backend` folder (with `vendor/`) to `/var/www/gagananchal-app`, e.g. with WinSCP to your home folder, then:

```bash
sudo mv ~/backend /var/www/gagananchal-app
```

### 2. Folders and links

```bash
cd /var/www/gagananchal-app
sudo mkdir -p storage/framework/sessions storage/framework/views storage/framework/cache/data storage/logs bootstrap/cache
sudo mkdir -p /var/www/gagananchal-files
sudo cp deploy/gagananchal-files.htaccess /var/www/gagananchal-files/.htaccess
sudo ln -s /var/www/gagananchal-app/public /var/www/html/iccr_web/gagananchal-app
sudo ln -s /var/www/gagananchal-files /var/www/html/iccr_web/gagananchal-files
```

`public/.htaccess` is already set up for this subfolder:
- `RewriteBase /gagananchal-app/`
- the `[END]` flag
- no trailing-slash redirect, which would loop behind the load balancer

### 3. `.env`

```bash
sudo cp .env.example .env
sudo nano .env
```

```ini
APP_ENV=production
APP_DEBUG=false
APP_URL=https://iccr.gov.in/gagananchal-app
SESSION_PATH=/gagananchal-app
SESSION_SECURE_COOKIE=true

DB_CONNECTION=mysql
DB_HOST=<database server address>
DB_PORT=3306
DB_DATABASE=gagan
DB_USERNAME=<a user that can only access gagan>
DB_PASSWORD=<its password>

ISSUES_STORAGE_ROOT=/var/www/gagananchal-files
ISSUES_PUBLIC_URL=https://iccr.gov.in/gagananchal-files
GAGAN_PUSH_ENABLED=false   # true once notifications are set up and the server can reach exp.host
```

Never commit or share `.env`.

### 4. Permissions (including SELinux)

```bash
cd /var/www/gagananchal-app
sudo chown -R apache:apache storage bootstrap/cache /var/www/gagananchal-files
sudo chmod -R 775 storage bootstrap/cache /var/www/gagananchal-files
sudo chmod 640 .env && sudo chown root:apache .env
sudo semanage fcontext -a -t httpd_sys_content_t "/var/www/gagananchal-app(/.*)?"
sudo semanage fcontext -a -t httpd_sys_rw_content_t "/var/www/gagananchal-app/storage(/.*)?"
sudo semanage fcontext -a -t httpd_sys_rw_content_t "/var/www/gagananchal-app/bootstrap/cache(/.*)?"
sudo semanage fcontext -a -t httpd_sys_rw_content_t "/var/www/gagananchal-files(/.*)?"
sudo restorecon -Rv /var/www/gagananchal-app /var/www/gagananchal-files
# Only if the server must reach the database over the network and SELinux blocks it:
sudo setsebool -P httpd_can_network_connect_db 1
```

### 5. Database, admin login, caches

```bash
cd /var/www/gagananchal-app
sudo php artisan key:generate --force           # as root: it writes .env, which apache can only read
sudo -u apache php artisan migrate --force      # every table has a primary key (fits the Percona cluster)
sudo -u apache php artisan gagan:admin admin@iccr.gov.in
sudo -u apache php artisan config:cache
sudo -u apache php artisan route:cache
sudo -u apache php artisan view:cache
```

After any later change to `.env`, run `sudo -u apache php artisan config:cache` again.

### 6. Check

- https://iccr.gov.in/gagananchal-app/api/v1/issues should show `{"data":[],...}`.
- https://iccr.gov.in/gagananchal-app/admin should show the login page.
- The Drupal site still works as before.

### 7. Import the existing issues

Admin → **Import** → **Import all issues**. One button reads the list on iccr.gov.in, skips the issues that are already here, converts each PDF in the browser and shows it in the app, without notifications. All 56 issues can take 1–2 hours: keep the tab open and the computer awake (other tabs can be used). If it stops, press the button again; it continues where it left off.

Open the admin through `https://iccr.gov.in/...`, not the server IP, so the browser can fetch the website PDFs directly.

### Updating later

Upload the changed files, then:

```bash
cd /var/www/gagananchal-app
sudo -u apache php artisan migrate --force
sudo -u apache php artisan config:cache && sudo -u apache php artisan route:cache && sudo -u apache php artisan view:cache
```

### If something goes wrong

| What you see | What to check |
| --- | --- |
| Drupal's "page not found" instead of the admin or JSON | Apache must follow the symlink: Drupal's `.htaccess` has `Options +FollowSymLinks`; check the vhost allows it (`AllowOverride All`). |
| Error 500 | `storage/logs/laravel.log`; usually permissions/SELinux (step 4) or the database login. |
| `http://` links or a redirect loop | `APP_URL` must start with `https://`; run `config:cache` again. |
| Page images don't load in the app | Open an image URL in a browser; check `ISSUES_PUBLIC_URL`, the `gagananchal-files` link and its SELinux label. |
| "Convert website PDF" fails | Open the admin via `https://iccr.gov.in`, not the IP. |

---

## API (for the app)

| Call | Returns |
| --- | --- |
| `GET /api/v1/issues?year=2026&volume=49&q=June&special=1&page=1` | Published issues, newest first (60 per page) |
| `GET /api/v1/filters` | Years and volumes that have published issues |
| `GET /api/v1/issues/{id}` | One issue with `pages: [{n, image, thumb, w, h}]` |
| `POST /api/v1/devices` `{push_token, platform, locale}` | Registers a phone for "new issue" notifications (app 1.0; still works) |
| `POST /api/v1/installs` `{install_id, platform, locale, app_version, push_token?}` | Every app start (1.1+). Counts the install and notes its city from the connection; `push_token: ""` = notifications off |
| `GET /api/v1/institutions` | Hindi institutions for the Institutions tab |
| `POST /api/v1/auth/otp/send` `{phone}` | Sends a login OTP by SMS (Android) |
| `POST /api/v1/auth/otp/verify` `{phone, otp, install_id, platform, app_version}` | Returns `{token, user}` |
| `POST /api/v1/auth/google` `{id_token, …}` | Google login; returns `{token, user}` |
| `GET /api/v1/me` · `PATCH /api/v1/me {name}` | The logged-in reader (send `Authorization: Bearer <token>`) |
| `POST /api/v1/me/location` `{latitude, longitude, accuracy, city, state, country, country_code}` | GPS position from the phone |
| `POST /api/v1/auth/logout` · `DELETE /api/v1/me` | Log out · delete the account and its data |

---

## Login, location and institutions (version 1.1, December 2026)

What was added:

- **Android readers log in** with Google or a mobile OTP, and must allow location. Their GPS position and city are saved with their account.
- **iPhone readers** don't log in and aren't asked for location. Each install is counted, with the city worked out from the internet connection.
- **Admin → Readers** lists readers with their login, city/state, GPS map link and last visit. It has filters, counts by state and a CSV download (Excel-safe, Hindi names kept).
- **Admin → Readers → All installs** shows every Android and iPhone install by city.
- **Admin → Institutions** manages the list shown in the app's Institutions tab. Add entries one by one, or import a CSV file saved from Excel.
- **Public page** `https://iccr.gov.in/gagananchal-app/account-deletion`. Google Play needs this link.

### What ICCR must provide before the Android release

| What | Where it goes | Notes |
| --- | --- | --- |
| NIC SMS gateway account: username, PIN, sender ID (signature) | `.env` `NIC_SMS_*` | Ask NIC to whitelist the server's outgoing IP if they require it. |
| DLT entity ID and an approved OTP **template ID** | `.env` `NIC_SMS_DLT_*` | `GAGAN_OTP_MESSAGE` must match the approved template word for word. |
| Google Cloud OAuth client IDs | Web client → `.env` `GAGAN_GOOGLE_CLIENT_IDS` and `app/app.json` `extra.googleWebClientId` | Also create **Android** clients (package `in.gov.iccr.gagananchal`) with the SHA-1 of the EAS upload key **and** of Play App Signing. See app/README.md. |
| Support e-mail | `.env` `GAGAN_SUPPORT_EMAIL` | Shown on the account-deletion page. |
| A reviewer test number + fixed OTP | `.env` `GAGAN_TEST_PHONE`, `GAGAN_TEST_OTP` | Give the same in Play Console → App access. |
| (Optional) IP-to-city database | `.env` `GAGAN_GEOIP_DB` | Free "IP to City Lite" `.mmdb` from db-ip.com, or GeoLite2-City from MaxMind. Put it outside the web root, e.g. `/var/www/gagananchal-geo/city.mmdb`. Without it, iPhone installs are counted but not placed. |

The server must be able to open **outgoing HTTPS** to `smsgw.sms.gov.in` (SMS), `oauth2.googleapis.com` (Google login) and `exp.host` (notifications). Check from the server:
`curl -sI https://oauth2.googleapis.com/tokeninfo | head -1` and `curl -sI https://smsgw.sms.gov.in | head -1`.

### Updating the server to 1.1

Upload the new code (it includes the new `vendor` folder: Sanctum and the GeoIP reader were added), then:

```bash
cd /var/www/gagananchal-app
sudo nano .env      # add the new lines from .env.example: GAGAN_SMS_DRIVER=nic, NIC_SMS_*, GAGAN_GOOGLE_CLIENT_IDS, GAGAN_SUPPORT_EMAIL ...
sudo -u apache php artisan migrate --force      # adds app_users, otp_codes, institutions, personal_access_tokens; extends devices
sudo -u apache php artisan config:cache && sudo -u apache php artisan route:cache && sudo -u apache php artisan view:cache
```

Check: https://iccr.gov.in/gagananchal-app/api/v1/institutions shows `{"ok":true,"data":[]}`, and the admin menu shows **Readers** and **Institutions**.

The migration works on the Percona cluster: every new table has a primary key, and no locking functions are used.

### Local testing (XAMPP)

Your local MySQL database (phpMyAdmin) is `gagan`. In the local `.env`, use `DB_CONNECTION=mysql`, `DB_DATABASE=gagan` and `GAGAN_SMS_DRIVER=log`, then run `php artisan migrate`. Login OTPs are written to `storage/logs/laravel.log` instead of being sent.
