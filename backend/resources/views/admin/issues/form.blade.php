@extends('admin.layout')
@section('title', $issue->exists ? $issue->title : 'Add issue')

@section('content')
<p><a href="{{ route('admin.issues.index', $issue->isSmriti() ? ['section' => 'smriti'] : []) }}">← {{ $issue->isSmriti() ? 'Smriti Ke Sandarbh Se' : 'All issues' }}</a></p>
<div class="row" style="margin-bottom:16px">
    <div>
        <h1>{{ $issue->exists ? $issue->title : 'Add a new issue' }}</h1>
        @if ($issue->exists)
            <span class="badge {{ $issue->status }}">{{ ['draft' => 'Waiting for PDF', 'ready' => 'Converted, not published', 'published' => 'Published'][$issue->status] }}</span>
            <span class="muted">{{ $issue->page_count ? $issue->page_count.' pages' : '' }}</span>
        @else
            <p class="sub">Step 1: fill in the details and save. Step 2: choose the PDF. Step 3: publish.</p>
        @endif
    </div>
</div>

<form class="card" method="post" action="{{ $issue->exists ? route('admin.issues.update', $issue) : route('admin.issues.store') }}">
    @csrf
    @if ($issue->exists) @method('PUT') @endif
    <h2>1. Details</h2>
    <div class="grid">
        @if ($issue->exists)
        <div class="field">
            <label for="section">Where it appears</label>
            <select id="section" name="section">
                <option value="">Gagananchal issues</option>
                <optgroup label="Smriti Ke Sandarbh Se">
                    @foreach (\App\Models\Issue::SMRITI as $key => [$hi, $en])
                        <option value="{{ $key }}" @selected(old('section', $issue->section) === $key)>{{ $en }} · {{ $hi }}</option>
                    @endforeach
                </optgroup>
            </select>
        </div>
        @endif
        @if ($issue->isSmriti())
        <div class="field">
            <label for="country">Country</label>
            <select id="country" name="country">
                <option value="">—</option>
                @foreach (config('countries') as $iso => $c)<option value="{{ $iso }}" @selected(old('country', $issue->country) === $iso)>{{ $c[0] }} · {{ config("countries_hi.$iso") }}</option>@endforeach
            </select>
        </div>
        <div class="field">
            <label for="author">Author (English)</label>
            <input id="author" type="text" name="author" maxlength="150" value="{{ old('author', $issue->author) }}">
        </div>
        <div class="field">
            <label for="author_hi">Author (Hindi)</label>
            <input id="author_hi" type="text" name="author_hi" maxlength="150" value="{{ old('author_hi', $issue->author_hi) }}">
        </div>
        @endif
        <div class="field" style="grid-column:1/-1">
            <label for="title">Title (English)</label>
            <input id="title" type="text" name="title" value="{{ old('title', $issue->title) }}" @required(! $issue->isSmriti()) @unless ($issue->isSmriti()) placeholder="Gagananchal Vol-49 Issue 4 (July-August) 2026" @endunless>
            @if ($issue->isSmriti())<div class="hint">Leave both titles empty to use the country's name.</div>@endif
        </div>
        <div class="field" style="grid-column:1/-1">
            <label for="title_hi">Title in Hindi (optional)</label>
            <input id="title_hi" type="text" name="title_hi" value="{{ old('title_hi', $issue->title_hi) }}" @unless ($issue->isSmriti()) placeholder="गगनांचल खंड 49, अंक 4 (जुलाई–अगस्त 2026)" @endunless>
            <div class="hint">Shown in the app when its language is Hindi.@unless ($issue->isSmriti()) Leave empty to build it from the fields below.@endunless</div>
        </div>
        <div class="field">
            <label for="year">Year</label>
            <input id="year" type="number" name="year" value="{{ old('year', $issue->year) }}" min="1950" max="2100">
        </div>
        @if ($issue->isSmriti())
        <div class="field">
            <label for="source_title">Name of the special issue (optional)</label>
            <input id="source_title" type="text" name="source_title" maxlength="150" value="{{ old('source_title', $issue->source_title) }}" placeholder="विदेश में हिंदी">
        </div>
        @else
        <div class="field">
            <label for="volume">Volume</label>
            <input id="volume" type="number" name="volume" value="{{ old('volume', $issue->volume) }}" min="1">
        </div>
        <div class="field">
            <label for="issue_no">Issue number</label>
            <input id="issue_no" type="text" name="issue_no" value="{{ old('issue_no', $issue->issue_no) }}" placeholder="2-3">
        </div>
        <div class="field">
            <label for="period">Months</label>
            <input id="period" type="text" name="period" value="{{ old('period', $issue->period) }}" placeholder="March-June">
            <div class="hint">English month names, e.g. March-June</div>
        </div>
        <div class="field">
            <label for="released_on">Release date</label>
            <input id="released_on" type="date" name="released_on" value="{{ old('released_on', $issue->released_on?->toDateString()) }}">
        </div>
        @endif
        <div class="field">
            <label for="sort_order">Order key (optional)</label>
            <input id="sort_order" type="number" name="sort_order" value="{{ old('sort_order', $issue->sort_order ?: '') }}" min="0">
            <div class="hint">Leave empty: newest issues come first automatically.</div>
        </div>
    </div>
    <label class="check mt"><input type="checkbox" name="is_special" value="1" @checked(old('is_special', $issue->is_special))> Special issue (विशेषांक)</label>
    <div class="mt"><button class="primary" type="submit">{{ $issue->exists ? 'Save details' : 'Save and continue' }}</button></div>
