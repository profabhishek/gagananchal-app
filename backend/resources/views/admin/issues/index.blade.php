@extends('admin.layout')
@section('title', ($filters['section'] ?? null) ? 'Smriti Ke Sandarbh Se' : 'Issues')
@php($smriti = $filters['section'] ?? null)

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>{{ $smriti ? 'स्मृति के संदर्भ से · Smriti Ke Sandarbh Se' : 'Issues' }}</h1>
        <p class="sub" style="margin:0">Only <b>Published</b> {{ $smriti ? 'entries' : 'issues' }} appear in the app.</p>
    </div>
    <div class="spacer"></div>
    @if ($smriti)<a class="btn primary" href="{{ route('admin.smriti.create', ['section' => $smriti]) }}">+ Add entries</a>
    @else<a class="btn primary" href="{{ route('admin.issues.create') }}">+ Add new issue</a>@endif
</div>

<div class="stats">
    <div class="stat"><b>{{ $counts['published'] ?? 0 }}</b>Published</div>
    <div class="stat"><b>{{ $counts['ready'] ?? 0 }}</b>Converted, not published</div>
    <div class="stat"><b>{{ $counts['draft'] ?? 0 }}</b>Waiting for PDF conversion</div>
</div>

@if ($smriti)
<div class="tabs">
    <a href="{{ route('admin.issues.index', ['section' => 'smriti']) }}" @class(['active' => $smriti === 'smriti'])>All</a>
    @foreach (\App\Models\Issue::SMRITI as $key => [$hi, $en])
        <a href="{{ route('admin.issues.index', ['section' => $key]) }}" @class(['active' => $smriti === $key])>{{ $en }}</a>
    @endforeach
</div>
@endif

<form class="card row" method="get">
    @if ($smriti)<input type="hidden" name="section" value="{{ $smriti }}">@endif
    <div style="flex:2;min-width:200px">
        <input type="search" name="q" value="{{ $filters['q'] ?? '' }}" placeholder="{{ $smriti ? 'Search titles and authors' : 'Search titles' }}">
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
        <tr><th></th><th>Title</th><th>{{ $smriti ? 'Category' : 'Vol / Issue' }}</th><th>{{ $smriti ? 'Author' : 'Period' }}</th><th>Pages</th><th>Likes</th><th>Comments</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
        @forelse ($issues as $issue)
            <tr>
                <td class="thumb">
                    @if ($issue->coverUrl())<img src="{{ $issue->coverUrl() }}" alt="">@else<div class="ph"></div>@endif
                </td>
                <td>
                    <a href="{{ route('admin.issues.edit', array_filter(['issue' => $issue, 'section' => $issue->section])) }}"><b>{{ $issue->title }}</b></a>
                    @if ($issue->is_special) <span class="badge ready">Special</span> @endif
                </td>
                @if ($smriti)
                    <td>{{ \App\Models\Issue::SMRITI[$issue->section][1] ?? '' }}</td>
                    <td>{{ $issue->author ?: $issue->author_hi ?: '—' }}<div class="muted">{{ implode(' · ', array_filter([$issue->countryName(), $issue->year])) }}</div></td>
                @else
                    <td>{{ $issue->volume ? 'Vol '.$issue->volume : '—' }}{{ $issue->issue_no ? ' · '.$issue->issue_no : '' }}</td>
                    <td>{{ $issue->period }} {{ $issue->year }}</td>
                @endif
                <td>{{ $issue->page_count ?: '—' }}</td>
                <td>{{ $issue->likes_count }}</td>
                <td>@if ($issue->comments_count)<a href="{{ route('admin.comments.index', ['issue' => $issue->id]) }}">{{ $issue->comments_count }}</a>@else 0 @endif</td>
                <td><span class="badge {{ $issue->status }}">{{ ['draft' => 'Waiting for PDF', 'ready' => 'Converted', 'published' => 'Published'][$issue->status] }}</span></td>
                <td><a class="btn" href="{{ route('admin.issues.edit', array_filter(['issue' => $issue, 'section' => $issue->section])) }}">Open</a></td>
            </tr>
        @empty
            <tr><td colspan="9" class="muted" style="padding:24px">@if ($smriti)No entries here yet.@else No issues yet. <a href="{{ route('admin.import') }}">Import the existing issues from the website</a> or add a new one.@endif</td></tr>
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
