<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\Device;
use App\Services\IpLocator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Every app start reports here (Android and iPhone, logged in or not): which install it is, its
 * push token if notifications are on, and the app version. The server notes the city from the
 * connection so the admin can see where readers are, including iPhone readers who never log in.
 */
class InstallController extends Controller
{
    public const PUSH_TOKEN_RULE = 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_\-]+\]$/';

    public function store(Request $request, IpLocator $locator): JsonResponse
    {
        $data = $request->validate([
            'install_id' => ['required', 'string', 'min:16', 'max:64', 'regex:/^[A-Za-z0-9\-]+$/'],
            'platform' => ['required', 'in:android,ios'],
            'locale' => ['nullable', 'in:hi,en'],
            'app_version' => ['nullable', 'string', 'max:20', 'regex:/^[0-9A-Za-z.\-+]+$/'],
            // empty string = notifications switched off in the app
            'push_token' => ['nullable', 'string', 'max:200', self::PUSH_TOKEN_RULE],
        ]);

        $user = $request->user('sanctum');
        $ip = $locator->clientIp($request);
        $place = $locator->locate($ip);

        $device = DB::transaction(function () use ($data, $user, $ip, $place, $request) {
            $device = Device::where('install_id', $data['install_id'])->lockForUpdate()->first()
                ?? new Device(['install_id' => $data['install_id'], 'first_seen_at' => now()]);

            $token = $request->has('push_token') ? ($data['push_token'] ?? null) : $device->push_token;
            if ($token) {
                // the same token registered earlier without an install id (older app version)
                Device::where('push_token', $token)->where('id', '!=', $device->id ?? 0)->delete();
            }

            $device->fill([
                'push_token' => $token,
                'platform' => $data['platform'],
                'locale' => $data['locale'] ?? $device->locale,
                'app_version' => $data['app_version'] ?? $device->app_version,
                'app_user_id' => $user instanceof AppUser ? $user->id : $device->app_user_id,
                'ip' => $ip,
                'last_seen_at' => now(),
            ]);
            if ($place) {
                $device->fill($place);
            }
            $device->save();

            return $device;
        });

        if ($user instanceof AppUser) {
            $user->forceFill([
                'last_seen_at' => now(),
                'ip' => $ip,
                'platform' => $data['platform'],
                'app_version' => $data['app_version'] ?? $user->app_version,
            ]);
            // no GPS yet: keep at least the city from the connection
            if ($place && $user->location_source !== 'gps') {
                $user->fill($place + ['location_source' => 'ip', 'location_updated_at' => now()]);
            }
            $user->save();
        }

        return response()->json(['ok' => true, 'push' => (bool) $device->push_token]);
    }
}
