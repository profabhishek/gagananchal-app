<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\AppUser;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Services\CommentFilter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** Readers' comments: remove unsuitable ones, look at reports, stop a reader from commenting. */
class CommentController extends Controller
{
    public function index(Request $request, CommentFilter $filter): View
    {
        $show = in_array($request->query('show'), ['reported', 'hidden'], true) ? $request->query('show') : 'all';
        $issueId = ctype_digit((string) $request->query('issue')) ? (int) $request->query('issue') : null;
        $reported = fn ($q) => $q->has('reports')->where('is_reviewed', false);

        return view('admin.comments.index', [
            'comments' => IssueComment::with('appUser', 'issue:id,title', 'reports')
                ->when($show === 'reported', $reported)
                ->when($show === 'hidden', fn ($q) => $q->where('status', 'hidden'))
                ->when($issueId, fn ($q) => $q->where('issue_id', $issueId))
                ->latest('id')->paginate(50)->withQueryString(),
            'show' => $show,
            'issue' => $issueId ? Issue::find($issueId) : null,
            'reportedCount' => $reported(IssueComment::query())->count(),
            'words' => implode("\n", $filter->words()),
        ]);
    }

    public function hide(IssueComment $comment): RedirectResponse
    {
        $comment->update(['status' => 'hidden', 'hidden_reason' => 'admin', 'is_reviewed' => true]);

        return back()->with('status', 'The comment was removed from the app.');
    }

    /** Shows it (again) and ignores the reports so far. */
    public function keep(IssueComment $comment): RedirectResponse
    {
        $comment->update(['status' => 'visible', 'hidden_reason' => null, 'is_reviewed' => true]);

        return back()->with('status', 'The comment is visible in the app.');
    }

    public function toggleReader(AppUser $reader): RedirectResponse
    {
        $blocked = $reader->comments_blocked_at === null;
        $reader->update(['comments_blocked_at' => $blocked ? now() : null]);
        if ($blocked) {
            IssueComment::where('app_user_id', $reader->id)->visible()->update(['status' => 'hidden', 'hidden_reason' => 'admin', 'is_reviewed' => true]);
        }

        return back()->with('status', $blocked ? 'This reader can no longer comment, and their comments were removed.' : 'This reader can comment again.');
    }

    public function words(Request $request): RedirectResponse
    {
        $data = $request->validate(['words' => ['nullable', 'string', 'max:20000']]);
        AppSetting::put(CommentFilter::SETTING, (string) ($data['words'] ?? ''));

        return back()->with('status', 'The word list was saved.');
    }
}
