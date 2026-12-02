/* 96s-sky (Phase 4, Dec 2): the Days tab's sky follows the time of the stop you're reading, and stops pinch up from the
   bottom edge as they scroll in. Proto: research/proto/look/days.html ("Review pass" pick #1).
   - Sky: one fixed layer (#dsky) with two CSS vars, only while the Days tab is open. The hour comes from trip.json
     (start, else time with AM/PM picked so it falls before end), interpolated between the stop at ~45% of the screen and
     the next one, then mapped through keyframes: peach afternoon → dusk ~7 → navy + stars ~10:30 → black late. Light and
     dark mode have their own keyframes; dark stays in the bio-bay navy range so the sparkles and tap glows still read.
     Own plans / unknown stops parse their .tm text. Light mode at night flips the bare text (intro, times) to light.
   - Sun/moon: a small arc in the sticky day bar, with the stop's real time under it.
   - Genie: li.stop gets --e (0→1) from its distance to the bottom edge (above the phone tab bar). Only the bottom ~16%
     (min 110 px) pinches, so cards are readable at rest. Transform/opacity only, on the li (the card itself carries the
     tilt's transform). Not in Compact mode, not with reduced motion.
   - Work happens in one rAF per scroll/resize event while Days is open; nothing runs idle or on other tabs. */
(function () {
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, reduce = SJ.reduce;
var days = document.getElementById('days'), rail = document.getElementById('daysRail'), bar = days && days.querySelector('.daybar');
if (!days || !rail || !bar) return;
var root = document.documentElement;

/* ---------- hours per stop ---------- */
function hhmm(v) { var m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); return m ? +m[1] + m[2] / 60 : null }
function startHour(s) {
  var st = hhmm(s.start); if (st != null) return st;
  var t = hhmm(s.time), e = hhmm(s.end); if (t == null) return null; if (e == null) return t;
  t = t % 12; var a = (e - t + 24) % 24 || 24, b = (e - t - 12 + 24) % 24 || 24; return a <= b ? t : t + 12;
}
var HOUR = {};
T.days.forEach(function (d) { d.stops.forEach(function (s) { var h = startHour(s); if (h != null && s.id) HOUR[s.id] = h }) });
function parseTm(txt, prev) {
  var m = /(\d{1,2}):(\d{2})\s*(am|pm|a|p)?/i.exec(txt || ''); if (!m) return null;
  var h = +m[1] % 12 + m[2] / 60;
  if (m[3]) return h + (/p/i.test(m[3]) ? 12 : 0);
  if (prev == null) return h < 6 ? h + 12 : h;
  /* no AM/PM: the reading that comes right after the previous stop */
  var c = [h, h + 12, h + 24].filter(function (x) { return x >= prev - .5 }); return c.length ? c[0] : h + 12;
}
/* the li.stop list for the open day, with an hour each (unwrapped past midnight so 1 AM sorts after 10 PM) */
var cache = { day: -1, list: [], hs: [] };
function stopsOf(di) {
  if (cache.day === di && cache.list.length && cache.list[0].isConnected) return cache;
  var lis = [].slice.call(document.querySelectorAll('#day' + di + ' .tl > li.stop')).filter(function (li) { return li.offsetParent !== null || li.getClientRects().length });
  var hs = [], prev = null;
  lis.forEach(function (li) {
    var h = HOUR[li.id]; if (h == null) { var tm = li.querySelector('.tm'); h = parseTm(tm && tm.textContent, prev) }
    if (h == null) h = prev == null ? 12 : prev;
    while (prev != null && h < prev - 3) h += 24;
    hs.push(h); prev = h;
  });
  cache = { day: di, list: lis, hs: hs }; return cache;
}
new MutationObserver(function () { cache.day = -1; kick() }).observe(rail, { childList: true, subtree: true });

/* ---------- sky ---------- */
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] }
function keys(a) { return a.map(function (k) { return [k[0], hex(k[1]), hex(k[2]), k[3] || 0] }) }
/* [hour, top, bottom, stars 0-1] */
var LIGHT = keys([[0, '#04101A', '#0A2533', 1], [4.5, '#0B1D33', '#2A2F4F', .8], [6, '#F7A99A', '#FFE3C4'], [8, '#CDEAF2', '#FFF4E6'], [12, '#BFE6F2', '#FFF7EC'], [15.5, '#FFE2B8', '#FFF4E6'],
  [17.4, '#FFC9A0', '#FFE6CC'], [18.5, '#F59A7A', '#FFD2A8'], [19.3, '#C45A86', '#F49A7C', .1], [20.2, '#2B3566', '#6B4F86', .5], [21.5, '#0A2034', '#16324A', .9], [24, '#04101A', '#0A2533', 1]]);
