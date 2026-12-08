/* 97g-out-pong: an 8 ft beer pong table on the patio, west of the gazebo, long axis toward the pool.
   21 red Solo cups a side (6-5-4-3-2-1, apex to the middle) + one water wash cup in the middle. Real sizes: table
   2.44 × 0.61 × 0.76 m, 16 oz cup 12 cm tall, 9.5 cm rim. Cups are 4 InstancedMeshes (red outside, white inside, rim,
   liquid) on shared geometry.
   Play: walk up to either end → "Hold to throw" (or "Step up" from the side). Aim by turning; hold the button / E and a
   landing ring slides up the table; let go to throw. Ball arcs, sinks / rims / bounces (a bounce that drops in takes
   2 cups). Tap the table to re-rack. Only asks for frames while charging or while the ball is moving. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var TB = { u: -1.8, v0: 10.4, v1: 12.84, w: 0.61, h: 0.76 }, VC = (TB.v0 + TB.v1) / 2;
var CUP = { h: 0.12, rt: 0.0475, rb: 0.03, row: 0.0823, gap: 0.095 }, RIM_Y = TB.h + CUP.h;
var ENDS = [{ id: 'A', u: TB.u, v: TB.v0 - 0.48, yaw: 0, at: 'B' }, { id: 'B', u: TB.u, v: TB.v1 + 0.48, yaw: 180, at: 'A' }];
var cups = [], washI = -1, P = null, ball = null, ring = null, aim = null, hold = null, fly = null, stats = { A: 0, B: 0, throws: 0 }, sideOf = null;
var G = 9.8, BR = 0.02;

function layout() {
  cups = [];
  ['A', 'B'].forEach(function (s) {
    var sg = s === 'A' ? 1 : -1, vb = (s === 'A' ? TB.v0 : TB.v1) + sg * (0.05 + CUP.rt);
    for (var k = 0; k < 6; k++) { var n = 6 - k; for (var i = 0; i < n; i++) cups.push({ s: s, u: TB.u + (i - (n - 1) / 2) * CUP.gap, v: vb + sg * k * CUP.row, on: true }) }
  });
  washI = cups.length; cups.push({ s: 'W', u: TB.u, v: VC, on: true });
}
layout();

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-pong'; yard.add(g); P = { g: g, T: T };
  var top = O.mat(r, 'pongTop', '#F4F2EC', { r: 0.45 }), trim = O.mat(r, 'pongTrim', '#1F3550', { r: 0.5 }), leg = O.mat(r, 'pongLeg', '#B9BDC2', { r: 0.35, m: 0.6 });
  function bx(w, h, d, m, x, y, z) { var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me }
  var L = TB.v1 - TB.v0, zc = -VC;
  bx(TB.w, 0.03, L, top, TB.u, TB.h - 0.015, zc);
  bx(TB.w + 0.012, 0.035, 0.012, trim, TB.u, TB.h - 0.02, -TB.v0); bx(TB.w + 0.012, 0.035, 0.012, trim, TB.u, TB.h - 0.02, -TB.v1);
  bx(0.012, 0.035, L, trim, TB.u - TB.w / 2, TB.h - 0.02, zc); bx(0.012, 0.035, L, trim, TB.u + TB.w / 2, TB.h - 0.02, zc);
  bx(0.008, 0.002, L - 0.04, trim, TB.u, TB.h + 0.001, zc).castShadow = false;            /* centre line */
  bx(TB.w - 0.04, 0.002, 0.008, trim, TB.u, TB.h + 0.001, zc).castShadow = false;          /* half line */
  [[-1, 0.3], [1, 0.3], [-1, L - 0.3], [1, L - 0.3]].forEach(function (q) { bx(0.03, TB.h - 0.03, 0.03, leg, TB.u + q[0] * (TB.w / 2 - 0.06), (TB.h - 0.03) / 2, -(TB.v0 + q[1])) });
  bx(TB.w - 0.12, 0.025, 0.025, leg, TB.u, 0.12, -(TB.v0 + 0.3)); bx(TB.w - 0.12, 0.025, 0.025, leg, TB.u, 0.12, -(TB.v1 - 0.3));
  g.children.forEach(function (c) { c.userData.fp = 'oyard' });
  P.table = g.children.slice();
  /* cups */
  var cg = new T.CylinderGeometry(CUP.rt, CUP.rb, CUP.h, 18, 1, true); cg.translate(0, CUP.h / 2, 0);
  var red = O.mat(r, 'cupRed', '#FFFFFF', { r: 0.42 }), white = O.mat(r, 'cupIn', '#F6F3EE', { r: 0.6, side: T.BackSide }), rimM = O.mat(r, 'cupRim', '#FBFAF7', { r: 0.5 });
  var rg = new T.TorusGeometry(CUP.rt, 0.0035, 5, 18); rg.rotateX(Math.PI / 2); rg.translate(0, CUP.h, 0);
  var lg = new T.CircleGeometry(CUP.rb + (CUP.rt - CUP.rb) * 0.62, 16); lg.rotateX(-Math.PI / 2); lg.translate(0, CUP.h * 0.62, 0);
  var liq = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15 });
  var bg = new T.CircleGeometry(CUP.rb, 12); bg.rotateX(-Math.PI / 2); bg.translate(0, 0.002, 0);
  var n = cups.length;
  P.im = [new T.InstancedMesh(cg, red, n), new T.InstancedMesh(cg, white, n), new T.InstancedMesh(rg, rimM, n), new T.InstancedMesh(lg, liq, n), new T.InstancedMesh(bg, white, n)];
  var beer = new T.Color('#D9A441'), water = new T.Color('#BFE3F2');
  var cRed = new T.Color('#C8202B'), cBlue = new T.Color('#2F7FD0');
  for (var i = 0; i < n; i++) { P.im[3].setColorAt(i, i === washI ? water : beer); P.im[0].setColorAt(i, i === washI ? cBlue : cRed) }
  P.im.forEach(function (m) { m.castShadow = m === P.im[0]; m.receiveShadow = true; g.add(m) });
  P.dm = new T.Object3D(); P.zero = new T.Matrix4().makeScale(0, 0, 0);
  paintCups();
  /* ball, landing ring, aim line */
  ball = new T.Mesh(new T.SphereGeometry(BR, 12, 8), O.mat(r, 'ball', '#FFFFFF', { r: 0.35 })); ball.visible = false; ball.castShadow = true; g.add(ball);
  ring = new T.Mesh(new T.RingGeometry(0.035, 0.05, 24), new T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 3; g.add(ring);
  var ag = new T.PlaneGeometry(0.006, 1); ag.rotateX(-Math.PI / 2); ag.translate(0, 0, -0.5);
  aim = new T.Mesh(ag, new T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.45, depthWrite: false })); aim.visible = false; aim.renderOrder = 2; g.add(aim);
  O.solid(r, TB.u - TB.w / 2 - 0.03, TB.u + TB.w / 2 + 0.03, TB.v0 - 0.03, TB.v1 + 0.03);
  /* the opponent: plain low-poly stand-in in their trip colour (~1.75 m), name tag sprite (drawn once per game) */
  var fig = new T.Group(); fig.visible = false; g.add(fig); P.fig = fig;
  var fm = new T.MeshStandardMaterial({ color: '#888888', roughness: 0.7 }), skin = O.mat(r, 'figSkin', '#C99A78', { r: 0.8 }), pants = O.mat(r, 'figPants', '#2D3440', { r: 0.8 });
  P.figM = fm;
  var body = new T.Mesh(new T.CapsuleGeometry(0.16, 0.5, 4, 12), fm); body.position.y = 1.15; fig.add(body);
  var head = new T.Mesh(new T.SphereGeometry(0.115, 16, 10), skin); head.position.y = 1.64; fig.add(head);
  [-0.08, 0.08].forEach(function (x) { var l = new T.Mesh(new T.CylinderGeometry(0.065, 0.06, 0.8, 10), pants); l.position.set(x, 0.42, 0); fig.add(l) });
  var armG = new T.CapsuleGeometry(0.045, 0.46, 3, 8); armG.translate(0, -0.27, 0);
  var armL = new T.Mesh(armG, fm); armL.position.set(-0.2, 1.4, 0); armL.rotation.z = -0.12; fig.add(armL);
  var armR = new T.Mesh(armG, fm); armR.position.set(0.2, 1.4, 0); armR.rotation.z = 0.12; fig.add(armR); P.arm = armR;
  fig.traverse(function (o) { if (o.isMesh) o.castShadow = true });
  var tc = document.createElement('canvas'); tc.width = 256; tc.height = 64; P.tagC = tc;
  P.tagT = new T.CanvasTexture(tc); P.tagT.colorSpace = T.SRGBColorSpace;
  var tag = new T.Sprite(new T.SpriteMaterial({ map: P.tagT, transparent: true, depthWrite: false })); tag.scale.set(0.6, 0.15, 1); tag.position.y = 1.98; fig.add(tag);
});
function dressFig() {
  if (!P || !P.fig || !game) return;
  var other = game.end === ENDS[0] ? ENDS[1] : ENDS[0], pb = (SJ.PBY && SJ.PBY[game.slug]) || {};
  P.fig.position.set(other.u + 0.12, 0.08, -(other.v + (other === ENDS[1] ? 0.12 : -0.12))); P.fig.rotation.y = other === ENDS[1] ? 0 : Math.PI;
  P.figM.color.set(pb.color || '#7A8A99');
  var c = P.tagC, x = c.getContext('2d'); x.clearRect(0, 0, 256, 64);
  x.font = '700 30px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif'); var tw = Math.min(236, x.measureText(game.opp).width + 28);
  x.fillStyle = 'rgba(20,24,28,.78)'; x.beginPath(); x.roundRect ? x.roundRect(128 - tw / 2, 8, tw, 48, 24) : x.rect(128 - tw / 2, 8, tw, 48); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(game.opp, 128, 33);
  P.tagT.needsUpdate = true;
}

