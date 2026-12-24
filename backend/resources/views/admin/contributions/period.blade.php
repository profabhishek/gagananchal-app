@extends('admin.layout')
@section('title', $period->label())

@section('content')
<p><a href="{{ route('admin.periods.index') }}">← Entries by issue</a></p>
<h1>{{ $period->label() }}</h1>
<p class="sub">{{ $period->label('hi') }}</p>

<form class="card" method="post" action="{{ route('admin.periods.update', $period->key()) }}">
    @csrf @method('PUT')
    @include('admin.contributions.opening', ['item' => $period, 'hint' => 'Without one, entries close when these two months are over.'])
    <button type="submit" class="primary mt">Save</button>
</form>
@endsection
