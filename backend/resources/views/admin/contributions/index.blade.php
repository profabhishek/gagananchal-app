@extends('admin.layout')
@section('title', 'Entries')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>Entries</h1>
        <p class="sub" style="margin:0">Articles and poems sent from the app.
            @if ($open)Open now: <b>{{ implode(', ', array_map(fn ($p) => $p->label(), $open)) }}</b>.@else<b>The form is closed.</b> Open a period to invite entries.@endif</p>
    </div>
    <div class="spacer"></div>
    <a class="btn" href="{{ route('admin.entries.export', request()->query()) }}">Download CSV</a>
    <a class="btn primary" href="{{ route('admin.periods.index') }}">Periods and topics</a>
</div>

<form class="card row" method="get">
    <div style="flex:2;min-width:200px"><input type="search" name="q" value="{{ $filters['q'] }}" placeholder="Name, e-mail, mobile, city or Registration ID"></div>
    <div style="flex:1;min-width:150px"><select name="period"><option value="">All periods</option>
        @foreach ($periods as $p)<option value="{{ $p->id }}" @selected($filters['period'] === (string) $p->id)>{{ $p->label() }}</option>@endforeach</select></div>
    <div style="flex:1;min-width:110px"><select name="kind"><option value="">Any type</option>
        <option value="article" @selected($filters['kind'] === 'article')>Article</option><option value="poem" @selected($filters['kind'] === 'poem')>Poem</option></select></div>
    <div style="flex:1;min-width:130px"><select name="status"><option value="">Any status</option>
        @foreach (\App\Models\Contribution::STATUSES as $k => $label)<option value="{{ $k }}" @selected($filters['status'] === $k)>{{ $label }}</option>@endforeach</select></div>
    <div style="flex:1;min-width:130px"><select name="country"><option value="">All countries</option>
        @foreach ($countries as $c)<option value="{{ $c }}" @selected($filters['country'] === $c)>{{ $c }}</option>@endforeach</select></div>
    <button type="submit">Filter</button>
    @if (array_filter($filters))<a class="btn" href="{{ route('admin.entries.index') }}">Clear</a>@endif
</form>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Registration ID</th><th>Sender</th><th>Topic</th><th>Location</th><th>Sent</th><th>Status</th><th></th></tr></thead>
        <tbody>
        @forelse ($entries as $e)
            <tr>
                <td><a href="{{ route('admin.entries.show', $e) }}"><b>{{ $e->reg_no }}</b></a><div class="muted">{{ $e->period->label() }}</div></td>
                <td>{{ $e->name }}<div class="muted">{{ $e->email }}</div><div class="muted">{{ $e->displayPhone() }}</div></td>
                <td>{{ $e->topic_hi }}<div class="muted">{{ ucfirst($e->kind) }}{{ $e->file_path ? ' · with file' : '' }}</div></td>
                <td>{{ $e->locationLabel() }}</td>
                <td>{{ $e->created_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }}</td>
                <td><span class="badge {{ ['new' => 'draft', 'shortlisted' => 'ready', 'accepted' => 'published'][$e->status] ?? 'bad' }}">{{ \App\Models\Contribution::STATUSES[$e->status] ?? $e->status }}</span></td>
                <td><a class="btn" href="{{ route('admin.entries.show', $e) }}">Open</a></td>
            </tr>
        @empty
            <tr><td colspan="7" class="muted" style="padding:24px">No entries found.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
@include('pager', ['items' => $entries])
@endsection
