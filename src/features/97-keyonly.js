/* 97-keyonly: "Just the bookings" filter for the week chart and the Days list.
   Key stops are flagged `key: true` in trip.json (flights, the house, reserved dinners, paid activities).
   One shared on/off (localStorage sjKeyOnly) → body.key-only. The Days list hides everything else;
   the week chart fades it so the time context stays. Toggles are re-inserted after either view re-renders. */
var SJ = window.SJ; if (!SJ) return;
var KEY = {}; SJ.T.days.forEach(function (d) { d.stops.forEach(function (s) { if (s.key) KEY[s.id] = 1 }) });
var on = !!SJ.LS.get('sjKeyOnly', false);
function seg(where) {
  return '<div class="ko-seg" role="group" aria-label="What to show" data-ko-where="' + where + '">' +
    '<button type="button" class="tap' + (on ? '' : ' on') + '" data-ko="0" aria-pressed="' + !on + '">Everything</button>' +
    '<button type="button" class="tap' + (on ? ' on' : '') + '" data-ko="1" aria-pressed="' + on + '">Just the bookings</button></div>';
}
function mark() {
  document.querySelectorAll('#daysRail li.stop[id]').forEach(function (li) { li.classList.toggle('ko-key', !!KEY[li.id]) });
  document.querySelectorAll('.wg-b[data-wid]').forEach(function (b) { b.classList.toggle('ko-key', !!KEY[b.dataset.wid]) });
  var bar = document.querySelector('.wg-bar');
  if (bar && !bar.querySelector('.ko-seg')) bar.insertAdjacentHTML('beforeend', seg('wg'));
  var dc = document.getElementById('dchips');
  if (dc && !document.querySelector('.ko-days')) { var w = document.createElement('div'); w.className = 'wrap ko-days'; w.innerHTML = seg('days'); dc.parentNode.insertBefore(w, dc.nextSibling) }
  document.querySelectorAll('.ko-seg button').forEach(function (b) { var v = b.dataset.ko === '1'; b.classList.toggle('on', v === on); b.setAttribute('aria-pressed', String(v === on)) });
  document.body.classList.toggle('key-only', on);
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-ko]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  on = b.dataset.ko === '1'; SJ.LS.set('sjKeyOnly', on); SJ.buzz && SJ.buzz(8); mark();
}, true);
var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(mark, 60) }).observe(document.getElementById('main') || document.body, { childList: true, subtree: true });
mark();
