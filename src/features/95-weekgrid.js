/* 95-weekgrid: "The week, hour by hour", a time-block chart at the top of the Days tab.
   One row per day (Sat–Fri) on a shared 7 AM → 2 AM axis. Each stop is a block coloured by its `cat` in trip.json
   (activity / meal / out / loose / travel), from its start to its explicit `end`. A "Free" column counts the hours
   between 9 AM and 11 PM with nothing booked (house / pool / beach time counts as free; gaps under 30 min don't).
   Data: stops carry `end` ("HH:MM", 24 h, AST; earlier than the start = after midnight), `cat`, and an optional
   `start` ("HH:MM", 24 h) where `time` is misleading (Sat's flight is Boston time; Mon's van-back is the ride).
   Otherwise the start comes from `time`, read the same way 92-nextup does.
   Desktop: rows across, hover for the full title, click to jump to the stop. Phones (≤600px): days become columns
   with time running down, so nothing scrolls sideways; first tap shows the details, a second tap (or "Open") jumps.
   Labels never truncate: a block shows icon + label, label, icon, or nothing, whichever fits; the tooltip has it all.
   Testing: ?now=2027-03-08T13:00 (San Juan time) shows the "now" line. Open/closed is per device in 'sjWeekGrid'.
   Per person ("My week", v2): with someone picked (SJ.who), their own + joined plans (SJ.planOf: c / j) become "own" blocks,
   group stops they skip (SJ.isIn false) are greyed + struck through, and free hours are theirs. "Group plan" shows the plain
   week; the select views someone else's (session only). Re-renders on sj:who and sj:personal (fired by the core's
   personalize() after records / votes load). Choice in 'sjWeekGridView'.
   Phones: "⇄ Timeline" flips to rows (days) × time across, scrolling inside .wg-scroll with sticky day labels + axis.
   Choice in 'sjWeekGridFlip' (default vertical).
   Read-only; writes nothing shared. API: window.SJWeekGrid.{render, free, subject}. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)) };
var panel = document.getElementById('days'); if (!panel || !T || !T.days) return;

var A0 = 7 * 60, A1 = 26 * 60, SPAN = A1 - A0;      /* axis: 7 AM → 2 AM next day, in minutes from midnight */
var W0 = 9 * 60, W1 = 23 * 60, GAP = 30;            /* free window + the transit gap that doesn't count */
var AST = -4 * 60, DAY0 = Date.UTC(2027, 2, 6) - AST * 60000;
var CATS = {
  activity: { lab: 'Planned activity' }, meal: { lab: 'Sit-down meal' }, out: { lab: 'Going out' },
  loose: { lab: 'House / beach (counts as free)' }, travel: { lab: 'Travel' }, own: { lab: 'Own plan' }
};
/* short chart label + icon per stop. Unknown ids fall back to the title before any ":" / "(" */
var LAB = {
  's0-fly': [['Flight in', 'Flight'], '✈️'], 's0-uber': ['Ubers', '🚕'], 's0-house': [['Check in + food', 'Check in'], '🏠'], 's0-dinner': ['Dinner in', '🍝'],
  's0-pregame': [['Pool + games', 'Games'], '🍻'], 's0-out': [['Going out', 'Out'], '🪩'],
  's1-kasalta': ['Kasalta', '☕'], 's1-morro': ['El Morro', '🏰'], 's1-walk': ['Guided walk', '🧭'], 's1-lunch': [['Lunch', 'Lunch'], '🍛'],
  's1-sancris': [['San Cristóbal', 'San Cris'], '🏰'], 's1-pool': [['Pool, nap, pregame', 'Pool + pre'], '🏊'], 's1-dinner': ['Vianda', '🍽️'], 's1-factoria': [['La Factoría', 'Factoría'], '💃'],
  's2-leave': ['Van', '🚐'], 's2-atv': ['ATV', '🏍️'], 's2-kiosks': [['Luquillo Beach', 'Luquillo'], '🏖️'],
  's2-home': ['Van back', '🚐'], 's2-dinner': ['Dinner in', '🍝'],
  's3-leave': [['Van to the marina', 'Van'], '🚐'], 's3-back': [['Van back', 'Van'], '🚐'], 's3-boat': [['Catamaran to Icacos', 'Catamaran', 'Boat'], '⛵'], 's3-home': [['Pool, nap, dinner', 'Pool + dinner'], '🏊'], 's3-dinner': ['Dinner in', '🍔'],
  's3-chill': [['Pool + games', 'Games'], '🍻'], 's2-games': [['Pool + games', 'Games'], '🍻'], 's1-pre': [['Pool + games', 'Games'], '🍻'],
  's4-cars': ['Coffee', '☕'], 's4-jetski': ['Jet skis', '🌊'], 's4-pinones': [['Piñones lunch', 'Lunch'], '🌮'], 's4-beach': [['Beach + pool', 'Beach'], '🏖️'], 's4-dinner': ['Dinner', '🌮'],
  's4-bars': [['Going out', 'Out'], '🍹'],
  's5-beach': ['Beach', '🏖️'], 's5-pack': ['Pack', '🧳'], 's5-sunset': ['Drinks', '🍸'], 's5-dinner': [['Mario Pagán', 'Pagán'], '🍽️'],
  's5-bed': [['Last night out', 'Out'], '🪩'],
  's6-alarm': ['Alarm', '⏰'], 's6-cars': ['Ubers', '🚕'], 's6-fly': [['Flight home', 'Flight'], '✈️']
};
var ICON = { activity: '📍', meal: '🍽️', out: '🪩', loose: '🌴', travel: '🚐' };

