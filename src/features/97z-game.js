/* 97z-game: what makes the 3D walk feel like a game. Loads after every other 97* file.
   - one screen: quest line (top left), sound + menu (top right), one prompt, a small hotbar. Everything else lives in the
     pause menu (Esc, or the menu button) or only shows while it matters.
   - one tracked quest at a time with a gold marker, dots on the ground that lead there, and a distance.
   - sound: a labelled on/off button (N), footsteps, landing, a light breeze, a click when you use something.
   The captured mouse itself is in 71h-house3d (gameMouse / aimLock / SJHouse3D.ui). */
var SJ = window.SJ, H = window.SJHouse3D; if (!SJ || !H || !window.SJIn) return;
var esc = SJ.esc, LS = SJ.LS, I = window.SJIn;
var REDUCE = !!SJ.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches, TOUCH = matchMedia('(pointer:coarse)').matches;
function wrap() { return document.getElementById('sjHouse3d') }
function stage() { var w = wrap(); return w && w.querySelector('.h3-stage') }
function rec() { var r = H._R; return r && r.groups && r.groups.f1 ? r : null }
function W() { var r = rec(); return r && r.walk }
function Q() { return window.SJQuest }
function wp() { try { return !!(window.SJWorld && SJWorld.inPlacita && SJWorld.inPlacita()) } catch (e) { return false } }
function wr() { try { return !!(window.SJWorld && SJWorld.inParkour && SJWorld.inParkour()) } catch (e) { return false } }
function area() { try { return window.SJArea && SJArea.here() } catch (e) { return null } }
function where() { var w = W(); if (!w) return ''; return !w.beach ? 'house' : wp() ? 'placita' : wr() ? 'roofs' : area() || 'beach' }
function inGame() { var st = stage(); return !!(st && st.classList.contains('gm-on')) }

/* ---------- the DOM ---------- */
var ui = null, done = null, pin = null, tip = null, tr = null, pause = null;
function mk(tag, cls, html) { var d = document.createElement(tag); d.className = cls; if (html) d.innerHTML = html; return d }
function build() {
  var st = stage(); if (!st) return false; if (ui && st.contains(ui)) return true;
  ui = mk('div', 'gx-q', '<i class="gx-dia" aria-hidden="true"></i><div><b></b><small></small></div>'); ui.setAttribute('role', 'status');
  done = mk('div', 'gx-done', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path d="M7 12.5l3.4 3.4L17 9"/></svg><div><b></b><small></small></div>'); done.setAttribute('role', 'status');
  pin = mk('div', 'gx-pin', '<i></i><span></span>'); pin.setAttribute('aria-hidden', 'true');
  tip = mk('div', 'gx-tip'); tip.setAttribute('aria-live', 'polite');
  tr = mk('div', 'gx-tr', '<button type="button" class="gx-snd tap"></button><button type="button" class="gx-menu tap" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span>' + (TOUCH ? '' : '<kbd>Esc</kbd>') + '</button>');
  tr.addEventListener('pointerdown', function (e) { e.stopPropagation() });
  tr.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.closest('.gx-snd')) toggleSound(); else if (e.target.closest('.gx-menu')) openPause(); focus() });
  pause = mk('div', 'gx-pause'); pause.hidden = true; pause.setAttribute('role', 'dialog'); pause.setAttribute('aria-label', 'Paused');
  pause.addEventListener('pointerdown', function (e) { e.stopPropagation() });
  pause.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest('[data-gx]'); if (b) pick(b.dataset.gx); else if (e.target === pause) resume() });
  var wait = mk('div', 'gx-wait', '<b>Click to keep playing</b>');
  [ui, done, pin, tip, tr, wait, pause].forEach(function (x) { st.appendChild(x) }); paintSound(); return true;
}
function focus() { var st = stage(); try { st && st.focus({ preventScroll: true }) } catch (e) { } }

