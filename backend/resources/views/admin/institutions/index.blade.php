@extends('admin.layout')
@section('title', 'Institutions')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>Hindi institutions</h1>
        <p class="sub" style="margin:0">Shown in the app's <b>Institutions</b> tab. {{ $active }} of {{ $total }} are shown (active).</p>
    </div>
    <div class="spacer"></div>
    <a class="btn primary" href="{{ route('admin.institutions.create') }}">+ Add institution</a>
</div>

<form class="card row" method="get">
    <div style="flex:2;min-width:200px"><input type="search" name="q" value="{{ $q }}" placeholder="Search name, city or country"></div>
    <button type="submit">Search</button>
</form>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Order</th><th>Name</th><th>Category</th><th>Place</th><th>Contact</th><th>Shown</th><th></th></tr></thead>
        <tbody>
        @forelse ($items as $it)
            <tr>
                <td>{{ $it->sort_order }}</td>
                <td><a href="{{ route('admin.institutions.edit', $it) }}"><b>{{ $it->name }}</b></a>@if ($it->name_hi)<div class="muted">{{ $it->name_hi }}</div>@endif</td>
                <td>{{ $it->category ?: '—' }}</td>
                <td>{{ implode(', ', array_filter([$it->city, $it->state, $it->country])) ?: '—' }}</td>
                <td class="muted" style="font-size:12.5px">{{ $it->website }}@if ($it->email)<br>{{ $it->email }}@endif @if ($it->phone)<br>{{ $it->phone }}@endif</td>
                <td>@if ($it->is_active)<span class="badge published">Yes</span>@else<span class="badge draft">Hidden</span>@endif</td>
                <td><a class="btn" href="{{ route('admin.institutions.edit', $it) }}">Edit</a></td>
            </tr>
        @empty
            <tr><td colspan="7" class="muted" style="padding:24px">No institutions yet. Add them one by one, or import a CSV file below.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

@if ($items->hasPages())
    <div class="pager">
        @foreach ($items->getUrlRange(1, $items->lastPage()) as $num => $url)
            @if ($num === $items->currentPage())<span class="current">{{ $num }}</span>@else<a href="{{ $url }}">{{ $num }}</a>@endif
        @endforeach
    </div>
@endif

<form class="card" method="post" action="{{ route('admin.institutions.import') }}" enctype="multipart/form-data">
    @csrf
    <h2>Import many at once (CSV)</h2>
    <p class="hint">In Excel use <b>File → Save As → CSV UTF-8</b>. The first row must have these headings (any order; only <b>name</b> is required):<br>
        <code>{{ implode(', ', $columns) }}</code><br>
        If any row has a mistake, nothing is imported and the rows to fix are listed.</p>
    <div class="row mt">
        <input type="file" name="file" accept=".csv,text/csv" required>
        <button type="submit" class="primary">Import</button>
    </div>
</form>
@endsection
