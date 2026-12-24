@extends('admin.layout')
@section('title', 'Import from website')

@section('content')
<h1>Import all issues from the website</h1>
<p class="sub">Brings in every issue listed at <a href="{{ $listingUrl }}" target="_blank" rel="noopener">{{ $listingUrl }}</a>. Issues you already have are skipped.</p>

<div class="stats">
    <div class="stat"><b>{{ $published }}</b>in the app now</div>
    <div class="stat"><b>{{ $pending->count() }}</b>waiting for conversion</div>
</div>

<div class="card">
    <div class="row">
        <button class="primary" type="button" id="start">{{ $pending->isEmpty() ? 'Import all issues' : 'Continue the import' }}</button>
        <button type="button" id="stop" hidden>Stop after this issue</button>
        <label class="check" style="margin:0"><input type="checkbox" id="publish" checked> Show each issue in the app as soon as it is ready</label>
    </div>
    <p class="muted" style="margin-bottom:0">All 56 issues together can take 1–2 hours. Keep this tab open and the computer awake; you can work in other tabs. No notifications are sent. If it stops, press the button again: it continues where it left off.</p>
    <div id="work" hidden>
        <div class="mt progress"><div id="bar"></div></div>
        <p id="overall" style="font-weight:600;margin-bottom:4px" aria-live="polite"></p>
        <p class="muted" id="current" style="margin-top:0"></p>
        <div style="max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:8px">
            <table><thead><tr><th>#</th><th>Issue</th><th>Result</th></tr></thead><tbody id="rows"></tbody></table>
        </div>
    </div>
</div>

@if ($readyCount)
<div class="card">
    <h2>{{ $readyCount }} converted {{ $readyCount === 1 ? 'issue is' : 'issues are' }} not in the app yet</h2>
    <form method="post" action="{{ route('admin.import.publish') }}" onsubmit="return confirm('Publish {{ $readyCount }} converted issues to the app? No notification is sent.')">
        @csrf
        <button type="submit">Publish them</button>
    </form>
</div>
@endif
@endsection

@push('scripts')
<script type="module">
import { convertIssue, downloadPdf } from '{{ asset('admin-assets/converter.js') }}?v=2';

const CSRF = document.querySelector('meta[name=csrf-token]').content;
const LISTING = @json($listingUrl);
const PROXY = @json(route('admin.proxy'));
const STORE = @json(route('admin.import.store'));
const T = {
    pages: @json(route('admin.pages.index', ['issue' => '__ID__'])),
    store: @json(route('admin.pages.store', ['issue' => '__ID__'])),
    finalize: @json(route('admin.pages.finalize', ['issue' => '__ID__'])),
    publish: @json(route('admin.import.publish-one', ['issue' => '__ID__'])),
};
const IMG_W = {{ (int) config('gagananchal.image_width') }}, THUMB_W = {{ (int) config('gagananchal.thumb_width') }};
const $ = (id) => document.getElementById(id);

async function fetchText(url) {
    const sameOrigin = new URL(url).origin === location.origin;
    const res = sameOrigin ? await fetch(url) : await fetch(`${PROXY}?url=${encodeURIComponent(url)}`);
    if (!res.ok) throw new Error(`the website list could not be read (HTTP ${res.status})`);
    return res.text();
}

async function postJson(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF },
        body: JSON.stringify(body),
    });
    const out = await res.json().catch(() => ({}));
    if (res.status === 419 || res.status === 401) throw new Error('Session expired. Reload the page, log in again and press the button.');
    if (!res.ok) throw new Error(out.message ?? `HTTP ${res.status}`);
    return out;
}

// Reads the table on the website, page by page, until a page has nothing new.
async function readListing() {
    const found = [], seen = new Set();
    for (let p = 0; p < 30; p++) {
        $('current').textContent = `Reading the website list, page ${p + 1}…`;
        const doc = new DOMParser().parseFromString(await fetchText(`${LISTING}?page=${p}`), 'text/html');
        let added = 0;
        doc.querySelectorAll('table tbody tr').forEach((tr) => {
            const link = [...tr.querySelectorAll('a[href]')].find((a) => /\.pdf($|\?)/i.test(a.getAttribute('href')));
            if (!link) return;
            const url = new URL(link.getAttribute('href'), LISTING).toString();
            if (seen.has(url)) return;
            seen.add(url);
            const cells = [...tr.cells].map((td) => td.textContent.replace(/\s+/g, ' ').trim());
            found.push({ title: cells[1] || 'Gagananchal', released: cells[2] || null, volume: (cells[4] || '').slice(0, 10) || null, url });
            added++;
        });
        if (added === 0) break;
    }
    return found;
}

