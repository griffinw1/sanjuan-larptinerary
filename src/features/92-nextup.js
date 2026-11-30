/* 92-nextup: "Next up" card at the top of Home.
   During the trip (Mar 6–12, San Juan time) it shows what's on now and what's next, live, for whoever you are
   (stops you skipped are left out; your own + joined plans from the core's 'sjPersonal' cache are in).
   Before the trip it shows the first thing (the flight) and a "Scrub the week" slider: drag through the trip and
   the card shows what you'd be doing at that moment, with a haptic tick on every new stop.
   Testing: ?now=2027-03-08T10:00 (read as San Juan time) forces live mode. Read-only; writes nothing. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var $ = function (s, r) { return (r || document).querySelector(s) };
var AST = -4 * 60; /* Puerto Rico: UTC-4, no DST */
var DAY0 = Date.UTC(2027, 2, 6) - AST * 60000; /* Sat Mar 6, 00:00 AST, in ms */
var TRIP_START = new Date(T.countdown.start).getTime(), TRIP_END = new Date(T.countdown.end).getTime();

/* stop times have no AM/PM. First stop of a day is morning; after that, take the earliest reading that isn't
   more than 3 h before the previous stop (handles "1:45 horses" listed before "12:30 lunch" on Monday). */
function dayMins(d) {
  var prev = null;
  return d.stops.map(function (s, k) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s.time || '')); if (!m) return prev == null ? 9 * 60 : prev;
    var h = +m[1], mi = +m[2], base = (h % 12) * 60 + mi, c = h === 12 ? [720 + mi, mi] : [base, base + 720], v;
    if (prev == null) v = c[0];
    else { v = c.filter(function (x) { return x >= prev - 180 }).sort(function (a, b) { return a - b })[0]; if (v == null) v = c[1] }
    prev = v; return v;
  });
}
function strip(h) { var d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim() }
function clip(s, n) { return s.length > n ? s.slice(0, n - 1).replace(/[\s,.;:]+\S*$/, '') + '…' : s }
function fmt(ms) { var d = new Date(ms + AST * 60000), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM') }
function dayIdx(ms) { return Math.floor((ms - DAY0) / 86400000) }
function rel(ms) {
  var s = Math.round(ms / 1000); if (s < 60) return 'now';
  var m = Math.round(s / 60); if (m < 60) return 'in ' + m + ' min';
  var h = Math.floor(m / 60), mm = m % 60; if (h < 24) return 'in ' + h + ' h' + (mm ? ' ' + mm + ' min' : '');
  var d = Math.floor(h / 24); return 'in ' + d + ' day' + (d === 1 ? '' : 's');
}

/* the whole trip as one sorted list of {at, end, title, text, day, stop?, own?} for the current person */
function timeline() {
  var me = SJ.who(), out = [], P = LS.get('sjPersonal', {}) || {};
  T.days.forEach(function (d, di) {
    var mins = dayMins(d);
    d.stops.forEach(function (s, k) {
      if (me && SJ.isIn && !SJ.isIn(me, s)) return;
      var at = DAY0 + di * 86400000 + mins[k] * 60000;
      if (di === 0 && k === 0) at = TRIP_START; /* the flight time is Boston time; use the real takeoff */
      out.push({ at: at, title: s.title, text: clip(strip(s.text), 120), day: di, id: s.id, link: (s.links || [])[0], star: !!s.star });
    });
  });
  if (me && P[me]) {
    var add = function (c, owner) {
      var m = /^(\d{1,2}):(\d{2})$/.exec(c.t || ''); if (!m || !T.days[c.d]) return;
      out.push({ at: DAY0 + c.d * 86400000 + (+m[1] * 60 + +m[2]) * 60000, title: c.n, text: clip(c.x || '', 120), day: c.d, own: owner || 'you' });
    };
    (P[me].c || []).forEach(function (c) { add(c) });
    (P[me].j || []).forEach(function (k) { var a = k.split(':'), o = P[a[0]], c = o && (o.c || []).filter(function (x) { return x.id === a[1] })[0]; if (c) add(c, (SJ.PBY[a[0]] || {}).name) });
  }
  out.sort(function (a, b) { return a.at - b.at });
  out.forEach(function (e, i) {
    var nx = out[i + 1], cap = e.at + 5 * 3600000;
    e.end = nx && nx.day === e.day ? Math.min(nx.at, cap) : Math.min(cap, DAY0 + (e.day + 1) * 86400000 + 2 * 3600000);
  });
  return out;
}
function at(list, t) {
  var now = null, next = null;
  for (var i = 0; i < list.length; i++) { if (list[i].at <= t && t < list[i].end) now = list[i]; if (list[i].at > t) { next = list[i]; break } }
  return { now: now, next: next, i: now ? list.indexOf(now) : -1 };
}

function forced() { var m = /[?&]now=([0-9T:\-]+)/.exec(location.search); if (!m) return null; var v = Date.parse(m[1] + (m[1].length <= 16 ? ':00' : '') + '-04:00'); return isNaN(v) ? null : v - Date.now() }
var SKEW = forced();
function nowMs() { return Date.now() + (SKEW || 0) }

var card = document.createElement('section'); card.className = 'card nu-card'; card.id = 'nextUp'; card.setAttribute('aria-label', 'Next up');
function place() {
  if (document.getElementById('nextUp')) return;
  var wrap = $('#overview .wrap'); if (!wrap) return;
  var you = $('#youCard', wrap);
  /* live mode leads the page; before the trip it sits under the your-trip card */
  if (mode() === 'live') wrap.insertBefore(card, wrap.firstChild); else wrap.insertBefore(card, you ? you.nextSibling : wrap.firstChild);
}
function mode() { var n = nowMs(); return n < TRIP_START - 6 * 3600000 ? 'before' : n > TRIP_END + 12 * 3600000 ? 'after' : 'live' }

var LIST = [], scrub = null, lastKey = '';
function stopBlock(e, kind, t) {
  if (!e) return '';
  var d = T.days[e.day], when = kind === 'now' ? 'Until ' + fmt(e.end) : rel(e.at - t);
  return '<div class="nu-stop nu-' + kind + '">' +
    '<div class="nu-k">' + (kind === 'now' ? '<i class="nu-dot"></i>Now' : 'Next') + ' · ' + esc(d.dow + ' ' + fmt(e.at)) + '</div>' +
    '<h3 class="nu-t">' + (e.own ? '<span class="nu-own">' + (e.own === 'you' ? 'Your plan' : 'With ' + esc(e.own)) + '</span>' : '') + esc(e.title) + '</h3>' +
    (e.text && kind === 'now' ? '<p class="nu-x">' + esc(e.text) + '</p>' : '') +
    '<div class="nu-when">' + esc(when) + '</div>' +
    (kind === 'now' ? '<div class="nu-prog" aria-hidden="true"><i style="width:' + Math.max(2, Math.min(100, (t - e.at) / (e.end - e.at) * 100)).toFixed(1) + '%"></i></div>' : '') +
    '</div>';
}
function body(t, preview) {
  var r = at(LIST, t), di = Math.max(0, Math.min(T.days.length - 1, dayIdx(t))), d = T.days[di];
  var main = r.now || r.next;
  var gap = !r.now && r.next ? '<div class="nu-stop nu-free"><div class="nu-k">' + (preview ? esc(d.dow + ' ' + fmt(t)) : 'Right now') + '</div><h3 class="nu-t">Nothing on the plan.</h3><p class="nu-x">' + (dayIdx(r.next.at) === dayIdx(t) ? 'Pool\'s open.' : 'Sleep. Or don\'t.') + '</p></div>' : '';
  var acts = main ? '<div class="nu-acts"><button class="btn sm tap nu-open" data-nuday="' + main.day + '" data-nuid="' + esc(main.id || '') + '">Open ' + esc(T.days[main.day].dow) + ' →</button>' +
    (main.link && main.link.url ? '<a class="lk tap" href="' + esc(main.link.url) + '" target="_blank" rel="noopener">' + esc(main.link.icon || '↗') + ' ' + esc(main.link.label || 'Link') + '</a>' : '') + '</div>' : '';
  return (r.now ? stopBlock(r.now, 'now', t) : gap) + stopBlock(r.next, 'next', t) + acts;
}
function render() {
  LIST = timeline(); var m = mode(), t = nowMs();
  card.hidden = m === 'after';
  if (m === 'after') return;
  if (m === 'live') {
    card.classList.add('nu-live'); card.classList.remove('nu-pre');
    card.innerHTML = '<div class="nu-h"><span class="eyebrow">' + esc(T.days[Math.max(0, Math.min(6, dayIdx(t)))].date_long) + '</span><span class="nu-live-b"><i></i>Live</span></div>' + '<div class="nu-body">' + body(t) + '</div>';
    return;
  }
  card.classList.add('nu-pre'); card.classList.remove('nu-live');
  var first = LIST[0], lo = DAY0 + 6 * 3600000, hi = DAY0 + 6 * 86400000 + 9 * 3600000;
  if (scrub == null) scrub = LIST[1] ? LIST[1].at : first ? first.at : lo; /* the flight is already in the header */
  var ticks = T.days.map(function (d, i) { return '<span style="left:' + ((DAY0 + i * 86400000 + 12 * 3600000 - lo) / (hi - lo) * 100).toFixed(2) + '%">' + esc(d.dow) + '</span>' }).join('');
  card.innerHTML = '<div class="nu-h"><span class="eyebrow">Next up</span></div>' +
    (first ? '<div class="nu-first"><b>' + esc(first.title) + '</b><span>' + esc(T.days[first.day].date_short) + ', ' + esc(fmt(first.at)) + ' San Juan time · ' + esc(rel(first.at - t)) + '</span></div>' : '') +
    '<div class="nu-scrub"><div class="nu-sh"><span class="eyebrow">Scrub the week</span><span class="nu-hint">' + (SJ.who() ? 'Your version' : 'The group plan') + '</span></div>' +
    '<div class="nu-ctl"><button class="nu-step tap" data-nustep="-1" aria-label="Previous stop">‹</button>' +
    '<div class="nu-range"><input type="range" min="' + lo + '" max="' + hi + '" step="900000" value="' + scrub + '" aria-label="Pick a moment in the trip"><div class="nu-ticks">' + ticks + '</div></div>' +
    '<button class="nu-step tap" data-nustep="1" aria-label="Next stop">›</button></div>' +
    /* the controls sit above the result so they don't move under your thumb as the text changes */
    '<div class="nu-body" aria-live="polite">' + body(scrub, true) + '</div></div>';
  lastKey = keyAt(scrub);
}
function keyAt(t) { var r = at(LIST, t); return r.now ? 'n' + r.i : 'g' + (r.next ? LIST.indexOf(r.next) : 'x') }
function paintScrub() {
  var b = $('.nu-body', card); if (b) b.innerHTML = body(scrub, true);
  var inp = $('.nu-range input', card); if (inp && +inp.value !== scrub) inp.value = scrub;
  var k = keyAt(scrub); if (k !== lastKey) { lastKey = k; SJ.buzz(k.charAt(0) === 'n' ? 6 : 3) }
}
card.addEventListener('input', function (e) { if (!e.target.matches('.nu-range input')) return; scrub = +e.target.value; paintScrub() });
card.addEventListener('click', function (e) {
  var s = e.target.closest('[data-nustep]');
  if (s) {
    var dir = +s.dataset.nustep, r = at(LIST, scrub), tgt = null;
    if (dir > 0) tgt = LIST.filter(function (x) { return x.at > scrub })[0];
    else { var before = LIST.filter(function (x) { return x.at < (r.now ? r.now.at : scrub) }); tgt = before[before.length - 1] }
    if (tgt) { scrub = tgt.at; paintScrub(); SJ.buzz(8) } else SJ.buzz([4, 30, 4]);
    return;
  }
  var o = e.target.closest('[data-nuday]'); if (!o) return;
  SJ.buzz(8); var di = +o.dataset.nuday, id = o.dataset.nuid;
  SJ.go('days'); SJ.showDay(di);
  if (id && window.SJSearch) setTimeout(function () { var li = document.getElementById(id); if (li) { window.SJSearch.scrollToEl(li, 'center'); window.SJSearch.pulse(li) } }, 120);
});

place(); render();
document.addEventListener('sj:who', function () { scrub = null; render() });
document.addEventListener('sj:tab', function () { place(); if (SJ.cur() === 'overview' && mode() === 'live') render() });
setInterval(function () { if (SJ.cur() === 'overview' && document.visibilityState === 'visible' && mode() === 'live') render() }, 30000);
/* personal plans load from the store a moment after boot */
setTimeout(function () { if (mode() !== 'live') { var keep = scrub; render(); scrub = keep; paintScrub() } else render() }, 4000);
window.SJNextUp = { render: render, timeline: timeline, at: function (t) { return at(timeline(), t) } };
