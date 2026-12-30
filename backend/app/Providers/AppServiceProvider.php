<?php

namespace App\Providers;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Symfony\Component\Mailer\Transport\Smtp\EsmtpTransport;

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

        // MAIL_MAILER=starttls: for servers such as relaysmtpsgw.nic.in:465 that talk plain SMTP first and then
        // STARTTLS. The normal "smtp" mailer always expects SSL on port 465 ("wrong version number").
        // Encryption is required, so the password is never sent in the clear.
        Mail::extend('starttls', function (array $config) {
            $transport = new EsmtpTransport((string) $config['host'], (int) $config['port'], false);
            $transport->setRequireTls(true);
            $transport->setUsername((string) ($config['username'] ?? ''));
            $transport->setPassword((string) ($config['password'] ?? ''));
            if (! empty($config['local_domain'])) {
                $transport->setLocalDomain($config['local_domain']);
            }
            $transport->getStream()->setTimeout((float) ($config['timeout'] ?? 20));

            return $transport;
        });
    }
}
