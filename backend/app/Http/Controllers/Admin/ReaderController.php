<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\Device;
use App\Models\OtpCode;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Who uses the app and where they are: logged-in Android readers and every install (Android + iPhone). */
class ReaderController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $this->filters($request);
        $users = $this->usersQuery($filters)->latest('last_seen_at')->latest('id')->paginate(50)->withQueryString();

        $since = now()->subDays(30);
        $stats = [
            'users' => AppUser::count(),
            'google' => AppUser::where('login_method', 'google')->count(),
            'phone' => AppUser::where('login_method', 'phone')->count(),
            'gps' => AppUser::where('location_source', 'gps')->count(),
            'installs' => Device::count(),
            'android' => Device::where('platform', 'android')->count(),
            'ios' => Device::where('platform', 'ios')->count(),
            'push' => Device::whereNotNull('push_token')->count(),
            'active30' => Device::where('last_seen_at', '>=', $since)->count(),
        ];

        $byPlace = AppUser::query()
            ->select('country', 'state', DB::raw('COUNT(*) AS readers'))
            ->groupBy('country', 'state')->orderByDesc('readers')->limit(25)->get();

        return view('admin.readers.index', [
            'users' => $users,
            'filters' => $filters,
            'stats' => $stats,
            'byPlace' => $byPlace,
            'countries' => AppUser::whereNotNull('country')->distinct()->orderBy('country')->pluck('country'),
            'states' => AppUser::whereNotNull('state')->when($filters['country'], fn ($q, $c) => $q->where('country', $c))->distinct()->orderBy('state')->pluck('state'),
        ]);
    }

    public function installs(Request $request): View
    {
        $platform = in_array($request->query('platform'), ['android', 'ios'], true) ? $request->query('platform') : null;
        $base = Device::query()->when($platform, fn ($q, $p) => $q->where('platform', $p));

        $byPlace = (clone $base)
            ->select('country', 'state', 'city', DB::raw('COUNT(*) AS installs'),
                DB::raw("SUM(CASE WHEN platform = 'android' THEN 1 ELSE 0 END) AS android"),
                DB::raw("SUM(CASE WHEN platform = 'ios' THEN 1 ELSE 0 END) AS ios"))
            ->groupBy('country', 'state', 'city')->orderByDesc('installs')->limit(50)->get();

        return view('admin.readers.installs', [
            'byPlace' => $byPlace,
            'devices' => (clone $base)->with('appUser:id,name,email,phone')->latest('last_seen_at')->latest('id')->paginate(50)->withQueryString(),
            'platform' => $platform,
            'located' => (clone $base)->whereNotNull('country')->count(),
            'total' => (clone $base)->count(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $filters = $this->filters($request);
        $query = $this->usersQuery($filters)->orderBy('id');

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // so Excel reads Hindi names correctly
            fputcsv($out, ['ID', 'Name', 'E-mail', 'Mobile', 'Login', 'City', 'State', 'Country', 'Location from', 'Latitude', 'Longitude', 'Accuracy (m)', 'Map', 'Platform', 'App version', 'First login', 'Last seen']);
            $query->chunkById(500, function ($users) use ($out) {
                foreach ($users as $u) {
                    fputcsv($out, array_map([$this, 'csvSafe'], [
                        $u->id, $u->name, $u->email, $u->displayPhone(), $u->login_method === 'google' ? 'Google' : 'Mobile OTP',
                        $u->city, $u->state, $u->country, $u->location_source === 'gps' ? 'GPS' : ($u->location_source === 'ip' ? 'Internet connection' : ''),
                        $u->latitude, $u->longitude, $u->location_accuracy_m, $u->mapUrl(), $u->platform, $u->app_version,
                        $u->created_at?->timezone('Asia/Kolkata')->format('Y-m-d H:i'), $u->last_seen_at?->timezone('Asia/Kolkata')->format('Y-m-d H:i'),
                    ]));
                }
            });
            fclose($out);
        }, 'gagananchal-readers-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** For a reader who asks ICCR (not the app) to delete their account. */
    public function destroy(AppUser $reader): RedirectResponse
    {
        DB::transaction(function () use ($reader) {
            $reader->tokens()->delete();
            if ($reader->phone) {
                OtpCode::where('phone', $reader->phone)->delete();
            }
            $reader->delete();
        });

        return redirect()->route('admin.readers.index')->with('status', 'The reader account and its data were deleted.');
    }

    /** Spreadsheet programs run cells that start with = + - @ as formulas. */
    public function csvSafe($value): string
    {
        $value = (string) $value;

        return preg_match('/^[=+\-@\t\r]/', $value) && ! is_numeric($value) ? "'".$value : $value;
    }

    private function filters(Request $request): array
    {
        $str = fn ($k) => is_string($request->query($k)) ? mb_substr(trim($request->query($k)), 0, 100) : '';

        return [
            'q' => $str('q'),
            'login' => in_array($request->query('login'), ['google', 'phone'], true) ? $request->query('login') : '',
            'country' => $str('country'),
            'state' => $str('state'),
            'source' => in_array($request->query('source'), ['gps', 'ip', 'none'], true) ? $request->query('source') : '',
        ];
    }

    private function usersQuery(array $f): Builder
    {
        return AppUser::query()
            ->when($f['q'] !== '', function ($q) use ($f) {
                $term = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $f['q']).'%';
                $digits = preg_replace('/\D+/', '', $f['q']);
                $q->where(function ($w) use ($term, $digits) {
                    $w->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('city', 'like', $term);
                    if (strlen($digits) >= 4) {
                        $w->orWhere('phone', 'like', '%'.$digits.'%');
                    }
                });
            })
            ->when($f['login'] !== '', fn ($q) => $q->where('login_method', $f['login']))
            ->when($f['country'] !== '', fn ($q) => $q->where('country', $f['country']))
            ->when($f['state'] !== '', fn ($q) => $q->where('state', $f['state']))
            ->when($f['source'] === 'none', fn ($q) => $q->whereNull('location_source'))
            ->when(in_array($f['source'], ['gps', 'ip'], true), fn ($q) => $q->where('location_source', $f['source']));
    }
}
