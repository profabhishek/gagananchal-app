<?php

namespace App\Services;

use App\Models\OtpCode;
use App\Support\Phone;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use RuntimeException;

/**
 * Creates, sends and checks one-time passwords. The identifier is a mobile number
 * (919876543210, sent by SMS) or an e-mail address (sent by e-mail).
 */
class OtpService
{
    public const SENT = 'sent';

    public const TOO_SOON = 'too_soon';

    public const TOO_MANY = 'too_many';

    public function __construct(private SmsGateway $sms) {}

    /** The store reviewers' number or e-mail address: nothing is sent, and the code is the fixed one from .env. */
    public function isTest(string $identifier): bool
    {
        $cfg = config('gagananchal.otp');
        if (! $cfg['test_code']) {
            return false;
        }

        return ($cfg['test_phone'] && Phone::normalize('IN', $cfg['test_phone']) === $identifier)
            || ($cfg['test_email'] && strtolower(trim($cfg['test_email'])) === $identifier);
    }

    /**
     * Sends a new code unless limits are hit.
     *
     * @return array{status:string, retry_after?:int}
     */
    public function send(string $identifier, ?string $ip): array
    {
        $cfg = config('gagananchal.otp');

        if ($this->isTest($identifier)) {
            return ['status' => self::SENT];
        }

        $minuteKey = "otp-send:min:{$identifier}";
        $hourKey = "otp-send:hour:{$identifier}";
        $ipKey = 'otp-send:ip:'.($ip ?? 'unknown');

        if (RateLimiter::tooManyAttempts($minuteKey, 1)) {
            return ['status' => self::TOO_SOON, 'retry_after' => RateLimiter::availableIn($minuteKey)];
        }
        if (RateLimiter::tooManyAttempts($hourKey, $cfg['max_per_hour']) || RateLimiter::tooManyAttempts($ipKey, $cfg['max_per_ip_hour'])) {
            return ['status' => self::TOO_MANY, 'retry_after' => max(RateLimiter::availableIn($hourKey), RateLimiter::availableIn($ipKey))];
        }

        $code = str_pad((string) random_int(0, 10 ** $cfg['length'] - 1), $cfg['length'], '0', STR_PAD_LEFT);

        // Only the newest code for a number is valid.
        OtpCode::where('identifier', $identifier)->whereNull('used_at')->update(['used_at' => now()]);
        $otp = OtpCode::create([
            'identifier' => $identifier,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes($cfg['ttl_minutes']),
            'ip' => $ip,
        ]);

        try {
            if (str_contains($identifier, '@')) {
                $this->email($identifier, $code, $cfg['ttl_minutes']);
            } else {
                $this->sms->send($identifier, str_replace('{otp}', $code, $cfg['message']));
            }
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
    public function verify(string $identifier, string $code): bool
    {
        if ($this->isTest($identifier)) {
            // the code never changes, so guesses are limited
            $key = "otp-test:{$identifier}";
            if (RateLimiter::tooManyAttempts($key, 20)) {
                return false;
            }
            RateLimiter::hit($key, 3600);

            return hash_equals((string) config('gagananchal.otp.test_code'), $code);
        }

        $otp = OtpCode::where('identifier', $identifier)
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

    private function email(string $to, string $code, int $minutes): void
    {
        // On the live server an OTP must never end up only in a log file.
        if (app()->isProduction() && in_array(config('mail.default'), ['log', 'array'], true)) {
            throw new RuntimeException('E-mail is not set up: set MAIL_MAILER=smtp and the MAIL_* values in .env');
        }
        $text = "{$code} आपका गगनांचल ऐप का OTP है। यह {$minutes} मिनट तक मान्य है। इसे किसी को न बताएँ।\n\n"
            ."{$code} is your OTP for the Gagananchal app. It is valid for {$minutes} minutes. Do not share it with anyone.\n\n"
            ."भारतीय सांस्कृतिक संबंध परिषद / Indian Council for Cultural Relations (ICCR)\n";
        Mail::raw($text, fn ($m) => $m->to($to)->subject("{$code} – Gagananchal OTP"));
    }
}
