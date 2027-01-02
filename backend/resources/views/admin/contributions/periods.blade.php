@extends('admin.layout')
@section('title', 'Entries by issue')

@section('content')
@include('admin.contributions.tabs')
<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Issue</th><th>Topic</th><th>Status</th><th>Last date</th><th>Entries</th><th>Notification</th><th></th></tr></thead>
        <tbody>
        @foreach ($periods as $p)
            <tr>
                <td><b>{{ $p->label() }}</b><div class="muted">{{ $p->label('hi') }}</div></td>
                <td>@if ($p->topic_hi){{ $p->topic_hi }}@if ($p->topic_en !== $p->topic_hi)<div class="muted">{{ $p->topic_en }}</div>@endif @else<span class="muted">Any subject</span>@endif</td>
                <td><span class="badge {{ ['open' => 'published', 'past' => 'bad'][$p->state()] ?? 'draft' }}">{{ ['open' => 'Open', 'past' => 'Over'][$p->state()] ?? 'Closed' }}</span></td>
                <td>{{ $p->last_date?->format('d M Y') ?? '—' }}</td>
                <td>@if ($n = $counts[$p->id] ?? 0)<a href="{{ route('admin.entries.index', ['for' => 'p'.$p->id]) }}">{{ $n }}</a>@else 0 @endif</td>
                <td>{{ $p->notified_at ? 'Sent '.$p->notified_at->timezone('Asia/Kolkata')->format('d M Y') : '—' }}</td>
                <td>@unless ($p->isPast())<a class="btn {{ $p->state() === 'open' ? '' : 'primary' }}" href="{{ route('admin.periods.edit', $p->key()) }}">{{ $p->state() === 'open' ? 'Edit or close' : 'Open' }}</a>@endunless</td>
            </tr>
        @endforeach
        </tbody>
    </table>
</div>
<p class="muted">Months that are over close by themselves.</p>
@endsection
