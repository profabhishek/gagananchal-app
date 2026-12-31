// Turns a Gagananchal PDF into page images inside the admin's browser (PDF.js),
// then uploads them. The server never needs Ghostscript/ImageMagick.
import * as pdfjsLib from '../vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).toString();

const CSRF = document.querySelector('meta[name="csrf-token"]')?.content ?? '';

/** Downloads a PDF from the website: directly if allowed, otherwise through the admin proxy. */
export async function downloadPdf(url, proxyUrl, onLog = () => {}) {
  try {
    const res = await fetch(url, { credentials: 'omit' });
    if (res.ok) return await res.arrayBuffer();
    throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    onLog(`Direct download not possible (${e.message}); using the server instead…`);
    const res = await fetch(`${proxyUrl}?url=${encodeURIComponent(url)}`, { headers: { 'X-CSRF-TOKEN': CSRF } });
    if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
    return await res.arrayBuffer();
  }
}

/** Canvas → Blob. Uses WebP when the browser can encode it (Chrome, Edge, Firefox), else JPEG. */
function toBlob(canvas, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob && blob.type === 'image/webp') return resolve(blob);
      canvas.toBlob((jpg) => resolve(jpg), 'image/jpeg', Math.min(quality + 0.05, 0.92));
    }, 'image/webp', quality);
  });
}

function scaled(source, width) {
  const ratio = width / source.width;
  const c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(source.height * ratio);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

/** Opens a PDF once; convertIssue({ pdf }) can then take several page ranges from it. */
export const openPdf = (data) => pdfjsLib.getDocument({ data }).promise;

export async function renderPage(pdf, n, width) {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(width / base.width, 4);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // 'print' draws without waiting for screen refreshes, so it keeps going while another browser tab is open
  await page.render({ canvasContext: ctx, viewport, intent: 'print' }).promise;
  page.cleanup();
  return canvas;
}

async function postForm(url, form, tries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: form,
        headers: { 'X-CSRF-TOKEN': CSRF, Accept: 'application/json' },
      });
      if (res.ok) return await res.json();
      if (res.status === 419) throw new Error('Session expired. Reload the page and log in again.');
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    } catch (e) {
      lastError = e;
      if (String(e.message).startsWith('Session expired')) break;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw lastError;
}

/**
 * Converts one issue. Pages already on the server are skipped, so a stopped
 * conversion continues where it left off.
 *
 * With "from" and "to" only those pages of the PDF are used, numbered from 1, and every page is uploaded
 * again (what is on the server may come from another range).
 *
 * opts: { pdfData: ArrayBuffer or pdf: from openPdf(), from, to, endpoints: {pages, store, finalize}, imageWidth, thumbWidth,
 *         onProgress(done, total), onLog(msg), signal }
 */
export async function convertIssue(opts) {
  const { pdfData, endpoints, imageWidth = 1600, thumbWidth = 320, onProgress = () => {}, onLog = () => {}, signal } = opts;

  const pdf = opts.pdf ?? (await openPdf(pdfData));
  const from = opts.from || 1;
  const to = opts.to || pdf.numPages;
  if (from < 1 || to < from || to > pdf.numPages) throw new Error(`This PDF has pages 1 to ${pdf.numPages}. Check the page numbers.`);
  const total = to - from + 1;
  const part = Boolean(opts.from || opts.to);
  const existing = part ? {} : await fetch(endpoints.pages, { headers: { Accept: 'application/json' } }).then((r) => r.json());
  const have = new Set(existing.pages ?? []);
  onLog((part ? `Taking pages ${from} to ${to} (${total} of ${pdf.numPages}).` : `PDF opened: ${total} pages.`) + (have.size ? ` ${have.size} already uploaded, continuing.` : ''));

  let done = 0;
  const inFlight = new Set();
  const MAX_PARALLEL = 3;

  for (let n = 1; n <= total; n++) {
    if (signal?.aborted) throw new Error('Stopped.');
    if (have.has(n)) {
      done++;
      onProgress(done, total);
      continue;
    }

    const canvas = await renderPage(pdf, from + n - 1, imageWidth);
    const [image, thumb] = await Promise.all([toBlob(canvas, 0.82), toBlob(scaled(canvas, thumbWidth), 0.72)]);
    const form = new FormData();
    form.append('page_no', String(n));
    form.append('width', String(canvas.width));
    form.append('height', String(canvas.height));
    form.append('image', image, `p${n}.${image.type === 'image/webp' ? 'webp' : 'jpg'}`);
    form.append('thumb', thumb, `t${n}.${thumb.type === 'image/webp' ? 'webp' : 'jpg'}`);
    canvas.width = canvas.height = 0; // free memory

    const upload = postForm(endpoints.store, form).then(() => {
      done++;
      onProgress(done, total);
      inFlight.delete(upload);
    });
    inFlight.add(upload);
    if (inFlight.size >= MAX_PARALLEL) await Promise.race(inFlight);
  }
  await Promise.all(inFlight);

  // Cover = the first page at a medium size.
  const coverCanvas = await renderPage(pdf, from, 720);
  const cover = await toBlob(coverCanvas, 0.85);
  const form = new FormData();
  form.append('total_pages', String(total));
  form.append('cover', cover, `cover.${cover.type === 'image/webp' ? 'webp' : 'jpg'}`);
  await postForm(endpoints.finalize, form);
  if (!opts.pdf) await pdf.destroy();

  onLog(`Done: ${total} pages converted.`);
  return total;
}
