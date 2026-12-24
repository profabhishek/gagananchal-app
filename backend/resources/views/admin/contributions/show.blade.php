@extends('admin.layout')
@section('title', $entry->reg_no)

@section('content')
<p><a href="{{ route('admin.entries.index') }}">← All entries</a></p>
<h1>{{ $entry->reg_no }}</h1>
<p class="sub">{{ $entry->sectionLabel() }} · {{ ucfirst($entry->kind) }}@if ($entry->topic_hi) · {{ $entry->topic_hi }}@if ($entry->topic_en !== $entry->topic_hi) ({{ $entry->topic_en }})@endif @endif</p>

<div class="card">
    <table>
        <tr><th style="width:160px">Name</th><td>{{ $entry->name }}</td></tr>
        <tr><th>E-mail</th><td><a href="mailto:{{ $entry->email }}">{{ $entry->email }}</a></td></tr>
        <tr><th>Mobile</th><td>{{ $entry->displayPhone() }} <span class="muted">({{ config('countries')[$entry->phone_country][0] ?? $entry->phone_country }})</span></td></tr>
        <tr><th>Location</th><td>{{ $entry->locationLabel() }}@if ($entry->appUser?->mapUrl()) · <a href="{{ $entry->appUser->mapUrl() }}" target="_blank" rel="noopener">Map</a>@endif</td></tr>
        <tr><th>Sent on</th><td>{{ $entry->created_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }}</td></tr>
        <tr><th>File</th><td>@if ($entry->file_path)<a class="btn" href="{{ route('admin.entries.file', $entry) }}">Download</a> <span class="muted">{{ $entry->file_name }} · {{ number_format($entry->file_size / 1024) }} KB</span>@else — @endif</td></tr>
    </table>
</div>

@if ($entry->body)
<div class="card"><h2>Text</h2><div class="entry-text">{{ $entry->body }}</div></div>
@endif

<form class="card" method="post" action="{{ route('admin.entries.update', $entry) }}">
    @csrf @method('PUT')
    <h2>Decision</h2>
    <div class="grid">
        <div class="field"><label for="status">Status</label>
            <select id="status" name="status">@foreach (\App\Models\Contribution::STATUSES as $k => $label)<option value="{{ $k }}" @selected(old('status', $entry->status) === $k)>{{ $label }}</option>@endforeach</select>
        </div>
    </div>
    <div class="field mt"><label for="admin_note">Note (only for the office)</label><textarea id="admin_note" name="admin_note" rows="3" maxlength="5000">{{ old('admin_note', $entry->admin_note) }}</textarea></div>
    <button type="submit" class="primary mt">Save</button>
</form>

<form method="post" action="{{ route('admin.entries.destroy', $entry) }}" onsubmit="return confirm('Delete this entry and its file? This cannot be undone.')">
    @csrf @method('DELETE')
    <button type="submit" class="danger">Delete entry</button>
</form>
@endsection
