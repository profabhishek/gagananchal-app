@extends('admin.layout')
@section('title', 'Notifications')

@section('content')
<h1>Notifications</h1>
<p class="sub">Notifications are sent when you publish an issue or open a period for entries. Use the test to check that they reach a phone.</p>

<div class="stats">
    <div class="stat"><b>{{ $enabled ? 'On' : 'Off' }}</b>Sending from this server</div>
    <div class="stat"><b>{{ $android }}</b>Android phones</div>
    <div class="stat"><b>{{ $ios }}</b>iPhones</div>
</div>
@unless ($enabled)
    <div class="errors">Sending is switched off. Set <code>GAGAN_PUSH_ENABLED=true</code> in <code>.env</code> and run <code>php artisan config:cache</code>.</div>
@endunless
@if ($android === 0)
    <div class="card">No Android phone has registered yet. The app needs a Firebase project (<code>google-services.json</code> in the build and the FCM V1 key on expo.dev) before Android phones can receive notifications.</div>
@endif

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Phone</th><th>Reader</th><th>Place</th><th>Last seen</th><th></th></tr></thead>
        <tbody>
        @forelse ($devices as $d)
            <tr>
                <td>{{ $d->platform === 'ios' ? 'iPhone' : 'Android' }} <span class="muted">{{ $d->app_version }}</span></td>
                <td>{{ $d->appUser ? ($d->appUser->name ?: ($d->appUser->email ?: $d->appUser->displayPhone())) : '—' }}</td>
                <td>{{ $d->locationLabel() }}</td>
                <td>{{ $d->last_seen_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') ?? '—' }}</td>
                <td><form method="post" action="{{ route('admin.notifications.test', $d) }}">@csrf<button type="submit">Send test</button></form></td>
            </tr>
        @empty
            <tr><td colspan="5" class="muted" style="padding:24px">No phone has notifications on yet.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
@endsection