/* ---------- sound: the button ---------- */
var SND = { on: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>', off: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>' };
function sndOn() { return !!(window.SJSound && SJSound.game()) }
function paintSound() {
  var b = tr && tr.querySelector('.gx-snd'); if (!b) return; var on = sndOn();
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (on ? SND.on : SND.off) + '</svg><span>Sound ' + (on ? 'on' : 'off') + '</span>' + (TOUCH ? '' : '<kbd>N</kbd>');
  b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? 'Sound on. Turn it off' : 'Sound off. Turn it on');
}
function toggleSound() { if (!window.SJSound) return; var on = !sndOn(); SJSound.set(on); SJ.buzz && SJ.buzz(8); if (on) { wake(); chirp(660, 990, 0.12, 0.09) } if (!pause.hidden) paintPause() }
document.addEventListener('sj:sound', function () { paintSound(); gate() });
H.key(function (e, down) { if ((e.key || '').toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return false; var r = rec(); if (r && r.ginPanel) return false; if (down && !e.repeat) toggleSound(); return true });

/* ---------- sound: what you hear ---------- */
var ac = null, master = null, an = null, wind = null, nbuf = null;
function live() { return !!(W() && window.SJSound && SJSound.on()) }
function wake() {
  if (!live()) return null;
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); an = ac.createAnalyser(); master.connect(an); an.connect(ac.destination);
      nbuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); var d = nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();   /* breeze: slow low noise */
      s.buffer = nbuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; l.frequency.value = 0.11; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency);
      s.connect(f); f.connect(g); g.connect(master); s.start(); l.start(); wind = g;
    }
    if (ac.state !== 'running') ac.resume().catch(function () { });
  } catch (e) { ac = null } return ac;
}
function gate() { var on = live(); if (on) wake(); if (ac && master) { master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.04); if (!W() && ac.state === 'running') ac.suspend() } }
function chirp(a, b, dur, vol) { var c = wake(); if (!c) return; var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.005; o.type = 'triangle'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03) }
function puff(f, q, dur, vol) { var c = wake(); if (!c || !nbuf) return; var s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + 0.003; s.buffer = nbuf; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 2.5, dur + 0.05) }
function indoors(w) { var b = H.M.body; return !w.beach && w.u > b.u0 && w.u < b.u1 && w.v > b.v0 && w.v < b.v1 }
var foot = { u: 0, v: 0, d: 0, air: false, n: 0 };
function steps(w) {
  var d = Math.hypot(w.u - foot.u, w.v - foot.v); foot.u = w.u; foot.v = w.v;
  if (foot.air && !w.air) { puff(150, 0.8, 0.16, 0.24); chirp(110, 55, 0.12, 0.06) } foot.air = !!w.air;
  if (d > 1.2 || w.air || w.seat || w.glide) { foot.d = 0; return }
  foot.d += d; var run = Math.hypot(w.vu || 0, w.vv || 0) > 3.4;
  if (foot.d > (run ? 1.05 : 0.74)) {
    foot.d = 0; var l = foot.n++ % 2 ? 1.12 : 1, loud = run ? 0.6 : 0.42, pl = where();
    if (pl === 'icacos') puff(700 * l, 0.5, 0.15, 0.2 * loud); else if (indoors(w) || pl === 'roofs') { puff(1500 * l, 1.2, 0.05, 0.34 * loud); puff(190 * l, 1, 0.08, 0.8 * loud) } else { puff(900 * l, 0.7, 0.07, 0.3 * loud); puff(170 * l, 1, 0.09, 0.7 * loud) }
  }
}
['pointerdown', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { if (W()) wake() }, true) });
document.addEventListener('sj:find', function (e) { var d = e.detail || {}; if (W() && window.SJSayImportant) SJSayImportant('Found one. ' + d.n + ' of ' + d.total) });
document.addEventListener('sj:h3act', function () { if (inGame()) { var n = LS.get('sjGxThrows', 0); if (n < 6) LS.set('sjGxThrows', n + 1) } chirp(520, 700, 0.07, 0.07) });

