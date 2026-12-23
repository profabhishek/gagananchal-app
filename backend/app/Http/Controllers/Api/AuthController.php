<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\Device;
use App\Services\GoogleTokenVerifier;
use App\Services\IpLocator;
use App\Services\OtpService;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Reader login: mobile OTP, e-mail OTP or Google. Returns a bearer token for the app. */
class AuthController extends Controller
{
    /** Mobile OTP. "country" is the ISO code picked in the app; older app versions don't send it (India). */
    public function otpSend(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate(['phone' => ['required', 'string', 'max:20'], 'country' => ['nullable', 'string', 'size:2', 'alpha']]);
        $iso = strtoupper($request->input('country') ?: 'IN');
        $phone = Phone::normalize($iso, $request->input('phone'));
        if (! $phone) {
            return $this->fail($iso === 'IN' ? 'Enter a valid 10-digit Indian mobile number.' : 'Enter a valid mobile number for this country.', 422, 'phone');
        }
        if (! in_array($iso, config('gagananchal.sms.countries'), true)) {
            return $this->fail('OTP by SMS is not available for this country. Please get the OTP by e-mail.', 422, 'phone', ['code' => 'use_email']);
        }

        return $this->sendCode($otp, $phone, $locator->clientIp($request), ['phone' => Phone::display($phone)]);
    }

    public function otpVerify(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate([
            'phone' => ['required', 'string', 'max:20'],
            'country' => ['nullable', 'string', 'size:2', 'alpha'],
            'otp' => ['required', 'string', 'max:10'],
        ] + $this->deviceRules());

        $phone = Phone::normalize($request->input('country') ?: 'IN', $request->input('phone'));
        if ($error = $this->checkCode($otp, $phone, $request->input('otp'))) {
            return $error;
        }

        $user = DB::transaction(fn () => AppUser::where('phone', $phone)->lockForUpdate()->first()
            ?? AppUser::create(['phone' => $phone, 'login_method' => 'phone']));

        return $this->loggedIn($request, $user, $locator);
    }

    /** E-mail OTP: works in every country. */
    public function emailSend(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate(['email' => ['required', 'string', 'email:rfc', 'max:190']]);
        $email = strtolower(trim($request->input('email')));

        return $this->sendCode($otp, $email, $locator->clientIp($request), ['email' => $email]);
    }

