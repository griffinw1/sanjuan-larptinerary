/* 97g-out-grill: dresses the patio BBQ (71h's block on the west wall, u -4.1..-3.4, v 9..10) as a working grill:
   grate over glowing coals, hood propped open against the wall, 4 burgers and 4 hot dogs that actually cook (raw pink →
   brown → charred, per side, on a clock), smoke wisps, side shelf with buns and a plate, spatula + tongs.
   Walk up → "Flip the burgers" (flips/rolls all, staggered); tap one → flips just that one. When everything's done:
   "Plate them" → onto the plate, fresh raw ones go on. Deadpan doneness lines. Smoke runs ~30 fps only while you're out
   back; reduced motion: no smoke drift, instant flips. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var BQ = { u0: -4.1, u1: -3.4, v0: 9.0, v1: 10.0, h: 0.95 }, UC = (BQ.u0 + BQ.u1) / 2, VC = (BQ.v0 + BQ.v1) / 2;
var SPOT = { u: -2.85, v: 9.5, yaw: -90 };
var COOK = 45;   /* seconds per side to "done" */
var items = [], G = null, smoke = [], cols = null, plated = 0, dm = null, flipQ = 0;

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-grill'; yard.add(g); G = g; dm = new T.Object3D();
  var steel = O.mat(r, 'gSteel', '#2B2E33', { r: 0.45, m: 0.55 }), grate = O.mat(r, 'gGrate', '#2A2A2A', { r: 0.5, m: 0.6 });
  var cc = document.createElement('canvas'); cc.width = cc.height = 128; var cx = cc.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 128, 128);
  for (var q = 0; q < 70; q++) { var qx = Math.random() * 128, qy = Math.random() * 128, qr = 4 + Math.random() * 7, gr = cx.createRadialGradient(qx, qy, 0, qx, qy, qr); gr.addColorStop(0, 'rgba(255,' + (90 + Math.random() * 70 | 0) + ',20,' + (0.5 + Math.random() * 0.5) + ')'); gr.addColorStop(1, 'rgba(120,20,0,0)'); cx.fillStyle = gr; cx.fillRect(qx - qr, qy - qr, qr * 2, qr * 2) }
  var ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace;
  var coal = new T.MeshStandardMaterial({ color: '#1E1A18', roughness: 1, emissive: new T.Color('#ffffff'), emissiveMap: ct }); coal.emissiveIntensity = 0.5; G.coal = coal;
  function bx(w, h, d, m, x, y, z, p) { var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; (p || g).add(me); return me }
  var top = BQ.h, W = BQ.u1 - BQ.u0, D = BQ.v1 - BQ.v0;
  /* firebox walls + coals + grate bars */
  bx(W, 0.12, 0.03, steel, UC, top + 0.06, -BQ.v0 - 0.015); bx(W, 0.12, 0.03, steel, UC, top + 0.06, -BQ.v1 + 0.015);
  bx(0.03, 0.12, D, steel, BQ.u0 + 0.015, top + 0.06, -VC); bx(0.03, 0.12, D, steel, BQ.u1 - 0.015, top + 0.06, -VC);
  var cm = new T.Mesh(new T.PlaneGeometry(W - 0.06, D - 0.06), coal); cm.rotation.x = -Math.PI / 2; cm.position.set(UC, top + 0.035, -VC); g.add(cm);
  var barG = new T.BoxGeometry(W - 0.06, 0.008, 0.008), bars = new T.InstancedMesh(barG, grate, 16);
  for (var i = 0; i < 16; i++) { dm.position.set(UC, top + 0.1, -(BQ.v0 + 0.06 + i * (D - 0.12) / 15)); dm.updateMatrix(); bars.setMatrixAt(i, dm.matrix) }
  g.add(bars);
  /* hood: open, leaning back against the west wall */
  var hood = new T.Group(); hood.position.set(BQ.u0 + 0.01, top + 0.12, -VC); hood.rotation.z = 1.35; g.add(hood);
  bx(0.02, 0.32, D, steel, 0, 0.16, 0, hood); bx(0.18, 0.02, D, steel, -0.09, 0.32, 0, hood);
  bx(0.02, 0.32, 0.02, O.mat(r, 'gHandle', '#8B6B4A', { r: 0.7 }), -0.19, 0.3, 0, hood);
  /* side shelf (east), buns + plate */
  bx(0.32, 0.025, 0.5, O.mat(r, 'gShelf', '#6B5440', { r: 0.8 }), BQ.u1 + 0.16, top - 0.06, -VC);
  var plate = new T.Mesh(new T.CylinderGeometry(0.12, 0.1, 0.015, 20), O.mat(r, 'gPlate', '#F5F3EE', { r: 0.5 })); plate.position.set(BQ.u1 + 0.17, top - 0.04, -(VC + 0.1)); g.add(plate); G.plate = plate;
  var bunG = new T.SphereGeometry(0.055, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); bunG.scale(1, 0.55, 1);
  var buns = new T.InstancedMesh(bunG, O.mat(r, 'gBun', '#D9A35E', { r: 0.7 }), 4);
  [[0.13, -0.16], [0.21, -0.16], [0.13, -0.08], [0.21, -0.08]].forEach(function (q, k) { dm.position.set(BQ.u1 + q[0] - 0.01, top - 0.047, -(VC + q[1])); dm.updateMatrix(); buns.setMatrixAt(k, dm.matrix) }); g.add(buns);
  /* spatula + tongs hanging off the front edge */
  var tool = O.mat(r, 'gTool', '#B8BCC2', { r: 0.3, m: 0.7 });
  var sp = new T.Group(); sp.position.set(BQ.u1 + 0.02, top - 0.15, -(VC - 0.2)); g.add(sp); bx(0.01, 0.26, 0.018, tool, 0, 0, 0, sp); bx(0.01, 0.08, 0.07, tool, 0, -0.16, 0, sp);
  var tg = new T.Group(); tg.position.set(BQ.u1 + 0.02, top - 0.15, -(VC - 0.3)); g.add(tg); bx(0.01, 0.3, 0.01, tool, 0, 0, -0.008, tg); bx(0.01, 0.3, 0.01, tool, 0, 0, 0.008, tg);
  /* food */
  var prof = [[0, -0.01], [0.05, -0.01], [0.0525, -0.006], [0.0525, 0.003], [0.049, 0.008], [0.036, 0.0105], [0, 0.0115]].map(function (q) { return new T.Vector2(q[0], q[1]) });
  var pG = new T.LatheGeometry(prof, 18), dG = new T.CapsuleGeometry(0.0125, 0.13, 4, 10); dG.rotateX(Math.PI / 2);
  var mc = document.createElement('canvas'); mc.width = 8; mc.height = 64; var mx = mc.getContext('2d'); mx.fillStyle = '#fff'; mx.fillRect(0, 0, 8, 64); mx.fillStyle = '#6f6f6f'; [12, 24, 36, 48].forEach(function (y) { mx.fillRect(0, y, 8, 3) });
  var mt = new T.CanvasTexture(mc); mt.colorSpace = T.SRGBColorSpace;
  var pM = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), dM = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, map: mt });
  cols = { raw: new T.Color('#C9776F'), done: new T.Color('#6B4028'), char: new T.Color('#2A1A12'), dogRaw: new T.Color('#D98C6B'), dogDone: new T.Color('#A4532F'), dogChar: new T.Color('#3D1F14'), tmp: new T.Color(), smoke: new T.Color('#E6E9EC'), smokeH: new T.Color('#8D8D8D') };
  G.pat = new T.InstancedMesh(pG, pM, 8); G.dog = new T.InstancedMesh(dG, dM, 8);   /* 4 on the grill + up to 4 on the plate */
  G.pat.castShadow = G.dog.castShadow = true; g.add(G.pat); g.add(G.dog);
  /* smoke: 7 soft sprites */
  var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), rg = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(235,235,235,.8)'); rg.addColorStop(1, 'rgba(235,235,235,0)'); x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
  var tex = new T.CanvasTexture(c);
  for (var s = 0; s < 7; s++) { var sm = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); sm.userData.ph = s / 7; sm.userData.x = (Math.random() - 0.5) * 0.3; sm.userData.z = (Math.random() - 0.5) * 0.5; g.add(sm); smoke.push(sm) }
  O.solid(r, BQ.u1, BQ.u1 + 0.32, VC - 0.25, VC + 0.25);   /* the shelf */
  fresh(); paint();
});

