@extends('admin.layout')
@section('title', 'Add to Smriti Ke Sandarbh Se')

@section('content')
<style>
    .entry { position: relative; }
    .entry .remove { position: absolute; top: 14px; right: 14px; }
    .entry h2 { padding-right: 90px; }
    .entry .preview { display: flex; gap: 10px; align-items: flex-end; min-height: 40px; }
    .entry .preview figure { margin: 0; text-align: center; font-size: 12px; color: var(--muted); }
    .entry .preview img, .entry .preview canvas { display: block; height: 170px; width: auto; border: 1px solid var(--line); border-radius: 4px; background: #fff; }
    .entry .state { font-weight: 600; }
    .entry.done { border-color: var(--ok); }
    .entry.failed { border-color: var(--bad); }
    .narrow { width: 100px !important; }
    .choice { display: flex; gap: 22px; flex-wrap: wrap; margin-bottom: 14px; }
</style>
<p><a href="{{ route('admin.issues.index', ['section' => 'smriti']) }}">← Smriti Ke Sandarbh Se</a></p>
<h1>Add entries · स्मृति के संदर्भ से</h1>
<p class="sub">Each entry is one article or poem: a few pages of a PDF, or of a Gagananchal issue that is already in the app. No volume, issue number, month or date is needed.</p>

<div class="card">
    <h2>1. Where are the pages?</h2>
    <div class="choice">
        <label class="check"><input type="radio" name="from_where" value="issue" checked> In an issue that is already in the app</label>
        <label class="check"><input type="radio" name="from_where" value="pdf"> In PDF files on my computer</label>
    </div>
    <div id="where-issue">
        <label for="source">Issue</label>
        <select id="source" style="max-width:560px">
            <option value="">Choose the issue…</option>
            @foreach ($issues as $i)
                <option value="{{ $i->id }}" data-pages="{{ $i->page_count }}" data-year="{{ $i->year }}" data-special="{{ (int) $i->is_special }}">{{ $i->title }} ({{ $i->page_count }} pages)</option>
            @endforeach
        </select>
        <div class="hint">Nothing to upload: the pages are copied from the issue, which stays as it is.</div>
    </div>
    <div id="where-pdf" hidden>
        <label for="files">PDF files</label>
        <input type="file" id="files" accept="application/pdf,.pdf" multiple style="max-width:560px">
        <div class="hint">One big PDF with many articles, or many small PDFs. Each small PDF becomes one entry below, filled in from its file name. Please correct the spelling.</div>
    </div>
</div>

<div class="card">
    <h2>2. The same for all entries</h2>
    <div class="grid">
        <div class="field"><label for="year">Year</label><input id="year" type="number" min="1950" max="2100" placeholder="2024"></div>
        <div class="field"><label for="source_title">Name of the special issue (optional)</label><input id="source_title" type="text" maxlength="150" placeholder="विदेश में हिंदी"></div>
        <div class="field" style="align-self:center"><label class="check" style="margin:14px 0 0"><input id="is_special" type="checkbox" checked> Special issue (विशेषांक)</label></div>
    </div>
</div>

<h2>3. Entries</h2>
<div id="entries"></div>
<div class="row" style="margin-bottom:20px"><button type="button" id="add">+ One more entry</button></div>

<div class="card row">
    <label class="check"><input id="publish" type="checkbox" checked> Show in the app when ready (no notification is sent)</label>
    <div class="spacer"></div>
    <span id="summary" class="muted" role="status"></span>
    <button type="button" class="primary" id="save">Save all entries</button>
</div>

<template id="entry-template">
    <div class="card entry">
        <h2>Entry <span data-no></span></h2>
        <button type="button" class="danger small remove">Remove</button>
        <div class="grid">
            <div class="field"><label>Category</label><select data-f="section">
                @foreach (\App\Models\Issue::SMRITI as $key => [$hi, $en])<option value="{{ $key }}" @selected($key === $section)>{{ $en }} · {{ $hi }}</option>@endforeach
            </select></div>
            <div class="field"><label>Country</label><select data-f="country"><option value="">—</option>
                @foreach (config('countries') as $iso => $c)<option value="{{ $iso }}">{{ $c[0] }} · {{ config("countries_hi.$iso") }}</option>@endforeach
            </select></div>
            <div class="field"><label>Author (English)</label><input type="text" data-f="author" maxlength="150"></div>
            <div class="field"><label>Author (Hindi)</label><input type="text" data-f="author_hi" maxlength="150"></div>
            <div class="field"><label>Title (English, optional)</label><input type="text" data-f="title" maxlength="255" placeholder="Empty: the country's name"></div>
            <div class="field"><label>Title (Hindi, optional)</label><input type="text" data-f="title_hi" maxlength="255" placeholder="खाली: देश का नाम"></div>
        </div>
        <div class="row mt" style="align-items:flex-end">
            <div data-pdf hidden style="min-width:220px;max-width:360px"><label>PDF</label><select data-file></select></div>
            <div><label>First page</label><input type="number" min="1" class="narrow" data-from></div>
            <div><label>Last page</label><input type="number" min="1" class="narrow" data-to></div>
            <div class="hint" data-count style="padding-bottom:10px"></div>
        </div>
        <div class="preview mt" data-preview></div>
        <div class="state mt" data-state role="status"></div>
    </div>
</template>
@endsection

@push('scripts')
<script type="module">
import { convertIssue, openPdf, renderPage } from '{{ asset('admin-assets/converter.js') }}?v=3';

const IMAGE_WIDTH = {{ (int) config('gagananchal.image_width') }}, THUMB_WIDTH = {{ (int) config('gagananchal.thumb_width') }};
const STORE = @json(route('admin.smriti.store')), THUMBS = @json(route('admin.smriti.thumbs', ['issue' => 0]));
const CSRF = document.querySelector('meta[name=csrf-token]').content;
const $ = (id) => document.getElementById(id);
const list = $('entries');
const entries = [];
const files = [];              // { name, doc: promise of the opened PDF }
const thumbs = {};             // issue id → promise of { page number: picture }
let running = false;

const mode = () => document.querySelector('[name=from_where]:checked').value;

async function post(url, body = {}) {
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF } });
    if (res.status === 419 || res.status === 401) throw new Error('You were logged out. Log in again in another tab, then try again here.');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(Object.values(data.errors ?? {}).flat()[0] || data.message || `The server answered ${res.status}.`);
    return data;
}

