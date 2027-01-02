<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\ContributionPeriod;
use App\Models\ContributionTopic;
use App\Services\PushNotifier;
use App\Support\Csv;
use App\Support\SubmitSections;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Articles and poems sent from the app, and the two-month issues and topics they are invited for. */
class ContributionController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $this->filters($request);

        return view('admin.contributions.index', [
            'entries' => $this->query($filters)->with('period')->latest('id')->paginate(50)->withQueryString(),
            'filters' => $filters,
            'periods' => ContributionPeriod::has('contributions')->orderByDesc('year')->orderByDesc('start_month')->get(),
            'countries' => Contribution::whereNotNull('country')->distinct()->orderBy('country')->pluck('country'),
            'topics' => ContributionTopic::has('contributions')->orderBy('id')->get(),
            'open' => [
                ...array_map(fn ($p) => $p->label(), array_values(array_filter(ContributionPeriod::calendar(), fn ($p) => $p->state() === 'open'))),
                ...ContributionTopic::accepting()->orderBy('id')->pluck('title_hi'),
            ],
            'sections' => SubmitSections::states(),
        ]);
    }

    public function show(Contribution $entry): View
    {
        return view('admin.contributions.show', ['entry' => $entry->load('period', 'appUser')]);
    }

    public function update(Request $request, Contribution $entry): RedirectResponse
    {
        $entry->update($request->validate([
            'status' => ['required', Rule::in(array_keys(Contribution::STATUSES))],
            'admin_note' => ['nullable', 'string', 'max:5000'],
        ]));

        return back()->with('status', 'Saved.');
    }

    public function file(Contribution $entry): StreamedResponse
    {
        abort_unless($entry->file_path && Storage::disk('local')->exists($entry->file_path), 404);
        $ext = pathinfo($entry->file_path, PATHINFO_EXTENSION);

        // always a download, never opened inside the admin site
        return Storage::disk('local')->download($entry->file_path, $entry->reg_no.'.'.$ext, ['X-Content-Type-Options' => 'nosniff']);
    }

    public function destroy(Contribution $entry): RedirectResponse
    {
        if ($entry->file_path) {
            Storage::disk('local')->delete($entry->file_path);
        }
        $entry->delete();

        return redirect()->route('admin.entries.index')->with('status', "Entry {$entry->reg_no} was deleted.");
    }

    public function export(Request $request): StreamedResponse
    {
        return Csv::download('gagananchal-entries-'.now()->format('Y-m-d').'.csv',
            ['Registration ID', 'Issue', 'Topic (Hindi)', 'Topic (English)', 'Type', 'Name', 'E-mail', 'Mobile', 'City', 'State', 'Country', 'Text', 'File', 'Status', 'Note', 'Sent on'],
            $this->query($this->filters($request))->with('period'),
            fn (Contribution $e) => [
                $e->reg_no, $e->sectionLabel(), $e->topic_hi, $e->topic_en, ucfirst($e->kind), $e->name, $e->email, $e->displayPhone(),
                $e->city, $e->state, $e->country, mb_substr((string) $e->body, 0, 30000), $e->file_name, Contribution::STATUSES[$e->status] ?? $e->status, $e->admin_note,
                $e->created_at?->timezone('Asia/Kolkata')->format('Y-m-d H:i'),
            ]);
    }

    /** Shows or hides a section of the Submit tab in the app. */
    public function sections(Request $request): RedirectResponse
    {
        $request->validate(['section' => ['required', Rule::in(array_keys(SubmitSections::ALL))], 'on' => ['required', 'boolean']]);
        $key = $request->input('section');
        $on = $request->boolean('on');
        SubmitSections::set($key, $on);

        return back()->with('status', '“'.SubmitSections::ALL[$key].'” is now '.($on ? 'on' : 'off').' in the app.');
    }

    public function periods(): View
    {
        return view('admin.contributions.periods', [
            'periods' => ContributionPeriod::calendar(),
            'counts' => Contribution::whereNotNull('contribution_period_id')->selectRaw('contribution_period_id AS p, COUNT(*) AS c')->groupBy('p')->pluck('c', 'p'),
            'enabled' => SubmitSections::enabled('entries'),
        ]);
    }

    public function editPeriod(string $key): View
    {
        return view('admin.contributions.period', ['period' => $this->findPeriod($key)]);
    }

    public function updatePeriod(Request $request, string $key, PushNotifier $push): RedirectResponse
    {
        $period = $this->findPeriod($key);
        if ($period->isPast()) {
            return back()->withErrors(['period' => 'This period is over and can no longer be opened.']);
        }
        $data = $this->validateOpening($request) + $request->validate([
            'topic_hi' => ['nullable', 'string', 'max:200'],
            'topic_en' => ['nullable', 'string', 'max:200'],
        ]);
        $hi = trim((string) ($data['topic_hi'] ?? ''));
        $en = trim((string) ($data['topic_en'] ?? ''));
        $period->fill([
            'is_open' => $request->boolean('is_open'), 'last_date' => $data['last_date'] ?? null,
            'topic_hi' => $hi ?: ($en ?: null), 'topic_en' => $en ?: ($hi ?: null),
        ])->save();

        return redirect()->route('admin.periods.index')->with('status', $this->saved($request, $period, $period->label(), fn () => $push->periodOpened($period)));
    }

    public function topics(): View
    {
        return view('admin.contributions.topics', [
            'topics' => ContributionTopic::withCount('contributions')->orderBy('id')->get(),
            'enabled' => SubmitSections::enabled('entries'),
        ]);
    }

    public function createTopic(): View
    {
        return view('admin.contributions.topic', ['topic' => new ContributionTopic(['is_open' => true])]);
    }

    public function editTopic(ContributionTopic $topic): View
    {
        return view('admin.contributions.topic', ['topic' => $topic]);
    }

    /** Creates a topic, or saves an existing one. */
    public function saveTopic(Request $request, PushNotifier $push, ?ContributionTopic $topic = null): RedirectResponse
    {
        $names = $request->validate([
            'title_hi' => ['nullable', 'required_without:title_en', 'string', 'max:200'],
            'title_en' => ['nullable', 'string', 'max:200'],
        ], ['title_hi.required_without' => 'Write the topic in Hindi or English.']);
        $data = $this->validateOpening($request);
        $hi = trim((string) ($names['title_hi'] ?? ''));
        $en = trim((string) ($names['title_en'] ?? ''));

        $topic ??= new ContributionTopic;
        // one language is enough; the app then shows it in both
        $topic->fill(['title_hi' => $hi ?: $en, 'title_en' => $en ?: $hi, 'is_open' => $request->boolean('is_open'), 'last_date' => $data['last_date'] ?? null])->save();

        return redirect()->route('admin.topics.index')->with('status', $this->saved($request, $topic, '“'.$topic->title_hi.'”', fn () => $push->topicOpened($topic)));
    }

    /** Many topics at once, one on each line: "Hindi | English", or one language. Topics that exist already are skipped. */
    public function saveTopicList(Request $request): RedirectResponse
    {
        $data = $this->validateOpening($request) + $request->validate(['list' => ['required', 'string', 'max:20000']]);
        $have = ContributionTopic::pluck('title_hi')->map(fn ($t) => mb_strtolower(trim($t)))->flip();
        $new = [];
        $skipped = 0;
        foreach (preg_split('/\R/u', $data['list']) as $line) {
            // "(iv) ", "4. " or "- " in front of the topic is not part of it
            $line = trim(preg_replace('/^\s*(?:\(?(?:[ivxlc]+|\d+|[०-९]+)[).]\s*|[-•*]\s+)/iu', '', $line));
            if ($line === '') {
                continue;
            }
            [$hi, $en] = array_map('trim', explode('|', $line, 2) + [1 => '']);
            $hi = $hi ?: $en;
            if (mb_strlen($hi) > 200 || mb_strlen($en) > 200) {
                throw ValidationException::withMessages(['list' => 'This topic is too long: '.mb_substr($line, 0, 60).'…']);
            }
            if ($have->has(mb_strtolower($hi))) {
                $skipped++;

                continue;
            }
            $have->put(mb_strtolower($hi), true);
            $new[] = ['title_hi' => $hi, 'title_en' => $en ?: $hi, 'is_open' => $request->boolean('is_open'), 'last_date' => $data['last_date'] ?? null];
        }
        DB::transaction(fn () => array_map(fn ($t) => ContributionTopic::create($t), $new));

        return redirect()->route('admin.topics.index')->with('status', count($new).' topics added'.($skipped ? ", {$skipped} already in the list" : '').'. No notification was sent.');
    }

    /** Entries already sent on the topic are kept, with the topic's name. */
    public function destroyTopic(ContributionTopic $topic): RedirectResponse
    {
        $topic->delete();

        return redirect()->route('admin.topics.index')->with('status', "The topic “{$topic->title_hi}” was deleted.");
    }

    private function validateOpening(Request $request): array
    {
        $data = $request->validate([
            'last_date' => ['nullable', 'date_format:Y-m-d'],
            'is_open' => ['nullable', 'boolean'],
            'notify' => ['nullable', 'boolean'],
        ]);
        if ($request->boolean('is_open') && ! empty($data['last_date']) && $data['last_date'] < ContributionPeriod::today()->toDateString()) {
            throw ValidationException::withMessages(['last_date' => 'The last date has already passed.']);
        }

        return $data;
    }

    /** The message after saving; also notifies the readers when that was asked for. */
    private function saved(Request $request, ContributionPeriod|ContributionTopic $item, string $label, callable $notify): string
    {
        if (! $item->is_open) {
            return "Saved. Entries are closed for {$label}.";
        }
        if (! SubmitSections::enabled('entries')) {
            return 'Saved, but “'.SubmitSections::ALL['entries'].'” is switched off, so readers do not see it yet. No notification was sent.';
        }
        $message = "Saved. Entries are open in the app for {$label}.";
        if ($request->boolean('notify')) {
            $result = $notify();
            if ($result['sent'] > 0) {
                $item->update(['notified_at' => now()]);
            }
            $message .= $result['error'] ? ' Notification not sent: '.$result['error'] : " Notification sent to {$result['sent']} phones.";
        }

        return $message;
    }

    private function findPeriod(string $key): ContributionPeriod
    {
        foreach (ContributionPeriod::calendar() as $p) {
            if ($p->key() === $key) {
                return $p;
            }
        }
        abort(404);
    }

    private function filters(Request $request): array
    {
        $str = fn ($k) => is_string($request->query($k)) ? mb_substr(trim($request->query($k)), 0, 100) : '';

        return [
            'q' => $str('q'),
            'for' => preg_match('/^(topics|general|[pt]\d{1,18})$/', $str('for')) ? $str('for') : '',   // p12 = a period, t3 = a topic
            'kind' => in_array($str('kind'), ['article', 'poem'], true) ? $str('kind') : '',
            'status' => isset(Contribution::STATUSES[$str('status')]) ? $str('status') : '',
            'country' => $str('country'),
        ];
    }

    private function query(array $f): Builder
    {
        return Contribution::query()
            ->when($f['q'] !== '', function ($q) use ($f) {
                $term = '%'.addcslashes($f['q'], '%_\\').'%';
                $q->where(fn ($w) => $w->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('reg_no', 'like', $term)->orWhere('phone', 'like', $term)->orWhere('city', 'like', $term));
            })
            ->when($f['for'] === 'topics', fn ($q) => $q->whereNull('contribution_period_id')->whereNotNull('topic_hi'))
            ->when($f['for'] === 'general', fn ($q) => $q->whereNull('contribution_period_id')->whereNull('topic_hi'))
            ->when(preg_match('/^([pt])(\d+)$/', $f['for'], $m) === 1, fn ($q) => $q->where($m[1] === 'p' ? 'contribution_period_id' : 'contribution_topic_id', (int) $m[2]))
            ->when($f['kind'] !== '', fn ($q) => $q->where('kind', $f['kind']))
            ->when($f['status'] !== '', fn ($q) => $q->where('status', $f['status']))
            ->when($f['country'] !== '', fn ($q) => $q->where('country', $f['country']));
    }
}
