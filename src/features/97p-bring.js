/* 97p-bring: "Bring today" row on each day (Days tab), from days[].bring in trip.json.
   {items:[...], if:'atv'} → the row says it only applies if that activity wins the vote (while it's still a vote).
   Tap an item to tick it (per device, localStorage 'sjBring' = {"<day>:<i>":1}). Also turns the day's
   "Tell Griffin in the group chat" line into a button that opens the Tell Griffin panel on this day. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var rail = document.getElementById('daysRail'); if (!rail) return;
var ACT = {}; (T.activities || []).forEach(function (a) { ACT[a.id] = a });
var ticks = LS.get('sjBring', {}) || {}, openSet = {};

function rowHTML(d, di) {
  var b = d.bring; if (!b || !b.items || !b.items.length) return '';
  var a = b.if && ACT[b.if], cond = a && a.status === 'vote' && !(SJ.actBooked && SJ.actBooked(a.id)) ? '<span class="pb-if">If ' + esc(shortName(a)) + ' wins the vote</span>' : '';
  var n = b.items.filter(function (_, i) { return ticks[di + ':' + i] }).length;
  var left = b.items.filter(function (_, i) { return !ticks[di + ':' + i] });
  var prev = n === b.items.length ? 'All packed.' : left.slice(0, 3).join(' · ') + (left.length > 3 ? ' +' + (left.length - 3) : '');
  return '<details class="pb-det"' + (openSet[di] ? ' open' : '') + ' data-pbd="' + di + '"><summary class="pb-h tap"><span class="pb-k">Bring today</span>' + cond +
    '<span class="pb-n' + (n ? '' : ' z') + '" aria-live="polite">' + n + '/' + b.items.length + '</span><span class="pb-prev">' + esc(prev) + '</span></summary>' +
    '<ul class="pb-list">' + b.items.map(function (it, i) {
      var on = !!ticks[di + ':' + i];
      return '<li><button type="button" class="pb-it tap' + (on ? ' on' : '') + '" data-pb="' + di + ':' + i + '" aria-pressed="' + on + '"><span class="pb-box" aria-hidden="true"></span><span>' + esc(it) + '</span></button></li>';
    }).join('') + '</ul>' +
    '<button type="button" class="pb-pack lk tap" data-pbgo>Full packing list →</button></details>';
}
function shortName(a) {
  return ({ atv: 'the ATV', boat: 'the boat', jetski: 'jet skis', oldsj: 'the guide' })[a.id] || a.title;
}
function place() {
  T.days.forEach(function (d, di) {
    var art = document.getElementById('day' + di); if (!art || !d.bring) return;
    var box = art.querySelector('.pb-bring');
    if (!box) {
      box = document.createElement('div'); box.className = 'pb-bring card';
      var after = art.querySelector('.chatnote') || art.querySelector('.dayintro'); if (!after) return;
      after.parentNode.insertBefore(box, after.nextSibling);
    }
    var html = rowHTML(d, di); if (box._h !== html) { box._h = html; box.innerHTML = html }
    /* the group-chat line → a real button */
    var cn = art.querySelector('.chatnote');
    if (cn && !cn.querySelector('.pb-tg') && window.SJInbox) {
      cn.innerHTML = 'Not into something, or want to do something else? <button type="button" class="pb-tg lk tap" data-pbtg="' + di + '">Tell Griffin →</button>';
    }
  });
}
rail.addEventListener('toggle', function (e) {
  var d = e.target; if (!d.matches || !d.matches('.pb-det')) return;
  openSet[d.dataset.pbd] = d.open; var box = d.parentNode; if (box) box._h = rowHTML(T.days[+d.dataset.pbd], +d.dataset.pbd);
}, true);
rail.addEventListener('click', function (e) {
  var b = e.target.closest('[data-pb]');
  if (b) {
    var k = b.dataset.pb; if (ticks[k]) delete ticks[k]; else ticks[k] = 1;
    LS.set('sjBring', ticks); SJ.buzz(ticks[k] ? 8 : 5); place(); return;
  }
  if (e.target.closest('[data-pbgo]')) { SJ.go('packing'); return }
  var tg = e.target.closest('[data-pbtg]');
  if (tg && window.SJInbox) window.SJInbox.open('plan', { dy: +tg.dataset.pbtg });
});
var mt = null;
new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(place, 120) }).observe(rail, { childList: true, subtree: true });
place();
['sj:who', 'sj:booked'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(place, 80) }) });