/** "subhashini_lata_kumar_pravasi_ke_kalam_se_special_issue_2024.pdf" → author, category and year */
function fromFileName(name) {
    const text = name.replace(/\.pdf$/i, '').replace(/[_\-.()]+/g, ' ').replace(/\s+/g, ' ').trim();
    const kinds = [['videshi_nanhi_kalam', /\b(?:v\w*d\w*s\w*i\s+)?nan+h?i\b/i], ['pravasi_kalam', /\bprav\w*s\w*i\b/i], ['atal_kavita', /\batal\b/i], ['videshi_kalam', /\bv\w{0,2}dh?es?h?s?h?i\b/i]];
    const found = kinds.map(([key, re]) => [key, text.match(re)]).find(([, m]) => m);
    const author = found && found[0] !== 'atal_kavita' ? text.slice(0, found[1].index).trim().replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1)) : '';
    return { section: found?.[0], author: /\d/.test(author) ? '' : author, year: text.match(/\b(?:19|20)\d\d\b/)?.[0] ?? '' };
}

function addEntry(values = {}) {
    const el = $('entry-template').content.firstElementChild.cloneNode(true);
    const q = (s) => el.querySelector(s);
    const e = { el, id: null, done: false, f: Object.fromEntries([...el.querySelectorAll('[data-f]')].map((i) => [i.dataset.f, i])), from: q('[data-from]'), to: q('[data-to]'), file: q('[data-file]'), state: q('[data-state]') };
    // the next entry is usually of the same category
    if (entries.length) e.f.section.value = entries.at(-1).f.section.value;
    for (const [k, v] of Object.entries(values)) if (v && e.f[k]) e.f[k].value = v;
    el.querySelectorAll('label').forEach((l, i) => { const c = l.parentElement.querySelector('input,select'); c.id = `e${Date.now()}-${entries.length}-${i}`; l.htmlFor = c.id; });
    q('.remove').onclick = () => { if (running) return; entries.splice(entries.indexOf(e), 1); el.remove(); number(); };
    let timer;
    const later = () => { clearTimeout(timer); timer = setTimeout(() => preview(e), 350); };
    e.from.oninput = e.to.oninput = e.file.onchange = later;
    entries.push(e);
    list.append(el);
    fillFiles(e);
    number();
    return e;
}
const number = () => entries.forEach((e, i) => { e.el.querySelector('[data-no]').textContent = i + 1; });

