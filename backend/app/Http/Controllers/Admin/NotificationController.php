<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Services\PushNotifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

/** Shows whether push notifications are set up, and sends a test to one phone. */
class NotificationController extends Controller
{
    public function index(): View
    {
        $on = fn () => Device::whereNotNull('push_token');

        return view('admin.notifications.index', [
            'enabled' => (bool) config('gagananchal.push_enabled'),
            'android' => $on()->where('platform', 'android')->count(),
            'ios' => $on()->where('platform', 'ios')->count(),
            'devices' => $on()->with('appUser:id,name,email,phone,contact_phone')->latest('last_seen_at')->limit(30)->get(),
        ]);
    }

    public function test(Device $device, PushNotifier $push): RedirectResponse
    {
        if (! $device->push_token) {
            return back()->withErrors(['push' => 'Notifications are off on this phone.']);
        }
        $r = $push->test($device, app()->runningUnitTests() ? 0 : 12);

        return $r['ok'] ? back()->with('status', $r['message']) : back()->withErrors(['push' => $r['message']]);
    }
}