    public function emailVerify(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'string', 'email:rfc', 'max:190'],
            'otp' => ['required', 'string', 'max:10'],
            // a foreign reader's own number: kept as contact information, not checked by SMS
            'phone' => ['nullable', 'string', 'max:20'],
            'country' => ['nullable', 'string', 'size:2', 'alpha'],
        ] + $this->deviceRules());

        $email = strtolower(trim($request->input('email')));
        if ($error = $this->checkCode($otp, $email, $request->input('otp'))) {
            return $error;
        }

        $user = DB::transaction(fn () => AppUser::where('email', $email)->lockForUpdate()->first()
            ?? AppUser::create(['email' => $email, 'login_method' => 'email']));
        if ($request->filled('phone') && ($contact = Phone::normalize($request->input('country') ?: 'IN', $request->input('phone')))) {
            $user->contact_phone = $contact;
        }

        return $this->loggedIn($request, $user, $locator);
    }

    public function google(Request $request, GoogleTokenVerifier $verifier, IpLocator $locator): JsonResponse
    {
        $request->validate(['id_token' => ['required', 'string', 'max:5000']] + $this->deviceRules());

        $profile = $verifier->verify($request->input('id_token'));
        if (! $profile) {
            return $this->fail('Google sign-in could not be confirmed. Please try again.', 401);
        }

        $user = DB::transaction(function () use ($profile) {
            $user = AppUser::where('google_id', $profile['sub'])->lockForUpdate()->first();
            if (! $user && $profile['email']) {
                // same e-mail seen before without a Google ID: link it
                $user = AppUser::where('email', $profile['email'])->whereNull('google_id')->lockForUpdate()->first();
            }
            $user ??= new AppUser(['login_method' => 'google']);
            $user->fill([
                'google_id' => $profile['sub'],
                'email' => $profile['email'] ?? $user->email,
                'name' => $user->name ?: $profile['name'],
                'avatar_url' => $profile['picture'] ?? $user->avatar_url,
            ])->save();

            return $user;
        });

        return $this->loggedIn($request, $user, $locator);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $installId = $request->input('install_id');
        if (is_string($installId) && $installId !== '') {
            Device::where('install_id', $installId)->where('app_user_id', $user->id)->update(['app_user_id' => null]);
        }
        $user->currentAccessToken()?->delete();

        return response()->json(['ok' => true]);
    }

    private function loggedIn(Request $request, AppUser $user, IpLocator $locator): JsonResponse
    {
        $ip = $locator->clientIp($request);
        $user->forceFill([
            'platform' => $request->input('platform', $user->platform),
            'app_version' => $request->input('app_version', $user->app_version),
            'ip' => $ip,
            'last_seen_at' => now(),
        ]);
        if ($user->location_source !== 'gps' && ($place = $locator->locate($ip))) {
            $user->fill($place + ['location_source' => 'ip', 'location_updated_at' => now()]);
        }
        $user->save();

        if ($installId = $request->input('install_id')) {
            Device::where('install_id', $installId)->update(['app_user_id' => $user->id]);
        }

        $token = $user->createToken('app:'.($request->input('platform') ?: 'android'))->plainTextToken;

        return response()->json(['ok' => true, 'token' => $token, 'user' => $user->toApi()]);
    }

    private function sendCode(OtpService $otp, string $to, ?string $ip, array $shown): JsonResponse
    {
        try {
            $result = $otp->send($to, $ip);
        } catch (Throwable $e) {
            Log::error('OTP could not be sent: '.$e->getMessage());

            return $this->fail('The OTP could not be sent just now. Please try again in a few minutes.', 503);
        }

        if ($result['status'] === OtpService::TOO_SOON) {
            return $this->fail('Please wait '.$result['retry_after'].' seconds before asking for another OTP.', 429, null, ['retry_after' => $result['retry_after']]);
        }
        if ($result['status'] === OtpService::TOO_MANY) {
            return $this->fail('Too many OTP requests. Please try again later.', 429, null, ['retry_after' => $result['retry_after']]);
        }

        return response()->json(['ok' => true] + $shown + [
            'resend_seconds' => config('gagananchal.otp.resend_seconds'),
            'ttl_minutes' => config('gagananchal.otp.ttl_minutes'),
        ]);
    }

    /** Null when the code is right. */
    private function checkCode(OtpService $otp, ?string $identifier, string $typed): ?JsonResponse
    {
        $code = preg_replace('/\s+/', '', $typed);
        if (! $identifier || ! preg_match('/^\d{6}$/', $code)) {
            return $this->fail('Enter the 6-digit OTP.', 422, 'otp');
        }

        return $otp->verify($identifier, $code) ? null
            : $this->fail('The OTP is not correct or has expired. Please check it or ask for a new one.', 422, 'otp');
    }

    private function deviceRules(): array
    {
        return [
            'install_id' => ['nullable', 'string', 'min:16', 'max:64', 'regex:/^[A-Za-z0-9\-]+$/'],
            'platform' => ['nullable', 'in:android,ios'],
            'app_version' => ['nullable', 'string', 'max:20', 'regex:/^[0-9A-Za-z.\-+]+$/'],
        ];
    }

    private function fail(string $message, int $status, ?string $field = null, array $extra = []): JsonResponse
    {
        return response()->json(['ok' => false, 'message' => $message] + ($field ? ['errors' => [$field => [$message]]] : []) + $extra, $status);
    }
}
