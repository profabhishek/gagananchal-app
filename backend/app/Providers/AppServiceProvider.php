<?php

namespace App\Providers;

use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Belt and braces for the load balancer: if APP_URL is https, always build https links,
        // and always build them under APP_URL's subfolder (e.g. https://iccr.gov.in/gagananchal-app).
        $appUrl = (string) config('app.url');
        if ($this->app->environment('production') && str_starts_with($appUrl, 'https://')) {
            URL::forceScheme('https');
            URL::forceRootUrl($appUrl);
        }
    }
}