</form>

@if ($issue->exists)
    <div class="card" id="converter"
         data-pages="{{ route('admin.pages.index', $issue) }}"
         data-store="{{ route('admin.pages.store', $issue) }}"
         data-finalize="{{ route('admin.pages.finalize', $issue) }}"
         data-reset="{{ route('admin.pages.reset', $issue) }}"
         data-proxy="{{ route('admin.proxy') }}"
         data-source="{{ $issue->source_url }}"
         data-image-width="{{ config('gagananchal.image_width') }}"
         data-thumb-width="{{ config('gagananchal.thumb_width') }}">
        <h2>2. Pages</h2>
        <div class="row" style="align-items:flex-start">
            @if ($issue->coverUrl())
                <img class="cover-preview" src="{{ $issue->coverUrl() }}" alt="Cover">
            @endif
            <div style="flex:1;min-width:260px">
                <p class="muted" style="margin-top:0">
                    The PDF is converted into page images here in your browser (about 1–2 minutes for 200 pages).
                    Keep this tab open until it finishes. Readers never wait for this.
                </p>
                <div class="row">
                    <input type="file" id="pdf-file" accept="application/pdf" style="max-width:320px">
                    <button class="primary" type="button" id="convert-file">Convert chosen PDF</button>
                    @if ($issue->source_url)
                        <button class="gold" type="button" id="convert-source">Convert website PDF</button>
                    @endif
                </div>
                <div class="row mt">
                    <label for="from" style="margin:0">Only pages</label>
                    <input id="from" type="number" min="1" style="width:90px" placeholder="first">
                    <span>to</span>
                    <input id="to" type="number" min="1" style="width:90px" placeholder="last" aria-label="Last page">
                    <span class="hint" style="margin:0">Leave empty for the whole PDF. Count pages from the start of the PDF file.</span>
                </div>
                @if ($issue->source_url)
                    <div class="hint">Website PDF: <a href="{{ $issue->source_url }}" target="_blank" rel="noopener">{{ basename(urldecode($issue->source_url)) }}</a></div>
                @endif
                <div class="mt progress"><div id="bar"></div></div>
                <div class="row mt">
                    <span id="progress-text" class="muted">{{ $issue->page_count ? $issue->page_count.' pages converted.' : 'Not converted yet.' }}</span>
                    <div class="spacer"></div>
                    <button type="button" id="stop" disabled>Stop</button>
                    @if ($issue->page_count)
                        <button type="button" class="danger" id="reset">Delete pages and start again</button>
                    @endif
                </div>
                <div class="log mt" id="log" hidden></div>
            </div>
        </div>
    </div>

    <div class="card">
        <h2>3. Show in the app</h2>
        @if ($issue->isPublished())
            <p>This issue is <b>visible in the app</b> since {{ $issue->published_at?->format('d M Y') }}.</p>
            <form method="post" action="{{ route('admin.issues.unpublish', $issue) }}">
                @csrf
                <button type="submit">Hide from the app</button>
            </form>
        @else
            <form method="post" action="{{ route('admin.issues.publish', $issue) }}">
                @csrf
                @if (! $issue->published_at)
                    <label class="check"><input type="checkbox" name="notify" value="1" checked> Send a "new issue" notification to readers</label>
                    <div class="hint">Untick this when publishing old issues from the import.</div>
                @endif
                <button class="primary mt" type="submit" @disabled($issue->page_count < 1)>Publish</button>
                @if ($issue->page_count < 1)<span class="muted">Convert the PDF first.</span>@endif
            </form>
        @endif
    </div>

    <div class="card">
        <h2>Delete issue</h2>
        <form method="post" action="{{ route('admin.issues.destroy', $issue) }}" onsubmit="return confirm('Delete this issue and all its page images? This cannot be undone.')">
            @csrf @method('DELETE')
            <button class="danger" type="submit">Delete this issue</button>
        </form>
    </div>
