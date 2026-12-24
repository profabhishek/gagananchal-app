<p><a href="{{ route('admin.entries.index') }}">← Entries</a></p>
<h1>Invite entries</h1>
<p class="sub">Readers can send an article or poem <b>for an issue</b> (chosen by months) or <b>on a topic</b> (no months).</p>
<div class="subtabs">
    <a href="{{ route('admin.periods.index') }}" @class(['active' => request()->routeIs('admin.periods.*')])>By issue (months)</a>
    <a href="{{ route('admin.topics.index') }}" @class(['active' => request()->routeIs('admin.topics.*')])>By topic</a>
</div>
@unless ($enabled)<div class="errors">“Send an article or poem” is switched off, so readers see none of these. <a href="{{ route('admin.entries.index') }}">Switch it on</a></div>@endunless
