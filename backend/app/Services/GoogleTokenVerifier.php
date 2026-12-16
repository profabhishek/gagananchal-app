<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Checks a Google Sign-In ID token with Google's tokeninfo endpoint (server needs outbound
 * HTTPS to oauth2.googleapis.com) and returns the verified profile, or null.
 */
class GoogleTokenVerifier
{
    /** @return array{sub:string, email:?string, name:?string, picture:?string}|null */
    public function verify(string $idToken): ?array
    {
        $allowed = config('gagananchal.google_client_ids');
        if (! $allowed) {
            Log::warning('Google login attempted but GAGAN_GOOGLE_CLIENT_IDS is empty.');

            return null;
        }

        try {
            $res = Http::timeout(10)->acceptJson()->get(config('gagananchal.google_tokeninfo_url'), ['id_token' => $idToken]);
        } catch (Throwable $e) {
            Log::error('Google tokeninfo not reachable: '.$e->getMessage());

            return null;
        }

        if (! $res->ok()) {
            return null;
        }

        $t = $res->json();
        $issuerOk = in_array($t['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true);
        $audienceOk = in_array($t['aud'] ?? '', $allowed, true);
        $notExpired = (int) ($t['exp'] ?? 0) > time();
        $emailOk = ! isset($t['email']) || in_array($t['email_verified'] ?? false, [true, 'true'], true);

        if (! $issuerOk || ! $audienceOk || ! $notExpired || ! $emailOk || empty($t['sub'])) {
            Log::warning('Google token rejected', ['iss' => $issuerOk, 'aud' => $audienceOk, 'exp' => $notExpired, 'email' => $emailOk]);

            return null;
        }

        return [
            'sub' => (string) $t['sub'],
            'email' => isset($t['email']) ? strtolower($t['email']) : null,
            'name' => $t['name'] ?? null,
            'picture' => $t['picture'] ?? null,
        ];
    }
}
