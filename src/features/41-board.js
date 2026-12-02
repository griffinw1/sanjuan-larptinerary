/* 41-board (Phase 4, Dec 2): the countdown is a split-flap departure board.
   - Gate: #gateCount becomes the board (the id stays: s13 "hold the countdown 3 s" long-presses it, and 99's frog
     observer ignores it). Header = route + Boston clock (ET), rows = FRONTIER 11AM / the countdown, footer = dep time +
     booked status from trip.json. Phones under 420 px drop the "BOS → SJU" row (the header already says it).
   - Only cells whose character changes flip (CSS 3D on two half-tiles). Each cell owns its timer and settles instantly when
     a new flip starts, so a stale timeout can't paint an old character. One opening scramble, then 1 tick/s.
   - The tick stops when the gate is gone (it's removed on Enter) and while the tab is hidden. Reduced motion: no flips.
   - Nav pill: the core still writes the text ("94d 7h"); here it just gets a flap-tile look and one flip when it changes.
   Core tickCount() leaves #gateCount alone once data-board is set. Proto: research/proto/look/hero.html. */
(function () {
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, reduce = SJ.reduce;
var gc = document.getElementById('gateCount');
var dep = Date.parse(T.countdown.start), end = Date.parse(T.countdown.end);
var leg = (T.flights && T.flights.legs || [])[0] || {};
var bos = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
function pad(n) { return (n < 10 ? '0' : '') + n }

/* ---------- nav pill: flap look + a flip when the value changes ---------- */
(function () {
  var nc = document.getElementById('navCount'); if (!nc || reduce) return;
  var lastAnim = 0;
  function flipEl(el) {
    var now = performance.now(); if (now - lastAnim < 400 || !el.offsetParent) return; lastAnim = now; /* s13 spins the text 25×/s: one flip, not 25 */
    try { el.animate([{ transform: 'perspective(120px) rotateX(0)' }, { transform: 'perspective(120px) rotateX(-80deg)', offset: .45 }, { transform: 'perspective(120px) rotateX(0)' }], { duration: 340, easing: 'cubic-bezier(.4,0,.3,1.3)' }) } catch (e) { }
  }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) { var t = ms[i].target.nodeType === 3 ? ms[i].target.parentNode : ms[i].target; if (t && (t.tagName === 'B' && t.parentNode === nc || t.classList && t.classList.contains('sc-days'))) { flipEl(t); return } }
  }).observe(nc, { childList: true, characterData: true, subtree: true });
})();

if (!gc) return;

/* ---------- the board ---------- */
var W = 13;
gc.dataset.board = '1'; gc.className = 'gate-count fb'; gc.setAttribute('aria-live', 'off'); gc.setAttribute('role', 'timer');
gc.innerHTML = '<div class="fb-h"><span>Departures · BOS → SJU</span><b class="fb-clock" title="Boston time">--:-- ET</b></div>' +
  '<div class="fb-row fb-r0"></div><div class="fb-row"></div><div class="fb-row"></div>' +
  '<div class="fb-f"><span>' + SJ.esc(leg.date || 'Sat Mar 6') + ' · <span class="fb-dep">dep </span>' + SJ.esc((leg.dep || '11:08 AM') + ' ET') + '</span><span class="fb-st' + (leg.booked ? ' ok' : '') + '">● ' + (leg.booked ? 'Booked' : 'Not booked') + '</span></div>';
