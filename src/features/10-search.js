/* 10-search: "Search for everything". Top-bar button (⌘K / Ctrl+K / "/" on desktop) opens a full-screen sheet that
   searches every piece of trip data, then jumps to the result with a highlight pulse.
   Talks to the core only through window.SJ. Exposes window.SJSearch = {open, close, pulse, jump}. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function strip(h) { return String(h == null ? '' : h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() }
function norm(s) { return strip(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '') }

/* ---------- jumping + the highlight pulse ---------- */
function visible(el) { return el && el.getClientRects().length && el.offsetParent !== null }
function waitFor(fn, ms) {
  return new Promise(function (res) {
    var t0 = Date.now();
    (function tick() { var el = fn(); if (el && visible(el)) return res(el); if (Date.now() - t0 > (ms || 1500)) return res(el || null); setTimeout(tick, 60) })();
  });
}
function topOffset() {
  var tb = $('.topbar'), h = tb ? tb.getBoundingClientRect().height : 60;
  if (SJ.cur() === 'days') { var db = $('.daybar'); if (db) h += db.getBoundingClientRect().height }
  return h + 14;
}
function scrollToEl(el, where) {
  var r = el.getBoundingClientRect(), off = topOffset();
  var y = r.top + window.scrollY - off;
  if (where === 'center') { var room = innerHeight - off; if (r.height < room) y -= (room - r.height) / 2.6 }
  window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
}
function pulse(el) {
  if (!el) return;
  el.classList.remove('sj-pulse'); void el.offsetWidth; el.classList.add('sj-pulse');
  clearTimeout(el._sjp); el._sjp = setTimeout(function () { el.classList.remove('sj-pulse') }, 2300);
}
/* go somewhere, wait for the target to exist, scroll it under the bars, pulse it */
function jump(tab, find, after) {
  SJ.go(tab);
  return waitFor(find, 1800).then(function (el) {
    if (!el) return null;
    var d = el.closest('details'); if (d && !d.open) d.open = true;
    requestAnimationFrame(function () { scrollToEl(el, 'center'); pulse(el); SJ.buzz(8); if (after) after(el) });
    return el;
  });
}
function byText(sel, txt, up) {
  var want = norm(txt);
  var el = $$(sel).filter(function (e) { return norm(e.textContent) === want })[0] || $$(sel).filter(function (e) { return norm(e.textContent).indexOf(want) === 0 })[0];
  return el && up ? el.closest(up) : el;
}

