/* 93-swipevote: "Swipe to vote" deck for the activity vote.
   Right = I'm in, left = Pass, up = Maybe (or the three big buttons, or ← ↑ → on a keyboard).
   It does NOT have its own storage: every swipe clicks the existing core button
   (.vbtns[data-act=<id>] .vb[data-v=<0|1|2>]), so castVote() does the saving, read-back, retries and leaderboard.
   Undo clicks the same button again (castVote toggles a repeated vote off). Entry: a button at the top of the Vote
   tab, plus window.SJSwipe.open(). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, reduce = SJ.reduce;
var $ = function (s, r) { return (r || document).querySelector(s) };
var ACTS = T.activities.filter(function (a) { return a.status === 'vote' });
if (!ACTS.length) return;
var LBL = { 2: 'I\'m in', 1: 'Maybe', 0: 'Pass' };

function myVotes() { var w = SJ.who(); return w ? ((SJ.votes() || {})[w] || {}) : {} }
function left() { var v = myVotes(); return ACTS.filter(function (a) { return v[a.id] == null }) }
function coreBtn(aid, v) { return document.querySelector('.vbtns[data-act="' + aid + '"] .vb[data-v="' + v + '"]') }
function photo(a) { var img = document.querySelector('#act-' + a.id + ' .ph img'); return img ? img.getAttribute('src') : (SJ.MEDIA && SJ.MEDIA[a.photo] && SJ.MEDIA[a.photo].file) || '' }
function tallyTxt(a) {
  var V = SJ.votes() || {}, y = 0, m = 0, n = 0;
  T.people.forEach(function (p) { var v = (V[p.slug] || {})[a.id]; if (v === 2) y++; else if (v === 1) m++; else if (v === 0) n++ });
  return y + ' in · ' + m + ' maybe · ' + n + ' pass';
}

/* ---------- launcher on the Vote tab ---------- */
var launch = document.createElement('button'); launch.type = 'button'; launch.className = 'sv-launch tap'; launch.id = 'svLaunch';
function paintLaunch() {
  var n = SJ.who() ? left().length : ACTS.length;
  launch.innerHTML = '<span class="sv-l-ic" aria-hidden="true"><i></i><i></i><i></i></span><span class="sv-l-tx"><b>' +
    (SJ.who() ? (n ? 'Swipe to vote · ' + n + ' left' : 'All voted. Swipe again?') : 'Swipe to vote') +
    '</b><span>Right for in, left for pass, up for maybe. Ten seconds.</span></span><span class="sv-l-go" aria-hidden="true">→</span>';
  launch.classList.toggle('done', !!SJ.who() && !n);
}
function placeLaunch() {
  if (document.getElementById('svLaunch')) return;
  var wrap = $('#plans .wrap'); if (!wrap) return;
  var head = $('.sec-head', wrap); /* first thing under the heading, above the draft note and the polls */
  if (head && head.parentNode === wrap) wrap.insertBefore(launch, head.nextSibling); else wrap.insertBefore(launch, wrap.firstChild);
}
launch.addEventListener('click', function () { SJ.buzz(10); open() });

