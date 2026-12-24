<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\ContributionPeriod;
use App\Models\ContributionTopic;
use App\Services\IpLocator;
use App\Support\Phone;
use App\Support\SubmitSections;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

/** Articles and poems sent from the app, for a two-month issue or on a topic that the admin has opened. */
class ContributionController extends Controller
{
    /** What the app needs for the Home banner, the dot on the tab, the entry form and the login screen. */
    public function config(): JsonResponse
    {
        $sections = SubmitSections::states();
        $periods = array_map(fn (ContributionPeriod $p) => $p->toApi(), ContributionPeriod::calendar());
        $topics = $sections['entries'] ? ContributionTopic::accepting()->orderBy('id')->get()->map->toApi()->all() : [];
        if (! $sections['entries']) {
            // also stops app version 1.2.0, which does not know the switches
            $periods = array_map(fn (array $p) => ['state' => $p['state'] === 'open' ? 'closed' : $p['state'], 'topics' => []] + $p, $periods);
        }
        $cfg = config('gagananchal.contributions');

        return response()->json([
            'ok' => true,
            'sections' => $sections,
            'open' => $topics || in_array('open', array_column($periods, 'state'), true),
            'periods' => $periods,
            'topics' => $topics,
            'max_file_bytes' => self::maxFileBytes(),
            'extensions' => $cfg['extensions'],
            'max_text' => $cfg['max_text'],
            'sms_countries' => config('gagananchal.sms.countries'),
        ])->header('Cache-Control', 'no-store');
    }

    public function mine(Request $request): JsonResponse
    {
        $rows = Contribution::where('app_user_id', $request->user()->id)->with('period')->latest('id')->limit(100)->get();

        return response()->json(['ok' => true, 'data' => $rows->map->toApi()->values()]);
    }

    public function store(Request $request, IpLocator $locator): JsonResponse
    {
        $cfg = config('gagananchal.contributions');
        $data = $request->validate([
            // one of the two; app version 1.2.0 also sends "topic" with a period, which is not used
            'period' => ['required_without:topic_id', 'prohibits:topic_id', 'regex:/^\d{4}-(01|03|05|07|09|11)$/'],
            'topic_id' => ['nullable', 'integer'],
            'kind' => ['required', Rule::in(['article', 'poem'])],
            'name' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[\pL\pM .\'\-]+$/u'],
            'email' => ['required', 'string', 'email:rfc', 'max:190'],
            'country' => ['required', 'string', 'size:2', 'alpha'],
            'phone' => ['required', 'string', 'max:20'],
            'body' => ['nullable', 'required_without:file', 'string', 'max:'.$cfg['max_text']],
            'file' => ['nullable', 'file', 'max:'.intdiv(self::maxFileBytes(), 1024), 'extensions:'.implode(',', $cfg['extensions']), 'mimes:'.implode(',', $cfg['extensions'])],
            'original' => ['accepted'],
        ], [
            'body.required_without' => 'Write your article or poem, or attach a file.',
            'original.accepted' => 'Please confirm that this is your own original work.',
            'file.uploaded' => 'The file could not be uploaded. It may be too large.',
        ]);

        $period = $topic = null;
        if (! SubmitSections::enabled('entries')) {
            return $this->fail('Entries are closed right now.', empty($data['topic_id']) ? 'period' : 'topic', 'closed');
        }
        if (! empty($data['topic_id'])) {
            $topic = ContributionTopic::find($data['topic_id']);
            if (! $topic?->acceptsEntries()) {
                return $this->fail('Entries are not open on this topic.', 'topic', 'closed');
            }
        } else {
            [$year, $month] = array_map('intval', explode('-', $data['period']));
            $period = ContributionPeriod::where('year', $year)->where('start_month', $month)->first();
            if (! $period || $period->state() !== 'open') {
                return $this->fail('Entries are not open for this period.', 'period', 'closed');
            }
        }
        $phone = Phone::normalize($data['country'], $data['phone']);
        if (! $phone) {
            return $this->fail('Enter a valid mobile number for this country.', 'phone');
        }

        $user = $request->user();
        $key = 'contribution:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, $cfg['max_per_day'])) {
            return $this->fail('You have sent many entries today. Please try again tomorrow.', 'period', null, 429);
        }

        $file = $request->file('file');
        // random name, private folder: only the admin can download it
        $path = $file?->storeAs('contributions/'.($period ? $period->key() : 'topic-'.$topic->id), Str::random(40).'.'.strtolower($file->getClientOriginalExtension()), 'local');
        if ($file && ! $path) {
            return $this->fail('The file could not be saved. Please try again.', 'file', null, 500);
        }

        $ip = $locator->clientIp($request);
        $place = $user->country ? $user->only(['city', 'state', 'country'])
            : array_intersect_key($locator->locate($ip) ?? [], ['city' => 1, 'state' => 1, 'country' => 1]);

        try {
            $entry = DB::transaction(function () use ($data, $period, $topic, $phone, $user, $file, $path, $ip, $place) {
                $entry = ($period ?? $topic)->contributions()->create($place + [
                    'app_user_id' => $user->id,
                    'topic_hi' => $topic?->title_hi,
                    'topic_en' => $topic?->title_en,
                    'kind' => $data['kind'],
                    'name' => trim(preg_replace('/\s+/u', ' ', $data['name'])),
                    'email' => strtolower(trim($data['email'])),
                    'phone' => $phone,
                    'phone_country' => strtoupper($data['country']),
                    'body' => trim((string) ($data['body'] ?? '')) ?: null,
                    'file_path' => $path,
                    // the app sends Hindi file names percent-encoded
                    'file_name' => $file ? mb_substr(mb_scrub(basename(rawurldecode($file->getClientOriginalName()))), -190) : null,
                    'file_mime' => $file?->getMimeType(),
                    'file_size' => $file?->getSize(),
                    'ip' => $ip,
                ]);
                $entry->update(['reg_no' => $period
                    ? sprintf('GGN-%d%02d-%05d', $period->year, $period->start_month, $entry->id)
                    : sprintf('GGN-T%03d-%05d', $topic->id, $entry->id)]);
                if (! $user->name) {
                    $user->update(['name' => $entry->name]);
                }

                return $entry;
            });
        } catch (Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }
            throw $e;
        }
        RateLimiter::hit($key, 86400);

        return response()->json(['ok' => true, 'entry' => $entry->setRelation('period', $period)->toApi()], 201);
    }

    /** The smaller of our own limit and what this server's PHP accepts. */
    private static function maxFileBytes(): int
    {
        $limits = [config('gagananchal.contributions.max_file_mb') * 1048576];
        foreach (['upload_max_filesize', 'post_max_size'] as $k) {
            $v = ini_parse_quantity((string) ini_get($k));
            if ($v > 0) {
                $limits[] = $k === 'post_max_size' ? max(1048576, $v - 1048576) : $v;
            }
        }

        return min($limits);
    }

    private function fail(string $message, string $field, ?string $code = null, int $status = 422): JsonResponse
    {
        return response()->json(array_filter(['ok' => false, 'message' => $message, 'errors' => [$field => [$message]], 'code' => $code], fn ($v) => $v !== null), $status);
    }
}