/* ---------- quests: one at a time ---------- */
/* order to hand them out; each: t = do this, w = where, at() = [u, v, lvl]; out = it's somewhere else, so go out front */
function pk(id) { return function () { var p = window.SJInv && SJInv.pickups().filter(function (x) { return x.id === id && x.obj && x.obj.visible && !x.beach && (x.lvl === 'f1' || x.lvl === 'f2') })[0]; return p && [p.u, p.v, p.lvl] } }
function bed() { try { var id = SJBed.room(), a = id && SJBed.anchors().filter(function (x) { return x.id === id })[0]; return a && [a.u, a.v, a.f] } catch (e) { return null } }
function cran() { try { return /tito's cran(?! soda)/i.test(SJBar.held && SJBar.held.kind && SJBar.held.name || '') } catch (e) { return false } }
var FRONT = function () { return [0.2, -13.2, 'f1'] }, BARP = [-1.25, 0.62, 'f1'];
function pool() { var P = H.M.yard.pool; return [(P.u0 + P.u1) / 2, P.v0 - 0.5, 'f1'] }
var GO = {
  water: { t: 'Drink some water', w: 'Kitchen counter, downstairs', at: pk('water') },
  pong: { t: 'Win a game of beer pong', w: 'The table out back', at: function () { var T = window.SJPong && SJPong.TB; return T && [T.u + T.w / 2 + 0.5, (T.v0 + T.v1) / 2, 'f1'] }, r: 3 },
  burgers: { t: 'Flip 4 burgers', w: 'The grill out back', at: function () { var s = window.SJGrill && SJGrill.SPOT; return s && [s.u, s.v, 'f1'] } },
  capecodder: { get t() { return window.SJ && SJ.who && SJ.who() === 'patty' ? 'Make yourself a Tito\'s cran' : 'Make Patty a Tito\'s cran' }, w: 'The bar, downstairs', t2: 'Bring Patty his drink', w2: 'He\'s out back', at: function () { return cran() ? [0.6, 12.9, 'f1'] : BARP }, two: cran },
  pool_pong: { t: 'Sink one in pool pong', w: 'Get in the pool', at: pool, r: 1.8 },
  cups: { t: 'Sink 10 cups', w: 'Pong, out back', at: function () { return GO.pong.at() }, r: 2.2 },
  dominoes: { t: 'Win a hand of dominoes', w: 'The gazebo', at: function () { return [3.6, 9.4, 'f1'] }, r: 1.8 },
  note: { t: 'Leave a note on the fridge', w: 'The fridge by the bar, downstairs', at: function () { return [-0.94, 1.45, 'f1'] }, r: 1.6 },
  movie: { t: 'Put a movie on', w: 'The TV, downstairs', at: function () { return [-2.6, -2.2, 'f1'] }, r: 1.8 },
  burger: { t: 'Build a burger with everything', w: 'The bar, downstairs', at: function () { return [-2.55, 0.6, 'f1'] } },
  sunscreen: { t: 'Find your sunscreen', w: 'Upstairs bathroom', at: pk('sunscreen') },
  pass: { t: 'Find your boarding pass', w: 'In your room', at: pk('pass') }, d6_pass: { t: 'Get your boarding pass', w: 'In your room', at: pk('pass') },
  torch: { t: 'Find the flashlight', w: 'Laundry, downstairs', at: pk('torch') },
  nap: { t: 'Take a nap', w: 'Your bed', at: bed },
  beach: { t: 'Walk to the beach', w: 'Go out front, pick the beach', out: 1, beach: function (B) { var w = W(); return B.at(Math.min(B.total - 1, Math.max(0, B.project(w.u, w.v).s) + 14)) } },
  bodega: { t: 'Buy a Medalla at the colmado', w: 'Go out front, pick the beach', out: 1, beach: function (B) { return B.town && B.town.spots.cooler } },
  piragua: { t: 'Get a piragua', w: 'Go out front, pick the beach', out: 1, beach: function (B) { return B.town && B.town.spots.piragua } },
  ringer: { t: 'Ring a cone on the float', w: 'The pool', at: pool, r: 1.8 }, pong_pool_win: { t: 'Win a game of pool pong', w: 'Get in the pool', at: pool, r: 1.8 },
  d0_placita: { t: 'Go to La Placita', w: 'Go out front, pick La Placita', out: 1 }, area2: { t: 'See La Placita at night', w: 'Go out front, pick La Placita', out: 1 },
  rooftops: { t: 'Run the rooftops', w: 'Go out front, pick the rooftops', out: 1 }, rooftopsfast: { w: 'Go out front, pick the rooftops', out: 1 }, k_island: { t: 'Go see 3 places on the Island', w: 'Go out front', out: 1 },
  pong_perfect: { t: 'Throw a perfect game', w: 'Solo pong. Win without missing once', at: function () { return GO.pong.at() }, r: 2.2 }, m_king: { w: 'Pong, out back. All of them in a row', at: function () { return GO.pong.at() }, r: 2.2 },
  m_pool: { w: 'Lose 3 cups or fewer', at: pool, r: 1.8 }, m_roof: { w: 'Go out front, pick the rooftops', out: 1 }, m_ko: { w: 'Press X next to anyone' },
  towel: { t: 'Bring a towel to the beach', w: 'Laundry, downstairs', at: pk('towel') },
  k_yq_atv: { out: 1 }, k_yq_swing: { out: 1 }, k_morro_kite: { out: 1 }, k_morro_garitas: { out: 1 }, k_morro_cristo: { out: 1 }, k_ic_fish: { out: 1 }, k_ic_colada: { out: 1 },
  lu_gate: { t: 'Lock the front gate', w: 'Out front', at: function () { return [-4.8, -7.6, 'f1'] } }, d5_pack: { t: 'Take a shower', w: 'Downstairs bathroom' }, d1_coffee: { t: 'Make a coffee', w: 'Upstairs kitchen' }
};
var ORDER = ['water', 'note', 'pong', 'burgers', 'capecodder', 'pool_pong', 'dominoes', 'beach', 'movie', 'd0_placita', 'sunscreen', 'nap', 'cups'];
var track = LS.get('sjGxTrack', null), cur = null, tgt = null, dist = 0;
function M() { return window.SJMaster }
function open(id, any) { var q = Q(), d = q && q.get(id); if (!d || q.isDone(id)) return null; try { if (id !== track && d.when && !d.when() && !(any && M() && M().isCore(id))) return null } catch (e) { return null } return d }
function next() {
  var q = Q(); if (!q) return null; if (track && open(track)) return track; track = null;
  if (M() && M().on()) { var mq = M().quests().filter(function (x) { return open(x) })[0]; if (mq) return mq }
  for (var i = 0; i < ORDER.length; i++) if (open(ORDER[i])) return ORDER[i];
  return q.active().filter(function (x) { return open(x) && !/^m_/.test(x) && x !== 'pong_perfect' })[0] || (M() ? M().core().filter(function (x) { return open(x, 1) })[0] : null) || (open('pong_perfect') ? 'pong_perfect' : null);
}
function setTrack(id) { track = id; LS.set('sjGxTrack', id); refresh() }
function listOpen() { var q = Q(), seen = {}, out = []; (M() && M().on() ? M().quests() : []).concat(['pong_perfect'], ORDER, q ? q.active() : [], Object.keys(GO), M() ? M().core() : []).forEach(function (id) { if (!seen[id] && open(id, 1)) { seen[id] = 1; out.push(id) } }); return out }
function title(id) { var g = GO[id], d = Q().get(id); return g && g.two && g.two() ? g.t2 : (g && g.t) || d.t }
function sub(id) { var g = GO[id], d = Q().get(id); if (g && g.two && g.two()) return g.w2; if (g && g.out && where() === 'beach' && g.beach) return id === 'beach' ? 'Keep going' : 'On this walk'; return (g && g.w) || d.hint || '' }

/* ---------- the way there: a distance field over where you can walk, per floor ---------- */
var C = 0.25, GR = {}, FLD = {};
function grid(l) {
  if (GR[l]) return GR[l]; var L = H.M.lot, v0 = H.M.walk.v0, nu = Math.ceil((L.u1 - L.u0) / C), nv = Math.ceil((L.v1 - v0) / C), f = new Uint8Array(nu * nv);
  for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) f[j * nu + i] = H.free(L.u0 + (i + 0.5) * C, v0 + (j + 0.5) * C, l) ? 1 : 0;
  return (GR[l] = { nu: nu, nv: nv, f: f, u0: L.u0, v0: v0 });
}
function cell(g, u, v, ok) {
  var i = Math.floor((u - g.u0) / C), j = Math.floor((v - g.v0) / C), b = -1, bd = 1e9;
  for (var a = -8; a <= 8; a++) for (var c = -8; c <= 8; c++) { var x = i + a, y = j + c; if (x < 0 || y < 0 || x >= g.nu || y >= g.nv) continue; var k = y * g.nu + x; if (!ok(k)) continue; var d = a * a + c * c; if (d < bd) { bd = d; b = k } }
  return b;
}
var NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
function field(u, v, l) {
  var key = l + (u * 2 | 0) + ',' + (v * 2 | 0); if (FLD.k === key) return FLD;
  var g = grid(l), D = new Float32Array(g.f.length).fill(1e9), s = cell(g, u, v, function (k) { return g.f[k] }); FLD = { k: key, g: g, D: D, l: l }; if (s < 0) return FLD;
  D[s] = 0; var q = [s], inq = new Uint8Array(D.length);
  for (var h = 0; h < q.length; h++) {
    var k = q[h], x = k % g.nu, y = (k - x) / g.nu; inq[k] = 0;
    for (var n = 0; n < 8; n++) { var nx = x + NB[n][0], ny = y + NB[n][1]; if (nx < 0 || ny < 0 || nx >= g.nu || ny >= g.nv) continue; var m = ny * g.nu + nx; if (!g.f[m] || (n > 3 && (!g.f[y * g.nu + nx] || !g.f[ny * g.nu + x]))) continue; var nd = D[k] + NB[n][2] * C; if (nd < D[m] - 1e-4) { D[m] = nd; if (!inq[m]) { inq[m] = 1; q.push(m) } } }
  }
  return FLD;
}
function pathFrom(F, u, v) {
  var g = F.g, k = cell(g, u, v, function (c) { return F.D[c] < 1e8 }); if (k < 0) return null; var out = [], tot = F.D[k];
  for (var n = 0; n < 60 && F.D[k] > 0; n++) { var x = k % g.nu, y = (k - x) / g.nu, b = k; for (var a = 0; a < 8; a++) { var nx = x + NB[a][0], ny = y + NB[a][1]; if (nx < 0 || ny < 0 || nx >= g.nu || ny >= g.nv) continue; if (a > 3 && (!g.f[y * g.nu + nx] || !g.f[ny * g.nu + x])) continue; var m = ny * g.nu + nx; if (F.D[m] < F.D[b]) b = m } if (b === k) break; k = b; out.push([g.u0 + (k % g.nu + 0.5) * C, g.v0 + (Math.floor(k / g.nu) + 0.5) * C]) }
  return { pts: out, d: tot };
}
/* where to point right now (stairs first when it's on the other floor) */
function aimAt() {
  var w = W(), g = cur && GO[cur]; if (!w || !g) return null; var pl = where();
  if (pl === 'beach') { var r = rec(), B = r.beach, p = g.beach && g.beach(B); if (!p) return null; return { u: p[0], v: p[1], y: B.ground ? B.ground(p[0], p[1]) : 0, d: cur === 'beach' ? Math.max(0, B.total - B.project(w.u, w.v).s) : null, r: 3 } }
  if (pl !== 'house') return null;
  var a = null; try { a = g.out ? FRONT() : g.at && g.at() } catch (e) { } if (!a) return null;
  var st = a[2] !== w.lvl ? (w.lvl === 'f1' ? 'Up the stairs' : 'Down the stairs') : ''; if (st) a = w.lvl === 'f1' ? [3.65, -2.0, 'f1'] : [3.65, -2.4, 'f2'];
  var b = H.M.body; return { u: a[0], v: a[1], l: w.lvl, y: w.lvl === 'f2' ? 3.14 : a[0] > b.u0 && a[0] < b.u1 && a[1] > b.v0 && a[1] < b.v1 ? 0.18 : 0.09, r: st ? 0.5 : g.r || 1.6, st: st };
}

/* ---------- the marker in the world ---------- */
var G3 = null;
function marker(r) {
  if (G3 && G3.r === r) return G3; var T = r.T, g = new T.Group(); g.name = 'gxMarker'; g.visible = false; r.root.add(g);
  var c = document.createElement('canvas'); c.width = 4; c.height = 128; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,196,64,0)'); gr.addColorStop(1, 'rgba(255,196,64,.6)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  var tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
  var beam = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 4.2, 20, 1, true), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false })); beam.position.y = 2.1; g.add(beam);
  var ring = new T.Mesh(new T.RingGeometry(0.3, 0.37, 32), new T.MeshBasicMaterial({ color: '#FFC440', transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  var dots = new T.InstancedMesh(new T.CircleGeometry(0.075, 14), new T.MeshBasicMaterial({ color: '#FFC440', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 10); dots.frustumCulled = false; dots.visible = false; r.root.add(dots);
  [beam, ring, dots].forEach(function (o) { o.raycast = function () { } });
  return (G3 = { r: r, g: g, beam: beam, ring: ring, dots: dots, dm: new T.Object3D(), v: new T.Vector3() });
}
var way = null, wayT = 0;
function plan(now) {
  var w = W(); if (!w || !cur) { tgt = null; return } tgt = aimAt(); way = null; if (!tgt) return;
  if (tgt.l) { way = pathFrom(field(tgt.u, tgt.v, tgt.l), w.u, w.v); dist = way ? way.d : Math.hypot(tgt.u - w.u, tgt.v - w.v) }
  else dist = tgt.d != null ? tgt.d : Math.hypot(tgt.u - w.u, tgt.v - w.v);
  if (window.SJMinimap) { if (tgt.l) SJMinimap.mark({ id: 'gxq', u: tgt.u, v: tgt.v, lvl: tgt.l, color: '#FFC440' }); else SJMinimap.unmark('gxq') }
}
function playing() { var w = W(); return !!(w && !w.over && w.mode === 'free') }
H.hook(function (r, now) {
  var w = r.walk; if (!w) { if (G3) { G3.g.visible = G3.dots.visible = false } return false }
  if (!build()) return false; steps(w);
  if (now - wayT > 220) { wayT = now; plan(now) }
  var m = marker(r), on = !!(tgt && playing() && !w.seat && !inGame());
  m.g.visible = on && dist > (tgt ? tgt.r : 0);
  if (m.g.visible) { m.g.position.set(tgt.u, tgt.y, -tgt.v); var s = REDUCE ? 1 : 1 + 0.18 * Math.sin(now / 300); m.ring.scale.set(s, s, 1); m.beam.material.opacity = Math.max(0.15, Math.min(1, (dist - 1.5) / 4)) }
  var n = 0; if (m.g.visible && way && way.pts.length) {
    var acc = REDUCE ? 0 : (now / 900 % 1) * 0.9, b = H.M.body, p0 = [w.u, w.v], need = 0.9 + 0.9 - acc;
    for (var i = 0; i < way.pts.length && n < 10; i++) { var p = way.pts[i]; need -= Math.hypot(p[0] - p0[0], p[1] - p0[1]); p0 = p; if (need <= 0) { need += 0.9; var ins = p[0] > b.u0 && p[0] < b.u1 && p[1] > b.v0 && p[1] < b.v1; if (p[0] > 3.05 && p[0] < 4.25 && p[1] > -2 && p[1] < 2.1) continue; m.dm.position.set(p[0], (w.lvl === 'f2' ? 3.135 : ins ? 0.185 : 0.09) + 0.012, -p[1]); m.dm.rotation.x = -Math.PI / 2; m.dm.updateMatrix(); m.dots.setMatrixAt(n++, m.dm.matrix) } }
    m.dots.count = n; m.dots.instanceMatrix.needsUpdate = true;
  }
  m.dots.visible = n > 0;
  return !REDUCE && !TOUCH && m.g.visible;
});
/* the pin: sits on the target when it's on screen, slides to the edge with an arrow when it isn't */
H.after(function (r) {
  if (!pin) return; var m = G3, on = !!(m && m.g.visible && r.walk && pause.hidden && !r.ginPanel);
  if (pin.classList.contains('on') !== on) pin.classList.toggle('on', on); if (!on) return;
  var v = m.v.set(tgt.u, tgt.y + 1.9, -tgt.v).applyMatrix4(r.root.matrixWorld), cw = r.canvas.clientWidth, ch = r.canvas.clientHeight;
  var lo = v.clone().applyMatrix4(r.cam.matrixWorldInverse), back = lo.z > 0; v.project(r.cam); var x = v.x, y = v.y; if (back) { x = -x; y = -y; }
  var off = back || Math.abs(x) > 0.94 || Math.abs(y) > 0.86;
  if (off) {   /* point along the path, not through the wall */
    var wp1 = way && way.pts.length ? way.pts[Math.min(way.pts.length - 1, 8)] : null;
    if (wp1) { lo.set(wp1[0], tgt.y + 1.4, -wp1[1]).applyMatrix4(r.root.matrixWorld); v.copy(lo); lo.applyMatrix4(r.cam.matrixWorldInverse); back = lo.z > 0; v.project(r.cam); x = back ? -v.x : v.x; y = back ? 0 : v.y }
    if (!back && Math.abs(x) < 0.92) { y = -0.62; x *= 0.92 }   /* the way is straight ahead: sit low, pointing up */
    var k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.7, 0.001); x /= k; y /= k; if (back) { var sx = lo.x >= 0 ? 1 : -1; x = sx * 0.92; y = Math.max(-0.5, Math.min(0.3, y)) }
  }
  var px = (x + 1) / 2 * cw, py = (1 - y) / 2 * ch; pin.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
  pin.classList.toggle('off', off); if (off && wp1 && !back && Math.abs(x) < 0.85) pin.firstChild.style.transform = 'rotate(-90deg)'; else if (off) pin.firstChild.style.transform = 'rotate(' + (Math.atan2(py - ch / 2, px - cw / 2) * 180 / Math.PI).toFixed(0) + 'deg)'; else pin.firstChild.style.transform = '';
  var tx = Math.round(dist) + ' m', sp = pin.lastChild; if (sp.textContent !== tx) sp.textContent = tx;
});

/* ---------- painting the quest line ---------- */
function refresh() {
  if (!build()) return; var id = next(); if (id !== cur) { cur = id; FLD = {}; tgt = null; wayT = 0; ui.classList.remove('in'); void ui.offsetWidth; ui.classList.add('in') }
  var d = cur && Q().get(cur), p = cur && Q().state().p[cur] || 0, t = cur ? title(cur) + (d.n > 1 ? ' · ' + p + '/' + d.n : '') : 'Everything\'s done.', s = '';
  if (cur) { s = sub(cur); var pl = where(), g = GO[cur]; if (pl === 'house' || pl === 'beach') { if (tgt) s = tgt.st ? tgt.st : dist < tgt.r && !(g && g.out) ? (inGame() ? '' : 'You\'re here' + (TOUCH ? '' : '. Look at it, press E')) : s } else if (g && !/^k_|^roof/.test(cur)) s = 'Back at the house' }
  var b = ui.querySelector('b'), sm = ui.querySelector('small'); if (b.textContent !== t) b.textContent = t; if (sm.textContent !== s) sm.textContent = s;
}
var doneT = 0, doneUntil = 0;
function celebrate(id) {
  if (!build()) return; var q = Q(), d = q.get(id), gift = d.reward && window.SJInv && SJInv.get(d.reward), t = document.querySelector('#sjHouse3d .hx-toast'); if (t) t.classList.remove('on');
  var sy = document.querySelector('#sjHouse3d .gi-say'); if (sy) sy.classList.remove('on');
  done.querySelector('b').textContent = title(id); done.querySelector('small').textContent = gift ? 'Done. You got ' + (gift.a || gift.name.toLowerCase()) + '.' : 'Done.';
  done.classList.remove('on'); void done.offsetWidth; done.classList.add('on'); doneUntil = performance.now() + 2000; if (window.SJSayImportant) SJSayImportant.at = performance.now(); clearTimeout(doneT);
  doneT = setTimeout(function () { done.classList.remove('on'); refresh() }, 2000);
}
function banner(t, s) { if (!build()) return; done.querySelector('b').textContent = t; done.querySelector('small').textContent = s || ''; done.classList.remove('on'); void done.offsetWidth; done.classList.add('on'); doneUntil = performance.now() + 4000; clearTimeout(doneT); doneT = setTimeout(function () { done.classList.remove('on'); refresh() }, 4000) }
(function hookQ() { if (window.SJInv && SJInv.on) SJInv.on('quest', function (e) { if (track === e.id) { track = null; LS.set('sjGxTrack', null) } if (W()) celebrate(e.id); else refresh() }); else setTimeout(hookQ, 300) })();
document.addEventListener('sj:quest', function () { if (performance.now() > doneUntil) setTimeout(function () { if (performance.now() > doneUntil) refresh() }, 30) });

/* ---------- first time in: three quick steps ---------- */
var LEARN = LS.get('sjGxLearned', 0) ? 9 : 0, seen = { yaw: null, turn: 0, u: 0, v: 0, walk: 0 };
var TIPS = TOUCH ? ['Drag to look around', 'Use the pad to walk', 'Follow the gold dots'] : ['Move the mouse to look', 'WASD to walk. Shift runs, Space jumps', 'Follow the gold dots. E to use things'];
function learn(w) {
  if (LEARN > 2) { if (tip.classList.contains('on')) tip.classList.remove('on'); return } if (!playing() || !pause.hidden) return;
  if (seen.yaw != null) { seen.turn += Math.min(60, Math.abs(w.yaw - seen.yaw)); seen.walk += Math.min(1, Math.hypot(w.u - seen.u, w.v - seen.v)) } seen.yaw = w.yaw; seen.u = w.u; seen.v = w.v;
  var ok = LEARN === 0 ? seen.turn > 45 : LEARN === 1 ? seen.walk > 2 : seen.t3 && performance.now() - seen.t3 > 6000;
  if (ok) { LEARN++; seen.walk = 0; if (LEARN === 2) seen.t3 = performance.now(); if (LEARN < 3) chirp(700, 900, 0.08, 0.06); else LS.set('sjGxLearned', 1) }
  if (LEARN < 3) { if (tip.textContent !== TIPS[LEARN]) tip.textContent = TIPS[LEARN]; tip.classList.add('on') }
}

/* ---------- pause ---------- */
var view = 'main';
function openPause() {
  var w = W(); if (!w || !build() || !pause.hidden) return; var r = rec(); if (r.ginPanel) I.panel.close();
  view = 'main'; pause.hidden = false; stage().classList.add('gx-on'); H.ui(true); paintPause();
}
function resume() { if (!pause || pause.hidden) return; pause.hidden = true; stage().classList.remove('gx-on'); focus(); H.ui(false) }
function shut() { pause.hidden = true; stage().classList.remove('gx-on'); focus(); H.ui(false) }
document.addEventListener('sj:h3pause', openPause);
function pongOn() { try { var g = window.SJPong && SJPong.game && SJPong.game(); if (g && g.phase !== 'over') return 'pong' } catch (e) { } try { if (window.SJPoolPong && SJPoolPong.on()) return 'pool' } catch (e) { } return '' }
function row(k, t, cls, r) { return '<button type="button" class="gx-b tap' + (cls ? ' ' + cls : '') + '" data-gx="' + k + '"><span>' + esc(t) + '</span>' + (r ? '<em>' + esc(r) + '</em>' : '') + '</button>' }
var KEYSL = [['Mouse', 'Look'], ['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['E or click', 'Use what you\'re looking at'], ['1 to 6', 'Pick an item, again to use it'], ['I', 'Bag'], ['G', 'Drop it'], ['X', 'Punch whoever\'s in front of you'], ['M', 'Zoom the minimap'], ['N', 'Sound'], ['U', 'Get unstuck'], ['Esc', 'This menu']];
var KEYST = [['Left pad', 'Walk'], ['Drag', 'Look'], ['Arrow button', 'Jump'], ['Right button', 'Use what you\'re looking at']];
function paintPause() {
  var h = '', w = W(); if (!w) return;
  if (view === 'main') {
    var pg = pongOn(), st = []; try { st.push(SJSleep.label()) } catch (e) { } try { st.push(SJDrunk.label()) } catch (e) { }
    var dn = Object.keys(Q() ? Q().state().done : {}).length;
    h = '<h3>Paused</h3><p>' + esc(st.join(' · ')) + '</p>' + row('resume', 'Resume', 'pri') + (pg ? row('quit', pg === 'pong' ? 'End the pong game' : 'Get out of pool pong') : '') + row('quests', 'Quests', '', dn ? dn + ' done' : '') +
      (M() ? row('master', 'Master mode', M().on() ? 'on' : '', M().unlocked() ? (M().on() ? 'On' : 'Off') : M().pct() + '% · locked') : '') + row('bag', 'Bag') + row('places', 'Places', '', 'beach, La Placita, the Island') + (where() === 'beach' ? row('map', 'Map') : '') + row('sound', 'Sound', '', sndOn() ? 'On' : 'Off') + (where() === 'house' ? row('tour', 'Guided tour') : '') + row('keys', 'Controls') + row('leave', 'Leave');
  } else if (view === 'quests') {
    var L = listOpen(), f = document.querySelector('#sjHouse3d .ff-chip'), m = document.querySelector('#sjHouse3d .mf-chip');
    h = '<h3>Quests</h3><p>' + (M() ? esc(M().line()) : 'Pick one to follow.') + '</p><div class="gx-list">' + L.map(function (id) { var d = Q().get(id), p = Q().state().p[id] || 0; return row('q:' + id, title(id), id === cur ? 'on' : '', d.n > 1 ? p + '/' + d.n : '') }).join('') + '</div>' + (f ? row('finds', 'Things left behind', '', f.textContent.trim()) : '') + (m ? row('frogs', 'Coquís', '', m.textContent.trim()) : '') + row('main', 'Back');
  } else h = '<h3>Controls</h3><dl>' + (TOUCH ? KEYST : KEYSL).map(function (k) { return '<dt>' + esc(k[0]) + '</dt><dd>' + esc(k[1]) + '</dd>' }).join('') + '</dl>' + row('main', 'Back');
  pause.innerHTML = '<div class="gx-box">' + h + '</div>'; var b = pause.querySelector('.gx-b.on') || pause.querySelector('.gx-b'); try { b.focus({ preventScroll: true }) } catch (e) { }
}
function pick(k) {
  SJ.buzz && SJ.buzz(5);
  if (k === 'resume') resume(); else if (k === 'quests' || k === 'keys' || k === 'main') { view = k; paintPause() }
  else if (k === 'sound') toggleSound();
  else if (k === 'master') { if (M().unlocked()) { M().set(!M().on()); paintPause(); refresh() } else { view = 'quests'; paintPause() } }
  else if (k.slice(0, 2) === 'q:') { setTrack(k.slice(2)); resume() }
  else if (k === 'places') { pause.hidden = true; stage().classList.remove('gx-on'); window.SJArea && SJArea.open() }
  else if (k === 'bag') { pause.hidden = true; stage().classList.remove('gx-on'); H.ui(false); window.SJInv && SJInv.open() }
  else if (k === 'map') { shut(); H.beachMap(true) }
  else if (k === 'tour') { shut(); H.tour(0) }
  else if (k === 'quit') { var p = pongOn(); try { if (p === 'pong') SJPong.end(); else SJPoolPong.quit() } catch (e) { } resume() }
  else if (k === 'finds' || k === 'frogs') { var c = document.querySelector('#sjHouse3d .' + (k === 'finds' ? 'ff' : 'mf') + '-chip'); shut(); if (c) c.click() }
  else if (k === 'leave') { shut(); H.walkExit(); var fr = window.SJBridge && SJBridge.from; if (window.SJBridge) SJBridge.from = null; if (fr && SJ.go) SJ.go(fr) }
}
window.addEventListener('keydown', function (e) {
  if (!pause || pause.hidden) return; var k = e.key;
  if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (view !== 'main') { view = 'main'; paintPause() } else resume(); return }
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 's' || k === 'w') { var L = [].slice.call(pause.querySelectorAll('.gx-b')), i = L.indexOf(document.activeElement); i = (i + (k === 'ArrowDown' || k === 's' ? 1 : -1) + L.length) % L.length; L[i].focus(); e.preventDefault(); e.stopImmediatePropagation(); return }
  if (k === 'n' || k === 'N') { toggleSound(); e.preventDefault(); e.stopImmediatePropagation(); return }
  if (k === 'Enter' || k === ' ' || k === 'Tab') { if (document.activeElement && pause.contains(document.activeElement)) { if (k !== 'Tab') { e.preventDefault(); if (!e.repeat) document.activeElement.click() } else { L = [].slice.call(pause.querySelectorAll('.gx-b')); var j = L.indexOf(document.activeElement); L[(j + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); e.preventDefault() } e.stopImmediatePropagation(); return } }
  e.stopImmediatePropagation();
}, true);

/* ---------- small stuff on a slow clock ---------- */
/* what you're holding: bottom right, 2 s when it changes or you press 1-6. On a phone it stays, as the button to use it. The bag is I / the menu */
var item = null, itemSig = null, itemT = -1e9;
function heldName() {
  var hot = document.querySelector('#sjHouse3d .hx-hot'), hb = hot && hot.querySelector('.hx-hand span'); if (!hot) return ''; return hb ? hb.textContent : (hot.dataset.tip || '');
}
function paintItem(now) {
  if (!item) { item = mk('button', 'gx-item tap'); item.type = 'button'; item.addEventListener('pointerdown', function (e) { e.stopPropagation() }); item.addEventListener('click', function (e) { e.stopPropagation(); var h = document.querySelector('#sjHouse3d .hx-hot'), b = h && (h.querySelector('.hx-hand') || h.querySelector('.hx-slot.sel')); if (b) b.click() }) }
  var st = stage(); if (!st.contains(item)) st.appendChild(item); var s = heldName();
  if (s !== itemSig) { var first = itemSig === null; itemSig = s; item.textContent = s.split(' · ')[0]; if (!first) itemT = now }
  item.classList.toggle('on', !!s && (TOUCH || now - itemT < 2000));
}
H.key(function (e, down) { if ((e.key || '').toLowerCase() !== 'i' || e.ctrlKey || e.metaKey || e.altKey || !window.SJInv || inGame()) return false; var r = rec(); if (down && !e.repeat) { if (r && r.ginPanel === 'bag') I.panel.close(); else if (!r.ginPanel) SJInv.open() } return true });
['pickup', 'use', 'add', 'drop', 'remove'].forEach(function (ev) { (function t() { if (window.SJInv && SJInv.on) SJInv.on(ev, function () { if (ev === 'pickup') itemT = performance.now() }); else setTimeout(t, 300) })() });
document.addEventListener('keydown', function (e) { if (/^[1-6]$/.test(e.key)) itemT = performance.now() }, true);
var was = false;
setInterval(function () {
  var w = W(), on = !!(w && !document.hidden);
  if (on !== was) { was = on; gate(); if (!on && pause && !pause.hidden) { pause.hidden = true; var st = stage(); st && st.classList.remove('gx-on') } }
  if (!on || !build()) return; var el = wrap(), now = performance.now();
  refresh(); learn(w); gate(); paintItem(now);
  if (wind && ac) wind.gain.setTargetAtTime(w.beach ? 0.08 : indoors(w) ? 0.012 : 0.045, ac.currentTime, 0.6);
  el.classList.toggle('gx-pro', LS.get('sjGxThrows', 0) >= 6);
  try { el.classList.toggle('gx-drunk', SJDrunk.get() >= 1.5) } catch (e) { } try { el.classList.toggle('gx-hurt', SJHealth.get() < 85) } catch (e) { }
  try { el.classList.toggle('gx-stuck', H.stuck()) } catch (e) { }
}, 250);
window.SJGame = { banner: banner, refresh: refresh, pause: openPause, resume: resume, track: setTrack, current: function () { return cur }, target: function () { return tgt && { u: tgt.u, v: tgt.v, l: tgt.l, d: dist, steps: way ? way.pts.length : 0 } },
  sound: function () { if (!ac) return null; var b = new Float32Array(an.fftSize), m = 0; an.getFloatTimeDomainData(b); for (var i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i])); return { state: ac.state, peak: m, gain: master.gain.value } } };