function fresh() {
  var now = performance.now() / 1000; items = [];
  for (var i = 0; i < 4; i++) items.push({ k: 'pat', i: i, u: UC - 0.12 + (i % 2) * 0.16, v: BQ.v0 + 0.25 + Math.floor(i / 2) * 0.16, side: 0, c: [0, 0], t: now, fl: null });
  for (var j = 0; j < 4; j++) items.push({ k: 'dog', i: j, u: UC - 0.14 + j * 0.09, v: BQ.v0 + 0.72, side: 0, c: [0, 0, 0, 0], t: now, fl: null });
}
var lastC = 0;
function cook(now) {   /* the down side cooks only while you're out back (the clock starts when you first walk up) */
  var dt = lastC ? Math.min(0.6, (now - lastC) / 1000) : 0; lastC = now;
  items.forEach(function (it) { if (it.plated) return; it.c[it.side] = Math.min(2, it.c[it.side] + dt / COOK) });
}
function lvl(it) { var m = 1e9; it.c.forEach(function (x) { m = Math.min(m, x) }); return m }
function avg(it) { var a = 0; it.c.forEach(function (x) { a += x }); return a / it.c.length }
function worst(it) { var m = 0; it.c.forEach(function (x) { m = Math.max(m, x) }); return m }
function tint(it, out) {   /* colour = what you see: the side facing up */
  var up = it.k === 'pat' ? it.c[1 - it.side] : it.c[(it.side + 2) % 4], C = cols;
  var a = it.k === 'pat' ? C.raw : C.dogRaw, b = it.k === 'pat' ? C.done : C.dogDone, c = it.k === 'pat' ? C.char : C.dogChar;
  if (up <= 1) out.copy(a).lerp(b, up); else out.copy(b).lerp(c, Math.min(1, up - 1));
  return out;
}
function paint(now) {
  if (!G || !G.pat) return; now = now || performance.now();
  var top = BQ.h + 0.104, pi = 0, di = 0;
  items.forEach(function (it) {
    var m = it.k === 'pat' ? G.pat : G.dog, idx = it.k === 'pat' ? pi++ : di++;
    var y = top + (it.k === 'pat' ? 0.01 : 0.0125), rot = it.k === 'pat' ? it.side * Math.PI : it.side * Math.PI / 2;
    var u = it.u, v = it.v;
    if (it.plated) { u = BQ.u1 + 0.17 + (it.i % 2 - 0.5) * 0.07; v = VC + 0.1 + (it.k === 'dog' ? 0.03 : -0.03); y = BQ.h - 0.025 + (it.k === 'pat' ? it.i * 0.018 : it.i * 0.022) }
    if (it.fl) { var t = Math.min(1, (now - it.fl.t0) / 340), e = O.ease(t); y += Math.sin(t * Math.PI) * 0.08; rot = (it.fl.from + (it.fl.to - it.fl.from) * e); if (t >= 1) it.fl = null }
    dm.position.set(u, y, -v);
    if (it.k === 'pat') dm.rotation.set(rot, 0, 0); else dm.rotation.set(0, 0, rot);
    dm.updateMatrix(); m.setMatrixAt(idx, dm.matrix); m.setColorAt(idx, tint(it, cols.tmp));
  });
  [G.pat, G.dog].forEach(function (m) { m.count = 4; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true });
}
function flip(it, delay) {
  if (it.plated) return;
  var go = function () {
    var from = it.k === 'pat' ? it.side * Math.PI : it.side * Math.PI / 2;
    it.side = it.k === 'pat' ? 1 - it.side : (it.side + 1) % 4;
    var to = it.k === 'pat' ? from + Math.PI : from + Math.PI / 2;
    it.fl = O.REDUCE ? null : { t0: performance.now(), from: from, to: to };
    if (O.REDUCE) paint();
    O.noise(260, 3200, 0.05, 0.4); SJHouse3D.req();
  };
  if (delay && !O.REDUCE) setTimeout(go, delay); else go();
}
function word(x) { return x < 0.35 ? 'raw' : x < 0.75 ? 'rare' : x < 1.05 ? 'medium' : x < 1.35 ? 'well done' : 'charred' }
function summary() {
  var p = items.filter(function (i) { return i.k === 'pat' && !i.plated }), d = items.filter(function (i) { return i.k === 'dog' && !i.plated });
  if (!p.length && !d.length) return '';
  var pl = p.length ? avg(p[0]) : 2, pw = p.length ? worst(p[0]) : 0;
  var dl = d.length ? avg(d[0]) : 2;
  if (pw > 1.4) return 'Burgers are charred.';
  if (pl < 0.2 && dl < 0.2) return 'Still raw. Give it a minute.';
  if (ready()) return 'Done. Plate them.';
  return 'Burgers ' + word(pl) + ', dogs ' + word(dl) + '.';
}
function ready() { return items.length && items.every(function (i) { return i.plated || lvl(i) >= 0.9 }) && items.some(function (i) { return !i.plated }) }
function plate() {
  O.look(BQ.u1 + 0.1, BQ.h, VC);
  var n = 0; items.forEach(function (i) { if (!i.plated) { i.plated = true; n++ } });
  plated += 4; O.blip(520, 80, 'triangle', 0.06);
  O.say(plated >= 8 ? 'Plated. Eight burgers in. The next batch is on.' : 'Plated. Fresh ones are on.');
  setTimeout(function () { fresh(); paint(); SJHouse3D.req() }, O.REDUCE ? 0 : 700);
  paint(); SJHouse3D.req();
}