function paintCups() {
  if (!P || !P.im) return; var d = P.dm;
  for (var i = 0; i < cups.length; i++) {
    var c = cups[i];
    if (c.on) { d.position.set(c.u, TB.h, -c.v); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix() }
    for (var k = 0; k < P.im.length; k++) P.im[k].setMatrixAt(i, c.on ? d.matrix : P.zero);
  }
  P.im.forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true });
  O.rec() && SJHouse3D.req();
}
function left(s) { var n = 0; cups.forEach(function (c) { if (c.s === s && c.on) n++ }); return n }
function rerack(quiet) { cups.forEach(function (c) { c.on = true }); stats.A = stats.B = stats.throws = 0; clearTimeout(oppT); game = null; paintCups(); if (!quiet) O.say('Re-racked. 21 a side.') }

/* which end you're at (or null) */
function atEnd(w) {
  for (var i = 0; i < 2; i++) { var e = ENDS[i]; if (O.dist(w, e.u, e.v) < 0.75 && O.facing(w, TB.u, VC) > 0.75) return e }
  return null;
}
function nearTable(w) { var cu = Math.max(TB.u - TB.w / 2, Math.min(TB.u + TB.w / 2, w.u)), cv = Math.max(TB.v0, Math.min(TB.v1, w.v)); return Math.hypot(w.u - cu, w.v - cv) }

