@extends('admin.layout')
@section('title', $period->label())

@section('content')
<p><a href="{{ route('admin.periods.index') }}">← Periods and topics</a></p>
<h1>{{ $period->label() }}</h1>
<p class="sub">{{ $period->label('hi') }}</p>

<form class="card" method="post" action="{{ route('admin.periods.update', $period->key()) }}">
    @csrf @method('PUT')
    <h2>Topics</h2>
    <p class="muted" style="margin-top:0">Up to six. If you fill in only one language, the app shows it in both.
        @if ($copied)<b>These were copied from the last period; change them as needed.</b>@endif</p>
    @foreach (range(1, \App\Models\ContributionPeriod::MAX_TOPICS) as $no)
        <div class="grid" style="margin-bottom:10px">
            <div class="field"><label for="hi{{ $no }}">{{ $no }}. Hindi</label><input type="text" id="hi{{ $no }}" name="topics[{{ $no }}][hi]" maxlength="200" value="{{ old("topics.$no.hi", $topics[$no]['hi'] ?? '') }}"></div>
            <div class="field"><label for="en{{ $no }}">English</label><input type="text" id="en{{ $no }}" name="topics[{{ $no }}][en]" maxlength="200" value="{{ old("topics.$no.en", $topics[$no]['en'] ?? '') }}"></div>
        </div>
    @endforeach
    <div class="grid mt">
        <div class="field"><label for="last_date">Last date for entries (optional)</label><input type="date" id="last_date" name="last_date" value="{{ old('last_date', $period->last_date?->toDateString()) }}"><div class="hint">Without one, the form closes when the period is over.</div></div>
    </div>
    <label class="check mt"><input type="checkbox" name="is_open" value="1" @checked(old('is_open', $period->is_open))> Form is open in the app</label>
    <label class="check mt"><input type="checkbox" name="notify" value="1" @checked(old('notify', ! $period->notified_at && ! $period->is_open))> Send a notification to all readers now</label>
    <div class="hint">{{ $period->notified_at ? 'A notification was already sent on '.$period->notified_at->timezone('Asia/Kolkata')->format('d M Y').'.' : 'Sent only if the form is open.' }}</div>
    <button type="submit" class="primary mt">Save</button>
</form>
@endsection
