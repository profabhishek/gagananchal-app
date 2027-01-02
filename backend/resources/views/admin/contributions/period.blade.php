@extends('admin.layout')
@section('title', $period->label())

@section('content')
<p><a href="{{ route('admin.periods.index') }}">← Entries by issue</a></p>
<h1>{{ $period->label() }}</h1>
<p class="sub">{{ $period->label('hi') }}</p>

<form class="card" method="post" action="{{ route('admin.periods.update', $period->key()) }}">
    @csrf @method('PUT')
    <h2>Topic of this issue</h2>
    <div class="grid">
        <div class="field"><label for="topic_hi">Topic in Hindi</label><input type="text" id="topic_hi" name="topic_hi" maxlength="200" value="{{ old('topic_hi', $period->topic_hi) }}"></div>
        <div class="field"><label for="topic_en">Topic in English</label><input type="text" id="topic_en" name="topic_en" maxlength="200" value="{{ old('topic_en', $period->topic_en) }}"></div>
    </div>
    <div class="hint">Readers see this topic and cannot change it: everything sent for this issue comes under it. Leave both empty for any subject. Entries already sent keep the topic they were sent with.</div>
    @include('admin.contributions.opening', ['item' => $period, 'hint' => 'Without one, entries close when these two months are over.'])
    <button type="submit" class="primary mt">Save</button>
</form>
@endsection