O.act(function (r, w) {
  if (!P || !O.outside(w) || O.gliding()) return null;
  var d = nearTable(w); if (d > 1.6) return null;
  var e = atEnd(w);
  if (e) {
    sideOf = e;
    if ((!left(e.at) || !left(e.id)) && !fly) return { id: 'pongrack', label: 'Re-rack', d: d, run: function () { rerack(false) } };
    return { id: 'pong', label: hold ? 'Let go' : fly ? 'Ball\'s in the air' : 'Hold to throw', d: d, down: down, up: up };
  }
  if (d > 1.1 || O.facing(w, TB.u, Math.max(TB.v0, Math.min(TB.v1, w.v))) < 0.5) return null;
  return { id: 'pongstep', label: 'Step up to the table', d: d + 0.05, run: stepUp };
});
function stepUp() {
  var w = O.W(); if (!w) return;
  var e = O.dist(w, ENDS[0].u, ENDS[0].v) < O.dist(w, ENDS[1].u, ENDS[1].v) ? ENDS[0] : ENDS[1];
  O.goTo(e.u, e.v, e.yaw, -13, function () { if (!left(e.at) || !left(e.id)) { O.say('A side is empty. Re-rack first.', 2600); return } var g = newGame(e); O.say(g.opp + '\'s at the other end. You shoot first. Turn to aim, hold, let go.', 3200) });
}