var DARK = keys([[0, '#02080D', '#04121A', 1], [4.5, '#060F1C', '#0A1626', .8], [6, '#2A1E33', '#0B1E2A', .3], [8, '#0C2A3A', '#06161F', .05], [12, '#0E3142', '#071A24'], [16, '#13293A', '#06161F'],
  [18.3, '#2B2240', '#0A1A26', .2], [19.4, '#1C1A3A', '#071824', .5], [21, '#050F1C', '#06141D', .9], [24, '#02080D', '#04121A', 1]]);
function mix(a, b, k) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * k) }) }
function at(K, h) {
  h = ((h % 24) + 24) % 24; var i = 0; for (; i < K.length - 2; i++) if (h < K[i + 1][0]) break;
  var a = K[i], b = K[i + 1], k = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  return { top: mix(a[1], b[1], k), bot: mix(a[2], b[2], k), stars: a[3] + (b[3] - a[3]) * k };
}

/* ---------- DOM ---------- */
var sky = document.createElement('div'); sky.id = 'dsky'; sky.setAttribute('aria-hidden', 'true'); sky.innerHTML = '<i class="ds-stars"></i>';
document.body.insertBefore(sky, document.body.firstChild);
var stars = sky.firstChild;
var clk = document.createElement('div'); clk.className = 'dclock'; clk.setAttribute('aria-hidden', 'true');
clk.innerHTML = '<svg viewBox="0 0 60 30"><path d="M4 28A26 26 0 0 1 56 28"/><circle class="ds-orb" r="5" cx="4" cy="28"/></svg><b>--:--</b>';
bar.insertBefore(clk, bar.firstChild); bar.classList.add('has-clock');
var orb = clk.querySelector('.ds-orb'), tmEl = clk.querySelector('b');