/* ---------- the deck ---------- */
var ov = null, deck = [], idx = 0, hist = [], drag = null;
function build() {
  ov = document.createElement('div'); ov.className = 'sv-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Swipe to vote');
  ov.innerHTML = '<div class="sv-top"><button class="sv-x tap" data-sv="close" aria-label="Close">✕</button><div class="sv-count" aria-live="polite"></div><button class="sv-undo tap" data-sv="undo" disabled>↶ Undo</button></div>' +
    '<div class="sv-stack"></div>' +
    '<div class="sv-btns"><button class="sv-b sv-pass tap" data-sv="0" aria-label="Pass"><span>👎</span>Pass</button><button class="sv-b sv-maybe tap" data-sv="1" aria-label="Maybe"><span>🤔</span>Maybe</button><button class="sv-b sv-in tap" data-sv="2" aria-label="I\'m in"><span>👍</span>I\'m in</button></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sv]'); if (!b) { if (e.target === ov) close(); return }
    var k = b.dataset.sv;
    if (k === 'close') close(); else if (k === 'undo') undo(); else if (k === 'again') { start(ACTS.slice()); } else if (k === 'board') { close(); var r = $('#rank'); if (r && window.SJSearch) { window.SJSearch.scrollToEl(r.closest('.card')); window.SJSearch.pulse(r.closest('.card')) } }
    else commit(+k);
  });
  var st = $('.sv-stack', ov);
  st.addEventListener('pointerdown', down); st.addEventListener('pointermove', move);
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
}
function cardHTML(a, v) {
  var src = photo(a), mine = myVotes()[a.id];
  return '<article class="sv-card" data-aid="' + a.id + '">' +
    '<div class="sv-ph">' + (src ? '<img src="' + esc(src) + '" alt="" draggable="false">' : '') +
    '<span class="sv-stamp sv-s2">IN</span><span class="sv-stamp sv-s0">PASS</span><span class="sv-stamp sv-s1">MAYBE</span>' +
    (mine != null ? '<span class="sv-was">You said: ' + esc(LBL[mine]) + '</span>' : '') + '</div>' +
    '<div class="sv-bd"><h3>' + esc(a.emoji || '') + ' ' + esc(a.title) + '</h3><p>' + esc(a.summary) + '</p>' +
    '<div class="sv-facts">' + (a.facts || []).slice(0, 4).map(function (f) { return '<span class="chip">' + esc(f) + '</span>' }).join('') + '</div>' +
    '<div class="sv-tally">' + esc(tallyTxt(a)) + '</div></div></article>';
}
function paint() {
  var st = $('.sv-stack', ov), rest = deck.slice(idx, idx + 3);
  $('.sv-count', ov).textContent = idx < deck.length ? (idx + 1) + ' of ' + deck.length : 'Done';
  $('.sv-undo', ov).disabled = !hist.length;
  ov.classList.toggle('sv-fin', idx >= deck.length);
  if (idx >= deck.length) {
    var v = myVotes(), n = ACTS.filter(function (a) { return v[a.id] != null }).length;
    st.innerHTML = '<div class="sv-end"><div class="sv-end-ic" aria-hidden="true">🗳️</div><h3>' + (n === ACTS.length ? 'That\'s every vote.' : n + ' of ' + ACTS.length + ' voted.') + '</h3>' +
      '<p>' + ACTS.map(function (a) { return esc(a.emoji || '') + ' ' + (v[a.id] != null ? esc(LBL[v[a.id]]) : '—') }).join(' · ') + '</p>' +
      '<div class="sv-end-b"><button class="btn tap" data-sv="board">See the leaderboard</button><button class="btn ghost tap" data-sv="again">Go through all again</button></div></div>';
    return;
  }
  st.innerHTML = rest.map(function (a) { return cardHTML(a) }).reverse().join('');
}
function topCard() { var c = ov.querySelectorAll('.sv-card'); return c[c.length - 1] || null }
function commit(v, fromDrag) {
  if (idx >= deck.length) return;
  if (!SJ.who()) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var a = deck[idx], b = coreBtn(a.id, v), c = topCard();
  if (!b) { SJ.toast('Vote buttons aren\'t loaded. Use the cards below.'); return }
  var was = myVotes()[a.id];
  if (!b.classList.contains('on')) b.click(); /* castVote: saves, reads back, buzzes, confetti on "in" */
  else SJ.buzz(8);
  hist.push({ aid: a.id, v: v, was: was == null ? null : was });
  if (c) {
    var dx = v === 2 ? 1 : v === 0 ? -1 : 0, dy = v === 1 ? -1 : 0;
    c.classList.add('sv-show' + v);
    if (reduce) { c.style.opacity = '0' }
    else { c.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1), opacity .32s'; c.style.transform = 'translate(' + (dx * innerWidth) + 'px,' + (dy * innerHeight * .8) + 'px) rotate(' + (dx * 24) + 'deg)'; c.style.opacity = '0' }
  }
  idx++; setTimeout(function () { if (ov && ov.isConnected) paint() }, reduce || !c ? 0 : 260);
  paintLaunch();
}
function undo() {
  var h = hist.pop(); if (!h) return;
  /* put the vote back the way it was: toggle ours off, re-click the old one if there was one */
  var on = coreBtn(h.aid, h.v); if (on && on.classList.contains('on')) on.click();
  if (h.was != null) { var old = coreBtn(h.aid, h.was); if (old && !old.classList.contains('on')) old.click() }
  idx = Math.max(0, idx - 1); SJ.buzz([6, 20, 6]); paint(); paintLaunch();
}
/* drag */
function down(e) {
  var c = e.target.closest('.sv-card'); if (!c || c !== topCard() || e.button > 0) return;
  drag = { c: c, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: Date.now(), id: e.pointerId };
  c.setPointerCapture(e.pointerId); c.style.transition = 'none'; c.classList.add('sv-drag');
}
function move(e) {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
  var c = drag.c, r = drag.dx / 14;
  c.style.transform = 'translate(' + drag.dx + 'px,' + Math.min(40, drag.dy) + 'px) rotate(' + r + 'deg)';
  var k = Math.abs(drag.dx) > Math.abs(drag.dy) ? (drag.dx > 0 ? 2 : 0) : (drag.dy < 0 ? 1 : -1);
  var p = Math.min(1, Math.max(Math.abs(drag.dx), -drag.dy) / 110);
  [0, 1, 2].forEach(function (v) { var s = c.querySelector('.sv-s' + v); if (s) s.style.opacity = v === k ? p : 0 });
  var arm = p >= 1 ? k : -1; if (arm !== drag.arm) { drag.arm = arm; if (arm >= 0) SJ.buzz(5) }
}
function up(e) {
  if (!drag || e.pointerId !== drag.id) return;
  var d = drag; drag = null; d.c.classList.remove('sv-drag');
  var vx = d.dx / Math.max(1, Date.now() - d.t), v = -1;
  if (d.dx > 110 || (vx > .6 && d.dx > 40)) v = 2; else if (d.dx < -110 || (vx < -.6 && d.dx < -40)) v = 0; else if (d.dy < -110) v = 1;
  if (v >= 0 && SJ.who()) { commit(v, true); return }
  d.c.style.transition = 'transform var(--d-3) var(--e-spring)'; d.c.style.transform = '';
  [0, 1, 2].forEach(function (k) { var s = d.c.querySelector('.sv-s' + k); if (s) s.style.opacity = 0 });
  if (v >= 0) { SJ.openPicker(); SJ.toast('Pick who you are first') }
}
function key(e) {
  if (!ov || !ov.classList.contains('on')) return;
  if (e.key === 'Escape') { close(); return }
  if (e.target.closest('input,textarea')) return;
  var m = { ArrowRight: 2, ArrowLeft: 0, ArrowUp: 1 }[e.key];
  if (m != null) { e.preventDefault(); commit(m) }
  if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo() }
}
function start(list) { deck = list; idx = 0; hist = []; paint() }
function open() {
  if (!SJ.who()) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  if (!ov) build();
  var l = left(); start(l.length ? l : ACTS.slice());
  ov.classList.add('on'); document.documentElement.classList.add('sv-lock');
  document.addEventListener('keydown', key);
  setTimeout(function () { var b = $('.sv-x', ov); if (b) b.focus({ preventScroll: true }) }, 50);
}
function close() {
  if (!ov) return; if (SJ.motionClose) SJ.motionClose(ov); else ov.classList.remove('on'); document.documentElement.classList.remove('sv-lock');
  document.removeEventListener('keydown', key); SJ.buzz(6); paintLaunch();
}

placeLaunch(); paintLaunch();
document.addEventListener('sj:who', paintLaunch);
document.addEventListener('sj:tab', function () { placeLaunch(); if (SJ.cur() === 'plans') paintLaunch() });
setInterval(function () { if (SJ.cur() === 'plans') paintLaunch() }, 4000); /* votes load after boot */
window.SJSwipe = { open: open, close: close };