function fillFiles(e) {
    const chosen = e.file.value;
    e.file.replaceChildren(...files.map((f, i) => new Option(f.name, i)));
    if (chosen && files[chosen]) e.file.value = chosen;
    e.el.querySelector('[data-pdf]').hidden = mode() !== 'pdf';
}

/** How many pages the chosen issue or PDF has, and which ones this entry takes. */
async function range(e) {
    let total, doc = null;
    if (mode() === 'issue') {
        const o = $('source').selectedOptions[0];
        if (!o?.value) return null;
        total = Number(o.dataset.pages);
    } else {
        const file = files[e.file.value];
        if (!file) return null;
        doc = await file.doc;
        total = doc.numPages;
    }
    const from = Number(e.from.value) || 0, to = Number(e.to.value) || 0;
    // a small PDF is one article: empty page numbers mean all of it
    const whole = mode() === 'pdf' && !from && !to;
    return { total, doc, whole, from: whole ? 1 : from, to: whole ? total : to || from };
}
const valid = (r) => r && r.from >= 1 && r.to >= r.from && r.to <= r.total;

async function preview(e) {
    const box = e.el.querySelector('[data-preview]'), count = e.el.querySelector('[data-count]');
    const turn = (e.turn = (e.turn ?? 0) + 1);
    box.replaceChildren();
    count.textContent = '';
    try {
        const r = await range(e);
        if (turn !== e.turn || !r) return;
        if (!valid(r)) { count.textContent = r.from ? `Choose pages between 1 and ${r.total}.` : `This has ${r.total} pages.`; return; }
        count.textContent = `${r.to - r.from + 1} of ${r.total} pages${r.whole ? ' (the whole PDF)' : ''}`;
        const id = $('source').value;
        const pictures = r.doc ? null : await (thumbs[id] ??= fetch(THUMBS.replace(/0$/, id), { headers: { Accept: 'application/json' } }).then((x) => x.json()).then((x) => x.pages));
        const shown = [];
        for (const n of new Set([r.from, r.to])) {
            const fig = document.createElement('figure');
            if (r.doc) fig.append(await renderPage(r.doc, n, 260));
            else { const img = new Image(); img.src = pictures[n]; img.alt = ''; fig.append(img); }
            fig.append(n === r.from ? `First: page ${n}` : `Last: page ${n}`);
            shown.push(fig);
        }
        if (turn === e.turn) box.replaceChildren(...shown);
    } catch (err) { if (turn === e.turn) count.textContent = 'This could not be opened: ' + err.message; }
}

