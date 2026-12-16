<?php

namespace App\Services;

use GeoIp2\Database\Reader;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Works out the reader's real IP address behind the NIC load balancer and, when an
 * "IP to City" database file is configured (GAGAN_GEOIP_DB), the city/state/country for it.
 * Used for iPhone readers (never asked for location) and as a fallback on Android.
 */
class IpLocator
{
    private static ?Reader $reader = null;

    private static bool $readerFailed = false;

    /**
     * The reader's public IP from the configured headers, else the connection's address.
     * In X-Forwarded-For the right-most public address is used: that one was added by our own
     * load balancer, while addresses further left can be typed in by anyone (same rule as the form portal).
     */
    public function clientIp(Request $request): ?string
    {
        foreach (config('gagananchal.client_ip_headers', []) as $header) {
            $value = (string) $request->server->get('HTTP_'.strtoupper(str_replace('-', '_', $header)), '');
            foreach (array_reverse(array_map('trim', explode(',', $value))) as $candidate) {
                if ($this->isPublic($candidate)) {
                    return $candidate;
                }
            }
        }

        $remote = (string) $request->server->get('REMOTE_ADDR', '');

        return filter_var($remote, FILTER_VALIDATE_IP) ? $remote : null;
    }

    public function isPublic(?string $ip): bool
    {
        return (bool) filter_var((string) $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
    }

    /**
     * @return array{city:?string, state:?string, country:?string, country_code:?string}|null
     */
    public function locate(?string $ip): ?array
    {
        if (! $this->isPublic($ip) || ! ($reader = $this->reader())) {
            return null;
        }

        try {
            $r = $reader->city($ip);

            return [
                'city' => $r->city->name ?: null,
                'state' => $r->mostSpecificSubdivision->name ?: null,
                'country' => $r->country->name ?: null,
                'country_code' => $r->country->isoCode ?: null,
            ];
        } catch (Throwable) {
            return null; // address not in the database
        }
    }

    private function reader(): ?Reader
    {
        if (self::$reader || self::$readerFailed) {
            return self::$reader;
        }
        $path = (string) config('gagananchal.geoip_db');
        if ($path === '' || ! is_readable($path)) {
            self::$readerFailed = true;

            return null;
        }
        try {
            return self::$reader = new Reader($path);
        } catch (Throwable $e) {
            self::$readerFailed = true;
            Log::warning('GeoIP database could not be opened: '.$e->getMessage());

            return null;
        }
    }
}
