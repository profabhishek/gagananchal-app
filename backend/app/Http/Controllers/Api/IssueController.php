<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Models\IssuePage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Read-only API used by the mobile app. Only published issues are visible.
 */
class IssueController extends Controller
{
    /** GET /api/v1/issues?year=2026&volume=49&q=special&page=1 */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'year' => ['nullable', 'integer', 'between:1900,2100'],
            'volume' => ['nullable', 'integer', 'between:0,999'],
            'q' => ['nullable', 'string', 'max:100'],
            // "smriti" = all four categories; without it only Gagananchal issues are listed (also for older app versions)
            'section' => ['nullable', Rule::in(['smriti', ...array_keys(Issue::SMRITI)])],
            'special' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $query = Issue::published()->newestFirst()->withCount(['likes', 'comments' => fn ($q) => $q->visible()]);
        $section = $data['section'] ?? null;
        match ($section) {
            null => $query->journal(),
            'smriti' => $query->whereNotNull('section'),
            default => $query->where('section', $section),
        };

        if (! empty($data['year'])) {
            $query->where('year', $data['year']);
        }
        if (isset($data['volume'])) {
            $query->where('volume', $data['volume']);
        }
        if (isset($data['special'])) {
            $query->where('is_special', (bool) $data['special']);
        }
        if (! empty($data['q'])) {
            $term = '%'.addcslashes($data['q'], '%_\\').'%';
            $query->where(fn ($q) => $q
                ->where('title', 'like', $term)
                ->orWhere('title_hi', 'like', $term)
                ->orWhere('author', 'like', $term)
                ->orWhere('author_hi', 'like', $term)
                ->orWhere('period', 'like', $term)
                ->orWhere('issue_no', 'like', $term));
        }

        $page = $query->paginate($data['per_page'] ?? 60);

        return response()->json([
            'data' => $page->getCollection()->map(fn (Issue $i) => $this->summary($i))->values(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
            // Lets the app know if anything changed since its last visit.
            'last_updated' => optional(Issue::published()->max('updated_at'), fn ($v) => (string) $v),
        ]);
    }

    /** GET /api/v1/filters — years and volumes that have published issues. */
    public function filters(): JsonResponse
    {
        $published = Issue::published()->journal();

        return response()->json([
            'years' => (clone $published)->whereNotNull('year')->distinct()->orderByDesc('year')->pluck('year'),
            'volumes' => (clone $published)->whereNotNull('volume')->distinct()->orderByDesc('volume')->pluck('volume'),
            'has_special' => (clone $published)->where('is_special', true)->exists(),
        ]);
    }

    /** GET /api/v1/issues/{id} — one issue with all of its page images. */
    public function show(int $id): JsonResponse
    {
        $issue = Issue::published()->with('pages')->withCount(['likes', 'comments' => fn ($q) => $q->visible()])->findOrFail($id);

        return response()->json([
            'data' => $this->summary($issue) + [
                'pages' => $issue->pages->map(fn (IssuePage $p) => [
                    'n' => $p->page_no,
                    'image' => $p->imageUrl(),
                    'thumb' => $p->thumbUrl(),
                    'w' => $p->width,
                    'h' => $p->height,
                ])->values(),
            ],
        ]);
    }

    private function summary(Issue $issue): array
    {
        return [
            'id' => $issue->id,
            'section' => $issue->section,
            'author' => $issue->author ?: $issue->author_hi,
            'author_hi' => $issue->author_hi,
            'country' => $issue->countryName(),
            'country_hi' => $issue->countryName('hi'),
            'source_title' => $issue->source_title,
            'title' => $issue->title,
            'title_hi' => $issue->title_hi,
            'volume' => $issue->volume,
            'issue_no' => $issue->issue_no,
            'period' => $issue->period,
            'year' => $issue->year,
            'is_special' => $issue->is_special,
            'released_on' => $issue->released_on?->toDateString(),
            'page_count' => $issue->page_count,
            'cover' => $issue->coverUrl(),
            'pdf_url' => $issue->source_url,
            'share_url' => route('share', $issue->id),
            'likes' => (int) ($issue->likes_count ?? 0),
            'comments' => (int) ($issue->comments_count ?? 0),
            'updated_at' => $issue->updated_at?->toIso8601String(),
        ];
    }
}
