<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Feedback;
use App\Models\Issue;
use App\Services\IpLocator;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

/** Feedback and suggestions on the last few issues (Profile tab). */
class FeedbackController extends Controller
{
    private const MAX_PER_DAY = 10;

    /** The issues that can be chosen in the form. */
    public function issues(): JsonResponse
    {
        return response()->json([
            'ok' => true,
            'data' => Feedback::openIssues()->map(fn (Issue $i) => [
                'id' => $i->id, 'title_hi' => $i->label('hi'), 'title_en' => $i->label('en'), 'cover' => $i->coverUrl(),
            ])->values(),
        ])->header('Cache-Control', 'no-store');
    }

    public function mine(Request $request): JsonResponse
    {
        $rows = Feedback::where('app_user_id', $request->user()->id)->latest('id')->limit(100)->get();

        return response()->json(['ok' => true, 'data' => $rows->map->toApi()->values()]);
    }

    public function store(Request $request, IpLocator $locator): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'issue_id' => ['required', 'integer'],
            'message' => ['required', 'string', 'min:3', 'max:5000'],
            'name' => ['required', 'string', 'min:2', 'max:100', 'regex:/^[\pL\pM .\'\-]+$/u'],
            'country' => ['required', 'string', 'size:2', 'alpha'],
            'phone' => ['nullable', 'string', 'max:20'], // optional in the iPhone app
            // the address used to log in is already confirmed, so only an account without one sends it
            'email' => [$user->email ? 'nullable' : 'required', 'string', 'email:rfc', 'max:190'],
        ]);

        $issue = Feedback::openIssues()->firstWhere('id', (int) $data['issue_id']);
        if (! $issue) {
            return $this->fail('Feedback can be given only on the last '.Feedback::ISSUES.' issues.', 'issue_id', 'closed');
        }
        $given = trim((string) ($data['phone'] ?? ''));
        $phone = $given === '' ? null : Phone::normalize($data['country'], $given);
        if ($given !== '' && ! $phone) {
            return $this->fail('Enter a valid mobile number for this country.', 'phone');
        }
        $key = 'feedback:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, self::MAX_PER_DAY)) {
            return $this->fail('You have sent a lot of feedback today. Please try again tomorrow.', 'message', null, 429);
        }

        $ip = $locator->clientIp($request);
        $place = $user->country ? $user->only(['city', 'state', 'country'])
            : array_intersect_key($locator->locate($ip) ?? [], ['city' => 1, 'state' => 1, 'country' => 1]);

        $feedback = DB::transaction(function () use ($data, $issue, $phone, $user, $ip, $place) {
            $user->useFormDetails($data['name'], $phone);
            $feedback = Feedback::create($place + [
                'app_user_id' => $user->id,
                'issue_id' => $issue->id,
                'issue_hi' => mb_substr($issue->label('hi'), 0, 255),
                'issue_en' => mb_substr($issue->label('en'), 0, 255),
                'name' => $user->name,
                'email' => $user->email ?: strtolower(trim($data['email'])),
                'phone' => $phone ?? '',
                'phone_country' => strtoupper($data['country']),
                'message' => trim($data['message']),
                'ip' => $ip,
            ]);
            $feedback->update(['ref_no' => sprintf('GGN-F-%05d', $feedback->id)]);

            return $feedback;
        });
        RateLimiter::hit($key, 86400);

        return response()->json(['ok' => true, 'feedback' => $feedback->toApi()], 201);
    }

    private function fail(string $message, string $field, ?string $code = null, int $status = 422): JsonResponse
    {
        return response()->json(array_filter(['ok' => false, 'message' => $message, 'errors' => [$field => [$message]], 'code' => $code], fn ($v) => $v !== null), $status);
    }
}