let running = false, stopRequested = false;
window.addEventListener('beforeunload', (ev) => { if (running) { ev.preventDefault(); ev.returnValue = ''; } });
$('stop').addEventListener('click', () => { stopRequested = true; $('stop').disabled = true; $('stop').textContent = 'Stopping after this issue…'; });

// Keeps the screen (and so the computer) awake where the browser allows it.
let wake = null;
const stayAwake = async () => { try { if (running && document.visibilityState === 'visible') wake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed: only a convenience */ } };
document.addEventListener('visibilitychange', stayAwake);

async function importOne(issue, cell) {
    const ep = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.replace('__ID__', issue.id)]));
    cell.textContent = 'Downloading…';
    const pdfData = await downloadPdf(issue.source_url, PROXY);
    const pages = await convertIssue({
        pdfData, endpoints: ep, imageWidth: IMG_W, thumbWidth: THUMB_W,
        onProgress: (d, t) => { cell.textContent = `Page ${d} of ${t}`; },
    });
    const show = $('publish').checked;
    if (show) await postJson(ep.publish, {});
    cell.innerHTML = `<span class="badge ${show ? 'published' : 'ready'}">${show ? 'In the app' : 'Converted'}</span> <span class="muted">${pages} pages</span>`;
}

$('start').addEventListener('click', async () => {
    running = true; stopRequested = false;
    $('start').disabled = true; $('work').hidden = false; $('rows').innerHTML = ''; $('overall').textContent = '';
    stayAwake();
    let done = 0, finished = '';
    try {
        const found = await readListing();
        if (!found.length) throw new Error('no issues were found on the website page');
        const out = await postJson(STORE, { rows: found });
        const list = out.pending;
        $('current').textContent = `${found.length} issues on the website · ${out.created} added now · ${out.skipped} already here`;
        $('stop').hidden = false; $('stop').disabled = false; $('stop').textContent = 'Stop after this issue';
        const cells = new Map();
        list.forEach((issue, i) => {
            const tr = $('rows').insertRow();
            tr.insertCell().textContent = i + 1;
            tr.insertCell().textContent = issue.title;
            const c = tr.insertCell(); c.textContent = 'Waiting'; c.style.minWidth = '170px';
            cells.set(issue.id, c);
        });
        const tick = () => {
            $('bar').style.width = list.length ? `${Math.round((done / list.length) * 100)}%` : '100%';
            $('overall').textContent = `${done} of ${list.length} issues imported`;
        };
        tick();
        // a second round for the ones that failed, e.g. because the connection dropped
        let todo = list;
        for (let round = 1; round <= 2 && todo.length && !stopRequested; round++) {
            const failed = [];
            for (const issue of todo) {
                if (stopRequested) break;
                const cell = cells.get(issue.id);
                cell.scrollIntoView({ block: 'nearest' });
                try {
                    await importOne(issue, cell);
                    done++;
                } catch (err) {
                    if (String(err.message).startsWith('Session expired')) throw err;
                    cell.textContent = `Problem: ${err.message}`;
                    failed.push(issue);
                }
                tick();
            }
            todo = failed;
        }
        finished = stopRequested ? 'Stopped. Press the button to continue.'
            : todo.length ? `Finished, but ${todo.length} could not be imported. Press the button to try them again.`
            : list.length ? 'All issues are imported.' : 'Nothing to import: every issue on the website is already here.';
    } catch (err) {
        finished = `Problem: ${err.message}`;
    }
    running = false;
    wake?.release?.().catch(() => {});
    $('current').textContent = finished;
    $('stop').hidden = true; $('start').disabled = false; $('start').textContent = 'Continue the import';
});
</script>
@endpush
