<?php

$list = fn (?string $v) => array_values(array_filter(array_map('trim', explode(',', (string) $v))));

return [
    // Single admin login, created/updated with: php artisan gagan:admin
    'admin_email' => env('GAGAN_ADMIN_EMAIL'),

    // Where the website lists the existing issues (used by the one-time importer).
    'website_base' => rtrim(env('GAGAN_WEBSITE_BASE', 'https://iccr.gov.in'), '/'),
    'listing_path' => env('GAGAN_LISTING_PATH', '/publication/gagananchal'),

    // Only these hosts may be fetched through the admin proxy (PDFs and listing pages).
    'proxy_hosts' => $list(env('GAGAN_PROXY_HOSTS', 'iccr.gov.in,www.iccr.gov.in')),

    // Page image sizes produced in the admin's browser (pixels, width).
    'image_width' => (int) env('GAGAN_IMAGE_WIDTH', 1400),
    'thumb_width' => (int) env('GAGAN_THUMB_WIDTH', 320),

    // Push notifications through Expo's push service when an issue is published.
    'push_enabled' => (bool) env('GAGAN_PUSH_ENABLED', false),
    'expo_push_url' => env('GAGAN_EXPO_PUSH_URL', 'https://exp.host/--/api/v2/push/send'),

    // ---- Entries (articles and poems) sent from the app ----
    'contributions' => [
        'max_file_mb' => (int) env('GAGAN_ENTRY_MAX_FILE_MB', 10),
        'extensions' => ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'],
        'max_text' => 50000,
        'min_words' => 3000,          // articles only, not poems
        'max_words' => 5000,
        'max_per_day' => 10,          // per reader
    ],

    // ---- Comments ----
    'comments' => [
        'max_length' => 1000,
        'per_minute' => 5,
        'hide_after_reports' => 3,    // hidden until the admin has looked at it
    ],

    // Apple App Store address, once the iPhone app is live (used on the page that shared links open)
    'app_store_url' => env('GAGAN_APP_STORE_URL'),
    'play_store_url' => env('GAGAN_PLAY_STORE_URL', 'https://play.google.com/store/apps/details?id=in.gov.iccr.gagananchal'),

    // Shown on the account-deletion page and in the app.
    'support_email' => env('GAGAN_SUPPORT_EMAIL'),

    // ---- Login by e-mail OTP ----
    'otp' => [
        'length' => 6,
        'ttl_minutes' => (int) env('GAGAN_OTP_TTL_MINUTES', 5),
        'max_attempts' => 5,
        'resend_seconds' => 60,       // one e-mail per address per minute
        'max_per_hour' => 5,          // per address
        'max_per_ip_hour' => 20,
        // For Google's and Apple's reviewers (Play Console → App content → Sign-in details). Leave empty to switch off.
        'test_email' => env('GAGAN_TEST_EMAIL'),   // no mail is sent to this address
        'test_code' => env('GAGAN_TEST_OTP'),      // 6 digits
    ],

    // ---- Google login (Android app). Comma-separated OAuth client IDs whose tokens are accepted:
    // the "Web application" client ID used by the app (webClientId). ----
    'google_client_ids' => $list(env('GAGAN_GOOGLE_CLIENT_IDS')),
    'google_tokeninfo_url' => env('GAGAN_GOOGLE_TOKENINFO_URL', 'https://oauth2.googleapis.com/tokeninfo'),

    // ---- City/state from the connection (used for iPhone users, who are never asked for location) ----
    // Path to a free "IP to City Lite" .mmdb file (DB-IP or MaxMind GeoLite2). Empty = switched off.
    'geoip_db' => env('GAGAN_GEOIP_DB'),
    // Headers that may carry the visitor's real IP behind the load balancer / WAF, checked in order.
    'client_ip_headers' => $list(env('GAGAN_CLIENT_IP_HEADERS', 'True-Client-IP,X-Real-IP,X-Forwarded-For')),
];
