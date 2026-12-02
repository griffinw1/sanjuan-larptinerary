/* 96-compare: "Griffin's picks" compare popout for the boat, ATV and jet ski days.
   Data: data/compare.json → SJ.T.compare (merged by _dev/build.py).
   - A "⚖️ Compare options" button on the activity's Vote card (#act-<id>) and on its Days stop (li.stop#<stop>).
   - The popout: 3 cards (pick, alternative, skip it) side by side, stacked ≤600px. Big per-person price, "+$X vs the
     other", time, 2–3 pros, ≤2 cons, book link, a "Details" toggle, and a collapsed "See everything I looked at".
   - Esc / tap outside closes; focus is trapped while open and restored after.
   - Vote tab digest: on cards with lots of .opt rows, only the picks (vote_picks, or the first two) stay visible; the
     rest hide under "More options". Nothing is removed or reordered (89-optvotes addresses .opt by index).
   API: window.SJCompare.{open(id), close()} */
var SJ = window.SJ; if (!SJ) return;
var C = SJ.T.compare; if (!C || !C.activities) return;
var A = C.activities, esc = SJ.esc;
var $ = function (s, r) { return (r || document).querySelector(s) };
var STOP = {}; Object.keys(A).forEach(function (id) { if (A[id].stop) STOP[A[id].stop] = id });

function money(n) { return '$' + Math.round(n).toLocaleString('en-US') }
function btn(id, where) {
  return '<button type="button" class="cmp-open tap" data-cmp="' + esc(id) + '" data-cmp-where="' + where + '">' +
    '<span aria-hidden="true">⚖️</span> Compare options<span class="cmp-open-sub">' + (A[id].picks || []).length + ' picks, side by side</span></button>';
}

/* ---------- buttons on the Vote cards + Days stops ---------- */
function ensureButtons() {
  Object.keys(A).forEach(function (id) {
    var art = document.getElementById('act-' + id);
    if (art && !art.querySelector('.cmp-open')) {
      var anchor = art.querySelector('.in .facts') || art.querySelector('.in h3');
      if (anchor) anchor.insertAdjacentHTML('afterend', btn(id, 'vote'));
    }
    var st = A[id].stop && document.getElementById(A[id].stop);
    if (st && !st.querySelector('.cmp-open')) {
      var bd = st.querySelector('.bd');
      if (bd) {
        var after = bd.querySelector('.links') || bd.querySelector('.meta') || bd.querySelector('p') || bd.querySelector('h4');
        after.insertAdjacentHTML('afterend', btn(id, 'day'));
      }
    }
  });
}

/* ---------- Vote tab: show the picks, fold the rest ---------- */
function digestOpts() {
  document.querySelectorAll('#acts article.act').forEach(function (art) {
    var aid = (art.id || '').replace(/^act-/, ''), opts = art.querySelectorAll('.opt');
    if (opts.length <= 2 || art.dataset.cmpDone) return;
    art.dataset.cmpDone = '1';
    var keep = (A[aid] && A[aid].vote_picks) || [0, 1], hidden = 0;
    opts.forEach(function (o, i) {
      o.dataset.oi = i; /* original index: 89-optvotes keys thumbs by it, so moving rows is safe */
      if (keep.indexOf(i) >= 0) { o.classList.add('cmp-pickopt'); return }
      o.classList.add('cmp-xopt'); hidden++;
    });
    /* picks first, in vote_picks order (Griffin's pick on top) */
    var anchor = opts[0], box = anchor.parentNode;
    keep.forEach(function (k, n) {
      var o = opts[k]; if (!o) return;
      if (n === 0 && A[aid]) o.insertAdjacentHTML('afterbegin', '<span class="cmp-gpick">Griffin\'s pick</span>');
      if (o === anchor) anchor = o.nextElementSibling; else box.insertBefore(o, anchor);
    });
    if (!hidden) return;
    opts = art.querySelectorAll('.opt');
    var last = opts[opts.length - 1];
    last.insertAdjacentHTML('afterend', '<button type="button" class="cmp-moreopts tap" aria-expanded="false" data-cmp-more="' + hidden + '">More options (' + hidden + ')</button>');
  });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('.cmp-moreopts'); if (!b) return;
  e.preventDefault();
  var art = b.closest('article.act'), open = b.getAttribute('aria-expanded') !== 'true';
  art.classList.toggle('cmp-showall', open);
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.textContent = open ? 'Fewer options' : 'More options (' + b.dataset.cmpMore + ')';
  SJ.buzz(8);
});

function refresh() { ensureButtons(); digestOpts() }
var queued = false;
function queue() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; refresh() }) }
['acts', 'daysTrack'].forEach(function (id) {
  var el = document.getElementById(id); if (el) new MutationObserver(queue).observe(el, { childList: true, subtree: true });
});
refresh();
document.addEventListener('sj:tab', queue);
document.addEventListener('sj:who', queue);

