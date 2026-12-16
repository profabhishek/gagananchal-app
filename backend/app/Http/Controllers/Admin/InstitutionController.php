<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Institution;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** Hindi-related institutions shown in the app's Institutions tab. */
class InstitutionController extends Controller
{
    /** CSV columns accepted by the import (first row = these headings, in any order). */
    public const CSV_COLUMNS = ['name', 'name_hi', 'category', 'city', 'state', 'country', 'address', 'website', 'email', 'phone', 'description', 'sort_order'];

    public function index(Request $request): View
    {
        $q = is_string($request->query('q')) ? mb_substr(trim($request->query('q')), 0, 100) : '';
        $items = Institution::query()
            ->when($q !== '', function ($query) use ($q) {
                $term = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $q).'%';
                $query->where(fn ($w) => $w->where('name', 'like', $term)->orWhere('name_hi', 'like', $term)->orWhere('city', 'like', $term)->orWhere('country', 'like', $term));
            })
            ->ordered()->paginate(50)->withQueryString();

        return view('admin.institutions.index', [
            'items' => $items,
            'q' => $q,
            'active' => Institution::active()->count(),
            'total' => Institution::count(),
            'columns' => self::CSV_COLUMNS,
        ]);
    }

    public function create(): View
    {
        return view('admin.institutions.form', ['item' => new Institution(['is_active' => true, 'sort_order' => (int) Institution::max('sort_order') + 10])]);
    }

    public function store(Request $request): RedirectResponse
    {
        Institution::create($this->validated($request));

        return redirect()->route('admin.institutions.index')->with('status', 'Institution added.');
    }

    public function edit(Institution $institution): View
    {
        return view('admin.institutions.form', ['item' => $institution]);
    }

    public function update(Request $request, Institution $institution): RedirectResponse
    {
        $institution->update($this->validated($request));

        return redirect()->route('admin.institutions.index')->with('status', 'Institution saved.');
    }

    public function destroy(Institution $institution): RedirectResponse
    {
        $institution->delete();

        return redirect()->route('admin.institutions.index')->with('status', 'Institution deleted.');
    }

    /** Adds many institutions at once from a CSV file (e.g. saved from Excel as "CSV UTF-8"). */
    public function import(Request $request): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt', 'max:2048']]);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($handle) ?: [];
        $header = array_map(fn ($h) => strtolower(trim(str_replace("\xEF\xBB\xBF", '', (string) $h))), $header);
        if (! in_array('name', $header, true)) {
            fclose($handle);

            return back()->withErrors(['file' => 'The first row must contain the column headings, including "name".']);
        }

        $rows = [];
        $problems = [];
        $line = 1;
        while (($cells = fgetcsv($handle)) !== false) {
            $line++;
            if (count(array_filter($cells, fn ($c) => trim((string) $c) !== '')) === 0) {
                continue;
            }
            $row = [];
            foreach ($header as $i => $col) {
                if (in_array($col, self::CSV_COLUMNS, true)) {
                    $row[$col] = trim((string) ($cells[$i] ?? ''));
                }
            }
            $validator = validator($row, $this->rules());
            if ($validator->fails()) {
                $problems[] = 'Row '.$line.': '.$validator->errors()->first();

                continue;
            }
            $clean = array_map(fn ($v) => $v === '' ? null : $v, $validator->validated());
            $clean['sort_order'] = (int) ($clean['sort_order'] ?? 0);
            $rows[] = $clean + ['is_active' => true];
        }
        fclose($handle);

        if ($problems) {
            return back()->withErrors(array_slice($problems, 0, 15))->with('status', 'Nothing was imported. Please correct these rows and upload the file again.');
        }
        foreach ($rows as $row) {
            Institution::create($row);
        }

        return redirect()->route('admin.institutions.index')->with('status', count($rows).' institution(s) imported.');
    }

    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'name_hi' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:1000'],
            'website' => ['nullable', 'url:http,https', 'max:500'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50', 'regex:/^[0-9+\-() ,\/]+$/'],
            'description' => ['nullable', 'string', 'max:3000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999999'],
        ];
    }

    private function validated(Request $request): array
    {
        $data = $request->validate($this->rules());
        $data['is_active'] = $request->boolean('is_active');
        $data['sort_order'] = (int) ($data['sort_order'] ?? 0);

        return $data;
    }
}