function hm(v) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '')); return m ? +m[1] * 60 + +m[2] : null }
/* same reading as 92-nextup: first stop is morning, then the earliest reading not >3 h before the previous one */
function dayMins(d) {
  var prev = null;
  return d.stops.map(function (s) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s.time || '')); if (!m) return prev == null ? 9 * 60 : prev;
    var h = +m[1], mi = +m[2], base = (h % 12) * 60 + mi, c = h === 12 ? [720 + mi, mi] : [base, base + 720], v;
    if (prev == null) v = c[0];
    else { v = c.filter(function (x) { return x >= prev - 180 }).sort(function (a, b) { return a - b })[0]; if (v == null) v = c[1] }
    prev = v; return v;
  });
}
function catOf(s) {
  if (s.cat && CATS[s.cat]) return s.cat;
  return s.kind === 'reserved' ? 'meal' : s.kind === 'out' ? 'out' : s.kind === 'easy' ? 'loose' : 'activity';
}
function fmt(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mi = m % 60; return ((h + 11) % 12 + 1) + (mi ? ':' + (mi < 10 ? '0' : '') + mi : '') + (h < 12 ? ' AM' : ' PM') }
function range(a, b) { return fmt(a) + ' – ' + fmt(b) }
function hrs(x) { var r = Math.round(x * 2) / 2; return (r % 1 ? r.toFixed(1) : String(r)) + 'h' }
function strip(h) { var d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim() }

