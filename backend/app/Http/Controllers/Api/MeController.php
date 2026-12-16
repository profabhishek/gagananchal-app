<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\OtpCode;
use App\Services\IpLocator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The logged-in reader: profile, location and account deletion. */
class MeController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(['ok' => true, 'user' => $this->user($request)->toApi()]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[\pL\pM .\'\-]+$/u'],
        ]);
        $user = $this->user($request);
        $user->update(['name' => trim(preg_replace('/\s+/u', ' ', $data['name']))]);

        return response()->json(['ok' => true, 'user' => $user->toApi()]);
    }

    /** GPS position from the phone (Android, after the reader allowed location), with the place name the phone worked out. */
    public function location(Request $request, IpLocator $locator): JsonResponse
    {
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'country_code' => ['nullable', 'string', 'size:2', 'alpha'],
        ]);
        $user = $this->user($request);
        $clean = fn ($v) => ($v = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v))) === '' ? null : $v;
        $ip = $locator->clientIp($request);

        // The phone could not name the place (no geocoder): use the city of the connection instead.
        if (! $clean($data['city'] ?? null) && ! $clean($data['state'] ?? null) && ($place = $locator->locate($ip))) {
            $data = array_merge($data, array_filter($place));
        }

        $user->update([
            'latitude' => round((float) $data['latitude'], 7),
            'longitude' => round((float) $data['longitude'], 7),
            'location_accuracy_m' => isset($data['accuracy']) ? (int) round($data['accuracy']) : null,
            'city' => $clean($data['city'] ?? null),
            'state' => $clean($data['state'] ?? null),
            'country' => $clean($data['country'] ?? null),
            'country_code' => isset($data['country_code']) ? strtoupper($data['country_code']) : null,
            'location_source' => 'gps',
            'location_updated_at' => now(),
            'ip' => $ip,
            'last_seen_at' => now(),
        ]);

        return response()->json(['ok' => true]);
    }

    /** Deletes the account and everything stored about it (Google Play requires this inside the app). */
    public function destroy(Request $request): JsonResponse
    {
        $user = $this->user($request);
        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            if ($user->phone) {
                OtpCode::where('phone', $user->phone)->delete();
            }
            $user->delete(); // installs stay as anonymous counts (app_user_id becomes null)
        });

        return response()->json(['ok' => true]);
    }

    private function user(Request $request): AppUser
    {
        $user = $request->user();
        abort_unless($user instanceof AppUser, 401);

        return $user;
    }
}
