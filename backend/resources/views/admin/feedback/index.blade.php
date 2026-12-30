@extends('admin.layout')
@section('title', 'Feedback')

@section('content')
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>Feedback and suggestions</h1>
        <p class="sub" style="margin:0">Sent from the app's Profile tab. {{ $unread }} not read yet.
            @if ($open->isNotEmpty())Readers can now write about: <b>{{ $open->implode(', ') }}</b> (always the last {{ \App\Models\Feedback::ISSUES }} published issues).@else<b>No issue is published yet.</b>@endif</p>
    </div>
    <div class="spacer"></div>
    <a class="btn" href="{{ route('admin.feedback.export', request()->query()) }}">Download CSV</a>
</div>

<form class="card row" method="get">
    <div style="flex:2;min-width:200px"><input type="search" name="q" value="{{ $filters['q'] }}" placeholder="Name, e-mail, mobile, city, reference or words"></div>
    <div style="flex:1;min-width:190px"><select name="issue"><option value="">All issues</option>
        @foreach ($issues as $i)<option value="{{ $i }}" @selected($filters['issue'] === $i)>{{ $i }}</option>@endforeach</select></div>
    <div style="flex:1;min-width:130px"><select name="unread"><option value="">Read and unread</option><option value="1" @selected($filters['unread'] === '1')>Not read yet</option></select></div>
    <button type="submit">Filter</button>
    @if (array_filter($filters))<a class="btn" href="{{ route('admin.feedback.index') }}">Clear</a>@endif
</form>

<div class="card" style="padding:0;overflow:auto">
    <table>
        <thead><tr><th>Reference</th><th>Reader</th><th>Issue</th><th>Feedback</th><th>Sent</th><th></th></tr></thead>
        <tbody>
        @forelse ($items as $f)
            <tr>
                <td><a href="{{ route('admin.feedback.show', $f) }}"><b>{{ $f->ref_no }}</b></a>@unless ($f->read_at)<div><span class="badge ready">New</span></div>@endunless</td>
                <td>{{ $f->name }}<div class="muted">{{ $f->email }}</div><div class="muted">{{ $f->displayPhone() }}</div></td>
                <td>{{ $f->issue_hi }}</td>
                <td style="max-width:380px">{{ \Illuminate\Support\Str::limit($f->message, 160) }}</td>
                <td>{{ $f->created_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }}</td>
                <td><a class="btn" href="{{ route('admin.feedback.show', $f) }}">Open</a></td>
            </tr>
        @empty
            <tr><td colspan="6" class="muted" style="padding:24px">No feedback found.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
@include('pager', ['items' => $items])
@endsection
