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
 * Commands from React Native: window.reader.goTo(n), .next(), .prev()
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
  #zoom { position:fixed; inset:0; background:#111; display:none; overflow:hidden; z-index:50; touch-action:none; }
  #zoom img { position:absolute; left:0; top:0; transform-origin:0 0; will-change:transform; max-width:none; }
  #zclose { position:fixed; top:calc(env(safe-area-inset-top) + 12px); right:14px; z-index:60; width:44px; height:44px; border-radius:22px;
            background:rgba(0,0,0,.55); color:#fff; font:28px/44px sans-serif; text-align:center; display:none; }
</style>
</head>
<body>
<div id="stage"><div id="book"></div></div>
<div id="spin"></div>
<div id="zoom"><img id="zimg" alt=""></div>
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
  //   double tap → zoom
  var down = null, lastTap = 0, tapTimer = null;
  var stageEl = document.getElementById('stage');
  stageEl.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary) return;
    down = { x: e.clientX, y: e.clientY, t: Date.now() };
  });
  stageEl.addEventListener('pointercancel', function () { down = null; });
  stageEl.addEventListener('pointerup', function (e) {
    if (!down || !e.isPrimary || !flip) { down = null; return; }
    var dx = e.clientX - down.x, dy = e.clientY - down.y, dt = Date.now() - down.t;
    down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      clearTimeout(tapTimer); lastTap = 0;
      turn(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) > 12 || dt > 400) return;
    var x = e.clientX, W = window.innerWidth, now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer); lastTap = 0;
      openZoom(pageIndexAt(x), e.clientX, e.clientY);
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(function () {
      if (x < W * 0.22) turn(-1);
      else if (x > W * 0.78) turn(1);
    }, 260);
  });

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

  function pageIndexAt(x) {
    var spread = flip.getOrientation() === 'landscape';
    var i = flip.getCurrentPageIndex();
    if (!spread || i === 0) return i;
    return x < window.innerWidth / 2 ? i : Math.min(total - 1, i + 1);
  }

  // ---- zoom view with pinch and pan ----
  var zoom = document.getElementById('zoom'), zimg = document.getElementById('zimg'), zclose = document.getElementById('zclose');
  var z = { s: 1, x: 0, y: 0, base: 1 }, pts = {}, pinch = null, panStart = null, zLastTap = 0;

  function applyZ() { zimg.style.transform = 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + z.s + ')'; }
  function clampZ() {
    var W = window.innerWidth, H = window.innerHeight;
    var iw = zimg.naturalWidth * z.s, ih = zimg.naturalHeight * z.s;
    z.x = iw <= W ? (W - iw) / 2 : Math.min(0, Math.max(W - iw, z.x));
    z.y = ih <= H ? (H - ih) / 2 : Math.min(0, Math.max(H - ih, z.y));
  }
  function fitZ() {
    var W = window.innerWidth, H = window.innerHeight;
    z.base = Math.min(W / zimg.naturalWidth, H / zimg.naturalHeight);
    z.s = z.base; clampZ(); applyZ();
  }
  function zoomAt(newS, cx, cy) {
    newS = Math.max(z.base, Math.min(z.base * 5, newS));
    z.x = cx - (cx - z.x) * (newS / z.s);
    z.y = cy - (cy - z.y) * (newS / z.s);
    z.s = newS; clampZ(); applyZ();
  }
  function openZoom(i, cx, cy) {
    zimg.onload = function () { fitZ(); zoomAt(z.base * 2.2, cx, cy); };
    zimg.src = pages[i].image;
    zoom.style.display = 'block'; zclose.style.display = 'block';
    send({ type: 'zoom', open: true });
  }
  function closeZoom() {
    zoom.style.display = 'none'; zclose.style.display = 'none'; zimg.removeAttribute('src');
    send({ type: 'zoom', open: false });
  }
  zclose.addEventListener('click', closeZoom);
  zoom.addEventListener('pointerdown', function (e) {
    zoom.setPointerCapture(e.pointerId);
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2) {
      var a = pts[ids[0]], b = pts[ids[1]];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: z.s };
      panStart = null;
    } else if (ids.length === 1) {
      panStart = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, t: Date.now() };
    }
  });
  zoom.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2 && pinch) {
      var a = pts[ids[0]], b = pts[ids[1]];
      zoomAt(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (ids.length === 1 && panStart) {
      z.x = panStart.zx + (e.clientX - panStart.x); z.y = panStart.zy + (e.clientY - panStart.y);
      clampZ(); applyZ();
    }
  });
  function endPointer(e) {
    var wasTap = panStart && Date.now() - panStart.t < 300 && Math.abs(e.clientX - panStart.x) + Math.abs(e.clientY - panStart.y) < 10;
    delete pts[e.pointerId];
    if (Object.keys(pts).length < 2) pinch = null;
    if (Object.keys(pts).length === 0) panStart = null;
    if (wasTap) {
      var now = Date.now();
      if (now - zLastTap < 300) { zLastTap = 0; if (z.s > z.base * 1.05) { fitZ(); } else { zoomAt(z.base * 2.5, e.clientX, e.clientY); } }
      else zLastTap = now;
    }
  }
  zoom.addEventListener('pointerup', endPointer);
  zoom.addEventListener('pointercancel', endPointer);

  // ---- commands from the app ----
  window.reader = {
    goTo: function (n) {
      if (!flip) return;
      var i = Math.max(0, Math.min(total - 1, n - 1));
      loadAround(i);
      flip.turnToPage(i);
      current = i;
      send({ type: 'page', page: i + 1, total: total, spread: flip.getOrientation() === 'landscape' });
    },
    next: function () { turn(1); },
    prev: function () { turn(-1); },
    closeZoom: closeZoom
  };

  var resizeTimer = null, lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (Math.abs(window.innerWidth - lastW) < 2 && Math.abs(window.innerHeight - lastH) < 2) return;
      lastW = window.innerWidth; lastH = window.innerHeight;
      if (zoom.style.display === 'block') fitZ();
      build();
    }, 250);
  });

  if (!total) { send({ type: 'error', message: 'No pages' }); return; }
  build();
})();
</script>
</body></html>`;
}
