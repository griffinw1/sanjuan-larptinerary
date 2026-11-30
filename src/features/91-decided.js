/* 91-decided: "Decided vs open" board on Home.
   One card that answers "what's actually settled?" by reading state the site already has:
   T.booking done flags, T.activities status, live activity votes (SJ.votes()), the restaurant-nights poll
   (86-nightspoll's localStorage cache 'sjNights'), flights legs, and the room drafts in T.house_layout.
   Read-only: it never writes to the shared store. When something newly crosses into Locked or "majority in"
   since this device last looked, it buzzes + confetti + one toast (remembered per device in 'sjDecSeen'). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS, N = T.people.length, MAJ = Math.floor(N / 2) + 1;
var $ = function (s, r) { return (r || document).querySelector(s) };
var BOOK = {}; (T.booking || []).forEach(function (b) { BOOK[b.id] = b });
/* activity → the booking item that would lock it */
var ACT_BOOK = { atv: 'carabali', horses: 'carabali', boat: 'fajardo', biobay: 'fajardo', jetski: 'jetski' };
var filter = LS.get('sjDecFilter', 'all'); if (['all', 'locked', 'leaning', 'open'].indexOf(filter) < 0) filter = 'all';

function names(list, max) {
  max = max || 4; var n = list.map(function (p) { return p.name });
  return n.length <= max ? n.join(', ') : n.slice(0, max).join(', ') + ' +' + (n.length - max);
}
function faces(list, max) {
  max = max || 6; return list.slice(0, max).map(function (p) { return SJ.avatar(p) }).join('') +
    (list.length > max ? '<span class="av dc-more">+' + (list.length - max) + '</span>' : '');
}
function items() {
  var out = [], V = SJ.votes() || {};
  /* the house */
  var h = BOOK.house;
  out.push({ id: 'house', ic: '🏠', t: 'The house', st: h && h.done ? 'locked' : 'open', tag: h && h.done ? 'Booked' : 'Open',
    d: h && h.done ? 'Booked by ' + (T.house.booked_by || 'Noah') + '. Free cancellation ends Feb 20.' : 'Not booked yet.', go: ['lodging'] });
  /* flights */
  var legs = (T.flights && T.flights.legs) || [], fb = legs.length && legs.every(function (l) { return l.booked });
  out.push({ id: 'flights', ic: '✈️', t: 'Flights', st: fb ? 'locked' : 'open', tag: fb ? 'Booked' : 'Not booked',
    d: fb ? 'Frontier, both ways.' : 'Found, not booked. Everyone buys their own seat.', go: ['travel'] });
  /* rooms */
  var L = T.house_layout, drafts = (L && L.layouts) || [];
  var assigned = L && (L.floors || []).some(function (f) { return (f.rooms || []).some(function (r) { return r.who && !/tentative/i.test(r.who) }) });
  out.push({ id: 'rooms', ic: '🛏️', t: 'Who sleeps where', st: assigned && !drafts.length ? 'locked' : drafts.length ? 'leaning' : 'open',
    tag: drafts.length ? drafts.length + ' drafts' : assigned ? 'Set' : 'Open',
    d: drafts.length ? drafts.map(function (x) { return x.name }).join(' or ') + '. Nothing picked.' : assigned ? 'Rooms are set.' : 'Unassigned.',
    go: ['lodging'] });
  /* activities: definite ones, then the vote */
  T.activities.forEach(function (a) {
    var bk = BOOK[ACT_BOOK[a.id]], t = { y: [], m: [], n: [], none: [] };
    T.people.forEach(function (p) { var v = (V[p.slug] || {})[a.id]; (v === 2 ? t.y : v === 1 ? t.m : v === 0 ? t.n : t.none).push(p) });
    var it = { id: 'a_' + a.id, ic: a.emoji || '•', t: a.title, go: ['plans', 'act-' + a.id], who: t.y };
    if (a.status === 'definite') { it.st = 'locked'; it.tag = 'Definite'; it.d = 'Happening regardless.'; it.who = null }
    else if (bk && bk.done) { it.st = 'locked'; it.tag = 'Booked'; it.d = t.y.length + ' in.' }
    else if (t.y.length >= MAJ) { it.st = 'leaning'; it.lean = 'yes'; it.tag = 'Majority in'; it.d = t.y.length + ' of ' + N + ' in. Needs booking.' }
    else if (t.n.length >= MAJ) { it.st = 'leaning'; it.lean = 'no'; it.tag = 'Majority out'; it.d = t.n.length + ' of ' + N + ' passed. Probably dead.' }
    else {
      it.st = 'open'; it.tag = t.y.length + ' in';
      it.d = t.y.length + ' in · ' + t.m.length + ' maybe · ' + t.n.length + ' pass' + (t.none.length ? '. Waiting on ' + names(t.none) + '.' : '.');
    }
    it.wait = it.st === 'locked' ? null : t.none; /* nobody owes a vote on something already locked */
    out.push(it);
  });
  /* restaurant nights poll (86-nightspoll keeps everyone's answers in localStorage) */
  var ans = LS.get('sjNights', {}) || {}, g = [0, 0, 0], ansd = 0;
  T.people.forEach(function (p) { var v = ans[p.slug]; if (v === 0 || v === 1 || v === 2) { g[v]++; ansd++ } });
  var top = g.indexOf(Math.max.apply(null, g)), label = ['no sit-down nights', 'one nice night', 'two nice nights'];
  out.push({ id: 'nights', ic: '🍽️', t: 'Nice dinners: how many', go: ['plans', 'nightsPoll'],
    st: ansd && g[top] >= MAJ ? 'leaning' : 'open', lean: 'yes', tag: ansd ? g[top] + ' say ' + top : 'No answers',
    d: ansd ? ansd + ' of ' + N + ' answered. Leaning ' + label[top] + '.' : 'Nobody has answered the poll.' });
  /* the private-room dinners booking */
  var nd = BOOK.nicedinners;
  if (nd) out.push({ id: 'dinners', ic: '🥂', t: 'Private-room dinners', st: nd.done ? 'locked' : 'open', tag: nd.done ? 'Booked' : 'Not booked',
    d: nd.done ? 'Both rooms booked.' : 'Picked, not booked. ' + (nd.when || ''), go: ['booking'] });
  /* everything else on the checklist, as one line */
  var all = T.booking || [], done = all.filter(function (b) { return b.done }).length;
  var next = all.filter(function (b) { return !b.done && b.urgency === 'now' })[0] || all.filter(function (b) { return !b.done })[0];
  out.push({ id: 'checklist', ic: '✅', t: 'Booking checklist', st: done === all.length ? 'locked' : 'open', tag: done + '/' + all.length,
    d: done === all.length ? 'All of it. Somehow.' : done + ' of ' + all.length + ' booked.' + (next ? ' Next: ' + next.title + '.' : ''), go: ['booking'] });
  return out;
}

