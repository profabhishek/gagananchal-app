<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * Sends one SMS. Drivers (config gagananchal.sms.driver):
 *  - "nic": NIC SMS gateway (smsgw.sms.gov.in) with DLT entity/template IDs.
 *  - "log": writes the SMS to storage/logs/laravel.log instead of sending (for testing).
 */
class SmsGateway
{
    /** @param string $phone 91XXXXXXXXXX */
    public function send(string $phone, string $message): void
    {
        $driver = config('gagananchal.sms.driver');

        if ($driver === 'log') {
            // On the live server an OTP must never end up only in a log file.
            if (app()->isProduction()) {
                throw new RuntimeException('SMS is not set up: set GAGAN_SMS_DRIVER=nic and the NIC_SMS_* values in .env');
            }
            Log::info("SMS (log driver, not sent) to {$phone}: {$message}");

            return;
        }

        if ($driver !== 'nic') {
            throw new RuntimeException("Unknown SMS driver: {$driver}");
        }

        $c = config('gagananchal.sms.nic');
        foreach (['username', 'pin', 'sender_id', 'dlt_entity_id', 'dlt_template_id'] as $key) {
            if (empty($c[$key])) {
                throw new RuntimeException('NIC SMS is not configured: set NIC_SMS_'.strtoupper($key).' in .env');
            }
        }

        try {
            $fields = array_filter([
                'username' => $c['username'],
                'pin' => $c['pin'],
                'message' => $message,
                'mnumber' => $phone,
                'signature' => $c['sender_id'],
                'dlt_entity_id' => $c['dlt_entity_id'],
                'dlt_template_id' => $c['dlt_template_id'],
                'msgType' => $c['msg_type'] ?? null,
            ]);
            $http = Http::timeout($c['timeout']);
            $response = strtolower((string) ($c['method'] ?? 'get')) === 'post'
                ? $http->asMultipart()->post($c['endpoint'], $fields)
                : $http->get($c['endpoint'], $fields);
        } catch (Throwable $e) {
            Log::error('NIC SMS request failed: '.$e->getMessage());
            throw new RuntimeException('SMS gateway not reachable', previous: $e);
        }

        $body = trim($response->body());
        // The gateway answers in plain text; log it (without the message) for troubleshooting.
        Log::info('NIC SMS to '.substr($phone, 0, 4).'******'.substr($phone, -2).': HTTP '.$response->status().' '.mb_substr($body, 0, 300));

        if ($response->failed() || preg_match('/error|invalid|fail|reject|denied|unauthori/i', $body)) {
            throw new RuntimeException('SMS gateway refused the message: '.mb_substr($body, 0, 200));
        }
    }
}
