/* 97l-minimap: a round, heading-up minimap in the 3D house walk (top left, under the stop label).
   The floor is sampled once per level from the walk's own collision (SJHouse3D.free, 0.2 m cells), so it always matches
   what you can actually walk on. On it: you (arrow, centre), the people (SJNpcs, in their colours), the pong table and the
   float. Tap it (or M) to zoom 12 m ↔ 24 m; Shift+M hides it. Hidden on the beach / La Placita / parkour / areas, while
   seated in a game, and when you're off the house grid. Redraws ~12×/s only while the walk is on screen. */
var SJ = window.SJ, H = window.SJHouse3D; if (!SJ || !H) return;
var GC = 0.2, GU0 = -5.4, GV0 = -15.6, GU1 = 7.4, GV1 = 24.1, NU = Math.round((GU1 - GU0) / GC) + 1, NV = Math.round((GV1 - GV0) / GC) + 1;
var LS = SJ.LS || { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
var ST = LS.get('sjH3Mini', { z: 0, off: 0 }) || { z: 0, off: 0 }, MAPS = {}, el = null, cv = null, cx = null, last = '', DEG = Math.PI / 180;
var COL = {}, MARKS = [];   /* {id, u, v, lvl, color, label, until} from SJMinimap.mark (e.g. the coquí you just caught) */

function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function floor(lvl) {   /* offscreen bitmap, 1 px per 0.2 m cell: walkable = filled */
  var key = lvl + (dark() ? 'd' : 'l'); if (MAPS[key]) return MAPS[key];
  var c = document.createElement('canvas'); c.width = NU; c.height = NV; var g = c.getContext('2d'), im = g.createImageData(NU, NV), d = im.data;
  var fill = dark() ? [214, 228, 226] : [255, 255, 255];
  for (var j = 0; j < NV; j++) for (var i = 0; i < NU; i++) {
    if (!H.free(GU0 + i * GC, GV0 + j * GC, lvl)) continue;
    var p = (j * NU + i) * 4; d[p] = fill[0]; d[p + 1] = fill[1]; d[p + 2] = fill[2]; d[p + 3] = dark() ? 150 : 215;
  }
  g.putImageData(im, 0, 0); MAPS[key] = c; return c;
}
function ensure() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  if (el && st.contains(el)) return el;
  el = document.createElement('button'); el.type = 'button'; el.className = 'mm-wrap tap'; el.hidden = true;
  el.setAttribute('aria-label', 'Minimap. Tap to zoom.'); el.title = 'Minimap · tap or M to zoom · Shift+M hides';
  el.innerHTML = '<canvas class="mm-c" aria-hidden="true"></canvas><span class="mm-z"></span>';
  el.addEventListener('pointerdown', function (e) { e.stopPropagation() });
  el.addEventListener('click', function (e) { e.stopPropagation(); zoom(); try { st.focus({ preventScroll: true }) } catch (x) { } });
  st.appendChild(el); cv = el.querySelector('.mm-c'); cx = cv.getContext('2d'); last = '';
  return el;
}
function zoom() { ST.z = ST.z ? 0 : 1; LS.set('sjH3Mini', ST); last = ''; draw(true) }
function people() { var G = window.SJGames; if (!G || !G.people) return; G.people().forEach(function (p) { COL[p.slug] = p.color }) }

