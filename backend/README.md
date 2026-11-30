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

Example layout. Adjust the names to match your other apps:

| What | Where |
| --- | --- |
| Laravel code | `/iccrdata/gagananchal-app` (outside the web root) |
| Public URL | `https://iccr.gov.in/gagananchal-app` → symlink to `/iccrdata/gagananchal-app/public` |
| Page images | `/iccrdata/gagananchal-files` → served at `https://iccr.gov.in/gagananchal-files` |

### 1. Copy the code and link the public folder

```bash
# copy the backend folder to /iccrdata/gagananchal-app (vendor/ is included, no composer needed)
ln -s /iccrdata/gagananchal-app/public /var/www/html/iccr_web/gagananchal-app
mkdir -p /iccrdata/gagananchal-files
ln -s /iccrdata/gagananchal-files /var/www/html/iccr_web/gagananchal-files
```

### 2. `.env` on the server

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

ISSUES_STORAGE_ROOT=/iccrdata/gagananchal-files
ISSUES_PUBLIC_URL=https://iccr.gov.in/gagananchal-files
GAGAN_PUSH_ENABLED=false   # true once the app's notifications are set up and the server can reach exp.host
```

Never commit or share `.env`.

### 3. Permissions (including SELinux on RHEL)

```bash
cd /iccrdata/gagananchal-app
chown -R apache:apache storage bootstrap/cache /iccrdata/gagananchal-files
chmod -R 775 storage bootstrap/cache /iccrdata/gagananchal-files
# SELinux: let Apache write the app's storage and the images folder
semanage fcontext -a -t httpd_sys_rw_content_t "/iccrdata/gagananchal-app/storage(/.*)?"
semanage fcontext -a -t httpd_sys_rw_content_t "/iccrdata/gagananchal-app/bootstrap/cache(/.*)?"
semanage fcontext -a -t httpd_sys_rw_content_t "/iccrdata/gagananchal-files(/.*)?"
restorecon -Rv /iccrdata/gagananchal-app /iccrdata/gagananchal-files
```

### 4. Database, admin login and caches

```bash
php artisan key:generate --force
php artisan migrate --force          # every table has a primary key, so it suits the Percona cluster
php artisan gagan:admin admin@iccr.gov.in
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

### 5. Apache notes

- **Rewrite rules:** `public/.htaccess` is Laravel's standard file. If `/gagananchal-app/admin` falls through to Drupal or loops, apply the same fix you use for the other subfolder apps:
  - add `RewriteBase /gagananchal-app/`
  - use `[END]` instead of `[L]` on the final rule
- **HTTPS behind the NIC load balancer:** this is already handled. Laravel trusts the proxy headers, and in production it always builds `https://` links from `APP_URL`.
- **Images folder:** put this `.htaccess` in `/iccrdata/gagananchal-files`. It lets phones cache images and stops any script from running there:

  ```apache
  Options -Indexes
  <FilesMatch "\.(php|phtml|phar)$">
      Require all denied
  </FilesMatch>
  <IfModule mod_expires.c>
      ExpiresActive On
      ExpiresByType image/webp "access plus 1 year"
      ExpiresByType image/jpeg "access plus 1 year"
  </IfModule>
  ```

  Each upload gets a new file name, so long caching never shows old pages.

### 6. Import the existing issues (once)

1. Admin → **Import from website** → **Read issues from the website** → **Create these issues**.
2. **Convert all waiting issues.** About 56 issues take 1–2 hours; keep the tab open.
3. Check a few issues, then **Publish all converted issues**. No notification is sent for these.

Storage: about 40–70 MB per issue, so roughly 3–4 GB for all 56. Keep it on the data disk, not `/var`.

---

## API (for the app)

| Call | Returns |
| --- | --- |
| `GET /api/v1/issues?year=2026&volume=49&q=June&special=1&page=1` | Published issues, newest first (60 per page) |
| `GET /api/v1/filters` | Years and volumes that have published issues |
| `GET /api/v1/issues/{id}` | One issue with `pages: [{n, image, thumb, w, h}]` |
| `POST /api/v1/devices` `{push_token, platform, locale}` | Registers a phone for "new issue" notifications |