O.act(function (r, w) {
  if (!G || !O.outside(w) || w.v > 11.6 || w.u > -1.9) return null;
  var d = Math.hypot(w.u - Math.max(BQ.u0, Math.min(BQ.u1 + 0.3, w.u)), w.v - Math.max(BQ.v0, Math.min(BQ.v1, w.v)));
  if (d > 1.3 || O.facing(w, UC, VC) < 0.3) return null;
  if (ready()) return { id: 'grillplate', label: 'Plate them', d: d, run: plate };
  return { id: 'grill', label: 'Flip the burgers', d: d, run: function () {
    O.look(UC, BQ.h, VC);
    cook(performance.now()); var k = 0; items.forEach(function (it) { flip(it, (k++) * 90) });
    setTimeout(function () { O.say(summary(), 2400) }, O.REDUCE ? 0 : 450);
  } };
});
O.tap(function () { return G && G.pat ? [G] : null }, function (r, hit) {
  if (hit.object !== G.pat && hit.object !== G.dog) { var w0 = r.walk; if (w0 && Math.hypot(w0.u - SPOT.u, w0.v - SPOT.v) > 0.6) O.goTo(SPOT.u, SPOT.v, SPOT.yaw, -35, function () { O.say(summary() || 'The grill.') }); return }
  var list = items.filter(function (i) { return i.k === (hit.object === G.pat ? 'pat' : 'dog') && !i.plated }), it = list[hit.instanceId];
  if (!it) return;
  var w = r.walk; if (w && Math.hypot(w.u - SPOT.u, w.v - SPOT.v) > 1.4) { O.goTo(SPOT.u, SPOT.v, SPOT.yaw, -35, function () { O.say(summary() || 'The grill.') }); return }   /* far away: walk up first */
  cook(performance.now()); flip(it, 0);
  var x = lvl(it); O.say(it.k === 'pat' ? 'Burger: ' + word(x) + '.' : 'Dog: ' + word(x) + '.', 1600);
});