/* ---------- throw ---------- */
var DMIN = 1.55, DMAX = 3.45, PERIOD = 3400;
function launch(w, out) { var y = w.yaw * Math.PI / 180; out.u = w.u + Math.sin(y) * 0.3; out.v = w.v + Math.cos(y) * 0.3; out.y = w.y + 1.6 - 0.32; return out }
var L0 = { u: 0, v: 0, y: 0 };
function power(now) { var t = ((now - hold.t0) % PERIOD) / PERIOD; return t < 0.5 ? t * 2 : 2 - t * 2 }
function land(w, p, out) { var y = w.yaw * Math.PI / 180, D = DMIN + (DMAX - DMIN) * p; launch(w, L0); out.u = L0.u + Math.sin(y) * D; out.v = L0.v + Math.cos(y) * D; return out }
var LP = { u: 0, v: 0 };
function down() { if (fly || !sideOf) return; hold = { t0: performance.now(), p: 0 }; meterShow(true); SJHouse3D.req() }
function up(cancelled) {
  if (!hold) return; var w = O.W(); var p = hold.p, hT0 = hold.t0; hold = null; meterShow(false); if (ring) ring.visible = false;
  if (!w || fly || cancelled) return;
  if (O.quick(hT0)) return;
  if (!left(sideOf.at)) { O.say('Nothing to hit. Tap the table to re-rack.'); return }
  throwIt(w, p);
}
function throwIt(w, p) {
  launch(w, L0); land(w, p, LP);
  var D = Math.hypot(LP.u - L0.u, LP.v - L0.v), tf = 0.42 + 0.13 * D;
  fly = { t0: performance.now(), tf: tf, x0: L0.u, z0: L0.v, y0: L0.y, vx: (LP.u - L0.u) / tf, vz: (LP.v - L0.v) / tf, vy: (RIM_Y - L0.y + 0.5 * G * tf * tf) / tf,
    x: L0.u, y: L0.y, z: L0.v, ph: 'arc', bounced: 0, sunk: -1, end: 0, target: sideOf.at, said: 0, lp: { u: LP.u, v: LP.v }, opp: false };
  if (!game || game.end !== sideOf) newGame(sideOf);
  stats.throws++; ball.visible = true; O.noise(90, 2400, 0.05, 0.6); SJ.buzz && SJ.buzz(4);
  if (O.REDUCE) { resolveInstant(); }
  SJHouse3D.req();
}
function cupAt(u, v, rad, side) {
  var best = -1, bd = rad;
  for (var i = 0; i < cups.length; i++) { var c = cups[i]; if (!c.on || (side && c.s !== side && c.s !== 'W')) continue; var d = Math.hypot(c.u - u, c.v - v); if (d < bd) { bd = d; best = i } }
  return { i: best, d: bd };
}
function onTable(u, v) { return Math.abs(u - TB.u) < TB.w / 2 && v > TB.v0 && v < TB.v1 }
var SINK = ['Cup.', 'In.', 'That counts.', 'Sunk it.'];
function sink(i, bounce, opp) {
  var c = cups[i]; c.on = false;
  if (i === washI) { c.on = true; O.say(opp ? game.opp + ' hit the wash cup. It\'s water.' : 'Wash cup. It\'s water. Rinse the ball.'); O.blip(420, 120, 'sine', 0.1, 160); return }
  var extra = '';
  if (bounce) { var j = -1; for (var k = 0; k < cups.length; k++) if (cups[k].on && cups[k].s === c.s) { j = k; break } if (j >= 0) cups[j].on = false }
  stats[c.s === 'A' ? 'B' : 'A']++;
  paintCups(); O.blip(320, 140, 'sine', 0.14, 110); O.noise(120, 700, 0.06, 1.2); SJ.buzz && SJ.buzz([8, 30, 12]);
  var n = left(c.s);
  if (opp) {
    if (!n) { game.over = 1; O.say(game.opp + ' wins. You drank 21. Tap the table to re-rack.', 3800); return }
    O.say(game.opp + (bounce ? ' bounced one in. Two cups, you drink twice.' : ' hits. You drink.') + ' ' + n + ' left on your side.', 2600); return;
  }
  if (!n) { if (game) game.over = 1; var mine = game ? left(game.end.id) : 0; O.say('You win. ' + stats.throws + ' throw' + (stats.throws === 1 ? '' : 's') + (game ? ', ' + mine + ' of yours still standing' : '') + '. Tap the table to re-rack.', 3800); return }
  var who = game ? game.opp : 'They';
  O.say((bounce ? 'Bounce. Two cups. ' + who + ' drinks twice.' : SINK[Math.floor(Math.random() * SINK.length)] + ' ' + who + ' drinks.') + ' ' + n + ' left.', 2400);
}
function missLine(f) {
  var e = ENDS[f.target === 'B' ? 0 : 1], sg = f.target === 'B' ? 1 : -1;
  var vFront = (f.target === 'B' ? TB.v1 : TB.v0) - sg * (0.05 + CUP.rt + 5 * CUP.row), vBack = (f.target === 'B' ? TB.v1 : TB.v0) - sg * 0.05;
  var lv = f.lp.v * sg;
  if (lv < vFront * sg - 0.03) return 'Short.';
  if (lv > vBack * sg + 0.02) return 'Long.';
  return 'Wide.';
}
function resolveInstant() {   /* reduced motion: no flight, just the result */
  var f = fly, h = cupAt(f.lp.u, f.lp.v, CUP.rt * 1.1, f.target);
  fly = null; ball.visible = false;
  if (h.i >= 0) sink(h.i, false, f.opp); else O.say(f.opp ? game.opp + ' misses.' : missLine(f));
  afterThrow(f);
}
function step(r, now, dt) {
  var more = false;
  /* aim line + landing ring while you're at an end */
  var w = r.walk, at = w && O.outside(w) && !O.gliding() && atEnd(w);
  if (aim) {
    var show = !!(at && !fly && left(at.at));
    if (show) { launch(w, L0); aim.position.set(L0.u, TB.h + 0.002, -L0.v); aim.rotation.y = -w.yaw * Math.PI / 180; aim.scale.set(1, 1, DMAX + 0.1) }
    if (aim.visible !== show) aim.visible = show;
  }
  if (hold) {
    if (!at) { hold = null; meterShow(false); ring.visible = false }
    else { hold.p = power(now); land(w, hold.p, LP); ring.visible = onTable(LP.u, LP.v); ring.position.set(LP.u, (cupAt(LP.u, LP.v, CUP.rt, at.at).i >= 0 ? RIM_Y : TB.h) + 0.004, -LP.v); meterPaint(hold.p); more = true }
  }
  if (P && P.fig) {
    var showF = !!(game && w && O.outside(w) && (at === game.end || O.dist(w, game.end.u, game.end.v) < 2.5));
    if (P.fig.visible !== showF) P.fig.visible = showF;
    if (showF && !O.REDUCE) {
      P.fig.rotation.z = Math.sin(now / 900) * 0.025;
      var k = P.throwT ? (now - P.throwT) / 450 : 2; P.arm.rotation.x = k < 1 ? -Math.sin(k * Math.PI) * 2.3 : 0; if (k < 1) more = true;
      O.ambient(r);
    }
  }
  if (fly && !O.REDUCE) { more = true; flyStep(now, dt) }
  return more;
}
O.tick(step);
function flyStep(now, dt) {
  var f = fly;
  if (f.ph === 'arc') {
    var t = (now - f.t0) / 1000;
    if (t < f.tf) { f.x = f.x0 + f.vx * t; f.z = f.z0 + f.vz * t; f.y = f.y0 + f.vy * t - 0.5 * G * t * t; ball.position.set(f.x, f.y, -f.z); return }
    f.x = f.lp.u; f.z = f.lp.v; f.y = RIM_Y; f.vy = f.vy - G * f.tf;
    var h = cupAt(f.x, f.z, CUP.rt * 0.92, f.target);
    if (h.i >= 0) { f.ph = 'drop'; f.sunk = h.i; f.tD = now; return }
    var rim = cupAt(f.x, f.z, CUP.rt * 1.35, f.target);
    if (rim.i >= 0) { var c = cups[rim.i], du = f.x - c.u, dv = f.z - c.v, L = Math.hypot(du, dv) || 1; f.vx = du / L * 0.9; f.vz = dv / L * 0.9; f.vy = 1.1; f.ph = 'free'; O.blip(1500, 40, 'triangle', 0.06); if (!f.said) { f.said = 1; O.say(f.opp ? game.opp + ' rims out.' : 'Rimmed out.') } return }
    f.ph = 'free'; return;
  }
  if (f.ph === 'drop') {
    var k = Math.min(1, (now - f.tD) / 140), c2 = cups[f.sunk];
    ball.position.set(c2.u, RIM_Y - k * 0.06, -c2.v);
    if (k >= 1) { var b = f.bounced, op = f.opp; endFly(); sink(f.sunk, b, op) }
    return;
  }
  /* free flight: bounces off the table, off the patio, then stops */
  var sub = 3, h2 = dt / sub;
  for (var s = 0; s < sub; s++) {
    var py = f.y; f.vy -= G * h2; f.x += f.vx * h2; f.z += f.vz * h2; f.y += f.vy * h2;
    if (f.vy < 0 && py >= RIM_Y && f.y < RIM_Y && f.bounced) { var hh = cupAt(f.x, f.z, CUP.rt * 0.92, f.target); if (hh.i >= 0) { f.ph = 'drop'; f.sunk = hh.i; f.tD = now; ball.position.set(f.x, f.y, -f.z); return } }
    if (f.vy < 0 && onTable(f.x, f.z) && py >= TB.h + BR && f.y < TB.h + BR && cupAt(f.x, f.z, CUP.rt, null).i < 0) {
      f.y = TB.h + BR; f.vy = -f.vy * 0.55; f.vx *= 0.82; f.vz *= 0.82; f.bounced++; O.blip(1900, 30, 'square', 0.04);
      if (f.bounced === 1 && !f.said) { f.said = 1; f.miss = 1 }
    }
    if (f.y < 0.08 + BR) { f.y = 0.08 + BR; f.vy = Math.abs(f.vy) * 0.45; f.vx *= 0.7; f.vz *= 0.7; if (!f.end) { f.end = now; if (!f.said || f.miss) { f.said = 1; O.say(f.opp ? (Math.random() < 0.5 ? game.opp + ' misses.' : game.opp + ' misses. Your shot.') : missLine(f)) } } }
  }
  ball.position.set(f.x, f.y, -f.z);
  if ((f.end && now - f.end > 900) || now - f.t0 > 5000) endFly();
}
function endFly() { var f = fly; fly = null; if (ball) ball.visible = false; SJHouse3D.req(); if (f) afterThrow(f) }

