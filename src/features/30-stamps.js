/* 30-stamps: passport stamps. The first time you actually look at a day (1s on it, not swiping past), its chip gets
   an animated postmark and a haptic thunk. Stored per device in localStorage.sjStamps = {dayIndex: timestamp}. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T;
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var COLS = ['#E8705A', '#1B9AA0', '#8E7CCB', '#E3638C', '#0F6F8A', '#D98A1E', '#3F6E8F'];
var stamps = SJ.LS.get('sjStamps', {}) || {};

function svg(i) {
  var d = T.days[i], c = COLS[i % COLS.length];
  var mon = (d.date_short || '').split(' ')[1] || 'MAR';
  /* postmark: double ring, dashed inner ring, day number, month, and two cancellation bars */
  return '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="' + c + '" stroke-width="2.4">' +
    '<circle cx="32" cy="32" r="27"/><circle cx="32" cy="32" r="21" stroke-width="1.4" stroke-dasharray="3 2.4"/></g>' +
    '<text x="32" y="29" text-anchor="middle" font-family="Outfit,system-ui,sans-serif" font-size="9" font-weight="700" letter-spacing="1.5" fill="' + c + '">' + mon.toUpperCase() + '</text>' +
    '<text x="32" y="44" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-size="16" font-weight="800" fill="' + c + '">' + (d.dnum || i + 1) + '</text>' +
    '<g stroke="' + c + '" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M50 12l10-4M52 18l10-4"/></g></svg>';
}
function paint(i, anim) {
  var chip = $$('.dchip')[i]; if (!chip || chip.querySelector('.sjp')) return;
  var s = document.createElement('i');
  s.className = 'sjp' + (anim && !SJ.reduce ? ' land' : '');
  s.style.setProperty('--rot', ((i * 47) % 30 - 15) + 'deg');
  s.innerHTML = svg(i);
  chip.classList.add('stamped'); chip.appendChild(s);
  var lbl = chip.getAttribute('aria-label') || '';
  if (lbl.indexOf('visited') < 0) chip.setAttribute('aria-label', (chip.innerText || '').replace(/\s+/g, ' ').trim() + ' · visited');
}
function paintAll() { Object.keys(stamps).forEach(function (k) { paint(+k, false) }) }

var timer = null, lastInput = 0;
/* only real visits count: a trusted tap / swipe / key within 1.5 s before landing on the day, then 2 s on it.
   Programmatic showDay (the tour, a #d3 link on load) earns nothing. */
['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.isTrusted) lastInput = Date.now() }, { capture: true, passive: true }) });
function touring() { return !!document.querySelector('#sjTour.on') }
function check() {
  clearTimeout(timer);
  if (SJ.cur() !== 'days' || document.body.classList.contains('gated') || touring()) return; /* the gate still covers the page */
  if (Date.now() - lastInput > 1500) return;
  var i = SJ.curDay();
  if (stamps[i]) return;
  timer = setTimeout(function () {
    if (SJ.cur() !== 'days' || SJ.curDay() !== i || stamps[i] || document.body.classList.contains('gated') || touring()) return;
    stamps[i] = Date.now(); SJ.LS.set('sjStamps', stamps);
    paint(i, true);
    SJ.buzz([14, 40, 22]); /* the thunk */
    var n = Object.keys(stamps).length;
    if (n === T.days.length) setTimeout(function () { SJ.toast('Passport full. You\'ve read every day. That\'s more than most of the group.', 3600); SJ.confetti(24) }, 700);
  }, 2000);
}
paintAll();
document.addEventListener('sj:tab', function () { setTimeout(check, 30) });
check();
/* entering past the gate: start the 1 s timer then */
var wasGated = document.body.classList.contains('gated');
new MutationObserver(function () { var g = document.body.classList.contains('gated'); if (wasGated && !g) check(); wasGated = g }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

window.SJStamps = {
  list: function () { return Object.keys(stamps).map(Number) },
  reset: function () { stamps = {}; SJ.LS.set('sjStamps', stamps); $$('.dchip .sjp').forEach(function (e) { e.remove() }); $$('.dchip.stamped').forEach(function (e) { e.classList.remove('stamped') }); check() }
};
