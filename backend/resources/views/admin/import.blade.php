@extends('admin.layout')
@section('title', 'Import from website')

@section('content')
<h1>Import existing issues from the website</h1>
<p class="sub">Use this once to bring in the issues already listed at <a href="{{ $listingUrl }}" target="_blank" rel="noopener">{{ $listingUrl }}</a>. Running it again only adds issues that are new.</p>

<div class="card" id="step1">
    <h2>Step 1 · Read the website list</h2>
    <div class="row">
        <button class="primary" type="button" id="read">Read issues from the website</button>
        <span class="muted" id="read-status"></span>
    </div>
    <div id="preview" class="mt" hidden>
        <div style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:8px">
            <table><thead><tr><th>#</th><th>Title</th><th>Released</th><th>Vol.</th></tr></thead><tbody id="rows"></tbody></table>
        </div>
        <div class="row mt">
            <button class="primary" type="button" id="create">Create these issues</button>
            <span class="muted" id="create-status"></span>
        </div>
    </div>
</div>

<div class="card">
    <h2>Step 2 · Convert their PDFs ({{ $pending->count() }} waiting)</h2>
    @if ($pending->isEmpty())
        <p class="muted">Nothing is waiting for conversion.</p>
    @else
        <p class="muted" style="margin-top:0">Converts each issue's website PDF one after another, in this browser tab. With about 56 issues this takes 1–2 hours: leave the tab open (and the computer awake). If it stops, press the button again; finished pages are kept.</p>
        <div class="row">
            <button class="gold" type="button" id="convert-all">Convert all waiting issues</button>
            <button type="button" id="stop" disabled>Stop after current issue</button>
        </div>
        <div class="mt progress"><div id="bar"></div></div>
        <p class="muted" id="overall">0 of {{ $pending->count() }} issues done</p>
        <div class="log" id="log" hidden></div>
    @endif
</div>

<div class="card">
    <h2>Step 3 · Publish the converted issues</h2>
    <p class="muted" style="margin-top:0">{{ $readyCount }} converted issues are not yet in the app. Publishing them here sends <b>no</b> notification. Check a few in the admin first.</p>
    <form method="post" action="{{ route('admin.import.publish') }}" onsubmit="return confirm('Publish all {{ $readyCount }} converted issues to the app?')">
        @csrf
        <button class="primary" type="submit" @disabled($readyCount === 0)>Publish all converted issues</button>
    </form>
</div>
@endsection

@push('scripts')
<script type="module">
import { convertIssue, downloadPdf } from '{{ asset('admin-assets/converter.js') }}';

const CSRF = document.querySelector('meta[name=csrf-token]').content;
const LISTING = @json($listingUrl);
const PROXY = @json(route('admin.proxy'));
const STORE = @json(route('admin.import.store'));
const PENDING = @json($pending);
const T = {
    pages: @json(route('admin.pages.index', ['issue' => '__ID__'])),
    store: @json(route('admin.pages.store', ['issue' => '__ID__'])),
    finalize: @json(route('admin.pages.finalize', ['issue' => '__ID__'])),
};
const IMG_W = {{ (int) config('gagananchal.image_width') }}, THUMB_W = {{ (int) config('gagananchal.thumb_width') }};

async function fetchText(url) {
    const sameOrigin = new URL(url).origin === location.origin;
    const res = sameOrigin ? await fetch(url) : await fetch(`${PROXY}?url=${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.text();
}

// ---- Step 1: read the listing table, page by page ----
let found = [];
document.getElementById('read').addEventListener('click', async (e) => {
    const status = document.getElementById('read-status');
    e.target.disabled = true;
    found = [];
    const seen = new Set();
    try {
        for (let p = 0; p < 30; p++) {
            status.textContent = `Reading page ${p + 1}…`;
            const html = await fetchText(`${LISTING}?page=${p}`);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            let added = 0;
            doc.querySelectorAll('table tbody tr').forEach((tr) => {
                const link = tr.querySelector('a[href$=".pdf"], a[href$=".PDF"]');
                if (!link) return;
                const url = new URL(link.getAttribute('href'), LISTING).toString();
                if (seen.has(url)) return;
                seen.add(url);
                const cells = [...tr.cells].map((td) => td.textContent.replace(/\s+/g, ' ').trim());
                found.push({ title: cells[1] || 'Gagananchal', released: cells[2] || null, volume: cells[4] || null, url });
                added++;
            });
            if (added === 0) break;
        }
        status.textContent = `${found.length} issues found.`;
        document.getElementById('rows').innerHTML = found.map((r, i) =>
            `<tr><td>${i + 1}</td><td>${r.title.replace(/</g, '&lt;')}</td><td>${r.released ?? ''}</td><td>${r.volume ?? ''}</td></tr>`).join('');
        document.getElementById('preview').hidden = found.length === 0;
    } catch (err) {
        status.textContent = 'Problem: ' + err.message;
    }
    e.target.disabled = false;
});

document.getElementById('create').addEventListener('click', async (e) => {
    const status = document.getElementById('create-status');
    e.target.disabled = true;
    status.textContent = 'Saving…';
    const res = await fetch(STORE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF },
        body: JSON.stringify({ rows: found }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { status.textContent = 'Problem: ' + (out.message ?? res.status); e.target.disabled = false; return; }
    status.textContent = `${out.created} created, ${out.skipped} already existed. Reloading…`;
    setTimeout(() => location.reload(), 1200);
});

// ---- Step 2: convert every waiting issue, one after another ----
const allBtn = document.getElementById('convert-all');
if (allBtn) {
    const stopBtn = document.getElementById('stop');
    const bar = document.getElementById('bar');
    const overall = document.getElementById('overall');
    const logBox = document.getElementById('log');
    const log = (m) => { logBox.hidden = false; logBox.textContent += m + '\n'; logBox.scrollTop = logBox.scrollHeight; };
    let stopRequested = false;
    let running = false;
    window.addEventListener('beforeunload', (ev) => { if (running) { ev.preventDefault(); ev.returnValue = ''; } });
    stopBtn.addEventListener('click', () => { stopRequested = true; stopBtn.disabled = true; log('Will stop after the current issue.'); });

    allBtn.addEventListener('click', async () => {
        allBtn.disabled = true; stopBtn.disabled = false; stopRequested = false; running = true;
        let done = 0, failed = 0;
        for (const issue of PENDING) {
            if (stopRequested) break;
            const ep = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.replace('__ID__', issue.id)]));
            log(`▶ ${issue.title}`);
            try {
                const data = await downloadPdf(issue.source_url, PROXY, log);
                await convertIssue({
                    pdfData: data, endpoints: ep, imageWidth: IMG_W, thumbWidth: THUMB_W,
                    onProgress: (d, t) => { overall.textContent = `${done} of ${PENDING.length} issues done · current: page ${d}/${t}`; },
                    onLog: (m) => log('   ' + m),
                });
            } catch (err) {
                failed++;
                log('   ✖ ' + err.message + ' — skipped; try again later.');
            }
            done++;
            bar.style.width = `${Math.round((done / PENDING.length) * 100)}%`;
            overall.textContent = `${done} of ${PENDING.length} issues done` + (failed ? ` (${failed} with problems)` : '');
        }
        running = false;
        log(stopRequested ? 'Stopped.' : 'All done. Reload the page to see the result.');
        allBtn.disabled = false; stopBtn.disabled = true;
    });
}
</script>
@endpush
