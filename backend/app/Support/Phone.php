<?php

namespace App\Support;

/** Mobile numbers of any country, stored as digits with the country code and no "+" (E.164). */
class Phone
{
    /**
     * @param  string  $iso  country chosen in the app, e.g. "IN", "DE"
     * @return string|null e.g. "919876543210", or null if the number can't be valid for that country
     */
    public static function normalize(string $iso, string $input): ?string
    {
        $c = config('countries')[strtoupper($iso)] ?? null;
        if (! $c) {
            return null;
        }
        [, $code, $min, $max] = [$c[0], (string) $c[1], (int) $c[2], (int) $c[3]];
        $hasPlus = str_starts_with(trim($input), '+');
        $d = preg_replace('/\D+/', '', $input);
        if (($hasPlus || strlen($d) > $max) && str_starts_with($d, $code)) {
            $d = substr($d, strlen($code));
        }
        if (strlen($d) > $min && $d !== '' && $d[0] === '0') {
            $d = ltrim($d, '0');
        }
        if (strtoupper($iso) === 'IN') {
            return preg_match('/^[6-9]\d{9}$/', $d) ? '91'.$d : null;
        }
        $lo = max(4, $min);
        $hi = min(14, max($max, $lo));
        if (strlen($d) < $lo || strlen($d) > $hi || strlen($code.$d) > 15 || preg_match('/^(\d)\1+$/', $d)) {
            return null;
        }

        return $code.$d;
    }

    /** +91 98765 43210, or +4915112345678 for other countries. */
    public static function display(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        return preg_match('/^91([6-9]\d{4})(\d{5})$/', $phone, $m) ? "+91 {$m[1]} {$m[2]}" : '+'.$phone;
    }
}