var lastPaint = 0;
O.tick(function (r, now) {
  if (!G || !G.pat) return false; var w = r.walk, out = w && O.outside(w), near = out && w.v < 15 && Math.hypot(w.u - UC, w.v - VC) < 4.5;
  var anim = items.some(function (i) { return i.fl });
  if (near || anim) { if (anim || now - lastPaint > 250) { cook(now); paint(now); lastPaint = now } } else lastC = 0;
  /* smoke: rises, spreads, fades; heavier when something's charring */
  var heavy = items.some(function (i) { return !i.plated && worst(i) > 1.2 }), t = now / 1000;
  for (var s = 0; s < smoke.length; s++) {
    var sm = smoke[s], ud = sm.userData, k = O.REDUCE ? ud.ph : (t * 0.22 + ud.ph) % 1;
    sm.position.set(UC + ud.x * 0.6 + Math.sin(t * 0.7 + s) * 0.06 * k, BQ.h + 0.15 + k * 0.9, -(VC + ud.z + k * 0.25));
    var sc = 0.1 + k * 0.26;   /* thin wisps, not fog patches (r3-world) */ sm.scale.set(sc, sc, sc);
    sm.material.opacity = (O.dark() ? 0.3 : 0.24) * Math.sin(k * Math.PI) * (heavy ? 1.4 : 1) * (out ? 1 : 0);
    sm.material.color.copy(heavy ? cols.smokeH : cols.smoke);
  }
  G.coal.emissiveIntensity = O.dark() ? 1.1 + Math.sin(t * 3.1) * 0.15 : 0.7;
  if (out) O.ambient(r);
  return anim;
});
window.SJGrill = { items: function () { return items }, flipAll: function () { items.forEach(function (it, k) { flip(it, k * 90) }) }, plate: plate, summary: summary, SPOT: SPOT };