var card = document.createElement('section'); card.className = 'card dc-card'; card.id = 'decidedBoard'; card.setAttribute('aria-label', 'Decided vs open');
var head = document.createElement('div'); head.className = 'sec-head dc-head';
head.innerHTML = '<div class="eyebrow">Where we\'re at</div><h2>Decided vs open</h2><p>What\'s settled, what\'s leaning, and who we\'re waiting on. Tap a row to go deal with it.</p>';
function place() {
  if (document.getElementById('decidedBoard')) return;
  var wrap = $('#overview .wrap'); if (!wrap) return;
  var hype = $('.hm-hype', wrap), anchor = hype ? hype.previousElementSibling : null;
  if (!anchor) { var crew = $('#crew', wrap); anchor = crew && crew.closest('.card') && crew.closest('.card').previousElementSibling }
  if (anchor) { wrap.insertBefore(head, anchor); wrap.insertBefore(card, anchor) } else { wrap.appendChild(head); wrap.appendChild(card) }
}

var ST = { locked: ['Locked', '🔒'], leaning: ['Leaning', '↗'], open: ['Open', '…'] };
var lastSig = '';
function render(force) {
  var list = items(), c = { locked: 0, leaning: 0, open: 0 };
  list.forEach(function (i) { c[i.st]++ });
  var sig = filter + '|' + (SJ.who() || '') + '|' + list.map(function (i) { return i.id + i.st + i.tag + i.d }).join(';');
  if (!force && sig === lastSig) return list; lastSig = sig;
  var tot = list.length, me = SJ.who();
  var bar = ['locked', 'leaning', 'open'].map(function (k) { return c[k] ? '<i class="dc-' + k + '" style="flex:' + c[k] + '"></i>' : '' }).join('');
  var chips = [['all', 'All', tot], ['locked', 'Locked', c.locked], ['leaning', 'Leaning', c.leaning], ['open', 'Open', c.open]].map(function (f) {
    return '<button class="dc-f tap' + (filter === f[0] ? ' on' : '') + '" data-dcf="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + f[1] + ' <b>' + f[2] + '</b></button>' }).join('');
  var rows = list.filter(function (i) { return filter === 'all' || i.st === filter }).map(function (i) {
    var owe = me && i.wait && i.wait.some(function (p) { return p.slug === me });
    return '<button class="dc-row tap dc-' + i.st + (i.lean === 'no' ? ' dc-no' : '') + '" data-dcgo="' + esc(i.go.join('|')) + '" data-dcid="' + esc(i.id) + '">' +
      '<span class="dc-ic" aria-hidden="true">' + esc(i.ic) + '</span>' +
      '<span class="dc-tx"><span class="dc-t">' + esc(i.t) + '</span><span class="dc-d">' + esc(i.d) + '</span>' +
      (i.who && i.who.length ? '<span class="faces dc-faces">' + faces(i.who) + '</span>' : '') +
      (owe ? '<span class="dc-owe">You haven\'t voted</span>' : '') + '</span>' +
      '<span class="dc-tag">' + esc(i.tag) + '</span><span class="dc-chev" aria-hidden="true">›</span></button>' }).join('') ||
    '<p class="dc-empty">Nothing here.</p>';
  card.innerHTML = '<div class="dc-sum"><div class="dc-big"><b>' + c.locked + '</b> locked · <b>' + c.leaning + '</b> leaning · <b>' + c.open + '</b> open</div>' +
    '<div class="dc-bar" aria-hidden="true">' + bar + '</div></div>' +
    '<div class="dc-fs" role="group" aria-label="Filter">' + chips + '</div><div class="dc-rows">' + rows + '</div>' +
    '<p class="dc-foot">Leaning = a majority (' + MAJ + ' of ' + N + ') voted the same way. Griffin still has to book it.</p>';
  return list;
}

/* celebrate things that newly locked / hit a majority since this device last looked */
function celebrate(list) {
  if (SJ.cur() !== 'overview' || document.visibilityState !== 'visible') return;
  var seen = LS.get('sjDecSeen', null), first = !seen; seen = seen || {};
  var wins = [];
  list.forEach(function (i) {
    var key = i.st + (i.lean === 'no' ? 'no' : ''), was = seen[i.id];
    if (!first && was && was !== key && (key === 'locked' || key === 'leaning')) wins.push(i);
    seen[i.id] = key;
  });
  LS.set('sjDecSeen', seen);
  if (!wins.length) return;
  var w = wins[0], row = card.querySelector('[data-dcid="' + w.id + '"]');
  var ua = navigator.userActivation; if (!ua || ua.hasBeenActive) SJ.buzz([12, 40, 12, 40, 24]); /* vibrate needs a prior tap */
  if (row) {
    row.classList.add('dc-win'); setTimeout(function () { row.classList.remove('dc-win') }, 1600);
    var r = row.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) SJ.confetti(26, r.left + r.width / 2, r.top + r.height / 2); else SJ.confetti(26);
  } else SJ.confetti(26);
  SJ.toast(w.st === 'locked' ? w.t + ' is locked in.' : w.lean === 'no' ? w.t + ': majority out.' : w.t + ': ' + w.tag.toLowerCase() + '. ' + w.d.split('.')[0] + '.', 3400);
}

card.addEventListener('click', function (e) {
  var f = e.target.closest('[data-dcf]');
  if (f) { filter = f.dataset.dcf; LS.set('sjDecFilter', filter); SJ.buzz(6); render(true); return }
  var r = e.target.closest('[data-dcgo]'); if (!r) return;
  var g = r.dataset.dcgo.split('|'); SJ.buzz(8);
  if (g[1] && window.SJSearch) window.SJSearch.jump(g[0], function () { return document.getElementById(g[1]) });
  else if (window.SJSearch && r.dataset.dcid === 'rooms') window.SJSearch.jump('lodging', function () {
    return [].filter.call(document.querySelectorAll('#lodging h2'), function (h) { return /who sleeps where/i.test(h.textContent) })[0] });
  else SJ.go(g[0]);
});

function tick() { if (SJ.cur() !== 'overview' || document.visibilityState !== 'visible') return; celebrate(render()) }
place(); celebrate(render(true));
document.addEventListener('sj:who', function () { render(true) });
document.addEventListener('sj:tab', function () { place(); if (SJ.cur() === 'overview') celebrate(render(true)) });
setInterval(tick, 3000); /* votes land asynchronously (core + 86-nightspoll); re-render only when the signature changes */
window.SJDecided = { render: function () { return render(true) }, items: items };
