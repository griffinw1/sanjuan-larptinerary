/* 97p-yournum: "What this costs YOU", from your own votes (systems 1.5). Adds a block to the Home cost card (#homeExtra .home-cost).
   Rows: every 'core' cost row + each 'pick' row whose activity you voted In. Maybe (or not voted yet) → high end only. Pass → skipped.
   Then three lines: due now (house share to Noah, or Paid ✓), by Fri Dec 11 (the flight row), on the trip (everything else).
   Guests (no who) see the core card unchanged. Recomputes on sj:votes / sj:who / sj:tab. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var C = T.house && T.house.costs; if (!C) return;
function actOf(label) {
  if (/guide/i.test(label)) return 'oldsj';
  if (/\bATV\b/.test(label)) return 'atv';
  if (/catamaran|van to Fajardo/i.test(label)) return 'boat';
  if (/jet ?ski/i.test(label)) return 'jetski';
  return null;
}
function $r(n) { return '$' + Math.round(n).toLocaleString('en-US') }
function rr(a, b, q) { q = q || 10; a = Math.round(a / q) * q; b = Math.round(b / q) * q; return '~' + (a === b ? $r(a) : $r(a) + '–' + $r(b).slice(1)) }
function paidNoah(me) {
  if ((LS.get('sjTicks', {}) || {}).payback) return true;
  if (!window.SJMoney) return false;
  var sum = 0, share = 0;
  C.rows.forEach(function (r) { if (/house share/i.test(r.label)) share = r.low });
  try { window.SJMoney.entries().forEach(function (e) { if (e.k === 's' && e.p === me && e.st !== 'denied' && e.w !== '*' && e.w.indexOf('noah') >= 0) sum += e.a }) } catch (e) { }
  return share > 0 && sum >= Math.round(share * 100) - 1;
}
function mine(me) {
  var V = (SJ.votes() || {})[me] || {}, lo = 0, hi = 0, house = 0, flight = [0, 0], skipped = [], maybe = [];
  C.rows.forEach(function (r) {
    if (r.g === 'core') {
      if (/house share/i.test(r.label)) { house = r.low; return }
      if (/^flights?/i.test(r.label)) { flight = [r.low, r.high]; return }
      lo += r.low; hi += r.high; return;
    }
    if (r.g !== 'pick') return;
    var a = actOf(r.label), v = a ? V[a] : 2;
    if (v === 2) { lo += r.low; hi += r.high }
    else if (v === 0) { if (skipped.indexOf(a) < 0) skipped.push(a) }
    else { hi += r.high; if (maybe.indexOf(a) < 0) maybe.push(a) }
  });
  return { house: house, flight: flight, trip: [lo, hi], tot: [house + flight[0] + lo, house + flight[1] + hi], skipped: skipped, maybe: maybe };
}
var NAME = { oldsj: 'the guide', atv: 'ATV', boat: 'the boat', jetski: 'jet skis' };
function paint() {
  var card = document.querySelector('#homeExtra .home-cost'); if (!card) return;
  var me = SJ.who(), box = card.querySelector('.yn');
  if (!me) { if (box) box.remove(); return }
  var m = mine(me), paid = me === 'noah' || paidNoah(me);
  var why = [];
  if (m.skipped.length) why.push('skips ' + m.skipped.map(function (a) { return NAME[a] }).join(', '));
  if (m.maybe.length) why.push('maybe or not voted: ' + m.maybe.map(function (a) { return NAME[a] }).join(', ') + ' (high end only)');
  var html = '<span class="yn-h"><span class="eyebrow">You, from your votes</span><b>' + rr(m.tot[0], m.tot[1], 50) + '</b></span>' +
    (why.length ? '<span class="yn-why">' + esc(why.join(' · ').replace(/^./, function (c) { return c.toUpperCase() })) + '</span>' : '') +
    '<span class="yn-rows">' +
    '<span class="yn-r' + (paid ? ' ok' : '') + '"><span>Due now</span><b>' + (me === 'noah' ? 'You paid the house' : paid ? 'Paid Noah ✓' : '$' + m.house.toFixed(2) + ' to Noah') + '</b></span>' +
    '<span class="yn-r"><span>Flight (group fare)</span><b>$' + m.flight[0].toFixed(2) + '</b></span>' +
    '<span class="yn-r"><span>On the trip</span><b>' + rr(m.trip[0], m.trip[1]) + '</b></span></span>';
  if (!box) { box = document.createElement('span'); box.className = 'yn'; card.insertBefore(box, card.firstChild) }
  if (box._h !== html) { box._h = html; box.innerHTML = html }
}
var t = null; function later() { clearTimeout(t); t = setTimeout(paint, 120) }
['sj:votes', 'sj:who', 'sj:personal'].forEach(function (ev) { document.addEventListener(ev, later) });
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'overview') later() });
var he = document.getElementById('homeExtra'); if (he) new MutationObserver(later).observe(he, { childList: true });
paint();
