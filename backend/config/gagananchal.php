<?php

return [
    // Single admin login, created/updated with: php artisan gagan:admin
    'admin_email' => env('GAGAN_ADMIN_EMAIL'),

    // Where the website lists the existing issues (used by the one-time importer).
    'website_base' => rtrim(env('GAGAN_WEBSITE_BASE', 'https://iccr.gov.in'), '/'),
    'listing_path' => env('GAGAN_LISTING_PATH', '/publication/gagananchal'),

    // Only these hosts may be fetched through the admin proxy (PDFs and listing pages).
    'proxy_hosts' => array_filter(explode(',', env('GAGAN_PROXY_HOSTS', 'iccr.gov.in,www.iccr.gov.in'))),

    // Page image sizes produced in the admin's browser (pixels, width).
    'image_width' => (int) env('GAGAN_IMAGE_WIDTH', 1400),
    'thumb_width' => (int) env('GAGAN_THUMB_WIDTH', 320),

    // Push notifications through Expo's push service when an issue is published.
    'push_enabled' => (bool) env('GAGAN_PUSH_ENABLED', false),
    'expo_push_url' => env('GAGAN_EXPO_PUSH_URL', 'https://exp.host/--/api/v2/push/send'),
];