/* ---------- the popout ---------- */
function cardHTML(o, k) {
  var tagCls = o.skip ? 'skip' : /pick/i.test(o.tag || '') ? 'pick' : /cheap/i.test(o.tag || '') ? 'cheap' : 'alt';
  var price = o.skip ? '<div class="cmp-pp"><b>Free</b></div>' :
    '<div class="cmp-pp"><b>' + money(o.pp) + '</b><span>each' + (o.pp_note ? ' · ' + esc(o.pp_note) : '') + '</span></div>';
  var diff = '';
  if (o.skip) {
    if (k.minPP != null) diff = '<div class="cmp-diff save">Saves at least ' + money(k.minPP) + ' each</div>';
  } else if (k.real > 1) {
    var d = Math.round(o.pp - k.minPP), vs = k.real === 2 ? 'the other' : 'the cheapest';
    /* same-basis gap (e.g. both by Uber) when this card's headline includes something extra like a pickup */
    var alt = o.cmp != null && o.cmp !== o.pp ? Math.round(o.cmp - k.minCmp) : null;
    diff = d > 0 ? '<div class="cmp-diff up">+' + money(d) + ' each vs ' + vs +
        (alt != null && alt !== d ? ' <span>(+' + money(alt) + (o.cmp_note ? ' ' + esc(o.cmp_note) : '') + ')</span>' : '') + '</div>'
      : '<div class="cmp-diff save">' + (k.real === 2 ? 'Saves ' + money(k.maxPP - o.pp) + ' each vs the other' : 'Cheapest') + '</div>';
  }
  var fewer = '';
  if (!o.skip) {
    if (o.sliderNote) fewer = esc(o.sliderNote);
    else if (o.fixed && o.fixed.n) fewer = 'If fewer people come: ' + o.fixed.n + ' of us ≈ ' + money(o.fixed.pp) + ' each' + (o.fixed.note ? ' ' + esc(o.fixed.note) : '') + '.';
    else if (o.fixed && o.fixed.note) fewer = esc(o.fixed.note);
    else if (o.flex) fewer = 'You pay for yourself. Fewer people doesn\'t change your price.';
  }
  var det = [];
  if (o.transport) det.push('<li><b>Getting there:</b> ' + esc(o.transport) + '</li>');
  if (o.total != null && !o.skip) det.push('<li><b>Whole group:</b> ' + money(o.total) + (o.total_note ? ' (' + esc(o.total_note) + ')' : '') + '</li>');
  (o.details || []).forEach(function (x) { det.push('<li>' + esc(x) + '</li>') });
  if (!o.skip) det.push('<li class="cmp-ver">' + (o.verified ? '✓ Price checked Nov 30 on their booking page' : 'Price not verified yet') + '</li>');
  return '<article class="cmp-card ' + tagCls + '">' +
    '<div class="cmp-top"><span class="cmp-tag">' + esc(o.tag || '') + '</span>' + (o.flex && !o.skip ? '<span class="cmp-flex" title="People can opt out one by one">Opt in one by one</span>' : '') + '</div>' +
    '<h3>' + esc(o.name) + '</h3>' + price + diff +
    '<div class="cmp-time">🕘 ' + esc(o.time || '') + '</div>' +
    (o.line ? '<p class="cmp-line">' + esc(o.line) + '</p>' : '') +
    '<ul class="cmp-pros">' + (o.pros || []).slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ul>' +
    ((o.cons || []).length ? '<ul class="cmp-cons">' + o.cons.slice(0, 2).map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ul>' : '') +
    (fewer ? '<div class="cmp-fewer">' + fewer + '</div>' : '') +
    (det.length ? '<details class="cmp-det"><summary>Details</summary><ul>' + det.join('') + '</ul></details>' : '') +
    (o.url ? '<a class="cmp-book tap" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.url_label || 'Book') + ' ↗</a>' : '') +
    '</article>';
}

var ov = null, lastFocus = null, curId = null;
/* group-size slider (activity.people = {min,max,default}; pick.calc = {fixed, per}: pp = per + fixed / n).
   Used where a shared cost (a boat, a van) is split by whoever goes. */
var PEOPLE = {};
function nFor(id) { var a = A[id]; return PEOPLE[id] || (a.people && a.people.default) || 12 }
function picksFor(id) {
  var a = A[id], n = nFor(id);
  return (a.picks || []).map(function (o) {
    if (!a.people || !o.calc) return o;
    var pp = Math.round(o.calc.per + o.calc.fixed / n), c = {};
    for (var k in o) c[k] = o[k];
    c.pp = pp; c.cmp = pp; c.fixed = null;
    if (o.calc.van) { var van = Math.round(o.calc.van / n), boat = pp - van; c.pp_note = (o.calc.per ? '$' + boat + ' boat' : 'boat $' + boat) + ' + van ~$' + van } c.total = Math.round(o.calc.per * n + o.calc.fixed);
    c.total_note = 'for ' + n + (o.calc.per ? ', boat + van' : ', boat + van, all-in');
    c.sliderNote = o.calc.per ? 'Boat is per person; the van is split by whoever goes.' : 'One price for the boat + van, split by whoever goes.';
    return c;
  });
}
function gridHTML(id) {
  var picks = picksFor(id), real = picks.filter(function (o) { return !o.skip });
  var pps = real.map(function (o) { return o.pp }), cmps = real.map(function (o) { return o.cmp != null ? o.cmp : o.pp });
  var k = { real: real.length, minPP: pps.length ? Math.min.apply(null, pps) : null, maxPP: pps.length ? Math.max.apply(null, pps) : null,
    minCmp: cmps.length ? Math.min.apply(null, cmps) : null };
  return picks.map(function (o) { return cardHTML(o, k) }).join('');
}
function peopleHTML(id) {
  var a = A[id]; if (!a.people) return '';
  var n = nFor(id);
  return '<div class="cmp-people"><label for="cmpPeople">How many are going? <b id="cmpPeopleN">' + n + '</b></label>' +
    '<input id="cmpPeople" type="range" min="' + a.people.min + '" max="' + a.people.max + '" step="1" value="' + n + '" data-cmp-people="' + esc(id) + '" aria-label="Number of people going"></div>';
}
document.addEventListener('input', function (e) {
  var r = e.target.closest && e.target.closest('[data-cmp-people]'); if (!r || !ov) return;
  var id = r.dataset.cmpPeople; PEOPLE[id] = +r.value;
  var nb = ov.querySelector('#cmpPeopleN'); if (nb) nb.textContent = r.value;
  var g = ov.querySelector('.cmp-grid'); if (g) g.innerHTML = gridHTML(id);
});
function build(id) {
  var a = A[id], picks = a.picks || [];
  var real = picks.filter(function (o) { return !o.skip });
  var pps = real.map(function (o) { return o.pp }), cmps = real.map(function (o) { return o.cmp != null ? o.cmp : o.pp });
  var k = { real: real.length, minPP: pps.length ? Math.min.apply(null, pps) : null, maxPP: pps.length ? Math.max.apply(null, pps) : null,
    minCmp: cmps.length ? Math.min.apply(null, cmps) : null };
  var more = (a.more || []);
  return '<div class="cmp-panel" role="dialog" aria-modal="true" aria-labelledby="cmpTitle" tabindex="-1">' +
    '<div class="cmp-head"><div><div class="cmp-eyebrow">' + esc(a.when || '') + ' · Griffin\'s picks</div>' +
    '<h2 id="cmpTitle">' + esc(a.emoji || '') + ' ' + esc(a.title) + '</h2>' +
    '<p class="cmp-intro">' + esc(C.intro || '') + '</p></div>' +
    '<button type="button" class="cmp-x tap" data-cmp-close aria-label="Close">✕</button></div>' +
    (a.note ? '<div class="cmp-note">' + esc(a.note) + '</div>' : '') +
    peopleHTML(id) +
    '<div class="cmp-grid">' + gridHTML(id) + '</div>' +
    (more.length ? '<details class="cmp-all"><summary>See everything I looked at</summary><ul>' + more.map(function (m) {
      return '<li><b>' + esc(m.name) + '</b>' + (m.pp ? ' · ~' + money(m.pp) + ' each' : '') + (m.tag ? ' <span class="cmp-mtag">' + esc(m.tag) + '</span>' : '') +
        '<div>' + esc(m.summary || '') + '</div>' + (m.url ? '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">Their site ↗</a>' : '') + '</li>';
    }).join('') + '</ul><p class="cmp-src">Prices checked Nov 30, 2026 on each company\'s booking page.</p></details>' : '') +
    '</div>';
}
function focusables() {
  return Array.prototype.filter.call(ov.querySelectorAll('a[href],button,summary,[tabindex]:not([tabindex="-1"])'), function (el) { return el.offsetParent !== null });
}
function open(id) {
  if (!A[id]) return;
  if (!ov) {
    ov = document.createElement('div'); ov.className = 'cmp-ov'; ov.setAttribute('data-cmp-modal', '');
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-cmp-close]')) close() });
  }
  lastFocus = document.activeElement; curId = id;
  ov.innerHTML = build(id);
  ov.classList.add('on'); document.documentElement.classList.add('cmp-lock');
  SJ.buzz(10);
  requestAnimationFrame(function () { var x = ov.querySelector('.cmp-x'); (x || ov.querySelector('.cmp-panel')).focus({ preventScroll: true }) });
}
function close() {
  if (!ov || !ov.classList.contains('on')) return;
  if (SJ.motionClose) SJ.motionClose(ov); else ov.classList.remove('on'); document.documentElement.classList.remove('cmp-lock'); curId = null;
  if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }) } catch (e) { }
}
document.addEventListener('keydown', function (e) {
  if (!ov || !ov.classList.contains('on')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
  if (e.key === 'Tab') {
    var f = focusables(); if (!f.length) { e.preventDefault(); return }
    var first = f[0], last = f[f.length - 1];
    if (f.indexOf(document.activeElement) < 0) { e.preventDefault(); (e.shiftKey ? last : first).focus() }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation(); /* don't swipe days behind the modal */
}, true);
document.addEventListener('click', function (e) {
  var b = e.target.closest('.cmp-open'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); open(b.dataset.cmp);
}, true);

window.SJCompare = { open: open, close: close };
