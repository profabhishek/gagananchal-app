<?php

namespace App\Services;

use App\Models\ContributionPeriod;
use App\Models\ContributionTopic;
use App\Models\Device;
use App\Models\Issue;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Sends notifications through Expo's push service, which forwards them to Google (Android)
 * and Apple (iPhone). Needs outbound HTTPS from the server to exp.host.
 */
class PushNotifier
{
    /** @return array{sent:int, failed:int, error:?string} */
    public function newIssue(Issue $issue): array
    {
        $smriti = $issue->isSmriti() ? Issue::SMRITI[$issue->section] ?? null : null;

        return $this->broadcast(
            $smriti ? 'गगनांचल · '.$smriti[0] : 'गगनांचल का नया अंक',
            $smriti ? 'Gagananchal · '.$smriti[1] : 'New Gagananchal issue',
            $issue->title_hi ?: $issue->title,
            $issue->title_hi && ! $smriti ? $issue->title_hi : $issue->title,
            ['issueId' => $issue->id],
        );
    }

    public function periodOpened(ContributionPeriod $period): array
    {
        return $this->broadcast(
            'रचनाएँ आमंत्रित हैं',
            'Entries are open',
            $period->label('hi').' अंक के लिए अपना लेख या कविता भेजें।'.($period->topic_hi ? ' विषय: '.$period->topic_hi.'।' : ''),
            'Send your article or poem for the '.$period->label('en').' issue.'.($period->topic_en ? ' Topic: '.$period->topic_en.'.' : ''),
            ['screen' => 'submit', 'period' => $period->key()],
        );
    }

    public function topicOpened(ContributionTopic $topic): array
    {
        return $this->broadcast(
            'रचनाएँ आमंत्रित हैं',
            'Entries are open',
            'विषय: '.$topic->title_hi.'। अपना लेख या कविता भेजें।',
            'Topic: '.$topic->title_en.'. Send your article or poem.',
            ['screen' => 'submit', 'topic' => $topic->id],
        );
    }

    /** @return array{sent:int, failed:int, error:?string} */
    public function broadcast(string $titleHi, string $titleEn, string $bodyHi, string $bodyEn, array $data): array
    {
        if (! config('gagananchal.push_enabled')) {
            return ['sent' => 0, 'failed' => 0, 'error' => 'Push notifications are turned off (GAGAN_PUSH_ENABLED=false).'];
        }

        $sent = 0;
        $failed = 0;
        $error = null;

        try {
            Device::query()->whereNotNull('push_token')->select(['id', 'push_token', 'locale'])->chunkById(100, function ($devices) use ($titleHi, $titleEn, $bodyHi, $bodyEn, $data, &$sent, &$failed, &$error) {
                $messages = $devices->map(fn (Device $d) => $this->message($d->push_token,
                    $d->locale === 'en' ? $titleEn : $titleHi, $d->locale === 'en' ? $bodyEn : $bodyHi, $data))->values()->all();

                foreach ($this->post($messages) as $index => $ticket) {
                    if (($ticket['status'] ?? null) === 'ok') {
                        $sent++;

                        continue;
                    }
                    $failed++;
                    // The app was uninstalled or the token expired: stop sending to it.
                    if (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered' && isset($messages[$index])) {
                        Device::where('push_token', $messages[$index]['to'])->update(['push_token' => null]);
                    } else {
                        $error ??= $ticket['message'] ?? 'Unknown error';
                    }
                }
            });
        } catch (Throwable $e) {
            Log::warning('Push notification failed: '.$e->getMessage());

            return ['sent' => $sent, 'failed' => $failed, 'error' => $e->getMessage()];
        }

        return ['sent' => $sent, 'failed' => $failed, 'error' => $sent === 0 ? $error : null];
    }

    /**
     * Sends one notification and waits for the delivery receipt, so a missing Firebase or Apple key shows up.
     *
     * @return array{ok:bool, message:string}
     */
    public function test(Device $device, int $waitSeconds = 12): array
    {
        if (! config('gagananchal.push_enabled')) {
            return ['ok' => false, 'message' => 'Push notifications are turned off. Set GAGAN_PUSH_ENABLED=true in .env and run php artisan config:cache.'];
        }
        try {
            $ticket = $this->post([$this->message($device->push_token, 'गगनांचल', 'Test notification · परीक्षण सूचना', [])])[0] ?? [];
            if (($ticket['status'] ?? null) !== 'ok') {
                return ['ok' => false, 'message' => $this->explain($ticket)];
            }
            for ($i = 0; $i < $waitSeconds; $i += 3) {
                if ($waitSeconds > 0) {
                    sleep(3);
                }
                $url = str_replace('/push/send', '/push/getReceipts', config('gagananchal.expo_push_url'));
                $receipt = Http::timeout(20)->acceptJson()->post($url, ['ids' => [$ticket['id']]])->throw()->json('data.'.$ticket['id']);
                if ($receipt) {
                    return ($receipt['status'] ?? null) === 'ok'
                        ? ['ok' => true, 'message' => 'Delivered to '.($device->platform === 'ios' ? 'Apple' : 'Google').'. It should be on the phone now.']
                        : ['ok' => false, 'message' => $this->explain($receipt)];
                }
            }

            return ['ok' => true, 'message' => 'Accepted by Expo; the delivery result is not ready yet. Check the phone.'];
        } catch (Throwable $e) {
            return ['ok' => false, 'message' => 'The server could not reach Expo (exp.host): '.$e->getMessage()];
        }
    }

    private function explain(array $r): string
    {
        $why = match ($r['details']['error'] ?? null) {
            'InvalidCredentials' => 'The Firebase (FCM V1) key for Android or the Apple push key is missing or wrong on expo.dev. ',
            'DeviceNotRegistered' => 'The app was removed from this phone, or notifications were turned off. ',
            default => '',
        };

        return $why.($r['message'] ?? 'Unknown error');
    }

    private function message(string $to, string $title, string $body, array $data): array
    {
        return [
            'to' => $to,
            'sound' => 'default',
            'priority' => 'high',
            'channelId' => 'default',
            'title' => $title,
            'body' => trim($body),
            'data' => (object) $data,
        ];
    }

    private function post(array $messages): array
    {
        return Http::timeout(20)->acceptJson()->post(config('gagananchal.expo_push_url'), $messages)->throw()->json('data') ?? [];
    }
}
