<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Support\IssueTitleParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * One-time import of the issues already listed on iccr.gov.in/publication/gagananchal.
 * The browser reads the listing table and sends the rows here; the server creates draft issues.
 */
class ImportController extends Controller
{
    public function show(): View
    {
        return view('admin.import', [
            'listingUrl' => config('gagananchal.website_base').config('gagananchal.listing_path'),
            'pending' => Issue::where('page_count', 0)->whereNotNull('source_url')->orderByDesc('sort_order')->get(['id', 'title', 'source_url']),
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
            if (Issue::where('source_url', $row['url'])->exists()) {
                $skipped++;
                continue;
            }

            $p = IssueTitleParser::parse($row['title'], $row['released'] ?? null, $row['volume'] ?? null);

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

        return response()->json(['created' => $created, 'skipped' => $skipped]);
    }

    /** Publishes every converted (ready) issue at once, without notifications. For the initial import. */
    public function publishReady(): \Illuminate\Http\RedirectResponse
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
