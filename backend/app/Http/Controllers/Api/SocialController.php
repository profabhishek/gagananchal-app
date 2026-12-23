<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\CommentReport;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Models\IssueLike;
use App\Models\UserBlock;
use App\Services\CommentFilter;
use App\Services\IpLocator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

/** Likes and comments on issues and Smriti entries, with the reporting and blocking both app stores require. */
class SocialController extends Controller
{
    private const PER_PAGE = 30;

    public function show(Request $request, int $id): JsonResponse
    {
        return $this->counts(Issue::published()->findOrFail($id), $this->viewer($request));
    }

    public function like(Request $request, int $id): JsonResponse
    {
        $issue = Issue::published()->findOrFail($id);
        // insertOrIgnore: two quick taps must not fail on the unique key
        IssueLike::insertOrIgnore(['issue_id' => $issue->id, 'app_user_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now()]);

        return $this->counts($issue, $request->user());
    }

    public function unlike(Request $request, int $id): JsonResponse
    {
        $issue = Issue::published()->findOrFail($id);
        IssueLike::where('issue_id', $issue->id)->where('app_user_id', $request->user()->id)->delete();

        return $this->counts($issue, $request->user());
    }

    /** Newest first; ?before=<id> gives the next page. */
    public function comments(Request $request, int $id): JsonResponse
    {
        $request->validate(['before' => ['nullable', 'integer', 'min:1']]);
        $issue = Issue::published()->findOrFail($id);
        $viewer = $this->viewer($request);

        $rows = $issue->comments()->visible()->with('appUser:id,name')
            ->when($viewer, fn ($q) => $q->whereNotIn('app_user_id', UserBlock::where('app_user_id', $viewer->id)->select('blocked_user_id')))
            ->when($request->query('before'), fn ($q, $before) => $q->where('id', '<', $before))
            ->orderByDesc('id')->limit(self::PER_PAGE + 1)->get();

        return response()->json([
            'ok' => true,
            'data' => $rows->take(self::PER_PAGE)->map(fn (IssueComment $c) => $c->toApi($viewer?->id))->values(),
            'more' => $rows->count() > self::PER_PAGE,
        ]);
    }

    public function comment(Request $request, int $id, CommentFilter $filter, IpLocator $locator): JsonResponse
    {
        $cfg = config('gagananchal.comments');
        $data = $request->validate(['body' => ['required', 'string', 'max:'.$cfg['max_length']]]);
        $issue = Issue::published()->findOrFail($id);
        /** @var AppUser $user */
        $user = $request->user();

        if ($user->comments_blocked_at) {
            return $this->fail('You can no longer comment. Please contact ICCR if you think this is a mistake.', 403, 'blocked');
        }
        if (! $user->name) {
            return $this->fail('Please add your name before commenting.', 422, 'name_needed');
        }
        // control characters out, long runs of blank lines shortened
        $body = trim(preg_replace(['/[^\P{C}\n\x{200C}\x{200D}]+/u', '/\n{3,}/'], ['', "\n\n"], str_replace("\r\n", "\n", $data['body'])));
        if ($body === '') {
            return $this->fail('Write a comment first.', 422, 'empty');
        }
        if ($problem = $filter->problem($body)) {
            return $this->fail($problem === 'link' ? 'Links are not allowed in comments.' : 'Please use polite language. This comment has a word that is not allowed.', 422, 'not_allowed');
        }
        $key = 'comment:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, $cfg['per_minute'])) {
            return $this->fail('You are commenting too quickly. Please wait a minute.', 429, 'too_fast');
        }
        RateLimiter::hit($key, 60);

        $comment = $issue->comments()->create(['app_user_id' => $user->id, 'body' => $body, 'ip' => $locator->clientIp($request)]);

        return response()->json(['ok' => true, 'comment' => $comment->setRelation('appUser', $user)->toApi($user->id)], 201);
    }

    public function deleteComment(Request $request, IssueComment $comment): JsonResponse
    {
        abort_unless($comment->app_user_id === $request->user()->id, 403);
        $comment->delete();

        return response()->json(['ok' => true]);
    }

    public function report(Request $request, IssueComment $comment): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', Rule::in(IssueComment::REASONS)]]);
        CommentReport::insertOrIgnore(['issue_comment_id' => $comment->id, 'app_user_id' => $request->user()->id, 'reason' => $data['reason'], 'created_at' => now(), 'updated_at' => now()]);

        // several readers complained: hidden at once, until the admin decides
        if (! $comment->is_reviewed && $comment->reports()->count() >= config('gagananchal.comments.hide_after_reports')) {
            IssueComment::whereKey($comment->id)->visible()->update(['status' => 'hidden', 'hidden_reason' => 'reports']);
        }

        return response()->json(['ok' => true]);
    }

    public function blocks(Request $request): JsonResponse
    {
        return response()->json(['ok' => true, 'data' => UserBlock::where('app_user_id', $request->user()->id)->with('blocked:id,name')->latest('id')->get()
            ->map(fn (UserBlock $b) => ['id' => $b->blocked_user_id, 'name' => $b->blocked?->name])->values()]);
    }

    public function block(Request $request, AppUser $user): JsonResponse
    {
        abort_if($user->id === $request->user()->id, 422);
        UserBlock::insertOrIgnore(['app_user_id' => $request->user()->id, 'blocked_user_id' => $user->id, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['ok' => true]);
    }

    public function unblock(Request $request, AppUser $user): JsonResponse
    {
        UserBlock::where('app_user_id', $request->user()->id)->where('blocked_user_id', $user->id)->delete();

        return response()->json(['ok' => true]);
    }

    private function counts(Issue $issue, ?AppUser $viewer): JsonResponse
    {
        return response()->json([
            'ok' => true,
            'likes' => $issue->likes()->count(),
            'liked' => $viewer !== null && $issue->likes()->where('app_user_id', $viewer->id)->exists(),
            'comments' => $issue->comments()->visible()->count(),
        ]);
    }

    /** These lists are public; a logged-in reader's token only adds "liked", "mine" and their blocked list. */
    private function viewer(Request $request): ?AppUser
    {
        $u = $request->user('sanctum');

        return $u instanceof AppUser ? $u : null;
    }

    private function fail(string $message, int $status, string $code): JsonResponse
    {
        return response()->json(['ok' => false, 'message' => $message, 'code' => $code], $status);
    }
}
