@extends('admin.layout')
@section('title', 'All installs')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>All installs</h1>
        <p class="sub" style="margin:0">Every phone that opened the app (Android and iPhone, logged in or not).
            The place comes from the phone's internet connection, so it is the approximate city.
            {{ $located }} of {{ $total }} could be placed.</p>
    </div>
    <div class="spacer"></div>
    <a class="btn" href="{{ route('admin.readers.index') }}">Logged-in readers</a>
</div>

<form class="card row" method="get">
    <div style="flex:1;max-width:220px">
        <select name="platform" onchange="this.form.submit()">
            <option value="">Android and iPhone</option>
            <option value="android" @selected($platform === 'android')>Android only</option>
            <option value="ios" @selected($platform === 'ios')>iPhone only</option>
        </select>
    </div>
    <noscript><button type="submit">Filter</button></noscript>
</form>

<div class="card">
    <h2>Installs by place</h2>
    <table>
        <thead><tr><th>City</th><th>State / region</th><th>Country</th><th>Installs</th><th>Android</th><th>iPhone</th></tr></thead>
        <tbody>
        @forelse ($byPlace as $p)
            <tr><td>{{ $p->city ?: '—' }}</td><td>{{ $p->state ?: '—' }}</td><td>{{ $p->country ?: 'Unknown' }}</td><td><b>{{ $p->installs }}</b></td><td>{{ $p->android }}</td><td>{{ $p->ios }}</td></tr>
        @empty
            <tr><td colspan="6" class="muted">No installs yet.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Phone</th><th>Place (approx.)</th><th>Reader</th><th>Notifications</th><th>First seen</th><th>Last seen</th></tr></thead>
        <tbody>
        @foreach ($devices as $d)
            <tr>
                <td>{{ $d->platform === 'ios' ? 'iPhone' : 'Android' }} <span class="muted">{{ $d->app_version }}</span></td>
                <td>{{ $d->locationLabel() }}</td>
                <td>{{ $d->appUser ? ($d->appUser->name ?: ($d->appUser->email ?: $d->appUser->displayPhone())) : '—' }}</td>
                <td>@if ($d->push_token)On <form method="post" action="{{ route('admin.notifications.test', $d) }}" style="display:inline">@csrf<button type="submit" class="small">Send test</button></form>@else Off @endif</td>
                <td>{{ ($d->first_seen_at ?? $d->created_at)?->timezone('Asia/Kolkata')->format('d M Y') }}</td>
                <td>{{ $d->last_seen_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') ?? '—' }}</td>
            </tr>
        @endforeach
        </tbody>
    </table>
</div>

@if ($devices->hasPages())
    <div class="pager">
        @foreach ($devices->getUrlRange(max(1, $devices->currentPage() - 5), min($devices->lastPage(), $devices->currentPage() + 5)) as $num => $url)
            @if ($num === $devices->currentPage())<span class="current">{{ $num }}</span>@else<a href="{{ $url }}">{{ $num }}</a>@endif
        @endforeach
    </div>
@endif
@endsection
