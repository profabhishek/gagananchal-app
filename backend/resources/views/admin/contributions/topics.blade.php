@extends('admin.layout')
@section('title', 'Entries by topic')

@section('content')
@include('admin.contributions.tabs')
<div class="row" style="margin-bottom:14px"><div class="spacer"></div><a class="btn primary" href="{{ route('admin.topics.create') }}">Add a topic</a></div>
<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Topic</th><th>Status</th><th>Last date</th><th>Entries</th><th>Notification</th><th></th></tr></thead>
        <tbody>
        @forelse ($topics as $t)
            <tr>
                <td><b>{{ $t->title_hi }}</b>@if ($t->title_en !== $t->title_hi)<div class="muted">{{ $t->title_en }}</div>@endif</td>
                <td><span class="badge {{ $t->acceptsEntries() ? 'published' : 'draft' }}">{{ $t->acceptsEntries() ? 'Open' : 'Closed' }}</span></td>
                <td>{{ $t->last_date?->format('d M Y') ?? '—' }}</td>
                <td>@if ($t->contributions_count)<a href="{{ route('admin.entries.index', ['for' => 't'.$t->id]) }}">{{ $t->contributions_count }}</a>@else 0 @endif</td>
                <td>{{ $t->notified_at ? 'Sent '.$t->notified_at->timezone('Asia/Kolkata')->format('d M Y') : '—' }}</td>
                <td><a class="btn" href="{{ route('admin.topics.edit', $t) }}">{{ $t->acceptsEntries() ? 'Edit or close' : 'Edit or open' }}</a></td>
            </tr>
        @empty
            <tr><td colspan="6" class="muted" style="padding:24px">No topics yet. Add the first one.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<form class="card" method="post" action="{{ route('admin.topics.list') }}">
    @csrf
    <h2>Add many topics at once</h2>
    <label for="list">One topic on each line</label>
    <textarea id="list" name="list" rows="8" required placeholder="हिंदी विषय | English topic">{{ old('list') }}</textarea>
    <div class="hint">Write the Hindi name, then <b>|</b> and the English name. English is optional. Numbers such as (iv) or 4. in front are removed, and topics already in the list are skipped.</div>
    <div class="row mt" style="align-items:flex-end">
        <div style="width:200px"><label for="list_last_date">Last date (optional)</label><input id="list_last_date" type="date" name="last_date" value="{{ old('last_date') }}"></div>
        <label class="check"><input type="checkbox" name="is_open" value="1" checked> Open for entries now</label>
        <div class="spacer"></div>
        <button class="primary" type="submit">Add these topics</button>
    </div>
</form>
@endsection