function draw(force) {
  var R = H._R, W = R && R.walk, e = ensure(); if (!e) return;
  var st = e.parentNode, show = !!(W && !W.over && !W.beach && !ST.off && st.getBoundingClientRect().width > 0 && !(W.seat && W.seat.kind === 'pool') &&
    W.u > GU0 - 3 && W.u < GU1 + 3 && W.v > GV0 - 3 && W.v < GV1 + 3 && (W.lvl === 'f1' || W.lvl === 'f2'));
  if (e.hidden !== !show) { e.hidden = !show; st.classList.toggle('mm-on', show) } if (!show) return;
  var px = Math.round(e.clientWidth * (window.devicePixelRatio || 1)); if (!px) return;
  if (cv.width !== px) { cv.width = cv.height = px; last = '' }
  var sig = [W.lvl, W.u.toFixed(2), W.v.toFixed(2), (W.yaw || 0).toFixed(1), ST.z, dark() ? 1 : 0, (performance.now() / 250 | 0)].join(',');
  if (!force && sig === last) return; last = sig;
  var N = px, r = N / 2, span = ST.z ? 24 : 12, k = N / span, y = (W.yaw || 0) * DEG, s = Math.sin(y), c = Math.cos(y), pu = W.u, pv = W.v, dk = dark();
  var g = cx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N);
  g.save(); g.beginPath(); g.arc(r, r, r - 1, 0, Math.PI * 2); g.clip();
  g.fillStyle = dk ? 'rgba(10,16,20,.78)' : 'rgba(30,44,52,.62)'; g.fillRect(0, 0, N, N);
  /* world (u, v) → screen: x = (du·c − dv·s)·k, y = −(du·s + dv·c)·k, around the centre */
  function T(u, v) { var du = u - pu, dv = v - pv; return [r + (du * c - dv * s) * k, r - (du * s + dv * c) * k] }
  g.imageSmoothingEnabled = true;
  g.setTransform(k * c * GC, -k * s * GC, -k * s * GC, -k * c * GC, r + k * (c * (GU0 - pu) - s * (GV0 - pv)), r - k * (s * (GU0 - pu) + c * (GV0 - pv)));
  g.drawImage(floor(W.lvl), 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  var dpr = N / 132;
  /* the pong table + the float (ground floor only) */
  if (W.lvl === 'f1') {
    var P = window.SJPong && SJPong.TB; if (P) { poly(g, [T(P.u - P.w / 2, P.v0), T(P.u + P.w / 2, P.v0), T(P.u + P.w / 2, P.v1), T(P.u - P.w / 2, P.v1)], '#2E7D5B', 'rgba(255,255,255,.8)', dpr) }
    var F = window.SJFloat && SJFloat.BASE; if (F) { var q = T(F.u, F.v); dot(g, q[0], q[1], 4.5 * dpr, '#F3F0E8', '#1F4FA8', dpr) }
  }
  /* people */
  if (!COL.__) { people(); COL.__ = 1 }
  var L = window.SJNpcs && SJNpcs.list ? SJNpcs.list() : [];
  for (var i = 0; i < L.length; i++) { var n = L[i]; if (!n.vis || n.lvl !== W.lvl) continue; var t = T(n.u, n.v); dot(g, t[0], t[1], 3.6 * dpr, COL[n.slug] || '#bbb', 'rgba(0,0,0,.55)', dpr) }
  /* marks: a ring in their colour, clamped to the rim when off the map */
  var tn = Date.now(); MARKS = MARKS.filter(function (m) { return !m.until || m.until > tn });
  for (var mi = 0; mi < MARKS.length; mi++) { var mk = MARKS[mi]; if (mk.lvl && mk.lvl !== W.lvl) continue; var mt = T(mk.u, mk.v), mx = mt[0] - r, my = mt[1] - r, ml = Math.hypot(mx, my), lim = r - 8 * dpr;
    if (ml > lim) { mx = mx / ml * lim; my = my / ml * lim }
    g.beginPath(); g.arc(r + mx, r + my, 5 * dpr, 0, Math.PI * 2); g.lineWidth = 2.4 * dpr; g.strokeStyle = mk.color || '#7BD88F'; g.stroke() }
  /* you: an arrow pointing up (heading-up map) */
  g.save(); g.translate(r, r); g.beginPath(); g.moveTo(0, -8 * dpr); g.lineTo(5.5 * dpr, 6 * dpr); g.lineTo(0, 3 * dpr); g.lineTo(-5.5 * dpr, 6 * dpr); g.closePath();
  g.fillStyle = '#F2B84B'; g.fill(); g.lineWidth = 1.5 * dpr; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(); g.restore();
  /* north tick on the rim */
  var rr = r - 9 * dpr, nx = r - s * rr, ny = r - c * rr;   /* +v is ~north (the house faces the street, south) */
  g.font = '700 ' + Math.round(9 * dpr) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('N', nx, ny);
  g.restore();
  g.beginPath(); g.arc(r, r, r - 1, 0, Math.PI * 2); g.lineWidth = 2 * dpr; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
  var zl = e.querySelector('.mm-z'), zt = (ST.z ? 24 : 12) + ' m'; if (zl.textContent !== zt) zl.textContent = zt;
}
function dot(g, x, y, rad, fill, line, dpr) { g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); g.lineWidth = 1.2 * dpr; g.strokeStyle = line; g.stroke() }
function poly(g, P, fill, line, dpr) { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (var i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 1 * dpr; g.strokeStyle = line; g.stroke() }

H.key(function (e, down) {
  if ((e.key || '').toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey) return false;
  var R = H._R; if (R && R.ginPanel) return false;
  if (down && !e.repeat) { if (e.shiftKey) { ST.off = ST.off ? 0 : 1; LS.set('sjH3Mini', ST); if (window.SJOut && SJOut.say) SJOut.say(ST.off ? 'Minimap off. Shift+M brings it back.' : 'Minimap on.', 1400) } else { if (ST.off) { ST.off = 0; LS.set('sjH3Mini', ST) } zoom() } draw(true) }
  return true;
});
setInterval(function () { if (document.hidden) return; try { draw(false) } catch (e) { } }, 85);
new MutationObserver(function () { last = '' }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('sj:who', function () { COL = {} });
window.SJMinimap = {
  mark: function (o) { if (!o || o.u == null || o.v == null) return; MARKS = MARKS.filter(function (m) { return m.id !== o.id }); MARKS.push({ id: o.id || ('m' + Date.now()), u: +o.u, v: +o.v, lvl: o.lvl || null, color: o.color, label: o.label, until: o.ttl ? Date.now() + o.ttl : 0 }); last = '' },
  unmark: function (id) { MARKS = MARKS.filter(function (m) { return m.id !== id }); last = '' },
  draw: function () { draw(true) }, zoom: zoom, state: function () { return { z: ST.z, off: ST.off, shown: !!(el && !el.hidden) } }, _reset: function () { MAPS = {} } };
