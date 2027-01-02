@extends('admin.layout')
@section('title', $item->ref_no)

@section('content')
<p><a href="{{ route('admin.feedback.index') }}">← All feedback</a></p>
<h1>{{ $item->ref_no }}</h1>
<p class="sub">{{ $item->issue_hi }}@if ($item->issue_en !== $item->issue_hi) ({{ $item->issue_en }})@endif</p>

<div class="card">
    <table>
        <tr><th style="width:160px">Name</th><td>{{ $item->name }}</td></tr>
        <tr><th>E-mail</th><td><a href="mailto:{{ $item->email }}">{{ $item->email }}</a></td></tr>
        <tr><th>Mobile</th><td>{{ $item->displayPhone() ?: 'Not given' }} <span class="muted">({{ config('countries')[$item->phone_country][0] ?? $item->phone_country }})</span></td></tr>
        <tr><th>Location</th><td>{{ $item->locationLabel() }}</td></tr>
        <tr><th>Sent on</th><td>{{ $item->created_at?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }}</td></tr>
    </table>
</div>

<div class="card"><h2>Feedback and suggestions</h2><div class="entry-text">{{ $item->message }}</div></div>

<form method="post" action="{{ route('admin.feedback.destroy', $item) }}" onsubmit="return confirm('Delete this feedback? This cannot be undone.')">
    @csrf @method('DELETE')
    <button type="submit" class="danger">Delete feedback</button>
</form>
@endsection