document.querySelectorAll('[name=from_where]').forEach((r) => (r.onchange = () => {
    $('where-issue').hidden = mode() !== 'issue';
    $('where-pdf').hidden = mode() !== 'pdf';
    entries.forEach((e) => { fillFiles(e); preview(e); });
}));
$('source').onchange = () => {
    const o = $('source').selectedOptions[0];
    if (o.value) { if (o.dataset.year) $('year').value = o.dataset.year; $('is_special').checked = o.dataset.special === '1'; }
    entries.forEach(preview);
};
$('files').onchange = () => {
    const untouched = entries.filter((e) => !e.id && !e.done && !e.f.author.value && !e.f.author_hi.value && !e.f.title.value && !e.f.title_hi.value && !e.f.country.value);
    const added = [...$('files').files].map((f) => {
        const doc = f.arrayBuffer().then(openPdf);
        doc.catch(() => {}); // shown at the entry
        return files.push({ name: f.name, doc }) - 1;
    });
    $('files').value = '';
    entries.forEach(fillFiles);
    for (const i of added) {
        const guess = fromFileName(files[i].name);
        const e = untouched.shift() ?? addEntry();
        if (guess.section) e.f.section.value = guess.section;
        e.f.author.value = guess.author;
        if (guess.year && !$('year').value) $('year').value = guess.year;
        fillFiles(e);
        e.file.value = i;
        preview(e);
    }
};
$('add').onclick = () => { const last = entries.at(-1); const e = addEntry(); if (last) e.file.value = last.file.value; e.el.scrollIntoView({ block: 'nearest' }); };

function say(e, text, cls = '') {
    e.state.textContent = text;
    e.el.classList.toggle('done', cls === 'done');
    e.el.classList.toggle('failed', cls === 'failed');
}

async function saveOne(e) {
    const r = await range(e);
    if (!r) throw new Error(mode() === 'issue' ? 'Choose the issue at the top.' : 'Choose the PDF.');
    if (!valid(r)) throw new Error(`Write the first and last page, between 1 and ${r.total}.`);
    say(e, 'Saving…');
    const saved = await post(STORE, {
        id: e.id, year: $('year').value || null, is_special: $('is_special').checked, source_title: $('source_title').value,
        ...Object.fromEntries(Object.entries(e.f).map(([k, i]) => [k, i.value || null])),
    });
    e.id = saved.id;
    if (!e.converted) {
        if (r.doc) {
            await convertIssue({ pdf: r.doc, from: r.from, to: r.to, endpoints: saved.urls, imageWidth: IMAGE_WIDTH, thumbWidth: THUMB_WIDTH, onProgress: (done, total) => say(e, `${done} of ${total} pages…`) });
        } else {
            say(e, 'Copying the pages…');
            await post(saved.urls.copy, { source_id: $('source').value, from: r.from, to: r.to });
        }
        e.converted = true;
    }
    if ($('publish').checked) await post(saved.urls.publish);
    e.done = true;
    say(e, $('publish').checked ? 'Done, now in the app. ' : 'Saved, not published yet. ', 'done');
    const a = document.createElement('a');
    a.href = saved.urls.edit; a.textContent = `Open “${saved.title}”`; a.target = '_blank';
    e.state.append(a);
    e.el.querySelectorAll('input,select,.remove').forEach((i) => (i.disabled = true));
}

$('save').onclick = async () => {
    const todo = entries.filter((e) => !e.done);
    if (!todo.length) { $('summary').textContent = 'Nothing to save. Add an entry first.'; return; }
    running = true;
    const locked = [...document.querySelectorAll('main input, main select, main button')].filter((i) => !i.disabled);
    locked.forEach((i) => (i.disabled = true));
    let ok = 0;
    for (const e of todo) {
        $('summary').textContent = `Entry ${entries.indexOf(e) + 1} of ${entries.length}. Keep this tab open.`;
        try { await saveOne(e); ok++; } catch (err) { say(e, 'Problem: ' + err.message, 'failed'); }
    }
    running = false;
    locked.forEach((i) => { if (!i.closest('.entry.done')) i.disabled = false; });
    const bad = todo.length - ok;
    $('summary').textContent = `${ok} saved.` + (bad ? ` ${bad} not saved: correct them and press Save again.` : '');
};
window.addEventListener('beforeunload', (ev) => { if (running) { ev.preventDefault(); ev.returnValue = ''; } });

addEntry();
</script>
@endpush
