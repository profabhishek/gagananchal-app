<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Issue;
use App\Models\IssuePage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Receives the page images the admin's browser renders from the PDF (with PDF.js).
 * The server never has to open a PDF itself.
 */
class PageController extends Controller
{
    /** Which pages are already uploaded, so an interrupted conversion can resume. */
    public function index(Issue $issue): JsonResponse
    {
        return response()->json([
            'pages' => $issue->pages()->pluck('page_no'),
            'source_url' => $issue->source_url,
        ]);
    }

    public function store(Request $request, Issue $issue): JsonResponse
    {
        $data = $request->validate([
            'page_no' => ['required', 'integer', 'between:1,2000'],
            'width' => ['required', 'integer', 'between:50,6000'],
            'height' => ['required', 'integer', 'between:50,9000'],
            'image' => ['required', 'file', 'mimes:webp,jpg,jpeg', 'max:8192'],
            'thumb' => ['required', 'file', 'mimes:webp,jpg,jpeg', 'max:1024'],
        ]);

        $disk = Storage::disk('issues');
        $n = str_pad((string) $data['page_no'], 3, '0', STR_PAD_LEFT);
        $imgExt = $request->file('image')->extension() === 'webp' ? 'webp' : 'jpg';
        $thumbExt = $request->file('thumb')->extension() === 'webp' ? 'webp' : 'jpg';

        // A fresh name on each upload means phones never keep showing an old cached image.
        $stamp = substr(md5(uniqid('', true)), 0, 6);
        $imagePath = $disk->putFileAs($issue->folder(), $request->file('image'), "p{$n}-{$stamp}.{$imgExt}");
        $thumbPath = $disk->putFileAs($issue->folder(), $request->file('thumb'), "t{$n}-{$stamp}.{$thumbExt}");

        $existing = IssuePage::where('issue_id', $issue->id)->where('page_no', $data['page_no'])->first();
        if ($existing) {
            $disk->delete([$existing->image_path, $existing->thumb_path]);
            $existing->update(['image_path' => $imagePath, 'thumb_path' => $thumbPath, 'width' => $data['width'], 'height' => $data['height']]);
        } else {
            IssuePage::create([
                'issue_id' => $issue->id,
                'page_no' => $data['page_no'],
                'image_path' => $imagePath,
                'thumb_path' => $thumbPath,
                'width' => $data['width'],
                'height' => $data['height'],
            ]);
        }

        return response()->json(['ok' => true, 'page_no' => $data['page_no']]);
    }

    /** Called when every page is uploaded: stores the cover and marks the issue ready. */
    public function finalize(Request $request, Issue $issue): JsonResponse
    {
        $data = $request->validate([
            'total_pages' => ['required', 'integer', 'between:1,2000'],
            'cover' => ['required', 'file', 'mimes:webp,jpg,jpeg', 'max:2048'],
        ]);

        $uploaded = $issue->pages()->pluck('page_no')->all();
        $missing = array_values(array_diff(range(1, $data['total_pages']), $uploaded));
        if ($missing) {
            return response()->json(['ok' => false, 'missing' => $missing], 422);
        }

        DB::transaction(function () use ($request, $issue, $data) {
            // Pages beyond the PDF's length (from an older, longer upload) are removed.
            $extra = $issue->pages()->where('page_no', '>', $data['total_pages'])->get();
            foreach ($extra as $page) {
                Storage::disk('issues')->delete([$page->image_path, $page->thumb_path]);
                $page->delete();
            }

            $ext = $request->file('cover')->extension() === 'webp' ? 'webp' : 'jpg';
            $stamp = substr(md5(uniqid('', true)), 0, 6);
            if ($issue->cover_path) {
                Storage::disk('issues')->delete($issue->cover_path);
            }
            $cover = Storage::disk('issues')->putFileAs($issue->folder(), $request->file('cover'), "cover-{$stamp}.{$ext}");

            $issue->update([
                'cover_path' => $cover,
                'page_count' => $data['total_pages'],
                'status' => $issue->status === Issue::STATUS_DRAFT ? Issue::STATUS_READY : $issue->status,
            ]);
        });

        return response()->json(['ok' => true, 'status' => $issue->fresh()->status]);
    }

    /** Removes all page images so the PDF can be converted again from scratch. */
    public function reset(Issue $issue): JsonResponse
    {
        Storage::disk('issues')->deleteDirectory($issue->folder());
        $issue->pages()->delete();
        $issue->update([
            'cover_path' => null,
            'page_count' => 0,
            'status' => Issue::STATUS_DRAFT,
        ]);

        return response()->json(['ok' => true]);
    }
}
