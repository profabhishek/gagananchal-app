@extends('admin.layout')
@section('title', $item->exists ? 'Edit institution' : 'Add institution')

@section('content')
<h1>{{ $item->exists ? 'Edit institution' : 'Add institution' }}</h1>
<p class="sub"><a href="{{ route('admin.institutions.index') }}">← All institutions</a></p>

<form class="card" method="post" action="{{ $item->exists ? route('admin.institutions.update', $item) : route('admin.institutions.store') }}">
    @csrf
    @if ($item->exists) @method('PUT') @endif
    <div class="grid">
        <div class="field"><label for="name">Name (English) *</label><input type="text" id="name" name="name" maxlength="255" required value="{{ old('name', $item->name) }}"></div>
        <div class="field"><label for="name_hi">Name (Hindi)</label><input type="text" id="name_hi" name="name_hi" maxlength="255" value="{{ old('name_hi', $item->name_hi) }}"></div>
        <div class="field"><label for="category">Category</label><input type="text" id="category" name="category" maxlength="100" placeholder="e.g. University, Sansthan, Cultural Centre" value="{{ old('category', $item->category) }}"></div>
        <div class="field"><label for="sort_order">Order in the list</label><input type="number" id="sort_order" name="sort_order" min="0" max="999999" value="{{ old('sort_order', $item->sort_order) }}"><div class="hint">Smaller numbers come first.</div></div>
        <div class="field"><label for="city">City</label><input type="text" id="city" name="city" maxlength="100" value="{{ old('city', $item->city) }}"></div>
        <div class="field"><label for="state">State / region</label><input type="text" id="state" name="state" maxlength="100" value="{{ old('state', $item->state) }}"></div>
        <div class="field"><label for="country">Country</label><input type="text" id="country" name="country" maxlength="100" value="{{ old('country', $item->country) }}"></div>
        <div class="field"><label for="website">Website</label><input type="text" id="website" name="website" maxlength="500" placeholder="https://…" value="{{ old('website', $item->website) }}"></div>
        <div class="field"><label for="email">E-mail</label><input type="email" id="email" name="email" maxlength="255" value="{{ old('email', $item->email) }}"></div>
        <div class="field"><label for="phone">Phone</label><input type="text" id="phone" name="phone" maxlength="50" value="{{ old('phone', $item->phone) }}"></div>
    </div>
    <div class="field mt"><label for="address">Address</label><textarea id="address" name="address" rows="2" maxlength="1000" style="width:100%">{{ old('address', $item->address) }}</textarea></div>
    <div class="field mt"><label for="description">About (shown in the app)</label><textarea id="description" name="description" rows="4" maxlength="3000" style="width:100%">{{ old('description', $item->description) }}</textarea></div>
    <label class="check mt"><input type="checkbox" name="is_active" value="1" @checked(old('is_active', $item->is_active))> Show in the app</label>
    <div class="row mt">
        <button type="submit" class="primary">Save</button>
        <a class="btn" href="{{ route('admin.institutions.index') }}">Cancel</a>
    </div>
</form>

@if ($item->exists)
<form method="post" action="{{ route('admin.institutions.destroy', $item) }}" onsubmit="return confirm('Delete this institution?')">
    @csrf @method('DELETE')
    <button type="submit" class="danger">Delete institution</button>
</form>
@endif
@endsection