var rowsEl = gc.querySelectorAll('.fb-row'), clock = gc.querySelector('.fb-clock');
function mk(el) {
  var cells = [];
  for (var i = 0; i < W; i++) {
    var f = document.createElement('span'); f.className = 'f sp'; f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<span class="h t"></span><span class="h b"><span></span></span>'; el.appendChild(f);
    cells.push({ el: f, ch: null, t: f.firstChild, b: f.lastChild.firstChild, timer: 0, ft: null, fb: null });
  }
  return cells;
}
var rows = [mk(rowsEl[0]), mk(rowsEl[1]), mk(rowsEl[2])];
function settle(c) { clearTimeout(c.timer); c.timer = 0; if (c.ft) { c.ft.remove(); c.fb.remove(); c.ft = c.fb = null } c.b.textContent = c.ch }
function setCell(c, ch, cls) {
  if (c.ch === ch && (c.cls || '') === (cls || '')) return;
  var old = c.ch == null ? ' ' : c.ch, same = c.ch === ch;
  if (c.timer) settle(c);
  c.ch = ch; c.cls = cls || ''; c.el.className = 'f' + (cls ? ' ' + cls : '') + (ch === ' ' ? ' sp' : '');
  c.t.textContent = ch;
  if (same || reduce || document.hidden) { c.b.textContent = ch; return }
  /* the new top shows under the falling old top; the old bottom stays until the new bottom flips down over it */
  c.b.textContent = old;
  c.ft = document.createElement('span'); c.ft.className = 'h t flip'; c.ft.textContent = old;
  c.fb = document.createElement('span'); c.fb.className = 'h b flipb'; c.fb.innerHTML = '<span></span>'; c.fb.firstChild.textContent = ch;
  c.el.appendChild(c.ft); c.el.appendChild(c.fb);
  c.timer = setTimeout(function () { settle(c) }, 440);
}
function write(r, str, cls) { str = (str + '             ').slice(0, W); for (var i = 0; i < W; i++) setCell(rows[r][i], str[i], cls && cls[i]) }
function hi(str) { return str.split('').map(function (ch) { return /[0-9]/.test(ch) ? 'c' : '' }) }

var lastLabel = '';
function tick() {
  if (!document.contains(gc)) { stop(); return }
  var now = Date.now(), a, b, lbl;
  if (now < dep) {
    var s = Math.floor((dep - now) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    a = 'FRONTIER 11AM'; b = (d > 99 ? d + 'D' : pad(d) + 'D ') + pad(h) + ':' + pad(m) + ':' + pad(sec);
    lbl = 'Frontier, Boston to San Juan, departs ' + (leg.dep || '11:08 AM') + ' Eastern on ' + (leg.date || 'Sat Mar 6') + '. ' + d + ' days, ' + h + ' hours, ' + m + ' minutes to go.';
  } else if (now < end) {
    a = 'IN SAN JUAN'; b = 'DAY ' + (Math.floor((now - dep) / 864e5) + 1) + ' OF 7'; lbl = 'We\'re in San Juan.';
  } else { a = 'UNTIL NEXT'; b = 'TIME'; lbl = 'Trip\'s over.' }
  write(0, 'BOS  →  SJU'); write(1, a); write(2, b, hi(b));
  clock.textContent = bos.format(new Date()) + ' ET';
  if (lbl.slice(0, 60) !== lastLabel.slice(0, 60) || now % 60000 < 1000) { lastLabel = lbl; gc.setAttribute('aria-label', lbl) }
}
var iv = 0, scr = 0, hold = 0;
/* s13 (hold the countdown 3 s) on the gate: the board rolls to zero and says it, then picks the real countdown back up */
function wheelsUp() {
  if (scr || !document.contains(gc)) return; stop(); clearTimeout(hold);
  write(1, 'WHEELS UP'); write(2, '00D 00:00:00', hi('00D 00:00:00'));
  hold = setTimeout(function () { hold = 0; if (!document.hidden) start() }, 2600);
}
window.SJBoard = { wheelsUp: wheelsUp, el: gc };
function start() { if (iv || hold || !document.contains(gc)) return; tick(); iv = setInterval(tick, 1000) }
function stop() { clearInterval(iv); iv = 0 }
document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (!scr && !hold) start() });
/* opening scramble: every cell rolls a few random characters, then the board settles */
if (!reduce && document.contains(gc) && !document.hidden) {
  var A = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789', n = 0;
  scr = setInterval(function () {
    for (var r = 0; r < 3; r++) for (var i = 0; i < W; i++) if (Math.random() < .55) setCell(rows[r][i], A[Math.random() * A.length | 0]);
    if (++n > 3) { clearInterval(scr); scr = 0; setTimeout(start, 440) }
  }, 440);
  clock.textContent = bos.format(new Date()) + ' ET';
} else start();
})();
