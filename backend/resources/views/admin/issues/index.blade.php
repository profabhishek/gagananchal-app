@extends('admin.layout')
@section('title', 'Issues')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>Issues</h1>
        <p class="sub" style="margin:0">Only <b>Published</b> issues appear in the app.</p>
    </div>
    <div class="spacer"></div>
    <a class="btn primary" href="{{ route('admin.issues.create') }}">+ Add new issue</a>
</div>

<div class="stats">
    <div class="stat"><b>{{ $counts['published'] ?? 0 }}</b>Published</div>
    <div class="stat"><b>{{ $counts['ready'] ?? 0 }}</b>Converted, not published</div>
    <div class="stat"><b>{{ $counts['draft'] ?? 0 }}</b>Waiting for PDF conversion</div>
</div>

<form class="card row" method="get">
    <div style="flex:2;min-width:200px">
        <input type="search" name="q" value="{{ $filters['q'] ?? '' }}" placeholder="Search titles">
    </div>
    <div style="flex:1;min-width:140px">
        <select name="status">
            <option value="">All statuses</option>
            @foreach (['published' => 'Published', 'ready' => 'Converted', 'draft' => 'Waiting for PDF'] as $value => $label)
                <option value="{{ $value }}" @selected(($filters['status'] ?? '') === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div style="flex:1;min-width:120px">
        <select name="year">
            <option value="">All years</option>
            @foreach ($years as $y)
                <option value="{{ $y }}" @selected((int) ($filters['year'] ?? 0) === $y)>{{ $y }}</option>
            @endforeach
        </select>
    </div>
    <button type="submit">Filter</button>
</form>

<div class="card" style="padding:0;overflow:hidden">
    <table>
        <thead>
        <tr><th></th><th>Title</th><th>Vol / Issue</th><th>Period</th><th>Pages</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
        @forelse ($issues as $issue)
            <tr>
                <td class="thumb">
                    @if ($issue->coverUrl())<img src="{{ $issue->coverUrl() }}" alt="">@else<div class="ph"></div>@endif
                </td>
                <td>
                    <a href="{{ route('admin.issues.edit', $issue) }}"><b>{{ $issue->title }}</b></a>
                    @if ($issue->is_special) <span class="badge ready">Special</span> @endif
                </td>
                <td>{{ $issue->volume ? 'Vol '.$issue->volume : '—' }}{{ $issue->issue_no ? ' · '.$issue->issue_no : '' }}</td>
                <td>{{ $issue->period }} {{ $issue->year }}</td>
                <td>{{ $issue->page_count ?: '—' }}</td>
                <td><span class="badge {{ $issue->status }}">{{ ['draft' => 'Waiting for PDF', 'ready' => 'Converted', 'published' => 'Published'][$issue->status] }}</span></td>
                <td><a class="btn" href="{{ route('admin.issues.edit', $issue) }}">Open</a></td>
            </tr>
        @empty
            <tr><td colspan="7" class="muted" style="padding:24px">No issues yet. <a href="{{ route('admin.import') }}">Import the existing issues from the website</a> or add a new one.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

@if ($issues->hasPages())
    <div class="pager">
        @foreach ($issues->getUrlRange(1, $issues->lastPage()) as $num => $url)
            @if ($num === $issues->currentPage())<span class="current">{{ $num }}</span>@else<a href="{{ $url }}">{{ $num }}</a>@endif
        @endforeach
    </div>
@endif
@endsection
