<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Institution;
use Illuminate\Http\JsonResponse;

/** Hindi-related institutions for the app's Institutions tab (managed in the admin panel). */
class InstitutionController extends Controller
{
    public function index(): JsonResponse
    {
        $items = Institution::active()->ordered()->get()->map->toApi()->values();

        return response()->json(['ok' => true, 'data' => $items])
            ->header('Cache-Control', 'public, max-age=300');
    }
}
