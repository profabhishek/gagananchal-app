<?php

namespace App\Services;

use App\Models\Device;
use App\Models\Issue;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Sends "new issue" notifications through Expo's push service, which forwards them
 * to Google (Android) and Apple (iPhone). Needs outbound HTTPS from the server to exp.host.
 */
class PushNotifier
{
    /** @return array{sent:int, failed:int, error:?string} */
    public function newIssue(Issue $issue): array
    {
        if (! config('gagananchal.push_enabled')) {
            return ['sent' => 0, 'failed' => 0, 'error' => 'Push notifications are turned off (GAGAN_PUSH_ENABLED=false).'];
        }

        $sent = 0;
        $failed = 0;

        try {
            Device::query()->whereNotNull('push_token')->select(['id', 'push_token', 'locale'])->chunkById(100, function ($devices) use ($issue, &$sent, &$failed) {
                $messages = $devices->map(fn (Device $d) => [
                    'to' => $d->push_token,
                    'sound' => 'default',
                    'title' => $d->locale === 'en' ? 'New Gagananchal issue' : 'गगनांचल का नया अंक',
                    'body' => trim(($issue->title_hi ?: $issue->title)),
                    'data' => ['issueId' => $issue->id],
                ])->values()->all();

                $response = Http::timeout(20)->acceptJson()->post(config('gagananchal.expo_push_url'), $messages);
                $tickets = $response->json('data') ?? [];

                foreach ($tickets as $index => $ticket) {
                    if (($ticket['status'] ?? null) === 'ok') {
                        $sent++;

                        continue;
                    }
                    $failed++;
                    // The app was uninstalled or the token expired: stop sending to it.
                    if (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered' && isset($messages[$index])) {
                        Device::where('push_token', $messages[$index]['to'])->delete();
                    }
                }
            });
        } catch (Throwable $e) {
            Log::warning('Push notification failed: '.$e->getMessage());

            return ['sent' => $sent, 'failed' => $failed, 'error' => $e->getMessage()];
        }

        return ['sent' => $sent, 'failed' => $failed, 'error' => null];
    }
}
