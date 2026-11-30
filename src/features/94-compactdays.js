/* 94-compactdays: "Full / Compact" switch for the Days timelines.
   Compact keeps what you need at a glance (time, title, Definite/Vote/Booked, price, the I'm in / Skip control and
   who's in) and folds away descriptions, photos, links, thumbs and restaurant details. Tap a stop (or its ⌄) to open
   just that one. Choice is per device in 'sjDaysCompact'. DOM + CSS only, no core edits; the summary line is
   re-derived when the core re-renders a day (MutationObserver, string-compared so it can't loop). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)) };
var days = document.getElementById('days'), rail = document.getElementById('daysRail'); if (!days || !rail) return;
var on = !!LS.get('sjDaysCompact', false);
var STOP = {}; T.days.forEach(function (d, di) { d.stops.forEach(function (s) { STOP[s.id] = { s: s, di: di } }) });

function apply() {
  days.classList.toggle('cd-on', on);
  $$('.cd-seg', days).forEach(function (g) {
    $$('button', g).forEach(function (b) { var m = b.dataset.cd === 'compact'; b.classList.toggle('on', m === on); b.setAttribute('aria-pressed', String(m === on)) });
  });
}
function addSwitches() {
  $$('.swipehint', rail).forEach(function (h) {
    if (h.querySelector('.cd-seg')) return;
    var g = document.createElement('div'); g.className = 'cd-seg'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Timeline detail');
    g.innerHTML = '<button type="button" class="tap" data-cd="full">Full</button><button type="button" class="tap" data-cd="compact">Compact</button>';
    var mid = h.querySelector(':scope > span'); if (mid) mid.classList.add('cd-hide');
    h.insertBefore(g, mid || h.lastChild);
  });
}
function sumHTML(li) {
  var info = STOP[li.id]; if (!info) return '';
  var s = info.s, P = T.people, ins = P.filter(function (p) { return !SJ.isIn || SJ.isIn(p.slug, s) }).length;
  var pills = '';
  if (s.booked) pills += '<span class="pill done">Booked</span>';
  if (s.definite) pills += '<span class="pill def">Definite</span>';
  if (s.vote) pills += '<span class="pill vote">Vote</span>';
  var chip = (s.chips || [])[0];
  return pills + (chip ? '<span class="cd-chip">' + esc(chip) + '</span>' : '') +
    '<span class="cd-in">' + (ins === P.length ? 'All ' + P.length : ins + ' in') + '</span>';
}
function decorate() {
  $$('li.stop[id]', rail).forEach(function (li) {
    var bd = li.querySelector(':scope > .bd'), h4 = bd && bd.querySelector(':scope > h4'); if (!h4) return;
    var sum = bd.querySelector(':scope > .cd-sum');
    if (!sum) { sum = document.createElement('div'); sum.className = 'cd-sum'; h4.insertAdjacentElement('afterend', sum) }
    var html = sumHTML(li); if (sum._h !== html) { sum._h = html; sum.innerHTML = html }
    var tg = bd.querySelector(':scope > .cd-tg');
    if (!tg) { tg = document.createElement('button'); tg.type = 'button'; tg.className = 'cd-tg tap'; tg.innerHTML = '<span aria-hidden="true">⌄</span>'; bd.insertBefore(tg, bd.firstChild) }
    var open = li.classList.contains('cd-open'), lab = (open ? 'Fold ' : 'Show details for ') + h4.textContent;
    if (tg.getAttribute('aria-label') !== lab) tg.setAttribute('aria-label', lab);
    if (tg.getAttribute('aria-expanded') !== String(open)) tg.setAttribute('aria-expanded', String(open));
  });
}
var mt = null;
var mo = new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(function () { addSwitches(); decorate() }, 120) });
mo.observe(rail, { childList: true, subtree: true });

days.addEventListener('click', function (e) {
  var b = e.target.closest('[data-cd]');
  if (b) {
    var want = b.dataset.cd === 'compact'; if (want === on) return;
    var anchor = document.querySelector('#day' + SJ.curDay() + ' li.stop[id]'), top0 = anchor ? anchor.getBoundingClientRect().top : 0;
    on = want; LS.set('sjDaysCompact', on); SJ.buzz(want ? [6, 24, 6] : 8);
    $$('li.cd-open', rail).forEach(function (li) { li.classList.remove('cd-open') }); apply(); decorate();
    /* keep the first stop where it was so the page doesn't jump */
    if (anchor && b.closest('.swipehint')) { var d = anchor.getBoundingClientRect().top - top0; if (Math.abs(d) > 2) window.scrollBy(0, d) }
    return;
  }
  if (!on) return;
  var tg = e.target.closest('.cd-tg'), li = e.target.closest('li.stop[id]'); if (!li) return;
  if (!tg) {
    /* a tap on the stop itself opens it; controls inside keep doing their own thing */
    if (li.classList.contains('cd-open')) return;
    if (e.target.closest('a,button,input,select,textarea,label,summary,details,.plate,.seg,.faces,.whoin,[data-lb]')) return;
  }
  li.classList.toggle('cd-open'); SJ.buzz(li.classList.contains('cd-open') ? 8 : 5); decorate();
  if (!li.classList.contains('cd-open') && li.getBoundingClientRect().top < 0 && window.SJSearch) window.SJSearch.scrollToEl(li);
});

addSwitches(); decorate(); apply();
document.addEventListener('sj:who', function () { setTimeout(decorate, 60) });
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'days') decorate() });
/* a search jump into a folded stop should show it whole */
document.addEventListener('animationstart', function (e) { if (on && e.animationName && /pulse/i.test(e.animationName)) { var li = e.target.closest && e.target.closest('li.stop[id]'); if (li && !li.classList.contains('cd-open')) { li.classList.add('cd-open'); decorate() } } }, true);
window.SJCompact = { set: function (v) { on = !!v; LS.set('sjDaysCompact', on); apply(); decorate() }, on: function () { return on } };
