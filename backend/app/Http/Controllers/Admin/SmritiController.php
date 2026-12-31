<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Models\IssuePage;
use App\Support\IssueTitleParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * Adds writing to the four Smriti Ke Sandarbh Se categories, several entries at a time.
 * Each entry is a page range of a PDF, or of an issue whose pages are already on the server.
 */
class SmritiController extends Controller
{
    private const MAX_PAGES = 400;

    public function create(Request $request): View
    {
        $section = $request->query('section');

        return view('admin.smriti.add', [
            'section' => is_string($section) && isset(Issue::SMRITI[$section]) ? $section : array_key_first(Issue::SMRITI),
            'issues' => Issue::journal()->where('page_count', '>', 0)->newestFirst()->get(['id', 'title', 'title_hi', 'period', 'year', 'is_special', 'page_count']),
        ]);
    }

    /** Saves the details of one entry. "id" is sent when a stopped entry is tried again. */
    public function store(Request $request): JsonResponse
    {
        $data = Issue::withSmritiTitle($request->validate([
            'section' => ['required', Rule::in(array_keys(Issue::SMRITI))],
            ...Issue::SMRITI_RULES,
            'country' => ['nullable', Rule::in(array_keys(config('countries')))],
            'year' => ['nullable', 'integer', 'between:1950,2100'],
            'is_special' => ['nullable', 'boolean'],
        ]));
        $data['is_special'] = $request->boolean('is_special');
        $data['sort_order'] = IssueTitleParser::sortKey($data['year'] ?? null, null, null);

        $issue = $request->filled('id') ? Issue::whereNotNull('section')->where('status', '!=', Issue::STATUS_PUBLISHED)->findOrFail($request->integer('id')) : new Issue;
        $issue->fill($data)->save();

        return response()->json(['ok' => true, 'id' => $issue->id, 'title' => $issue->title, 'urls' => [
            'pages' => route('admin.pages.index', $issue),
            'store' => route('admin.pages.store', $issue),
            'finalize' => route('admin.pages.finalize', $issue),
            'copy' => route('admin.smriti.copy', $issue),
            'publish' => route('admin.import.publish-one', $issue),
            'edit' => route('admin.issues.edit', ['issue' => $issue, 'section' => $issue->section]),
        ]]);
    }

    /** Small pictures of an issue's pages, so that the admin can see which pages were chosen. */
    public function thumbs(Issue $issue): JsonResponse
    {
        return response()->json(['pages' => $issue->pages->mapWithKeys(fn (IssuePage $p) => [$p->page_no => $p->thumbUrl()])]);
    }

    /** Fills an entry with pages of an issue that is already on the server. The issue itself is not changed. */
    public function copyPages(Request $request, Issue $issue): JsonResponse
    {
        abort_unless($issue->isSmriti() && $issue->status === Issue::STATUS_DRAFT, 422, 'This entry already has its pages.');
        $data = $request->validate([
            'source_id' => ['required', 'integer'],
            'from' => ['required', 'integer', 'min:1'],
            'to' => ['required', 'integer', 'gte:from'],
        ], ['to.gte' => 'The last page is before the first page.']);
        $source = Issue::journal()->findOrFail($data['source_id']);
        $count = $data['to'] - $data['from'] + 1;
        $pages = $source->pages()->whereBetween('page_no', [$data['from'], $data['to']])->get();
        if ($count > self::MAX_PAGES || $pages->count() !== $count) {
            return response()->json(['message' => "This issue has pages 1 to {$source->page_count}. Check the page numbers."], 422);
        }

        $disk = Storage::disk('issues');
        $disk->deleteDirectory($issue->folder()); // left over from a stopped try
        $issue->pages()->delete();
        $copy = function (string $path, string $name) use ($disk, $issue): string {
            $to = $issue->folder().'/'.$name.'-'.substr(md5(uniqid('', true)), 0, 6).'.'.pathinfo($path, PATHINFO_EXTENSION);
            $disk->copy($path, $to);

            return $to;
        };
        foreach ($pages->values() as $i => $page) {
            $n = str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT);
            IssuePage::create([
                'issue_id' => $issue->id, 'page_no' => $i + 1, 'width' => $page->width, 'height' => $page->height,
                'image_path' => $copy($page->image_path, 'p'.$n), 'thumb_path' => $copy($page->thumb_path, 't'.$n),
            ]);
        }
        $issue->update(['cover_path' => $copy($pages->first()->image_path, 'cover'), 'page_count' => $count, 'status' => Issue::STATUS_READY]);

        return response()->json(['ok' => true, 'pages' => $count]);
    }
}
