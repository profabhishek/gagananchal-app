{{-- Shared by the period and topic forms: last date, open, notify --}}
<div class="grid mt">
    <div class="field"><label for="last_date">Last date for entries (optional)</label><input type="date" id="last_date" name="last_date" value="{{ old('last_date', $item->last_date?->toDateString()) }}"><div class="hint">{{ $hint }} The date is not shown in the app.</div></div>
</div>
<label class="check mt"><input type="checkbox" name="is_open" value="1" @checked($errors->any() ? old('is_open') : $item->is_open)> Open for entries in the app</label>
<label class="check mt"><input type="checkbox" name="notify" value="1" @checked($errors->any() ? old('notify') : ! $item->notified_at)> Send a notification to all readers now</label>
<div class="hint">{{ $item->notified_at ? 'A notification was already sent on '.$item->notified_at->timezone('Asia/Kolkata')->format('d M Y').'.' : 'Sent only if it is open for entries.' }}</div>
