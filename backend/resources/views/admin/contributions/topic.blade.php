@extends('admin.layout')
@section('title', $topic->exists ? $topic->title_hi : 'New topic')

@section('content')
<p><a href="{{ route('admin.topics.index') }}">← Entries by topic</a></p>
<h1>{{ $topic->exists ? 'Edit topic' : 'New topic' }}</h1>
<p class="sub">If you fill in only one language, the app shows it in both.</p>

<form class="card" method="post" action="{{ $topic->exists ? route('admin.topics.update', $topic) : route('admin.topics.store') }}">
    @csrf @if ($topic->exists) @method('PUT') @endif
    <div class="grid">
        <div class="field"><label for="title_hi">Topic in Hindi</label><input type="text" id="title_hi" name="title_hi" maxlength="200" value="{{ old('title_hi', $topic->title_hi) }}"></div>
        <div class="field"><label for="title_en">Topic in English</label><input type="text" id="title_en" name="title_en" maxlength="200" value="{{ old('title_en', $topic->title_en) }}"></div>
    </div>
    @include('admin.contributions.opening', ['item' => $topic, 'hint' => 'Without one, the topic stays open until you close it.'])
    <button type="submit" class="primary mt">Save</button>
</form>

@if ($topic->exists)
<form method="post" action="{{ route('admin.topics.destroy', $topic) }}" onsubmit="return confirm('Delete this topic? Entries already sent on it are kept.')">
    @csrf @method('DELETE')
    <button type="submit" class="danger">Delete topic</button>
</form>
@endif
@endsection
