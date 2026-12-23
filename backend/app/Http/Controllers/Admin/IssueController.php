<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Services\PushNotifier;
use App\Support\IssueTitleParser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class IssueController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:draft,ready,published'],
            'year' => ['nullable', 'integer'],
            'q' => ['nullable', 'string', 'max:100'],
            'section' => ['nullable', Rule::in(['smriti', ...array_keys(Issue::SMRITI)])],
        ]);
        $section = $filters['section'] ?? null;
        $inSection = fn ($q) => match ($section) {
            null => $q->journal(),
            'smriti' => $q->whereNotNull('section'),
            default => $q->where('section', $section),
        };

        $issues = $inSection(Issue::query())->withCount(['likes', 'comments'])
            ->when($filters['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($filters['year'] ?? null, fn ($q, $y) => $q->where('year', $y))
            ->when($filters['q'] ?? null, fn ($q, $term) => $q->where('title', 'like', '%'.addcslashes($term, '%_\\').'%'))
            ->newestFirst()
            ->paginate(25)
            ->withQueryString();

        return view('admin.issues.index', [
            'issues' => $issues,
            'filters' => $filters,
            'years' => $inSection(Issue::query())->whereNotNull('year')->distinct()->orderByDesc('year')->pluck('year'),
            'counts' => $inSection(Issue::query())->selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status'),
        ]);
    }

    public function create(Request $request): View
    {
        $section = $request->query('section');
        $section = is_string($section) && isset(Issue::SMRITI[$section]) ? $section : ($section ? array_key_first(Issue::SMRITI) : null);

        return view('admin.issues.form', ['issue' => new Issue(['section' => $section])]);
    }

    public function store(Request $request): RedirectResponse
    {
        $issue = Issue::create($this->validated($request));

        return redirect()->route('admin.issues.edit', array_filter(['issue' => $issue, 'section' => $issue->section]))
            ->with('status', 'Issue saved. Now choose the PDF below to convert its pages.');
    }

    public function edit(Issue $issue): View
    {
        return view('admin.issues.form', ['issue' => $issue->loadCount('pages')]);
    }

    public function update(Request $request, Issue $issue): RedirectResponse
    {
        $issue->update($this->validated($request, $issue));

        return back()->with('status', 'Details saved.');
    }

    public function destroy(Issue $issue): RedirectResponse
    {
        Storage::disk('issues')->deleteDirectory($issue->folder());
        $issue->delete();

        return redirect()->route('admin.issues.index', $issue->isSmriti() ? ['section' => 'smriti'] : [])->with('status', "Deleted \"{$issue->title}\".");
    }

    public function publish(Request $request, Issue $issue, PushNotifier $push): RedirectResponse
    {
        if ($issue->page_count < 1) {
            return back()->withErrors(['publish' => 'Convert the PDF pages before publishing.']);
        }

        $firstTime = $issue->published_at === null;
        $issue->update(['status' => Issue::STATUS_PUBLISHED, 'published_at' => $issue->published_at ?? now()]);

        $message = 'Published. It now appears in the app.';
        if ($firstTime && $request->boolean('notify')) {
            $result = $push->newIssue($issue);
            $message .= $result['error']
                ? ' Notification not sent: '.$result['error']
                : " Notification sent to {$result['sent']} devices.";
        }

        return back()->with('status', $message);
    }

    public function unpublish(Issue $issue): RedirectResponse
    {
        $issue->update(['status' => $issue->page_count > 0 ? Issue::STATUS_READY : Issue::STATUS_DRAFT]);

        return back()->with('status', 'Hidden from the app.');
    }

    private function validated(Request $request, ?Issue $issue = null): array
    {
        $data = $request->validate([
            'section' => ['nullable', Rule::in(array_keys(Issue::SMRITI))],
            'author' => ['nullable', 'string', 'max:150'],
            'title' => ['required', 'string', 'max:255'],
            'title_hi' => ['nullable', 'string', 'max:255'],
            'volume' => ['nullable', 'integer', 'between:1,999'],
            'issue_no' => ['nullable', 'string', 'max:20'],
            'period' => ['nullable', 'string', 'max:60'],
            'year' => ['nullable', 'integer', 'between:1950,2100'],
            'is_special' => ['nullable', 'boolean'],
            'released_on' => ['nullable', 'date'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $data['section'] = $data['section'] ?? null;
        $data['is_special'] = $request->boolean('is_special');
        if (empty($data['sort_order'])) {
            $data['sort_order'] = IssueTitleParser::sortKey($data['year'] ?? null, $data['period'] ?? null, $data['released_on'] ?? null);
        }

        return $data;
    }
}