/* ---------- model ---------- */
var LAST = T.days.length - 1;
/* the group plan, read once from trip.json */
var BASE = T.days.map(function (d, di) {
  var mins = dayMins(d), blocks = [];
  d.stops.forEach(function (s, k) {
    var a = hm(s.start); if (a == null) a = mins[k];
    var b = hm(s.end); if (b == null) b = a + 60; else { while (b <= a - 0) b += 1440; if (b - a > 1440) b -= 1440 }
    var lb = LAB[s.id] || [String(s.title || '').split(/[:(]/)[0].trim(), null];
    var labs = [].concat(lb[0]);
    blocks.push({ id: s.id, di: di, a: a, b: b, cat: catOf(s), title: s.title, lab: labs[0], labs: labs, ico: lb[1] || ICON[catOf(s)], star: !!s.star, vote: s.vote || null, text: s.text, stop: s });
  });
  return blocks;
});
/* a person's own + joined plans as blocks. Own plans only have a start: 1.5 h, or until their next own plan if that's sooner.
   A time before 5 AM is that night (after midnight). */
function planOf(slug) { try { return (SJ.planOf && slug) ? SJ.planOf(slug) : null } catch (e) { return null } }
function ownBlocks(subj) {
  var r = planOf(subj); if (!r) return T.days.map(function () { return [] });
  var items = [];
  (r.c || []).forEach(function (c) { items.push({ owner: subj, c: c, own: true }) });
  (r.j || []).forEach(function (k) {
    var a = String(k).split(':'); if (!a[1] || a[0] === subj) return;
    var o = planOf(a[0]), c = o && (o.c || []).filter(function (x) { return x.id === a[1] })[0];
    if (c) items.push({ owner: a[0], c: c, own: false });
  });
  return T.days.map(function (d, di) {
    var list = items.filter(function (it) { return +it.c.d === di && hm(it.c.t) != null }).map(function (it) {
      var m = hm(it.c.t); if (m < 5 * 60) m += 1440; return { it: it, m: m };
    }).sort(function (p, q) { return p.m - q.m });
    return list.map(function (x, k) {
      var nx = list[k + 1], b = x.m + 90; if (nx && nx.m - x.m >= 15) b = Math.min(b, nx.m);
      var n = String(x.it.c.n || 'Own plan'), p = SJ.PBY[x.it.owner];
      return { id: 'own-' + x.it.owner + '-' + x.it.c.id, di: di, a: x.m, b: b, cat: 'own', title: n, note: x.it.c.x || '', lab: n, labs: [n, n.split(/\s+/)[0]],
        ico: '🙋', own: x.it.own, ownerName: p ? p.name : x.it.owner };
    });
  });
}
function buildModel(subj) {
  var OWN = subj ? ownBlocks(subj) : null;
  return T.days.map(function (d, di) {
  var blocks = BASE[di].map(function (b) {
    var o = {}; for (var k in b) o[k] = b[k];
    o.skip = !!subj && !SJ.isIn(subj, b.stop); delete o.l; delete o.n; return o;
  });
  if (OWN) blocks = blocks.concat(OWN[di]);
  /* extra per-person blocks from other modules (e.g. 99c-gym): SJ.wgExtra = [fn(subj, di) → blocks]. `opt` blocks don't count against free time */
  if (subj) (SJ.wgExtra || []).forEach(function (fn) { try { blocks = blocks.concat(fn(subj, di) || []) } catch (e) { } });
  /* lanes for overlapping blocks (own plans on top of group stops) */
  var sorted = blocks.slice().sort(function (x, y) { return x.a - y.a || y.b - x.b }), lanes = [], cluster = [], cEnd = -1;
  function close() { var n = 0; cluster.forEach(function (x) { n = Math.max(n, x.l + 1) }); cluster.forEach(function (x) { x.n = n }); cluster = []; lanes = [] }
  sorted.forEach(function (x) {
    if (x.a >= cEnd) { close(); cEnd = -1 }
    var l = 0; while (lanes[l] != null && lanes[l] > x.a) l++;
    lanes[l] = x.b; x.l = l; cluster.push(x); cEnd = Math.max(cEnd, x.b);
  });
  close();
  /* on-island span (group stops only): before the first stop on day 1 and after the last one on the final day you're in Boston */
  var on0 = di === 0 ? Math.min.apply(null, BASE[di].map(function (x) { return x.a })) : -Infinity;
  var on1 = di === LAST ? Math.max.apply(null, BASE[di].map(function (x) { return x.b })) : Infinity;
  /* free hours: window minus booked time (not loose, not skipped; own plans count), with booked blocks ≤30 min apart merged */
  var bk = blocks.filter(function (x) { return x.cat !== 'loose' && !x.skip && !x.opt }).map(function (x) { return [x.a, x.b] }).sort(function (p, q) { return p[0] - q[0] }), mg = [];
  bk.forEach(function (iv) { var t = mg[mg.length - 1]; if (t && iv[0] - t[1] <= GAP) t[1] = Math.max(t[1], iv[1]); else mg.push(iv.slice()) });
  var w0 = Math.max(W0, on0), w1 = Math.min(W1, on1), free = Math.max(0, w1 - w0);
  mg.forEach(function (iv) { free -= Math.max(0, Math.min(iv[1], w1) - Math.max(iv[0], w0)) });
  return { d: d, di: di, blocks: blocks, on0: on0, on1: on1, free: Math.max(0, free) / 60, home: di === LAST };
  });
}
var MODEL, TOTAL, BY, SUBJ = null;

/* whose week: 'me' (the picked person) or 'group'; `other` = viewing someone else (this session only) */
var view = LS.get('sjWeekGridView', 'me'), other = null;
var flip = !!LS.get('sjWeekGridFlip', false); /* phones: false = vertical (default), true = left-to-right timeline */
function subject() { if (other && SJ.PBY[other]) return other; var w = SJ.who && SJ.who(); return view === 'me' && w && SJ.PBY[w] ? w : null }
function rebuild() {
  SUBJ = subject(); MODEL = buildModel(SUBJ);
  TOTAL = MODEL.reduce(function (t, r) { return t + r.free }, 0);
  BY = {}; MODEL.forEach(function (r) { r.blocks.forEach(function (b) { BY[b.id] = b }) });
}
rebuild();

/* ---------- DOM ---------- */
function pos(m) { return Math.max(0, Math.min(1, (m - A0) / SPAN)) }
function vars(a, b, l, n) { return '--s:' + pos(a).toFixed(4) + ';--e:' + pos(b).toFixed(4) + ';--l:' + (l || 0) + ';--n:' + (n || 1) }
function tickLab(m) { var h = Math.floor(m / 60) % 24; return h === 0 ? '12a' : h === 12 ? '12p' : (h % 12) + (h < 12 ? 'a' : 'p') }

var host = document.createElement('div'); host.className = 'wrap wg-wrap';
var det = document.createElement('details'); det.className = 'wg card'; det.id = 'weekGrid';
var saved = LS.get('sjWeekGrid', null);
det.open = saved == null ? innerWidth > 600 : !!saved;
host.appendChild(det);

function nameOf(slug) { var p = SJ.PBY[slug]; return p ? p.name : slug }
function bar() {
  var w = SJ.who && SJ.who(), mine = !!SUBJ && SUBJ === w && !other;
  var h = '<div class="wg-bar"><div class="wg-seg" role="group" aria-label="Whose week">' +
    '<button type="button" class="tap' + (mine ? ' on' : '') + '" data-wview="me" aria-pressed="' + mine + '">My week</button>' +
    '<button type="button" class="tap' + (!SUBJ ? ' on' : '') + '" data-wview="group" aria-pressed="' + !SUBJ + '">Group plan</button></div>';
  h += '<label class="wg-as' + (other ? ' on' : '') + '"><span class="wg-sr">View someone else\'s week</span><select data-was>' +
    '<option value="">' + (other ? 'Someone else' : 'Someone else…') + '</option>' +
    T.people.filter(function (p) { return p.slug !== w }).map(function (p) { return '<option value="' + esc(p.slug) + '"' + (p.slug === other ? ' selected' : '') + '>' + esc(p.name) + '</option>' }).join('') +
    '</select></label>';
  h += '<button type="button" class="wg-ori tap" data-wori aria-pressed="' + flip + '" title="' + (flip ? 'Days as columns, time down' : 'Days as rows, time left to right') + '">' +
    (flip ? '⇅ Vertical' : '⇄ Timeline') + '</button></div>';
  return h;
}
function render() {
  var whoTxt = SUBJ ? (SUBJ === (SJ.who && SJ.who()) && !other ? 'for you' : 'for ' + nameOf(SUBJ)) : 'this week';
  det.classList.toggle('flip', flip); det.classList.toggle('pv', !!SUBJ);
  var h = '<summary class="wg-sum tap"><span class="wg-h"><span class="eyebrow">At a glance' + (SUBJ ? ' · ' + esc(other ? nameOf(SUBJ) + '\'s week' : 'your week') : '') + '</span><b>The week, hour by hour</b></span>' +
    '<span class="wg-tot" title="Free hours, 9 AM–11 PM, Sat–Fri"><b>' + hrs(TOTAL) + '</b> free ' + esc(whoTxt) + '</span><span class="wg-car" aria-hidden="true">⌄</span></summary>';
  h += '<div class="wg-in">' + bar() + '<div class="wg-legend" aria-hidden="true">' + Object.keys(CATS).filter(function (k) { return k !== 'own' || SUBJ }).map(function (k) {
    return '<span class="wg-lg"><i class="wg-sw c-' + k + '"></i>' + esc(k === 'loose' ? 'House / beach' : k === 'own' ? (other ? nameOf(SUBJ) + '\'s own plan' : 'Your own plan') : CATS[k].lab) + '</span>';
  }).join('') + (SUBJ ? '<span class="wg-lg"><i class="wg-sw c-skip"></i>Skipping</span>' : '') + '<span class="wg-lg"><i class="wg-sw c-free"></i>Free</span></div>';
  h += '<div class="wg-body"><div class="wg-scroll"><div class="wg-grid" role="list" aria-label="Time blocks per day">';
  /* axis */
  h += '<div class="wg-axis" aria-hidden="true"><div class="wg-dl"></div><div class="wg-ticks">';
  for (var m = A0; m <= A1; m += 60) h += '<span class="wg-tk' + ((m - A0) % 120 ? ' odd' : '') + '" style="--s:' + pos(m).toFixed(4) + '"><em>' + tickLab(m) + '</em></span>';
  h += '</div><div class="wg-fh">Free</div></div>';
  MODEL.forEach(function (r) {
    var d = r.d, pre = [];
    h += '<div class="wg-row" role="listitem" data-di="' + r.di + '">';
    h += '<button type="button" class="wg-dl tap" data-wday="' + r.di + '" aria-label="Open ' + esc(d.date_long || d.date_short) + '"><b>' + esc(d.dow) + '</b><span>' + esc(String(d.dnum)) + '</span></button>';
    h += '<div class="wg-track"><i class="wg-win" style="' + vars(W0, W1) + '" aria-hidden="true"></i>';
    if (r.on0 > A0) h += '<i class="wg-away" style="' + vars(A0, r.on0) + '" aria-hidden="true"><em>Boston</em></i>';
    if (r.on1 < A1) h += '<i class="wg-away" style="' + vars(r.on1, A1) + '" aria-hidden="true"><em><span class="wg-wide">Back in </span>Boston</em></i>';
    r.blocks.forEach(function (b) {
      if (b.b <= A0) { pre.push(b); return }
      var cut = b.a < A0 ? ' cut' : '';
      h += '<button type="button" class="wg-b c-' + b.cat + cut + (b.cls ? ' ' + b.cls : '') + (b.star ? ' star' : '') + (b.skip ? ' skip' : '') + '" data-wid="' + esc(b.id) + '" style="' + vars(b.a, b.b, b.l, b.n) + '" ' +
        'aria-label="' + esc(b.title + ', ' + range(b.a, b.b) + ', ' + CATS[b.cat].lab + (b.skip ? ', skipping' : '')) + '"><span class="wg-lab"><i>' + b.ico + '</i><b>' + esc(b.lab) + '</b></span></button>';
    });
    if (pre.length) h += '<button type="button" class="wg-pre tap" data-wid="' + esc(pre[0].id) + '" data-wpre="' + esc(pre.map(function (b) { return b.id }).join(' ')) + '" aria-label="Before 7 AM: ' +
      esc(pre.map(function (b) { return fmt(b.a) + ' ' + b.title }).join('; ')) + '"><span>' + esc(fmt(pre[0].a).replace(':00', '').replace(' AM', 'a')) + '</span></button>';
    h += '</div><div class="wg-free' + (r.home ? ' home' : '') + '" title="' + (r.home ? 'Flying home' : hrs(r.free) + ' free between 9 AM and 11 PM') + '">' +
      (r.home ? '—' : '<b>' + hrs(r.free) + '</b>') + '</div></div>';
  });
  h += '</div></div><div class="wg-tip" role="status" aria-live="polite" hidden></div></div>';
  h += '<p class="wg-note">Free = 9 AM–11 PM with nothing booked. House, pool and beach time counts as free; gaps under 30 min are just getting there. ' +
    (SUBJ ? 'Skipped stops count as free, own plans don\'t. Own plans show 1.5 h unless the next one starts sooner. ' : '') +
    '<span class="wg-hint-f">Hover a block for details, click to jump to it.</span><span class="wg-hint-c">Tap a block for details, tap again to jump to it.</span></p></div>';
  det.innerHTML = h;
  mark(); nowLine(); requestAnimationFrame(fit);
  if (gridRO) { gridRO.disconnect(); var gg = $('.wg-grid', det); if (gg) gridRO.observe(gg) }
}
/* refit whenever the grid's own size changes: Days tab shown, Timeline flip, rotation */
/* (called directly: RO callbacks run after layout, and rAF is throttled in background/hidden frames) */
var gridRO = window.ResizeObserver ? new ResizeObserver(function () { fit() }) : null;

/* labels: icon + label → label → icon → nothing, whichever fits without clipping */
function fit() {
  if (!det.open) return;
  /* not laid out (Days tab hidden, chart closed): every width reads 0 and every label would "fit". Wait; the grid observer refits. */
  var g = $('.wg-grid', det); if (!g || !g.offsetWidth) return;
  $$('.wg-b', det).forEach(function (el) {
    var lab = el.firstChild, txt = lab.querySelector('b'), b = BY[el.dataset.wid]; if (!b) return;
    if (!el.offsetWidth) return;
    var tries = [];
    b.labs.forEach(function (v) { tries.push(['full', v], ['lab', v]) });
    tries.push(['ico', b.labs[0]], ['none', b.labs[0]]);
    for (var i = 0; i < tries.length; i++) {
      el.setAttribute('data-fit', tries[i][0]);
      if (txt.textContent !== tries[i][1]) txt.textContent = tries[i][1];
      if (tries[i][0] === 'none') break;
      if (lab.clientWidth > 0 && lab.scrollWidth <= lab.clientWidth + 1 && lab.scrollHeight <= lab.clientHeight + 1) break;
    }
  });
}

/* current day row + the live "now" line */
function mark() { var c = SJ.curDay(); $$('.wg-row', det).forEach(function (r) { var on = +r.dataset.di === c; r.classList.toggle('on', on); var b = r.querySelector('.wg-dl'); if (b) b.setAttribute('aria-current', on ? 'date' : 'false') }) }
function forced() { var m = /[?&]now=([0-9T:\-]+)/.exec(location.search); if (!m) return null; var v = Date.parse(m[1] + (m[1].length <= 16 ? ':00' : '') + '-04:00'); return isNaN(v) ? null : v - Date.now() }
var SKEW = forced();
function nowLine() {
  $$('.wg-now', det).forEach(function (n) { n.remove() });
  var t = Date.now() + (SKEW || 0), rel = (t - DAY0) / 60000, di = Math.floor(rel / 1440), m = rel - di * 1440;
  if (m < 120) { di -= 1; m += 1440 }
  if (di < 0 || di > LAST || m < A0 || m > A1) return;
  var r = MODEL[di]; if (m < r.on0 || m > r.on1) return;
  var track = $('.wg-row[data-di="' + di + '"] .wg-track', det); if (!track) return;
  var n = document.createElement('i'); n.className = 'wg-now'; n.style.cssText = '--s:' + pos(m).toFixed(4); n.setAttribute('aria-hidden', 'true');
  n.innerHTML = '<em>now</em>'; track.appendChild(n);
}

/* tooltip */
var hoverable = matchMedia('(hover:hover) and (pointer:fine)');
var tipFor = null;
function tipHTML(ids) {
  return ids.map(function (id) {
    var b = BY[id]; if (!b) return '';
    var d = T.days[b.di];
    var kind = b.kind ? b.kind : b.cat === 'own' ? (b.own ? 'Own plan' : 'Joined ' + b.ownerName + '\'s plan') : CATS[b.cat].lab;
    return '<div class="wg-tt"><span class="wg-sw c-' + (b.skip ? 'skip' : b.cat) + '"></span><div><b>' + esc(b.title) + (b.star ? ' <span class="wg-st">★</span>' : '') + '</b>' +
      '<span class="wg-tm">' + esc(d.dow) + ' · ' + range(b.a, b.b) + (b.cat === 'own' && !b.kind ? ' (start time; length is a guess)' : '') + ' · ' + esc(kind) + (b.vote ? ' · on the vote' : '') + '</span>' +
      (b.skip ? '<span class="wg-tm wg-sk">' + esc(SUBJ === (SJ.who && SJ.who()) && !other ? 'You\'re skipping this' : nameOf(SUBJ) + ' is skipping this') + '</span>' : '') +
      (b.note ? '<span class="wg-tm">' + esc(b.note) + '</span>' : '') + '</div></div>';
  }).join('') + (hoverable.matches ? '' : '<button type="button" class="wg-go tap" data-wgo="' + esc(ids[0]) + '">Open on ' + esc(T.days[BY[ids[0]].di].dow) + ' →</button>');
}
function showTip(el) {
  var tip = $('.wg-tip', det), body = $('.wg-body', det); if (!tip || !body) return;
  var ids = (el.dataset.wpre || el.dataset.wid).split(' ');
  tip.innerHTML = tipHTML(ids); tip.hidden = false; tipFor = el;
  $$('.wg-b.sel,.wg-pre.sel', det).forEach(function (x) { x.classList.remove('sel') }); el.classList.add('sel');
  if (!hoverable.matches) { tip.classList.add('dock'); tip.style.left = tip.style.top = ''; return }
  tip.classList.remove('dock');
  var br = body.getBoundingClientRect(), r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
  var x = r.left - br.left + r.width / 2 - tw / 2; x = Math.max(4, Math.min(br.width - tw - 4, x));
  var y = r.top - br.top - th - 8; if (y < 0) y = r.bottom - br.top + 8;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() { var tip = $('.wg-tip', det); if (tip) tip.hidden = true; tipFor = null; $$('.sel', det).forEach(function (x) { x.classList.remove('sel') }) }

/* jump to a stop: switch day, scroll it under the bars, pulse */
function openStop(id) {
  var b = BY[id]; if (!b) return;
  hideTip(); SJ.buzz && SJ.buzz(8);
  if (b.cat === 'own' && !document.getElementById(id)) { SJ.showDay(b.di, true); return } /* own plans aren't on the Days list (STOP_RSVP off): just open the day */
  SJ.showDay(b.di);
  setTimeout(function () {
    var el = document.getElementById(id); if (!el) return;
    var tb = $('.topbar'), db = $('.daybar'), off = (tb ? tb.getBoundingClientRect().height : 60) + (db ? db.getBoundingClientRect().height : 0) + 14;
    var rr = el.getBoundingClientRect(), room = innerHeight - off, y = rr.top + scrollY - off;
    if (rr.height < room) y -= (room - rr.height) / 3;
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    if (window.SJSearch && SJSearch.pulse) SJSearch.pulse(el);
    else { el.classList.remove('wg-hit'); void el.offsetWidth; el.classList.add('wg-hit'); setTimeout(function () { el.classList.remove('wg-hit') }, 2300) }
  }, 60);
}

var rq = 0;
function refresh() { if (rq) return; rq = requestAnimationFrame(function () { rq = 0; rebuild(); render() }) }
det.addEventListener('change', function (e) {
  var s = e.target.closest('[data-was]'); if (!s) return;
  other = s.value || null; if (!other) view = 'me'; SJ.buzz && SJ.buzz(6); refresh();
});
det.addEventListener('click', function (e) {
  var v = e.target.closest('[data-wview]');
  if (v) {
    SJ.buzz && SJ.buzz(6); other = null; view = v.dataset.wview; LS.set('sjWeekGridView', view);
    if (view === 'me' && !(SJ.who && SJ.who())) { SJ.openPicker && SJ.openPicker(); SJ.toast && SJ.toast('Pick who you are first') }
    refresh(); return;
  }
  var o = e.target.closest('[data-wori]'); if (o) { flip = !flip; LS.set('sjWeekGridFlip', flip); SJ.buzz && SJ.buzz(6); refresh(); return }
  var g = e.target.closest('[data-wgo]'); if (g) { openStop(g.dataset.wgo); return }
  var dl = e.target.closest('[data-wday]'); if (dl) { SJ.buzz && SJ.buzz(6); SJ.showDay(+dl.dataset.wday, true); return }
  var b = e.target.closest('.wg-b,.wg-pre');
  if (!b) { if (!e.target.closest('.wg-tip')) hideTip(); return }
  /* keyboard Enter (detail 0) and fine pointers jump straight away; touch: first tap = details, second = jump */
  if (hoverable.matches || e.detail === 0 || tipFor === b) openStop(b.dataset.wid);
  else { showTip(b); SJ.buzz && SJ.buzz(5) }
});
det.addEventListener('mouseover', function (e) { if (!hoverable.matches) return; var b = e.target.closest('.wg-b,.wg-pre'); if (b && b !== tipFor) showTip(b) });
det.addEventListener('mouseleave', function () { if (hoverable.matches) hideTip() });
det.addEventListener('focusin', function (e) { var b = e.target.closest('.wg-b,.wg-pre'); if (b && hoverable.matches) showTip(b) });
det.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip() });
det.addEventListener('toggle', function () { LS.set('sjWeekGrid', det.open); if (det.open) requestAnimationFrame(fit); else hideTip() });

/* place it above the day chips; re-place if the panel is ever rebuilt */
function place() {
  if (document.getElementById('weekGrid')) return;
  var bar = $('.daybar', panel); if (!bar) return;
  panel.insertBefore(host, bar);
}
render(); place();
/* per-person view: re-render when the person changes and when records / votes load (the core's personalize() fires sj:personal) */
document.addEventListener('sj:who', function () { other = null; refresh() });
document.addEventListener('sj:personal', function () { if (subject()) refresh() });
document.addEventListener('sj:tab', function () { setTimeout(function () { mark(); if (SJ.cur() === 'days') requestAnimationFrame(fit) }, 0) });
if (window.ResizeObserver) { var rw = 0; new ResizeObserver(function (en) { var w = Math.round(en[0].contentRect.width); if (w !== rw) { rw = w; hideTip(); fit() } }).observe(det) }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
setInterval(function () { if (!document.hidden) nowLine() }, 60000);

window.SJWeekGrid = { render: function () { rebuild(); render() }, subject: function () { return SUBJ }, free: function () { return { total: TOTAL, days: MODEL.map(function (r) { return r.home ? null : r.free }) } } };
