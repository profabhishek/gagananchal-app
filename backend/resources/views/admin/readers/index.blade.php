@extends('admin.layout')
@section('title', 'Readers')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>Readers</h1>
        <p class="sub" style="margin:0">Readers who logged in, and where they are. Android readers always log in and share their location.
            iPhone readers log in only to like, comment or send an entry; see <a href="{{ route('admin.readers.installs') }}">All installs</a> for everyone.</p>
    </div>
    <div class="spacer"></div>
    <a class="btn" href="{{ route('admin.readers.installs') }}">All installs</a>
    <a class="btn primary" href="{{ route('admin.readers.export', request()->query()) }}">Download CSV</a>
</div>

<div class="stats">
    <div class="stat"><b>{{ number_format($stats['users']) }}</b>Logged-in readers</div>
    <div class="stat"><b>{{ number_format($stats['google']) }}</b>via Google</div>
    @if ($stats['phone'])<div class="stat"><b>{{ number_format($stats['phone']) }}</b>via mobile OTP (old)</div>@endif
    <div class="stat"><b>{{ number_format($stats['email']) }}</b>via e-mail OTP</div>
    <div class="stat"><b>{{ number_format($stats['gps']) }}</b>with GPS location</div>
    <div class="stat"><b>{{ number_format($stats['installs']) }}</b>App installs <small class="muted">({{ $stats['android'] }} Android · {{ $stats['ios'] }} iPhone)</small></div>
    <div class="stat"><b>{{ number_format($stats['push']) }}</b>Notifications on</div>
    <div class="stat"><b>{{ number_format($stats['active30']) }}</b>Used in last 30 days</div>
</div>

@if ($byPlace->isNotEmpty())
<div class="card">
    <h2>Where logged-in readers are</h2>
    <table>
        <thead><tr><th>State / region</th><th>Country</th><th>Readers</th></tr></thead>
        <tbody>
        @foreach ($byPlace as $p)
            <tr>
                <td><a href="{{ route('admin.readers.index', ['country' => $p->country, 'state' => $p->state]) }}">{{ $p->state ?: 'Unknown' }}</a></td>
                <td>{{ $p->country ?: 'Unknown' }}</td>
                <td><b>{{ $p->readers }}</b></td>
            </tr>
        @endforeach
        </tbody>
    </table>
</div>
@endif

<form class="card row" method="get">
    <div style="flex:2;min-width:200px"><input type="search" name="q" value="{{ $filters['q'] }}" placeholder="Name, e-mail, mobile or city"></div>
    <div style="flex:1;min-width:130px">
        <select name="login">
            <option value="">Any login</option>
            <option value="google" @selected($filters['login'] === 'google')>Google</option>
            @if ($stats['phone'])<option value="phone" @selected($filters['login'] === 'phone')>Mobile OTP (old)</option>@endif
            <option value="email" @selected($filters['login'] === 'email')>E-mail OTP</option>
        </select>
    </div>
    <div style="flex:1;min-width:130px">
        <select name="country">
            <option value="">All countries</option>
            @foreach ($countries as $c)<option value="{{ $c }}" @selected($filters['country'] === $c)>{{ $c }}</option>@endforeach
        </select>
    </div>
    <div style="flex:1;min-width:130px">
        <select name="state">
            <option value="">All states</option>
            @foreach ($states as $s)<option value="{{ $s }}" @selected($filters['state'] === $s)>{{ $s }}</option>@endforeach
        </select>
    </div>
    <div style="flex:1;min-width:130px">
        <select name="city">
            <option value="">All cities</option>
            @foreach ($cities as $c)<option value="{{ $c }}" @selected($filters['city'] === $c)>{{ $c }}</option>@endforeach
        </select>
    </div>
    <div style="flex:1;min-width:150px">
        <select name="source">
            <option value="">Any location</option>
            <option value="gps" @selected($filters['source'] === 'gps')>GPS (exact)</option>
            <option value="ip" @selected($filters['source'] === 'ip')>From connection (city)</option>
            <option value="none" @selected($filters['source'] === 'none')>Not known</option>
        </select>
    </div>
    <button type="submit">Filter</button>
    @if (array_filter($filters))<a class="btn" href="{{ route('admin.readers.index') }}">Clear</a>@endif
</form>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Reader</th><th>Login</th><th>Location</th><th>App</th><th>Last seen</th><th></th></tr></thead>
        <tbody>
        @forelse ($users as $u)
            <tr>
                <td>
                    <b>{{ $u->name ?: '—' }}</b>
                    @if ($u->email)<div class="muted">{{ $u->email }}</div>@endif
                    @if ($u->displayPhone())<div class="muted">{{ $u->displayPhone() }}</div>@endif
                </td>
                <td><span class="badge {{ $u->login_method === 'google' ? 'ready' : 'published' }}">{{ $u->loginLabel() }}</span></td>
                <td>
                    {{ $u->locationLabel() }}
                    <div class="muted" style="font-size:12px">
                        @if ($u->location_source === 'gps')
                            GPS{{ $u->location_accuracy_m ? ' ±'.$u->location_accuracy_m.' m' : '' }} · <a href="{{ $u->mapUrl() }}" target="_blank" rel="noopener">Map</a>
                        @elseif ($u->location_source === 'ip')
                            approx., from internet connection
                        @endif
                    </div>
                </td>
                <td>{{ ucfirst((string) $u->platform) ?: '—' }} {{ $u->app_version }}</td>
                <td>{{ $u->last_seen_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') ?? '—' }}
                    <div class="muted" style="font-size:12px">joined {{ $u->created_at?->timezone('Asia/Kolkata')->format('d M Y') }}</div></td>
                <td>
                    <form method="post" action="{{ route('admin.readers.destroy', $u) }}" onsubmit="return confirm('Delete this reader account and its data? This cannot be undone.')">
                        @csrf @method('DELETE')
                        <button type="submit" class="danger">Delete</button>
                    </form>
                </td>
            </tr>
        @empty
            <tr><td colspan="6" class="muted" style="padding:24px">No readers found.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

@if ($users->hasPages())
    <div class="pager">
        @foreach ($users->getUrlRange(max(1, $users->currentPage() - 5), min($users->lastPage(), $users->currentPage() + 5)) as $num => $url)
            @if ($num === $users->currentPage())<span class="current">{{ $num }}</span>@else<a href="{{ $url }}">{{ $num }}</a>@endif
        @endforeach
    </div>
@endif
@endsection
