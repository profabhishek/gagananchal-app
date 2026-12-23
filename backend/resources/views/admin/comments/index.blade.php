@extends('admin.layout')
@section('title', 'Comments')

@section('content')
<h1>Comments</h1>
<p class="sub">Comments appear in the app at once. A comment reported by {{ config('gagananchal.comments.hide_after_reports') }} readers is hidden until you decide.
    @if ($issue)<br>Showing: <b>{{ $issue->title }}</b> · <a href="{{ route('admin.comments.index') }}">all comments</a>@endif</p>

<div class="tabs">
    @foreach (['all' => 'All', 'reported' => 'Reported'.($reportedCount ? " ($reportedCount)" : ''), 'hidden' => 'Removed or hidden'] as $k => $label)
        <a href="{{ route('admin.comments.index', array_filter(['show' => $k === 'all' ? null : $k, 'issue' => $issue?->id])) }}" @class(['active' => $show === $k])>{{ $label }}</a>
    @endforeach
</div>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Comment</th><th>Reader</th><th>On</th><th>Status</th><th></th></tr></thead>
        <tbody>
        @forelse ($comments as $c)
            <tr>
                <td style="max-width:420px"><div class="comment-text">{{ $c->body }}</div><div class="muted" style="font-size:12px">{{ $c->created_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }}</div></td>
                <td>{{ $c->appUser->name }}<div class="muted">{{ $c->appUser->email ?: $c->appUser->displayPhone() }}</div><div class="muted">{{ $c->appUser->locationLabel() }}</div></td>
                <td><a href="{{ route('admin.comments.index', ['issue' => $c->issue_id]) }}">{{ $c->issue->title }}</a></td>
                <td>
                    <span class="badge {{ $c->status === 'visible' ? 'published' : 'bad' }}">{{ $c->status === 'visible' ? 'Visible' : ($c->hidden_reason === 'reports' ? 'Hidden after reports' : 'Removed') }}</span>
                    @if ($c->reports->isNotEmpty())<div class="muted">Reported {{ $c->reports->count() }}×: {{ $c->reports->pluck('reason')->unique()->implode(', ') }}</div>@endif
                </td>
                <td>
                    <div class="row">
                    @if ($c->status === 'visible')
                        <form method="post" action="{{ route('admin.comments.hide', $c) }}">@csrf<button class="danger small">Remove</button></form>
                    @endif
                    @if ($c->status === 'hidden' || ($c->reports->isNotEmpty() && ! $c->is_reviewed))
                        <form method="post" action="{{ route('admin.comments.keep', $c) }}">@csrf<button class="small">{{ $c->status === 'hidden' ? 'Show again' : 'Keep' }}</button></form>
                    @endif
                        <form method="post" action="{{ route('admin.comments.reader', $c->appUser) }}" onsubmit="return confirm('{{ $c->appUser->comments_blocked_at ? 'Let this reader comment again?' : 'Stop this reader from commenting and remove all their comments?' }}')">@csrf<button class="small">{{ $c->appUser->comments_blocked_at ? 'Unblock reader' : 'Block reader' }}</button></form>
                    </div>
                </td>
            </tr>
        @empty
            <tr><td colspan="5" class="muted" style="padding:24px">No comments here.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
@include('pager', ['items' => $comments])

<form class="card mt" method="post" action="{{ route('admin.comments.words') }}">
    @csrf @method('PUT')
    <h2>Words that are not allowed</h2>
    <p class="muted" style="margin-top:0">One per line, Hindi or English. A comment with any of these words is refused.</p>
    <details><summary>Show and edit the list</summary><textarea name="words" rows="12" class="mt" maxlength="20000">{{ $words }}</textarea><button type="submit" class="primary mt">Save list</button></details>
</form>
@endsection
