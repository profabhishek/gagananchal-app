<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Support\IssueTitleParser;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Imports the issues listed on iccr.gov.in/publication/gagananchal, all in one go. The browser reads the
 * listing table and sends the rows here; the server creates the ones it does not have, and the browser
 * then converts each PDF and publishes it. Running it again continues where it stopped.
 */
class ImportController extends Controller
{
    public function show(): View
    {
        return view('admin.import', [
            'listingUrl' => config('gagananchal.website_base').config('gagananchal.listing_path'),
            'pending' => $this->pending(),
            'published' => Issue::published()->journal()->count(),
            'readyCount' => Issue::where('status', Issue::STATUS_READY)->where('page_count', '>', 0)->count(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'rows' => ['required', 'array', 'max:500'],
            'rows.*.title' => ['required', 'string', 'max:255'],
            'rows.*.released' => ['nullable', 'string', 'max:30'],
            'rows.*.volume' => ['nullable', 'string', 'max:10'],
            'rows.*.url' => ['required', 'url', 'max:500'],
        ]);

        $created = 0;
        $skipped = 0;

        foreach ($data['rows'] as $row) {
            if (! $this->allowedHost($row['url'])) {
                $skipped++;

                continue;
            }
            $p = IssueTitleParser::parse($row['title'], $row['released'] ?? null, $row['volume'] ?? null);
            if ($existing = $this->existing($row, $p)) {
                // added by hand, but its PDF was never converted: this import finishes it
                if (! $existing->source_url && $existing->page_count === 0) {
                    $existing->update(['source_url' => $row['url']]);
                }
                $skipped++;

                continue;
            }

            Issue::create([
                'title' => $row['title'],
                'volume' => $p['volume'],
                'issue_no' => $p['issue_no'],
                'period' => $p['period'],
                'year' => $p['year'],
                'is_special' => $p['is_special'],
                'released_on' => $p['released_on'],
                'source_url' => $row['url'],
                'sort_order' => IssueTitleParser::sortKey($p['year'], $p['period'], $p['released_on']),
                'status' => Issue::STATUS_DRAFT,
            ]);
            $created++;
        }

        return response()->json(['created' => $created, 'skipped' => $skipped, 'pending' => $this->pending()]);
    }

    /** The issue may have been added by hand before, from a PDF on the admin's computer. */
    private function existing(array $row, array $p): ?Issue
    {
        $byUrl = Issue::where('source_url', $row['url'])->first();
        if ($byUrl) {
            return $byUrl;
        }

        return Issue::journal()->where(function ($q) use ($row, $p) {
            $q->where('title', $row['title']);
            if ($p['period'] && $p['year']) {
                $q->orWhere(function ($w) use ($p) {
                    $w->where('period', $p['period'])->where('year', $p['year']);
                    if ($p['issue_no']) {
                        $w->where(fn ($n) => $n->whereNull('issue_no')->orWhere('issue_no', $p['issue_no']));
                    }
                });
            }
        })->first();
    }

    /** Issues whose website PDF still has to be converted, newest first. */
    private function pending(): Collection
    {
        return Issue::journal()->where('page_count', 0)->whereNotNull('source_url')->newestFirst()->get(['id', 'title', 'source_url']);
    }

    /** Shows one converted issue in the app, without a notification (56 of them in one evening would be too many). */
    public function publishOne(Issue $issue): JsonResponse
    {
        if ($issue->page_count === 0) {
            return response()->json(['message' => 'This issue is not converted yet.'], 422);
        }
        if (! $issue->isPublished()) {
            $issue->update(['status' => Issue::STATUS_PUBLISHED, 'published_at' => now()]);
        }

        return response()->json(['ok' => true]);
    }

    /** Publishes every converted (ready) issue at once, without notifications. For the initial import. */
    public function publishReady(): RedirectResponse
    {
        $count = Issue::where('status', Issue::STATUS_READY)->where('page_count', '>', 0)
            ->update(['status' => Issue::STATUS_PUBLISHED, 'published_at' => now(), 'updated_at' => now()]);

        return back()->with('status', "{$count} converted issues published (no notification sent).");
    }

    /**
     * Fetches a listing page or PDF from iccr.gov.in for the browser, for when the admin panel
     * runs on another address (e.g. localhost) and the browser can't fetch it directly.
     */
    public function proxy(Request $request): StreamedResponse|JsonResponse
    {
        $url = (string) $request->query('url');
        if (! filter_var($url, FILTER_VALIDATE_URL) || ! $this->allowedHost($url)) {
            return response()->json(['error' => 'This address is not allowed.'], 422);
        }

        $upstream = Http::timeout(120)->withOptions(['stream' => true])->get($url);
        if ($upstream->failed()) {
            return response()->json(['error' => 'Could not download: HTTP '.$upstream->status()], 502);
        }

        $body = $upstream->toPsrResponse()->getBody();

        return response()->stream(function () use ($body) {
            while (! $body->eof()) {
                echo $body->read(1024 * 256);
                flush();
            }
        }, 200, [
            'Content-Type' => $upstream->header('Content-Type') ?: 'application/octet-stream',
            'Cache-Control' => 'no-store',
        ]);
    }

    private function allowedHost(string $url): bool
    {
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));

        return $scheme === 'https' && in_array($host, config('gagananchal.proxy_hosts'), true);
    }
}
