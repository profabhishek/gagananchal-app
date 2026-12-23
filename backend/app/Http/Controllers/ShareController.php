<?php

namespace App\Http\Controllers;

use App\Models\Issue;
use Illuminate\View\View;

/** Public page behind the "Share" button: shows the cover and opens the entry in the app, or the store. */
class ShareController extends Controller
{
    public function show(int $id): View
    {
        return view('share', ['issue' => Issue::published()->findOrFail($id)]);
    }
}
