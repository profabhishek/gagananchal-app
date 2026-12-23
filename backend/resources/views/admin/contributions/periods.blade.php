@extends('admin.layout')
@section('title', 'Periods and topics')

@section('content')
<p><a href="{{ route('admin.entries.index') }}">← Entries</a></p>
<h1>Periods and topics</h1>
<p class="sub">Open a two-month period to invite articles and poems for it. Periods that are over close by themselves.</p>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Period</th><th>Status</th><th>Topics</th><th>Last date</th><th>Entries</th><th>Notification</th><th></th></tr></thead>
        <tbody>
        @foreach ($periods as $p)
            <tr>
                <td><b>{{ $p->label() }}</b><div class="muted">{{ $p->label('hi') }}</div></td>
                <td><span class="badge {{ ['open' => 'published', 'past' => 'bad'][$p->state()] ?? 'draft' }}">{{ ['open' => 'Open', 'past' => 'Over'][$p->state()] ?? 'Closed' }}</span></td>
                <td>{{ count($p->topicList()) ?: '—' }}</td>
                <td>{{ $p->last_date?->format('d M Y') ?? '—' }}</td>
                <td>@if ($n = $counts[$p->id] ?? 0)<a href="{{ route('admin.entries.index', ['period' => $p->id]) }}">{{ $n }}</a>@else 0 @endif</td>
                <td>{{ $p->notified_at ? 'Sent '.$p->notified_at->timezone('Asia/Kolkata')->format('d M Y') : '—' }}</td>
                <td>@unless ($p->isPast())<a class="btn {{ $p->state() === 'open' ? '' : 'primary' }}" href="{{ route('admin.periods.edit', $p->key()) }}">{{ $p->state() === 'open' ? 'Edit or close' : 'Set up and open' }}</a>@endunless</td>
            </tr>
        @endforeach
        </tbody>
    </table>
</div>
@endsection
