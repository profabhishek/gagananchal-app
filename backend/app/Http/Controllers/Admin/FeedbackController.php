<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Feedback;
use App\Support\Csv;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Feedback and suggestions that readers sent from the app. */
class FeedbackController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $this->filters($request);

        return view('admin.feedback.index', [
            'items' => $this->query($filters)->latest('id')->paginate(50)->withQueryString(),
            'filters' => $filters,
            'issues' => Feedback::select('issue_en')->selectRaw('MAX(id) AS last_id')->groupBy('issue_en')->orderByDesc('last_id')->pluck('issue_en'),
            'open' => Feedback::openIssues()->map->label('en'),
            'unread' => Feedback::whereNull('read_at')->count(),
        ]);
    }

    public function show(Feedback $feedback): View
    {
        if (! $feedback->read_at) {
            $feedback->update(['read_at' => now()]);
        }

        return view('admin.feedback.show', ['item' => $feedback->load('appUser')]);
    }

    public function destroy(Feedback $feedback): RedirectResponse
    {
        $feedback->delete();

        return redirect()->route('admin.feedback.index')->with('status', "Feedback {$feedback->ref_no} was deleted.");
    }

    public function export(Request $request): StreamedResponse
    {
        return Csv::download('gagananchal-feedback-'.now()->format('Y-m-d').'.csv',
            ['Reference', 'Issue', 'Issue (Hindi)', 'Name', 'E-mail', 'Mobile', 'City', 'State', 'Country', 'Feedback', 'Sent on'],
            $this->query($this->filters($request)),
            fn (Feedback $f) => [
                $f->ref_no, $f->issue_en, $f->issue_hi, $f->name, $f->email, $f->displayPhone(), $f->city, $f->state, $f->country,
                $f->message, $f->created_at?->timezone('Asia/Kolkata')->format('Y-m-d H:i'),
            ]);
    }

    private function filters(Request $request): array
    {
        $str = fn ($k, $max) => is_string($request->query($k)) ? mb_substr(trim($request->query($k)), 0, $max) : '';

        return ['q' => $str('q', 100), 'issue' => $str('issue', 255), 'unread' => $str('unread', 1) === '1' ? '1' : ''];
    }

    private function query(array $f): Builder
    {
        return Feedback::query()
            ->when($f['q'] !== '', function ($q) use ($f) {
                $term = '%'.addcslashes($f['q'], '%_\\').'%';
                $q->where(fn ($w) => $w->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('phone', 'like', $term)
                    ->orWhere('ref_no', 'like', $term)->orWhere('city', 'like', $term)->orWhere('message', 'like', $term));
            })
            ->when($f['issue'] !== '', fn ($q) => $q->where('issue_en', $f['issue']))
            ->when($f['unread'] !== '', fn ($q) => $q->whereNull('read_at'));
    }
}