/* ---------- the other end: someone from the trip shoots back after each of your throws (~1 in 3 hits) ---------- */
var game = null, oppT = 0;
function newGame(end) {
  var me = SJ.who && SJ.who(), ppl = ((SJ.T && SJ.T.people) || []).filter(function (p) { return p.slug !== me && p.name });
  var p = ppl.length ? ppl[Math.floor(Math.random() * ppl.length)] : { name: 'Someone' };
  game = { end: end, opp: String(p.name).split(' ')[0], slug: p.slug, over: 0 }; dressFig(); return game;
}
function afterThrow(f) {
  clearTimeout(oppT); if (f.opp || !game || game.over) return;
  oppT = setTimeout(function () {
    var w = O.W(); if (!w || fly || hold || !game || game.over || atEnd(w) !== game.end) return;
    if (!left(game.end.id) || !left(game.end.at)) return;
    oppThrow();
  }, O.REDUCE ? 700 : 1200);
}
function oppThrow() {
  var mine = game.end.id, list = cups.filter(function (c) { return c.on && c.s === mine }); if (!list.length) return;
  var c = list[Math.floor(Math.random() * list.length)], hit = Math.random() < 0.33;
  var a = Math.random() * Math.PI * 2, off = hit ? 0 : 0.07 + Math.random() * 0.22;
  var lu = c.u + Math.cos(a) * off, lv = c.v + Math.sin(a) * off;
  var other = game.end === ENDS[0] ? ENDS[1] : ENDS[0], sg = other === ENDS[1] ? -1 : 1;
  var x0 = other.u + (Math.random() - 0.5) * 0.2, z0 = other.v + sg * 0.3, y0 = 1.3, D = Math.hypot(lu - x0, lv - z0), tf = 0.42 + 0.13 * D;
  fly = { t0: performance.now(), tf: tf, x0: x0, z0: z0, y0: y0, vx: (lu - x0) / tf, vz: (lv - z0) / tf, vy: (RIM_Y - y0 + 0.5 * G * tf * tf) / tf,
    x: x0, y: y0, z: z0, ph: 'arc', bounced: 0, sunk: -1, end: 0, target: mine, said: 0, lp: { u: lu, v: lv }, opp: true };
  ball.visible = true; O.noise(90, 2400, 0.04, 0.6); if (P) P.throwT = performance.now();
  if (O.REDUCE) resolveInstant();
  SJHouse3D.req();
}