/* ---------- the index ---------- */
var IDX = null;
function add(list, g, icon, title, sub, extra, act) {
  list.push({ g: g, i: icon, t: strip(title), s: strip(sub), n: norm(title), h: norm([title, sub, extra].join(' ')), go: act });
}
function build() {
  var L = [];
  /* help: the walkthrough */
  add(L, 'Help', '🧭', 'Show me around', 'A 1-minute tour of the site', 'tour help walkthrough demo guide how does this work show me around', function () {
    if (window.SJTour) window.SJTour.start(); else SJ.toast('The tour isn\'t loaded. Classic.');
  });
  /* pages */
  $$('#dtabs [data-go]').forEach(function (b) {
    var id = b.dataset.go, sec = document.getElementById(id);
    add(L, 'Pages', '📄', b.textContent, 'Open the ' + b.textContent + ' tab', (sec && sec.dataset.title) || '', function () { SJ.go(id) });
  });
  add(L, 'Pages', '🐸', 'The coquí hunt', 'Five frogs hidden on the site', 'coqui frog eggs hidden secret golden', function () { jump('overview', function () { return $('.eggs-card') }) });
  add(L, 'Pages', '🌗', 'Dark mode', 'Bio bay night. Tap empty space to glow', 'dark mode light theme night bio', function () { var b = $('#themeBtn'); if (b) b.click() });
  add(L, 'Pages', '🌅', 'Welcome screen', 'Back to the opening screen', 'welcome start intro gate opening home screen sun', function () { location.href = location.pathname });
  /* days + stops */
  T.days.forEach(function (d, i) {
    add(L, 'Days', '📅', d.date_short + ' · ' + d.title, d.glance, [d.dow, d.date_long, d.chip, d.intro, 'day ' + (i + 1)].join(' '), function () {
      jump('d' + i, function () { return $('#day' + i + ' .daybanner') });
    });
    d.stops.forEach(function (s) {
      add(L, 'Stops', s.star ? '⭐' : '📍', s.title, d.dow + ' ' + (s.time || '') + ' · ' + strip(s.text).slice(0, 90), [s.text, (s.chips || []).join(' '), d.title, d.date_short, (s.links || []).map(function (l) { return l.label }).join(' ')].join(' '), function () {
        jump('d' + i, function () { return document.getElementById(s.id) });
      });
    });
  });
  /* activities + their options */
  T.activities.forEach(function (a) {
    add(L, 'Plans', a.emoji || '🗳️', a.title, (a.status === 'vote' ? 'Up for a vote · ' : 'Definite · ') + a.summary, [a.facts.join(' '), a.caveat, 'vote'].join(' '), function () {
      jump('plans', function () { return document.getElementById('act-' + a.id) });
    });
    (a.options || []).forEach(function (o, k) {
      add(L, 'Plans', '↳', o.name, a.title + ' · ' + [o.price, o.duration].filter(Boolean).join(' · '), [o.note, o.url_label].join(' '), function () {
        jump('plans', function () { return $$('#act-' + a.id + ' .opt')[k] });
      });
    });
  });
  /* the dinner vote (89c) */
  if (T.dinnervote) add(L, 'Plans', '🍽️', 'Dinner vote: how fancy?', 'Sun + Thu dinners · up for a vote', 'dinner vote fancy casual cook caterer chef vianda mario pagan sunday thursday', function () {
    jump('plans', function () { return document.getElementById('dinnerVote') });
  });
  /* food */
  var F = T.food;
  function foodItem(x, label) {
    add(L, 'Food', label === 'Dinner' ? '🍽️' : label === 'Nightlife' ? '🍸' : '☕', x.name, (label === 'Dinner' ? x.dow + ' ' + x.dnum + ' dinner' : label) + ' · ' + [x.area, x.cuisine, x.price].filter(Boolean).join(' · '), [x.text, x.order, label, 'eat restaurant'].join(' '), function () {
      jump('food', function () { return byText('#foodWrap .fitem h4', x.name, '.fitem') });
    });
  }
  F.nights.forEach(function (x) { foodItem(x, 'Dinner') });
  (F.casual || []).forEach(function (x) { foodItem(x, 'Casual') });
  (F.nightlife || []).forEach(function (x) { foodItem(x, 'Nightlife') });
  /* places (map) */
  T.places.forEach(function (p) {
    add(L, 'Places', '📍', p.name, 'On the map · ' + strip(p.note).slice(0, 90), [p.short, p.note, p.cat].join(' '), function () {
      jump('map-tab', function () { return $('#mapRail [data-fly="' + p.id + '"]') }, function (b) {
        b.click(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
        var m = $('#map'); if (m) setTimeout(function () { scrollToEl(m.closest('.mapwrap') || m) }, 30);
      });
    });
  });
  /* booking */
  T.booking.forEach(function (b) {
    add(L, 'Booking', b.done ? '✅' : b.urgency === 'now' ? '🔴' : '🟡', b.title, (b.done ? 'Done' : b.when || '') + (b.owner ? ' · ' + b.owner : ''), [b.text, b.url_label, 'book booking todo'].join(' '), function () {
      jump('booking', function () { var t = $('[data-tick="' + b.id + '"]'); return t && t.closest('.bk-item') });
    });
  });
  /* packing */
  T.packing.lists.forEach(function (l) {
    l.items.forEach(function (it, k) {
      add(L, 'Packing', '🧳', it, 'Packing · ' + l.title, 'pack bring', function () {
        jump('packing', function () { return $('[data-pk="' + l.id + k + '"]') });
      });
    });
  });
  (T.packing.weather || []).forEach(function (w) {
    add(L, 'Packing', '☀️', w[0] + ': ' + w[1], w[2], 'weather temperature forecast', function () { jump('packing', function () { return $('#packingWrap .grid.g3') }) });
  });
  /* people */
  T.people.forEach(function (p) {
    add(L, 'People', '👤', p.name, (p.slug === SJ.who() ? 'You. ' : '') + (p.note || ''), 'person crew who ' + p.slug, function () {
      jump('overview', function () { return $('#crew .p[data-slug="' + p.slug + '"]') });
    });
  });
  /* the house */
  var H = T.house;
  add(L, 'The house', '🏡', H.name, H.area + ' · ' + H.blurb, 'house airbnb lodging stay pool', function () { SJ.go('lodging') });
  add(L, 'The house', '🔑', 'Check in / check out', H.checkin_day + ' ' + H.checkin_time + ' · ' + H.checkout_day + ' ' + H.checkout_time, 'checkin checkout arrive leave', function () {
    jump('lodging', function () { return $('#lodgingWrap .checkio') });
  });
  H.facts.concat(H.notes).forEach(function (f) {
    add(L, 'The house', '🏠', f[0], strip(f[1]) || 'Not filled in yet', 'house', function () {
      jump('lodging', function () { var dt = byText('#lodgingWrap .kv dt', f[0]); return dt && dt.closest('.card') });
    });
  });
  H.rooms.forEach(function (r, k) {
    add(L, 'The house', '🛏️', r.room, r.beds + ' · ' + (r.who || 'Unassigned'), 'bed room sleep bunk', function () {
      jump('lodging', function () { return $$('#lodgingWrap .room')[k] });
    });
  });
  H.money.forEach(function (m) {
    add(L, 'The house', '💸', m[0], m[1], 'money split cost price pay', function () {
      jump('lodging', function () { var dt = byText('#lodgingWrap .kv dt', m[0]); return dt && dt.closest('.card') });
    });
  });
  /* flights + getting around */
  T.flights.legs.forEach(function (f, k) {
    add(L, 'Getting there', '✈️', f.dir + ': ' + f.from + ' → ' + f.to, f.date + ' · ' + f.dep + ' → ' + f.arr + ' · ' + (f.booked ? 'Booked' : 'Not booked'), [f.from_city, f.to_city, f.chips.join(' '), 'flight fly plane frontier'].join(' '), function () {
      jump('travel', function () { return $$('#travelWrap .flight')[k] });
    });
  });
  T.getting_around.forEach(function (g) {
    add(L, 'Getting there', '🚕', g.title, strip(g.text).slice(0, 100), g.text + ' uber car taxi', function () {
      jump('travel', function () { return byText('#travelWrap .card h3', g.title, '.card') });
    });
  });
  return L;
}

/* ---------- matching ---------- */
function search(q) {
  var qn = norm(q).trim(); if (!qn) return [];
  if (!IDX) IDX = build();
  var toks = qn.split(/\s+/);
  var out = [];
  IDX.forEach(function (it) {
    for (var i = 0; i < toks.length; i++) if (it.h.indexOf(toks[i]) < 0) return;
    var sc = 0;
    if (it.n === qn) sc += 100; else if (it.n.indexOf(qn) === 0) sc += 60; else if (new RegExp('\\b' + qn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(it.n)) sc += 40; else if (it.n.indexOf(qn) >= 0) sc += 25;
    var sn = norm(it.s);
    toks.forEach(function (t) { if (it.n.indexOf(t) >= 0) sc += 8; else if (sn.indexOf(t) >= 0) sc += 3 });
    if (it.g === 'Pages' && sc < 25) sc -= 5; /* a page only wins on its own name */
    if (it.g === 'Help') sc += 30; /* "tour"/"help" should land on the walkthrough first */
    out.push({ it: it, sc: sc });
  });
  out.sort(function (a, b) { return b.sc - a.sc });
  return out.slice(0, 60).map(function (x) { return x.it });
}
function mark(text, q) {
  var toks = norm(q).split(/\s+/).filter(Boolean), s = esc(text);
  if (!toks.length) return s;
  /* highlight on a diacritic-free copy, mapped back by index (NFD keeps lengths equal for the letters we use) */
  var plain = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (plain.length !== text.length) return s;
  var hit = new Array(text.length);
  toks.forEach(function (t) { var i = 0; while ((i = plain.indexOf(t, i)) >= 0) { for (var k = i; k < i + t.length; k++) hit[k] = 1; i += t.length } });
  var out = '', on = false;
  for (var i = 0; i < text.length; i++) { if (hit[i] && !on) { out += '<mark>'; on = true } if (!hit[i] && on) { out += '</mark>'; on = false } out += esc(text[i]) }
  return out + (on ? '</mark>' : '');
}

/* ---------- UI ---------- */
var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
var btn = document.createElement('button');
btn.className = 'icon-b tap sjs-btn'; btn.id = 'searchBtn'; btn.type = 'button';
btn.setAttribute('aria-label', 'Search everything');
btn.innerHTML = ICON + '<span class="sjs-lbl">Search</span><kbd>' + (isMac ? '⌘K' : 'Ctrl K') + '</kbd>';
var tr = $('.top-right'); if (tr) tr.insertBefore(btn, tr.firstChild);

var ov = document.createElement('div');
ov.id = 'sjSearch'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Search');
ov.innerHTML = '<div class="sjs-panel"><div class="sjs-bar">' + ICON +
  '<input id="sjsQ" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search the whole trip" aria-label="Search the whole trip" aria-controls="sjsList">' +
  '<button class="sjs-x tap" type="button" aria-label="Close search">Close</button></div>' +
  '<div class="sjs-list" id="sjsList" role="listbox"></div>' +
  '<div class="sjs-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div></div>';
document.body.appendChild(ov);
var q = $('#sjsQ'), list = $('#sjsList'), res = [], act = 0, lastFocus = null;

var SUGG = ['show me around', 'beer pong', 'dinner vote', 'flights', 'sunscreen', 'bunk', 'Uber', 'La Placita'];
function empty() {
  list.innerHTML = '<div class="sjs-empty"><div class="sjs-h">Try</div><div class="sjs-chips">' +
    SUGG.map(function (s) { return '<button class="chip tap" type="button" data-sq="' + esc(s) + '">' + esc(s) + '</button>' }).join('') +
    '</div><p class="muted">Days, stops, plans, food, the house, flights, booking, packing, people, the map. All of it.</p></div>';
  res = [];
}
function render() {
  var v = q.value;
  if (!v.trim()) return empty();
  res = search(v); act = 0;
  if (!res.length) { list.innerHTML = '<div class="sjs-empty"><p><b>Nothing for "' + esc(v) + '".</b></p><p class="muted">Either it\'s not in the plan, or you spelled it like a text at 2 AM.</p></div>'; return }
  var html = '', n = 0, by = {}, all = res;
  res.forEach(function (r) { (by[r.g] = by[r.g] || []).push(r) });
  res = [];
  /* groups in order of their best hit (results are already sorted), Help pinned first */
  var order = [];
  all.forEach(function (r) { if (order.indexOf(r.g) < 0) order.push(r.g) });
  if (order.indexOf('Help') > 0) { order.splice(order.indexOf('Help'), 1); order.unshift('Help') }
  order.forEach(function (g) {
    var arr = by[g]; if (!arr) return;
    var more = arr.length > 8; arr = arr.slice(0, 8);
    html += '<div class="sjs-h">' + esc(g) + '</div>';
    arr.forEach(function (r) {
      html += '<button class="sjs-r tap" type="button" role="option" id="sjsr' + n + '" data-i="' + n + '"><span class="sjs-i" aria-hidden="true">' + esc(r.i) + '</span><span class="sjs-t"><b>' + mark(r.t, v) + '</b>' + (r.s ? '<small>' + mark(r.s.length > 120 ? r.s.slice(0, 118) + '…' : r.s, v) + '</small>' : '') + '</span><span class="sjs-go" aria-hidden="true">↵</span></button>';
      res.push(r); n++;
    });
    if (more) html += '<div class="sjs-more muted">More in ' + esc(g) + '. Be more specific.</div>';
  });
  list.innerHTML = html; setAct(0);
}
function setAct(i) {
  if (!res.length) return;
  act = (i + res.length) % res.length;
  $$('.sjs-r', list).forEach(function (b, k) { b.classList.toggle('on', k === act); b.setAttribute('aria-selected', k === act) });
  var el = $('#sjsr' + act); if (el) { el.scrollIntoView({ block: 'nearest', behavior: 'instant' }); q.setAttribute('aria-activedescendant', el.id) }
}
function choose(i) {
  var r = res[i]; if (!r) return;
  close(true); SJ.buzz(10);
  setTimeout(function () { r.go() }, 40);
}
function open(prefill) {
  if (document.body.classList.contains('gated')) return;
  if (!IDX) IDX = build();
  lastFocus = document.activeElement;
  ov.classList.add('on'); document.documentElement.classList.add('sjs-lock');
  if (prefill != null) q.value = prefill;
  render();
  setTimeout(function () { q.focus(); q.select() }, 30);
  SJ.buzz(6);
}
function close(keepFocus) {
  if (!ov.classList.contains('on')) return;
  ov.classList.remove('on'); document.documentElement.classList.remove('sjs-lock');
  q.blur(); if (!keepFocus && lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }) } catch (e) { }
}
btn.addEventListener('click', function () { open() });
ov.addEventListener('click', function (e) {
  if (e.target === ov || e.target.closest('.sjs-x')) return close();
  var c = e.target.closest('[data-sq]'); if (c) { q.value = c.dataset.sq; render(); q.focus(); return }
  var r = e.target.closest('.sjs-r'); if (r) choose(+r.dataset.i);
});
list.addEventListener('mousemove', function (e) { var r = e.target.closest('.sjs-r'); if (r && +r.dataset.i !== act) setAct(+r.dataset.i) });
q.addEventListener('input', render);
q.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); setAct(act + 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(act - 1) }
  else if (e.key === 'Enter') { e.preventDefault(); choose(act) }
  else if (e.key === 'Escape') { e.preventDefault(); close() }
});
document.addEventListener('keydown', function (e) {
  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); ov.classList.contains('on') ? close() : open(); return }
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !ov.classList.contains('on')) {
    var t = e.target; if (t && (t.closest('input,textarea,select,[contenteditable="true"]'))) return;
    e.preventDefault(); open();
  }
  if (e.key === 'Escape' && ov.classList.contains('on')) close();
});
/* swipe the sheet down on phones to close (only from the bar, so the list still scrolls) */
var sy = null;
$('.sjs-bar', ov).addEventListener('touchstart', function (e) { sy = e.touches[0].clientY }, { passive: true });
$('.sjs-bar', ov).addEventListener('touchend', function (e) { if (sy != null && e.changedTouches[0].clientY - sy > 70) close(); sy = null });
/* names change with who you are ("You."), so rebuild lazily */
document.addEventListener('sj:who', function () { IDX = null });

window.SJSearch = { open: open, close: close, pulse: pulse, jump: jump, scrollToEl: scrollToEl };