function fmt(h) { h = ((h % 24) + 24) % 24; var hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { hh = (hh + 1) % 24; mm = 0 } return (hh % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + (hh < 12 ? 'a' : 'p') }
var lastH = -99, lastStars = '', lastDark = null, lastLabel = '', night = null;
function paint(h, label) {
  var dk = root.getAttribute('data-theme') === 'dark';
  if (label !== lastLabel) { tmEl.textContent = label; lastLabel = label }
  if (Math.abs(h - lastH) < .03 && dk === lastDark) return; lastH = h; lastDark = dk;
  var s = at(dk ? DARK : LIGHT, h);
  sky.style.setProperty('--sky1', 'rgb(' + s.top + ')'); sky.style.setProperty('--sky2', 'rgb(' + s.bot + ')');
  bar.style.setProperty('--skybar', 'rgb(' + s.bot + ')'); /* on the bar, not :root: a :root custom property restyles the whole page every frame */
  var so = (s.stars * (dk ? .55 : .85)).toFixed(2); if (so !== lastStars) { stars.style.opacity = so; lastStars = so }
  var lum = s.bot[0] * .3 + s.bot[1] * .59 + s.bot[2] * .11, nt = !dk && lum < 150;
  if (nt !== night) { night = nt; root.classList.toggle('dsky-night', nt) }
  /* sun from 6 AM to 6:40 PM on the arc, moon the rest */
  var hh = ((h % 24) + 24) % 24, day = hh >= 6 && hh <= 18.7, t = day ? (hh - 6) / 12.7 : ((hh < 6 ? hh + 24 : hh) - 18.7) / 11.3, th = Math.PI * (1 - t);
  orb.setAttribute('cx', (30 + 26 * Math.cos(th)).toFixed(1)); orb.setAttribute('cy', (28 - 26 * Math.sin(th)).toFixed(1));
  clk.classList.toggle('moon', !day);
}

/* ---------- the frame: genie + current stop + sky ---------- */
var onDays = false, raf = 0, curLi = null, gen = [], compact = false;
var bbar = document.getElementById('bottombar');
function bottomEdge() { var r = bbar ? bbar.getBoundingClientRect() : null; return r && r.height && r.top > innerHeight * .5 ? Math.min(innerHeight, r.top) : innerHeight } /* fixed, so offsetParent is always null: use its rect */
function frame() {
  raf = 0; if (!onDays) return;
  var di = SJ.curDay(), c = stopsOf(di), L = c.list; if (!L.length) return;
  var vb = bottomEdge(), zone = Math.max(110, innerHeight * .16), mid = innerHeight * .45, best = 0, bd = 1e9, rects = [];
  var useGenie = !reduce && !compact, keep = [];
  /* untransformed positions (offsetTop ignores the genie's own transform, so it can't feed back on itself) */
  var tl = L[0].offsetParent, base = tl ? tl.getBoundingClientRect().top : 0;
  for (var i = 0; i < L.length; i++) {
    var t0 = base + L[i].offsetTop, r = { top: t0, bottom: t0 + L[i].offsetHeight }; rects.push(r);
    if (useGenie && r.top < vb + 40 && r.bottom > 0) {
      var e = Math.min(1, Math.max(0, (vb - r.top) / zone));
      if (e < 1) { L[i].style.setProperty('--e', e.toFixed(3)); L[i].classList.add('gn'); keep.push(L[i]) }
    }
    var d = Math.abs(r.top + 30 - mid); if (d < bd) { bd = d; best = i }
  }
  /* straighten anything that left the band */
  for (var g = 0; g < gen.length; g++) if (keep.indexOf(gen[g]) < 0) { gen[g].classList.remove('gn'); gen[g].style.removeProperty('--e') }
  gen = keep;
  if (L[best] !== curLi) { if (curLi) curLi.classList.remove('ds-cur'); curLi = L[best]; curLi.classList.add('ds-cur') }
  /* above the first stop (banner on screen) it's the first stop's hour; otherwise interpolate toward the next stop */
  var h = c.hs[best], r0 = rects[best], nx = rects[best + 1];
  if (nx && r0.top + 30 < mid) { var k = Math.min(1, (mid - (r0.top + 30)) / Math.max(1, nx.top - r0.top)); h = h + (c.hs[best + 1] - h) * k }
  paint(h, fmt(c.hs[best]));
}
var paused = false;
function kick() { if (onDays && !raf && !paused) raf = requestAnimationFrame(frame) }
function sync() {
  var on = SJ.cur() === 'days';
  compact = days.classList.contains('cd-on');
  if (on !== onDays) {
    onDays = on; root.classList.toggle('dsky-on', on);
    if (!on) { root.classList.remove('dsky-night'); bar.style.removeProperty('--skybar'); night = null; gen.forEach(function (li) { li.classList.remove('gn'); li.style.removeProperty('--e') }); gen = []; if (raf) { cancelAnimationFrame(raf); raf = 0 } }
  }
  if (onDays) { cache.day = -1; kick(); setTimeout(kick, 380) } /* again after the day slide lands */
}
addEventListener('scroll', kick, { passive: true });
addEventListener('resize', kick);
document.addEventListener('sj:tab', function () { setTimeout(sync, 0) });
new MutationObserver(function () { lastDark = null; kick() }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
new MutationObserver(function () { var c = days.classList.contains('cd-on'); if (c !== compact) { compact = c; if (c) { gen.forEach(function (li) { li.classList.remove('gn'); li.style.removeProperty('--e') }); gen = [] } cache.day = -1; kick() } }).observe(days, { attributes: true, attributeFilter: ['class'] });
sync();
/* pause(true): A/B perf testing only (stops the work, hides the sky) */
window.SJSky = { hourOf: function (id) { return HOUR[id] }, at: function (h) { paint(h, fmt(h)) }, frame: frame, pause: function (p) { paused = !!p; sky.style.visibility = p ? 'hidden' : ''; gen.forEach(function (li) { li.classList.remove('gn') }); gen = []; kick() } };
})();