/* tap the table / cups: from anywhere → walk up and step to the nearer end; at an end with a side empty → re-rack */
O.tap(function () { return P && P.table ? P.table.concat(P.im) : null }, function (r, hit) {
  if (fly) return;
  var w = r.walk, e = w && atEnd(w);
  if (e && (!left(e.at) || !left(e.id))) { rerack(false); return }
  if (e) { O.say('Hold the button to throw. Let go to shoot.'); return }
  stepUp();
});

/* ---------- power meter: the band = where the far rack is, along where you're aiming ---------- */
function meterShow(on) {
  if (!on || !sideOf) { O.meter.show(on); return }
  var w = O.W(); if (!w) return; launch(w, L0);
  var sg = sideOf.at === 'B' ? 1 : -1, edge = sideOf.at === 'B' ? TB.v1 : TB.v0;
  var dF = Math.abs(edge - sg * (0.05 + 2 * CUP.rt + 5 * CUP.row) - L0.v), dB = Math.abs(edge - sg * 0.05 - L0.v);
  O.meter.show(true, [(dF - DMIN) / (DMAX - DMIN), (dB - DMIN) / (DMAX - DMIN)]);
}
function meterPaint(p) { O.meter.paint(p) }

window.SJPong = { rerack: rerack, cups: function () { return cups }, left: left, TB: TB, ENDS: ENDS,
  test: function (side, p) { var w = O.W(); if (!w) return; sideOf = side === 'A' ? ENDS[1] : ENDS[0]; throwIt(w, p) } };
