<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\Device;
use App\Services\GoogleTokenVerifier;
use App\Services\IpLocator;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Android login: mobile number + SMS OTP, or Google. Returns a bearer token for the app. */
class AuthController extends Controller
{
    public function otpSend(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate(['phone' => ['required', 'string', 'max:20']]);
        $phone = OtpService::normalizeIndianMobile($request->input('phone'));
        if (! $phone) {
            return $this->fail('Enter a valid 10-digit Indian mobile number.', 422, 'phone');
        }

        try {
            $result = $otp->send($phone, $locator->clientIp($request));
        } catch (Throwable $e) {
            Log::error('OTP SMS failed: '.$e->getMessage());

            return $this->fail('The OTP could not be sent just now. Please try again in a few minutes.', 503);
        }

        if ($result['status'] === OtpService::TOO_SOON) {
            return $this->fail('Please wait '.$result['retry_after'].' seconds before asking for another OTP.', 429, null, ['retry_after' => $result['retry_after']]);
        }
        if ($result['status'] === OtpService::TOO_MANY) {
            return $this->fail('Too many OTP requests. Please try again later.', 429, null, ['retry_after' => $result['retry_after']]);
        }

        return response()->json([
            'ok' => true,
            'phone' => '+91 '.substr($phone, 2, 5).' '.substr($phone, 7),
            'resend_seconds' => config('gagananchal.otp.resend_seconds'),
            'ttl_minutes' => config('gagananchal.otp.ttl_minutes'),
        ]);
    }

    public function otpVerify(Request $request, OtpService $otp, IpLocator $locator): JsonResponse
    {
        $request->validate([
            'phone' => ['required', 'string', 'max:20'],
            'otp' => ['required', 'string', 'max:10'],
        ] + $this->deviceRules());

        $phone = OtpService::normalizeIndianMobile($request->input('phone'));
        $code = preg_replace('/\s+/', '', (string) $request->input('otp'));
        if (! $phone || ! preg_match('/^\d{6}$/', $code)) {
            return $this->fail('Enter the 6-digit OTP.', 422, 'otp');
        }
        if (! $otp->verify($phone, $code)) {
            return $this->fail('The OTP is not correct or has expired. Please check it or ask for a new one.', 422, 'otp');
        }

        $user = DB::transaction(function () use ($phone) {
            return AppUser::where('phone', $phone)->lockForUpdate()->first()
                ?? AppUser::create(['phone' => $phone, 'login_method' => 'phone']);
        });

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
