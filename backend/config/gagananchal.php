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

    // ---- Mobile OTP login (Android app) ----
    'otp' => [
        'length' => 6,
        'ttl_minutes' => (int) env('GAGAN_OTP_TTL_MINUTES', 5),
        'max_attempts' => 5,
        'resend_seconds' => 60,       // one SMS per number per minute
        'max_per_hour' => 5,          // per number
        'max_per_ip_hour' => 20,
        // Must match the DLT-approved template word for word; {otp} is replaced by the code.
        'message' => env('GAGAN_OTP_MESSAGE', '{otp} is your OTP to log in to the Gagananchal app. It is valid for 5 minutes. - ICCR'),
        // For Google Play's reviewers (Play Console → App access). Leave empty to switch off.
        'test_email' => env('GAGAN_TEST_EMAIL'),   // for Apple's reviewers, same code as the test number
        'test_phone' => env('GAGAN_TEST_PHONE'),   // 10 digits, e.g. 9999999999
        'test_code' => env('GAGAN_TEST_OTP'),      // 6 digits
    ],

    // ---- SMS gateway: "nic" (NIC SMS gateway) or "log" (writes the SMS to storage/logs; for testing) ----
    'sms' => [
        'driver' => env('GAGAN_SMS_DRIVER', 'log'),
        // Countries the gateway delivers to. Readers elsewhere get their OTP by e-mail.
        'countries' => $list(env('GAGAN_SMS_COUNTRIES', 'IN')),
        'nic' => [
            'endpoint' => env('NIC_SMS_ENDPOINT', 'https://smsgw.sms.gov.in/failsafe/HttpLink'),
            'username' => env('NIC_SMS_USERNAME'),
            'pin' => env('NIC_SMS_PIN'),
            'sender_id' => env('NIC_SMS_SENDER_ID'),        // "signature", e.g. ICCRIN
            'dlt_entity_id' => env('NIC_SMS_DLT_ENTITY_ID'),
            'dlt_template_id' => env('NIC_SMS_DLT_TEMPLATE_ID'),
            'msg_type' => env('NIC_SMS_MSG_TYPE'),          // "PM" for the Onextel gateway (api1.sms.gov.in); empty otherwise
            'method' => env('NIC_SMS_METHOD', 'get'),       // get | post (Onextel's guide uses post)
            'timeout' => 15,
        ],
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
