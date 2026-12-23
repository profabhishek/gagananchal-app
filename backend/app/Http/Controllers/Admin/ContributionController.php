<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contribution;
use App\Models\ContributionPeriod;
use App\Services\PushNotifier;
use App\Support\Csv;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Articles and poems sent from the app, and the bi-monthly periods they are invited for. */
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
            'open' => array_values(array_filter(ContributionPeriod::calendar(), fn ($p) => $p->state() === 'open')),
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
            ['Registration ID', 'Period', 'Topic (Hindi)', 'Topic (English)', 'Type', 'Name', 'E-mail', 'Mobile', 'City', 'State', 'Country', 'Text', 'File', 'Status', 'Note', 'Sent on'],
            $this->query($this->filters($request))->with('period'),
            fn (Contribution $e) => [
                $e->reg_no, $e->period->label(), $e->topic_hi, $e->topic_en, ucfirst($e->kind), $e->name, $e->email, $e->displayPhone(),
                $e->city, $e->state, $e->country, mb_substr((string) $e->body, 0, 30000), $e->file_name, Contribution::STATUSES[$e->status] ?? $e->status, $e->admin_note,
                $e->created_at?->timezone('Asia/Kolkata')->format('Y-m-d H:i'),
            ]);
    }

    public function periods(): View
    {
        $periods = ContributionPeriod::calendar();
        $counts = Contribution::selectRaw('contribution_period_id AS p, COUNT(*) AS c')->groupBy('p')->pluck('c', 'p');

        return view('admin.contributions.periods', ['periods' => $periods, 'counts' => $counts]);
    }

    public function editPeriod(string $key): View
    {
        $period = $this->findPeriod($key);
        // a new period starts with the topics used last time, to edit or keep
        $topics = $period->topicList();
        $copied = false;
        if (! $topics && ! $period->exists) {
            $last = ContributionPeriod::whereNotNull('topics')->orderByDesc('year')->orderByDesc('start_month')->first();
            $topics = $last?->topicList() ?? [];
            $copied = (bool) $topics;
        }

        return view('admin.contributions.period', [
            'period' => $period, 'topics' => collect($topics)->keyBy('no'), 'copied' => $copied,
        ]);
    }

    public function updatePeriod(Request $request, string $key, PushNotifier $push): RedirectResponse
    {
        $period = $this->findPeriod($key);
        if ($period->isPast()) {
            return back()->withErrors(['period' => 'This period is over and can no longer be opened.']);
        }
        $data = $request->validate([
            'topics' => ['array', 'max:'.ContributionPeriod::MAX_TOPICS],
            'topics.*.hi' => ['nullable', 'string', 'max:200'],
            'topics.*.en' => ['nullable', 'string', 'max:200'],
            'last_date' => ['nullable', 'date_format:Y-m-d'],
            'is_open' => ['nullable', 'boolean'],
            'notify' => ['nullable', 'boolean'],
        ]);

        $topics = [];
        foreach (range(1, ContributionPeriod::MAX_TOPICS) as $no) {
            $hi = trim((string) ($data['topics'][$no]['hi'] ?? ''));
            $en = trim((string) ($data['topics'][$no]['en'] ?? ''));
            if ($hi !== '' || $en !== '') {
                // one language is enough; the app then shows it in both
                $topics[] = ['no' => $no, 'hi' => $hi !== '' ? $hi : $en, 'en' => $en !== '' ? $en : $hi];
            }
        }
        $open = $request->boolean('is_open');
        if ($open && ! $topics) {
            return back()->withInput()->withErrors(['topics' => 'Write at least one topic before opening the form.']);
        }
        if ($open && ! empty($data['last_date']) && $data['last_date'] < ContributionPeriod::today()->toDateString()) {
            return back()->withInput()->withErrors(['last_date' => 'The last date has already passed.']);
        }

        $period->fill(['topics' => $topics, 'is_open' => $open, 'last_date' => $data['last_date'] ?? null])->save();

        $message = $open ? 'Saved. The form is open in the app for '.$period->label().'.' : 'Saved. The form is closed for '.$period->label().'.';
        if ($open && $request->boolean('notify')) {
            $result = $push->periodOpened($period);
            if ($result['sent'] > 0) {
                $period->update(['notified_at' => now()]);
            }
            $message .= $result['error'] ? ' Notification not sent: '.$result['error'] : " Notification sent to {$result['sent']} phones.";
        }

        return redirect()->route('admin.periods.index')->with('status', $message);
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
            'period' => ctype_digit($str('period')) ? $str('period') : '',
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
            ->when($f['period'] !== '', fn ($q) => $q->where('contribution_period_id', $f['period']))
            ->when($f['kind'] !== '', fn ($q) => $q->where('kind', $f['kind']))
            ->when($f['status'] !== '', fn ($q) => $q->where('status', $f['status']))
            ->when($f['country'] !== '', fn ($q) => $q->where('country', $f['country']));
    }
}
