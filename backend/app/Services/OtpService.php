<?php

namespace App\Services;

use App\Models\OtpCode;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/** Creates, sends and checks one-time passwords for mobile login. */
class OtpService
{
    public const SENT = 'sent';

    public const TOO_SOON = 'too_soon';

    public const TOO_MANY = 'too_many';

    public function __construct(private SmsGateway $sms) {}

    /**
     * Turns user input into 91XXXXXXXXXX, or null if it isn't a valid Indian mobile number.
     * Accepts "9876543210", "09876543210", "+91 98765-43210", "919876543210".
     */
    public static function normalizeIndianMobile(string $input): ?string
    {
        $digits = preg_replace('/\D+/', '', $input);
        if (strlen($digits) === 12 && str_starts_with($digits, '91')) {
            $digits = substr($digits, 2);
        } elseif (strlen($digits) === 11 && str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }

        return preg_match('/^[6-9]\d{9}$/', $digits) ? '91'.$digits : null;
    }

    public function isTestNumber(string $phone): bool
    {
        $test = config('gagananchal.otp.test_phone');
        $code = config('gagananchal.otp.test_code');

        return $test && $code && self::normalizeIndianMobile($test) === $phone;
    }

    /**
     * Sends a new code unless limits are hit.
     *
     * @return array{status:string, retry_after?:int}
     */
    public function send(string $phone, ?string $ip): array
    {
        $cfg = config('gagananchal.otp');

        // Google Play reviewers' test number: no SMS, fixed code from .env.
        if ($this->isTestNumber($phone)) {
            return ['status' => self::SENT];
        }

        $minuteKey = "otp-send:min:{$phone}";
        $hourKey = "otp-send:hour:{$phone}";
        $ipKey = 'otp-send:ip:'.($ip ?? 'unknown');

        if (RateLimiter::tooManyAttempts($minuteKey, 1)) {
            return ['status' => self::TOO_SOON, 'retry_after' => RateLimiter::availableIn($minuteKey)];
        }
        if (RateLimiter::tooManyAttempts($hourKey, $cfg['max_per_hour']) || RateLimiter::tooManyAttempts($ipKey, $cfg['max_per_ip_hour'])) {
            return ['status' => self::TOO_MANY, 'retry_after' => max(RateLimiter::availableIn($hourKey), RateLimiter::availableIn($ipKey))];
        }

        $code = str_pad((string) random_int(0, 10 ** $cfg['length'] - 1), $cfg['length'], '0', STR_PAD_LEFT);

        // Only the newest code for a number is valid.
        OtpCode::where('phone', $phone)->whereNull('used_at')->update(['used_at' => now()]);
        $otp = OtpCode::create([
            'phone' => $phone,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes($cfg['ttl_minutes']),
            'ip' => $ip,
        ]);

        try {
            $this->sms->send($phone, str_replace('{otp}', $code, $cfg['message']));
        } catch (\Throwable $e) {
            $otp->delete(); // not sent, so it must not count or be usable
            throw $e;
        }

        RateLimiter::hit($minuteKey, $cfg['resend_seconds']);
        RateLimiter::hit($hourKey, 3600);
        RateLimiter::hit($ipKey, 3600);

        return ['status' => self::SENT];
    }

    /** True if the code is right; each wrong try counts, and a code works only once. */
    public function verify(string $phone, string $code): bool
    {
        if ($this->isTestNumber($phone)) {
            return hash_equals((string) config('gagananchal.otp.test_code'), $code);
        }

        $otp = OtpCode::where('phone', $phone)
            ->whereNull('used_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if (! $otp || $otp->attempts >= config('gagananchal.otp.max_attempts')) {
            return false;
        }

        // Count the try first, so guesses sent at the same moment cannot get extra tries.
        $otp->increment('attempts');
        if (! Hash::check($code, $otp->code_hash)) {
            return false;
        }

        // Used exactly once, even if the right code arrives twice at the same moment.
        return OtpCode::whereKey($otp->id)->whereNull('used_at')->update(['used_at' => now()]) === 1;
    }
}
