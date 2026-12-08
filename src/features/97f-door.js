/* 97f-door: "Bring today" at the door, in the 3D walk. At the front gate / front door / door B stops (or standing by any of
   them in free walk, and at the start of the beach walk) a small card slides in with that day's bring list (days[].bring, the
   same data + ticks as 97p-bring: localStorage 'sjBring' = {"<day>:<i>":1}). Before the trip it shows Sun (Day 1); during the
   trip, today. Ticking here clicks the real Days-tab row when it exists so 97p-bring's in-memory state stays in sync. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, LS = SJ.LS, esc = SJ.esc;
var AST = -4 * 60, DAY0 = Date.UTC(2027, 2, 6) - AST * 60000;
var DOORS = { gateA: 1, door: 1, gateB: 1 }, closedAt = {}, shownKey = '', expanded = false;  /* phones: starts as a pill, tap to open */
var ACT = {}; (T.activities || []).forEach(function (a) { ACT[a.id] = a });

function nowMs() { var q = /[?&]now=([^&]+)/.exec(location.search); if (q) { var t = Date.parse(decodeURIComponent(q[1]) + '-04:00'); if (!isNaN(t)) return t } return Date.now() }
function dayIdx() { var i = Math.floor((nowMs() - DAY0) / 86400000); if (i < 1) i = 1; if (i > T.days.length - 1) i = T.days.length - 1; return i }
function ticks() { var t = LS.get('sjBring', {}); return t && typeof t === 'object' ? t : {} }
function cardHTML(di) {
  var d = T.days[di], b = d && d.bring; if (!b || !b.items || !b.items.length) return '';
  var tk = ticks(), n = b.items.filter(function (_, i) { return tk[di + ':' + i] }).length;
  var a = b.if && ACT[b.if], cond = a && a.status === 'vote' && !(SJ.actBooked && SJ.actBooked(a.id)) ? ' <span class="fd-if">if it wins the vote</span>' : '';
  return '<div class="fd-h"><span class="fd-k">Leaving the house · ' + esc(d.date_short || d.dow) + '</span><button type="button" class="fd-tg tap" data-fdt aria-expanded="' + !!expanded + '"><b>Bring' + cond + '</b><span class="fd-d"> · ' + esc(d.date_short || d.dow) + ' ›</span></button><span class="fd-n">' + n + '/' + b.items.length + '</span>' +
    '<button type="button" class="fd-x tap" data-fdx aria-label="Close">✕</button></div><ul class="fd-l">' + b.items.map(function (it, i) {
      var on = !!tk[di + ':' + i];
      return '<li><button type="button" class="fd-it tap' + (on ? ' on' : '') + '" data-fd="' + di + ':' + i + '" aria-pressed="' + on + '"><span class="fd-box" aria-hidden="true"></span><span>' + esc(it) + '</span></button></li>';
    }).join('') + '</ul>';
}
function el() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  var c = st.querySelector('.fd-card'); if (!c) { c = document.createElement('div'); c.className = 'fd-card'; c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'Bring today'); st.appendChild(c) }
  return c;
}
function atDoor(rec) {
  var W = rec.walk; if (!W || W.over) return null;
  var ST = (window.SJHouse3D && SJHouse3D.STOPS) || [];
  if (W.beach) { var BS = rec.beach && rec.beach.stops; return BS && W.mode !== 'free' && W.i <= 1 ? 'beach' : null }
  if (W.mode !== 'free') { var s = ST[W.i]; return s && DOORS[s.id] && !(rec.tw && rec.tw.walk) ? s.id : null }
  for (var i = 0; i < ST.length; i++) if (DOORS[ST[i].id] && ST[i].l === W.lvl && Math.hypot(ST[i].u - W.u, ST[i].v - W.v) < 1.6) return ST[i].id;
  return null;
}
function hook(rec) {
  var c = el(); if (!c) return false;
  var where = atDoor(rec), di = dayIdx(), key = where ? where + ':' + di : '';
  if (where && closedAt[where]) key = '';
  if (key === shownKey) return false; shownKey = key;
  if (!key) { c.classList.remove('on'); return false }
  var h = cardHTML(di); if (!h) { c.classList.remove('on'); return false }
  c.innerHTML = h; c.classList.add('on'); c.classList.toggle('open', expanded);
  return false;
}
document.addEventListener('click', function (e) {
  var x = e.target.closest('[data-fdx]');
  if (x) { var rec = window.SJHouse3D && SJHouse3D._R, w = rec && atDoor(rec); if (w) closedAt[w] = 1; var c = el(); if (c) c.classList.remove('on'); shownKey = ''; return }
  var tg = e.target.closest('[data-fdt]');
  if (tg) { e.stopPropagation(); expanded = !expanded; var cc = el(); if (cc) cc.classList.toggle('open', expanded); tg.setAttribute('aria-expanded', expanded); return }
  var b = e.target.closest('[data-fd]'); if (!b) return;
  e.stopPropagation();
  var k = b.dataset.fd, real = document.querySelector('#daysRail [data-pb="' + k + '"]');
  if (real) real.click(); else { var t = ticks(); if (t[k]) delete t[k]; else t[k] = 1; LS.set('sjBring', t) }
  SJ.buzz && SJ.buzz(6);
  var c = el(); if (c) { var di = +k.split(':')[0]; c.innerHTML = cardHTML(di) }
}, true);
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
