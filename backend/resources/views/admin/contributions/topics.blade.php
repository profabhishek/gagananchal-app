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
@endsection