@endif
@endsection

@push('scripts')
@if ($issue->exists)
<script type="module">
import { convertIssue, downloadPdf } from '{{ asset('admin-assets/converter.js') }}?v=3';

const box = document.getElementById('converter');
const d = box.dataset;
const bar = document.getElementById('bar');
const text = document.getElementById('progress-text');
const logBox = document.getElementById('log');
const buttons = [...box.querySelectorAll('button')].filter((b) => b.id !== 'stop');
const stopBtn = document.getElementById('stop');
let controller = null;

const log = (msg) => { logBox.hidden = false; logBox.textContent += msg + '\n'; logBox.scrollTop = logBox.scrollHeight; };
const progress = (done, total) => {
    bar.style.width = `${Math.round((done / total) * 100)}%`;
    text.textContent = `${done} of ${total} pages converted`;
};
const busy = (on) => { buttons.forEach((b) => (b.disabled = on)); stopBtn.disabled = !on; };

window.addEventListener('beforeunload', (e) => { if (controller) { e.preventDefault(); e.returnValue = ''; } });

async function run(getData) {
    controller = new AbortController();
    busy(true);
    try {
        log('Reading the PDF…');
        const from = Number(document.getElementById('from').value) || 0, to = Number(document.getElementById('to').value) || 0;
        const pdfData = await getData();
        await convertIssue({
            pdfData, from, to,
            endpoints: { pages: d.pages, store: d.store, finalize: d.finalize },
            imageWidth: Number(d.imageWidth), thumbWidth: Number(d.thumbWidth),
            onProgress: progress, onLog: log, signal: controller.signal,
        });
        controller = null;
        log('Finished. Reloading…');
        setTimeout(() => location.reload(), 800);
    } catch (e) {
        controller = null;
        log('Problem: ' + e.message + ' (You can start again; finished pages are kept.)');
        busy(false);
    }
}

document.getElementById('convert-file').addEventListener('click', () => {
    const file = document.getElementById('pdf-file').files[0];
    if (!file) { alert('Choose a PDF file first.'); return; }
    run(() => file.arrayBuffer());
});
document.getElementById('convert-source')?.addEventListener('click', () => run(() => downloadPdf(d.source, d.proxy, log)));
stopBtn.addEventListener('click', () => controller?.abort());
document.getElementById('reset')?.addEventListener('click', async () => {
    if (!confirm('Delete all page images of this issue? You can then convert a new PDF.')) return;
    await fetch(d.reset, { method: 'POST', headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content, Accept: 'application/json' } });
    location.reload();
});
</script>
@endif
@endpush
