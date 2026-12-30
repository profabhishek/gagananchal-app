import type { Page } from '@/lib/api';

import { PAGE_FLIP_JS } from './pageflip-lib';

export type ReaderConfig = {
  pages: Page[];
  startPage: number; // 1-based
  bg: string;
  accent: string;
};

/**
 * Builds the self-contained HTML page that shows the magazine with a real page-turn
 * effect (StPageFlip). Images load lazily around the current page, so opening a
 * 200-page issue is instant. Messages to React Native:
 *   {type:'ready'|'page'|'zoom', ...}
 * Commands from React Native: window.reader.goTo(n), .next(), .prev(), .zoomIn(), .zoomOut(), .closeZoom()
 */
export function buildReaderHtml(cfg: ReaderConfig): string {
  const json = JSON.stringify({
    pages: cfg.pages.map((p) => ({ n: p.n, image: p.image, thumb: p.thumb, w: p.w, h: p.h })),
    start: cfg.startPage,
    accent: cfg.accent,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<style>
  html, body { margin:0; padding:0; height:100%; overflow:hidden; background:${cfg.bg}; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; touch-action:none; }
  #stage { position:fixed; inset:0; display:flex; align-items:center; justify-content:center; }
  /* StPageFlip sets an inline min-width (2 × page) that would crop a single page on phones. */
  #book { margin:0 auto; width:100% !important; height:100%; min-width:0 !important; min-height:0 !important; }
  .pg { background:#f4f1ea; background-size:cover; background-position:center; overflow:hidden; }
  .pg img { width:100%; height:100%; object-fit:contain; display:block; opacity:0; transition:opacity .25s; pointer-events:none; }
  .pg img.on { opacity:1; }
  #spin { position:fixed; left:50%; top:50%; width:34px; height:34px; margin:-17px; border-radius:50%;
          border:3px solid rgba(255,255,255,.25); border-top-color:${cfg.accent}; animation:r 0.9s linear infinite; }
  @keyframes r { to { transform:rotate(360deg) } }
  #zoom { position:fixed; inset:0; background:${cfg.bg}; display:none; overflow:hidden; z-index:50; touch-action:none; }
  /* The sheet is resized, not scaled, so the text stays sharp at every zoom. */
  #zsheet { position:absolute; left:0; top:0; display:flex; }
  #zsheet.ease { transition:width .18s ease-out, height .18s ease-out, transform .18s ease-out; }
  #zsheet img { flex:1 1 0; min-width:0; height:100%; display:block; pointer-events:none; background:#f4f1ea center/100% 100% no-repeat; }
  #zclose { position:fixed; top:calc(env(safe-area-inset-top) + 12px); right:14px; z-index:60; width:44px; height:44px; border-radius:22px;
            background:rgba(0,0,0,.55); color:#fff; font:28px/44px sans-serif; text-align:center; display:none; }
</style>
</head>
<body>
<div id="stage"><div id="book"></div></div>
<div id="spin"></div>
<div id="zoom"><div id="zsheet"></div></div>
<div id="zclose" role="button" aria-label="Close">×</div>
<script>${PAGE_FLIP_JS}</script>
<script>
(function () {
  var CFG = ${json};
  var pages = CFG.pages;
  var total = pages.length;
  var ratio = (pages[0] && pages[0].w && pages[0].h) ? pages[0].w / pages[0].h : 612 / 792;
  var send = function (msg) { try { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } catch (e) {} };

  var flip = null, current = Math.max(0, Math.min(total - 1, (CFG.start || 1) - 1));
  var els = [], imgs = [];

  function makePages() {
    var book = document.getElementById('book');
    book.innerHTML = '';
    els = []; imgs = [];
    pages.forEach(function (p, i) {
      var d = document.createElement('div');
      d.className = 'pg';
      var im = document.createElement('img');
      im.decoding = 'async';
      im.alt = '';
      im.onload = function () { im.classList.add('on'); };
      d.appendChild(im);
      book.appendChild(d);
      els.push(d); imgs.push(im);
    });
  }

  // Full images for nearby pages, small thumbnails a bit further out.
  function loadAround(i) {
    for (var k = i - 12; k <= i + 13; k++) {
      if (k < 0 || k >= total) continue;
      var near = k >= i - 3 && k <= i + 4;
      if (near && !imgs[k].getAttribute('src')) imgs[k].setAttribute('src', pages[k].image);
      if (!els[k].style.backgroundImage) els[k].style.backgroundImage = 'url("' + pages[k].thumb + '")';
    }
  }

  function build() {
    var W = window.innerWidth, H = window.innerHeight;
    // Page width that fits the screen height; two pages side by side only when they fit.
    var pw = Math.floor(H * ratio * 0.86);
    var ph = Math.floor(pw / ratio);
    if (flip) { try { current = flip.getCurrentPageIndex(); flip.destroy(); } catch (e) {} flip = null; }
    var stage = document.getElementById('stage');
    if (!document.getElementById('book')) { var b = document.createElement('div'); b.id = 'book'; stage.appendChild(b); }
    makePages();
    loadAround(current);
    flip = new St.PageFlip(document.getElementById('book'), {
      // In 'stretch' mode StPageFlip shows two pages only when the screen is wider than 2 × minWidth.
      width: pw, height: ph, size: 'stretch',
      minWidth: pw, maxWidth: 4000, minHeight: 100, maxHeight: 5000,
      maxShadowOpacity: 0.45, showCover: true, usePortrait: true, mobileScrollSupport: false,
      flippingTime: 650, drawShadow: true, startPage: current, autoSize: true,
      disableFlipByClick: true, showPageCorners: false, useMouseEvents: false
    });
    allowProgrammaticTurns(flip);
    flip.loadFromHTML(document.querySelectorAll('#book .pg'));
    // StPageFlip makes the cover (and a last page on its own) "hard", and draws a turning hard page at the top
    // of the screen instead of the middle: the cover and page 2 jumped up, then fell into place.
    for (var h = 0; h < total; h++) flip.getPage(h).setDensity('soft');
    flip.on('flip', function (e) {
      current = e.data;
      loadAround(current);
      send({ type: 'page', page: current + 1, total: total, spread: flip.getOrientation() === 'landscape' });
    });
    document.getElementById('spin').style.display = 'none';
    send({ type: 'ready', page: current + 1, total: total, spread: flip.getOrientation() === 'landscape' });
  }

  // ---- gestures (handled here, not by StPageFlip, so slow and fast swipes behave the same) ----
  //   swipe left/right → animated page turn · tap on the sides → page turn
  //   two fingers or double tap → zoom; while zoomed: drag to move, two fingers to zoom, double tap to go back
  var pts = {}, down = null, lastTap = 0, tapTimer = null, pinch = null, pan = null, pinched = false;
  var ids = function () { return Object.keys(pts); };
  var zclose = document.getElementById('zclose');

  function two() {
    var k = ids(), a = pts[k[0]], b = pts[k[1]];
    return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.target === zclose || ids().length >= 2) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (ids().length === 2) {
      down = null; pan = null; pinched = true;
      clearTimeout(tapTimer); lastTap = 0;
      var t = two();
      if (!z.on) openZoom(visible(), 1, t.x, t.y);
      pinch = { d: t.d, s: z.s, x: t.x, y: t.y };
      return;
    }
    pinched = false;
    down = { x: e.clientX, y: e.clientY, t: Date.now() };
    if (z.on) pan = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y };
  });

  document.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pinch && ids().length === 2) {
      var t = two();
      z.x += t.x - pinch.x; z.y += t.y - pinch.y;   // the page follows the two fingers
      pinch.x = t.x; pinch.y = t.y;
      zoomAt(pinch.s * t.d / pinch.d, t.x, t.y);
    } else if (pan && z.on) {
      z.x = pan.zx + (e.clientX - pan.x); z.y = pan.zy + (e.clientY - pan.y);
      clampZ(); applyZ();
    }
  });

  function lift(e, cancelled) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    var left = ids();
    if (pinched) {
      down = null; pinch = null;
      if (left.length === 1) pan = { x: pts[left[0]].x, y: pts[left[0]].y, zx: z.x, zy: z.y }; // one finger still down: keep moving
      else { pan = null; if (z.on && z.s < 1.05) closeZoom(); }                                  // pinched back to the full page
      return;
    }
    pan = null;
    if (cancelled || !down || !flip) { down = null; return; }
    var dx = e.clientX - down.x, dy = e.clientY - down.y, dt = Date.now() - down.t;
    down = null;
    if (!z.on && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      clearTimeout(tapTimer); lastTap = 0;
      turn(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) > 12 || dt > 400) return;
    var x = e.clientX, W = window.innerWidth, now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer); lastTap = 0;
      if (z.on) closeZoom(); else openZoom(visible(), 2.2, e.clientX, e.clientY);
      return;
    }
    lastTap = now;
    if (z.on) return;
    tapTimer = setTimeout(function () {
      if (z.on) return;
      if (x < W * 0.22) turn(-1);
      else if (x > W * 0.78) turn(1);
    }, 260);
  }
  document.addEventListener('pointerup', function (e) { lift(e, false); });
  document.addEventListener('pointercancel', function (e) { lift(e, true); });

  function turn(dir) {
    if (!flip) return;
    dir > 0 ? flip.flipNext('bottom') : flip.flipPrev('bottom');
  }

  // StPageFlip's own swipe handler and our tap zones both call flipNext/flipPrev, but the library
  // ignores those calls while disableFlipByClick is on. Wrap them so the flag is lifted only for
  // deliberate turns; a plain tap in the middle of the page still never turns it.
  function allowProgrammaticTurns(f) {
    var st = f.getSettings();
    ['flipNext', 'flipPrev'].forEach(function (name) {
      var orig = f[name].bind(f);
      f[name] = function (corner) {
        st.disableFlipByClick = false;
        try { orig(corner); } finally { st.disableFlipByClick = true; }
      };
    });
  }

  /** The page on screen, or both pages when two are open side by side. */
  function visible() {
    var i = flip.getCurrentPageIndex();
    return flip.getOrientation() === 'landscape' && i > 0 && i + 1 < total ? [i, i + 1] : [i];
  }

  // ---- zoom: 1 = the whole page fits, 5 = the most ----
  var MAX = 5;
  var zoom = document.getElementById('zoom'), sheet = document.getElementById('zsheet');
  var z = { on: false, s: 1, x: 0, y: 0, w: 0, h: 0 }; // w, h: size of the sheet at zoom 1

  function measure(list) {
    var r = 0;
    list.forEach(function (i) {
      var p = pages[i], im = imgs[i];
      r += im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : p.w && p.h ? p.w / p.h : ratio;
    });
    var W = window.innerWidth, H = window.innerHeight;
    z.w = Math.min(W, H * r); z.h = z.w / r;
  }
  function applyZ() {
    sheet.style.width = z.w * z.s + 'px';
    sheet.style.height = z.h * z.s + 'px';
    sheet.style.transform = 'translate(' + z.x + 'px,' + z.y + 'px)';
  }
  function clampZ() {
    var W = window.innerWidth, H = window.innerHeight, w = z.w * z.s, h = z.h * z.s;
    z.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, z.x));
    z.y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, z.y));
  }
  function zoomAt(s, cx, cy) {
    s = Math.max(1, Math.min(MAX, s));
    z.x = cx - (cx - z.x) * (s / z.s);
    z.y = cy - (cy - z.y) * (s / z.s);
    z.s = s; clampZ(); applyZ();
  }
  function openZoom(list, s, cx, cy) {
    sheet.innerHTML = ''; sheet.className = '';
    list.forEach(function (i) {
      var im = document.createElement('img');
      im.alt = '';
      im.style.backgroundImage = 'url("' + pages[i].thumb + '")';
      im.src = pages[i].image;
      sheet.appendChild(im);
    });
    measure(list);
    z.on = true; z.s = 1; z.x = 0; z.y = 0; z.list = list;
    clampZ();
    zoom.style.display = 'block'; zclose.style.display = 'block';
    zoomAt(s, cx, cy);
    send({ type: 'zoom', open: true });
  }
  function closeZoom() {
    if (!z.on) return;
    z.on = false; z.s = 1; pan = null; pinch = null;
    zoom.style.display = 'none'; zclose.style.display = 'none'; sheet.innerHTML = '';
    send({ type: 'zoom', open: false });
  }
  /** The + and − buttons: one step, around the middle of the screen. */
  function step(k) {
    if (!flip) return;
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    if (!z.on) { if (k < 1) return; openZoom(visible(), 1, cx, cy); }
    if (k < 1 && z.s * k < 1.05) { closeZoom(); return; }
    sheet.getBoundingClientRect(); // so that the first step is animated too
    sheet.className = 'ease';
    zoomAt(z.s * k, cx, cy);
    clearTimeout(z.t);
    z.t = setTimeout(function () { sheet.className = ''; }, 220);
  }
  zclose.addEventListener('click', closeZoom);

  // ---- commands from the app ----
  window.reader = {
    goTo: function (n) {
      if (!flip) return;
      closeZoom();
      var i = Math.max(0, Math.min(total - 1, n - 1));
      loadAround(i);
      flip.turnToPage(i);
      current = i;
      send({ type: 'page', page: i + 1, total: total, spread: flip.getOrientation() === 'landscape' });
    },
    next: function () { turn(1); },
    prev: function () { turn(-1); },
    zoomIn: function () { step(1.5); },
    zoomOut: function () { step(1 / 1.5); },
    closeZoom: closeZoom
  };

  var resizeTimer = null, lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (Math.abs(window.innerWidth - lastW) < 2 && Math.abs(window.innerHeight - lastH) < 2) return;
      lastW = window.innerWidth; lastH = window.innerHeight;
      closeZoom(); // the phone was turned: start again from the whole page
      build();
    }, 250);
  });

  if (!total) { send({ type: 'error', message: 'No pages' }); return; }
  build();
})();
</script>
</body></html>`;
}
