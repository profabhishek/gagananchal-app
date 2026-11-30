<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Device;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The app registers its Expo push token here so it can be told about new issues. */
class DeviceController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'push_token' => ['required', 'string', 'max:200', 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_\-]+\]$/'],
            'platform' => ['nullable', 'in:android,ios'],
            'locale' => ['nullable', 'in:hi,en'],
        ]);

        Device::updateOrCreate(
            ['push_token' => $data['push_token']],
            ['platform' => $data['platform'] ?? null, 'locale' => $data['locale'] ?? null, 'last_seen_at' => now()],
        );

        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $request->validate(['push_token' => ['required', 'string', 'max:200']]);
        Device::where('push_token', $request->input('push_token'))->delete();

        return response()->json(['ok' => true]);
    }
}
