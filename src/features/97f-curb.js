/* 97f-curb: what's at the curb. In walk mode, at the street / front gate / door B stops (or near the street in free walk), a
   small card with day chips (Sat … Fri) parks that day's real ride on Calle Loíza: Uber XLs (2 SUVs), the tour van, the
   marina van, or nothing. The text is the stop's own time + title, read from trip.json at runtime (first stops matching
   /uber|van|pick/), so it never drifts. "Look ↻" turns you to face it; the tag opens that day on the Days tab.
   Boxes + cylinders, built once, ≤ ~150 tris per vehicle; no per-frame work. Default day: today during the trip, else Sat. */
var SJ = window.SJ; if (!SJ) return;
var T0 = SJ.T, esc = SJ.esc, AT = { street: 1, gateA: 1, gateB: 1 };
var AST = -4 * 60, DAY0 = Date.UTC(2027, 2, 6) - AST * 60000;
var day = null, G = null, shownKey = '', closed = false;

function nowMs() { var q = /[?&]now=([^&]+)/.exec(location.search); if (q) { var t = Date.parse(decodeURIComponent(q[1]) + '-04:00'); if (!isNaN(t)) return t } return Date.now() }
function defDay() { var i = Math.floor((nowMs() - DAY0) / 86400000); return i >= 0 && i < T0.days.length ? i : 0 }
function ride(i) {
  var d = T0.days[i], st = (d && d.stops) || [];
  for (var k = 0; k < st.length && k < 3; k++) { var s = st[k], t = (s.title || '') + ' ' + (s.note || ''); if (/uber|van|pick/i.test(t)) return { k: /uber/i.test(t) ? 'suv' : 'van', n: /uber xls|two/i.test(t) ? 2 : 1, s: s, idx: k } }
  return { k: null, s: st[0], idx: 0 };
}
function veh(rec, kind, col) {
  var T = rec.T, g = new T.Group(), m = new T.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.2 }), gl = new T.MeshStandardMaterial({ color: '#1d2a33', roughness: 0.2 }), tm = new T.MeshStandardMaterial({ color: '#151515', roughness: 0.9 });
  var L = kind === 'van' ? 5.4 : 5.1, W = 2.0, H = kind === 'van' ? 2.3 : 1.85;
  function bx(w, h, d, mm, x, y, z) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), mm); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b }
  bx(L, H * 0.55, W, m, 0, 0.35 + H * 0.275, 0);
  if (kind === 'van') bx(L * 0.78, H * 0.4, W * 0.96, m, -L * 0.08, 0.35 + H * 0.55 + H * 0.2, 0); else bx(L * 0.6, H * 0.42, W * 0.94, m, -L * 0.06, 0.35 + H * 0.55 + H * 0.21, 0);
  bx(kind === 'van' ? L * 0.74 : L * 0.56, H * 0.26, W * 0.98, gl, kind === 'van' ? -L * 0.08 : -L * 0.06, 0.35 + H * 0.55 + H * 0.2, 0);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { var c = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.26, 12), tm); c.rotation.x = Math.PI / 2; c.position.set(q[0] * L * 0.32, 0.36, q[1] * W * 0.46); g.add(c) });
  return g;
}
function place(rec) {
  var T = rec.T; if (G) { rec.root.remove(G); G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() }) }
  G = new T.Group(); G.name = 'sjCurb'; var r = ride(day);
  if (r.k) for (var n = 0; n < r.n; n++) { var v = veh(rec, r.k, r.k === 'van' ? '#F2F2EE' : n ? '#1E2227' : '#EDEDEA'); v.position.set(7.5 + n * 6.0, 0, 17.4); G.add(v) }   /* curb lane, v -17.4 */
  G.visible = !!(rec.walk && !rec.walk.beach); rec.root.add(G); SJHouse3D.req();
}
function card() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  var c = st.querySelector('.fc-card'); if (!c) { c = document.createElement('div'); c.className = 'fc-card'; c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'At the curb'); st.appendChild(c) }
  return c;
}
function html() {
  var r = ride(day), d = T0.days[day], s = r.s || {};
  var line = r.k ? esc(d.dow) + ' · ' + esc(s.time || '') + ' · ' + esc(s.title || '') : esc(d.dow) + ' · Nothing at the curb.' + (s.title ? ' First up: ' + esc((s.time ? s.time + ' ' : '') + s.title) + '.' : '');
  return '<div class="fc-h"><span class="fc-k">At the curb</span><button type="button" class="fc-x tap" data-fcx aria-label="Close">✕</button></div>' +
    '<div class="fc-days" role="group" aria-label="Day">' + T0.days.map(function (x, i) { return '<button type="button" class="fc-d tap' + (i === day ? ' on' : '') + '" data-fcd="' + i + '" aria-pressed="' + (i === day) + '">' + esc(x.dow) + '</button>' }).join('') + '</div>' +
    '<button type="button" class="fc-t tap" data-fct>' + line + ' <span aria-hidden="true">›</span></button>' +
    (r.k ? '<button type="button" class="fc-look tap" data-fcl>Look ↻</button>' : '');
}
function where(rec) {
  var W = rec.walk; if (!W || W.beach || W.over || W.lvl !== 'f1') return null; var ST = SJHouse3D.STOPS;
  if (W.mode !== 'free') { var s = ST[W.i]; return s && AT[s.id] && !(rec.tw && rec.tw.walk) ? s.id : null }
  return W.v < -11 ? 'street' : null;
}
function hook(rec) {
  if (day == null) day = defDay();
  if (!G) place(rec);
  var vis = !!(rec.walk && !rec.walk.beach); if (G.visible !== vis) G.visible = vis;
  var w = where(rec), c = card(); if (!c) return false;
  var key = w && !closed ? w + day : '';
  if (key === shownKey) return false; shownKey = key;
  if (!key) { c.classList.remove('on'); return false }
  c.innerHTML = html(); c.classList.add('on'); return false;
}
document.addEventListener('click', function (e) {
  var rec = window.SJHouse3D && SJHouse3D._R; if (!rec) return;
  var b = e.target.closest('[data-fcd],[data-fcx],[data-fct],[data-fcl]'); if (!b || !b.closest('.fc-card')) return;
  e.stopPropagation(); SJ.buzz && SJ.buzz(6);
  if (b.dataset.fcx != null) { closed = true; shownKey = ''; card().classList.remove('on'); return }
  if (b.dataset.fcd != null) { day = +b.dataset.fcd; place(rec); shownKey = ''; card().innerHTML = html(); return }
  if (b.dataset.fcl != null) { var W = rec.walk; if (!W) return; var tu = 9.5, tv = -17.0; W.yaw = Math.atan2(tu - W.u, tv - W.v) * 180 / Math.PI; W.pitch = 4; SJHouse3D.req(); return }
  if (b.dataset.fct != null) { var r = ride(day); SJHouse3D.walkExit(); SJ.go('days'); setTimeout(function () { SJ.showDay(day) }, 60) }
}, true);
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.root) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJCurb = { day: function (i) { day = i; var r = window.SJHouse3D && SJHouse3D._R; if (r) place(r); shownKey = '' }, ride: ride };
