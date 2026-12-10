/* 97g-out-float: a pool pong party barge floating in the pool (original procedural model after the reference photo):
   white inflatable deck with a pillowed rim, a red star triangle (10 cup holders, red cups) at one end and a blue one at
   the other, a cooler well in the middle with ice, cans and two bottles, red and blue ring-toss cones, a couple of rings,
   side cup holders, a few balls, and the inflatable headrest frame off one side. ~1.85 × 1.1 m. Plus a striped donut ring
   floating at the far end. Bobs gently while you're out back (reduced motion: still).
   Play: walk up to the pool edge near it and face it → "Toss a ring" at the nearest cone (otherwise the edge pill is pool pong,
   97h-games-pool). SJFloat.rack / rackPts / reset move the cups for pool pong re-racks. One draw-call-light build, all shared. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var F = { u: -0.25, v: 19.2, yaw: 12, y: 0.075 }, DON = { u: 0.55, v: 21.6 };
var COOLER = [], G = null, CUPS = [], FC = null, BASE = { u: F.u, v: F.v }, cones = [], tossT = 0, toss = null, rings = [], stat = { tries: 0, hits: 0 };

function rrect(T, w, h, r, hole) {   /* rounded-rect Shape centred on 0 (w along x, h along y) */
  var s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  if (hole) { var p = new T.Path(), a = hole; x = -a[0] / 2; y = -a[1] / 2; r = a[2];
    p.moveTo(x + r, y); p.quadraticCurveTo(x, y, x, y + r); p.lineTo(x, y + a[1] - r); p.quadraticCurveTo(x, y + a[1], x + r, y + a[1]); p.lineTo(x + a[0] - r, y + a[1]);
    p.quadraticCurveTo(x + a[0], y + a[1], x + a[0], y + a[1] - r); p.lineTo(x + a[0], y + r); p.quadraticCurveTo(x + a[0], y, x + a[0] - r, y); p.lineTo(x + r, y); s.holes.push(p) }
  return s;
}
function puff(T, shape, depth, bev) {   /* extruded, pillowy, lying flat (extrudes up +y) */
  var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return g;
}
function stripes(T, col) {
  var c = document.createElement('canvas'); c.width = 8; c.height = 64; var x = c.getContext('2d');
  for (var i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#F7F7F4' : col; x.fillRect(0, i * 8, 8, 8) }
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-float'; yard.add(g); G = g; CUPS.length = 0; cones.length = 0;
  g.position.set(F.u, F.y, -F.v); g.rotation.y = -F.yaw * Math.PI / 180;
  var vinyl = O.mat(r, 'vinyl', '#EDEFF2', { r: 0.55 }), seam = O.mat(r, 'fSeam', '#C9CED6', { r: 0.7 }), dk = O.mat(r, 'fHole', '#20262C', { r: 0.8 });
  var redM = O.mat(r, 'fRed', '#D02A33', { r: 0.4 }), bluM = O.mat(r, 'fBlue', '#1F4FA8', { r: 0.4 });
  var W = 1.1, L = 1.85;
  /* deck + pillowed rim + centre divider */
  var deck = new T.Mesh(puff(T, rrect(T, W, L, 0.2), 0.05, 0.05), vinyl); deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
  var rim = new T.Mesh(puff(T, rrect(T, W, L, 0.2, [W - 0.2, L - 0.2, 0.12]), 0.04, 0.04), vinyl); rim.position.y = 0.1; rim.castShadow = true; rim.receiveShadow = true; g.add(rim);
  var top = 0.15;
  /* pillow seams: a groove round the inside of the rim, and two across the deck either side of the cooler */
  var grv = new T.Mesh(puff(T, rrect(T, W - 0.2, L - 0.2, 0.12, [W - 0.24, L - 0.24, 0.1]), 0.002, 0.004), seam); grv.position.y = top - 0.004; g.add(grv);
  [-1, 1].forEach(function (s2) { var sm = new T.Mesh(new T.BoxGeometry(W - 0.24, 0.006, 0.014), seam); sm.position.set(0, top + 0.001, s2 * 0.31); g.add(sm) });
  /* cooler well (open ring) in the middle, ice, cans, bottles */
  var well = new T.Mesh(puff(T, rrect(T, 0.5, 0.52, 0.08, [0.4, 0.42, 0.05]), 0.07, 0.025), vinyl); well.position.y = top - 0.01; well.castShadow = true; g.add(well); COOLER.push(well);
  var ice = new T.Mesh(new T.PlaneGeometry(0.4, 0.42), O.mat(r, 'fIce', '#DDF1F8', { r: 0.15 })); ice.rotation.x = -Math.PI / 2; ice.position.y = top + 0.05; g.add(ice); COOLER.push(ice);
  var cubeG = new T.BoxGeometry(0.035, 0.03, 0.035), cubes = new T.InstancedMesh(cubeG, O.mat(r, 'fCube', '#F2FBFF', { r: 0.05, op: 0.85, dw: 1 }), 26), dm = new T.Object3D();
  for (var i = 0; i < 26; i++) { dm.position.set((Math.random() - 0.5) * 0.36, top + 0.06 + Math.random() * 0.012, (Math.random() - 0.5) * 0.38); dm.rotation.set(Math.random(), Math.random() * 3, Math.random()); dm.updateMatrix(); cubes.setMatrixAt(i, dm.matrix) }
  g.add(cubes);
  var canG = new T.CylinderGeometry(0.033, 0.033, 0.122, 14); canG.translate(0, 0.061, 0);
  var cans = new T.InstancedMesh(canG, O.mat(r, 'fCan', '#ffffff', { r: 0.3, m: 0.5 }), 7);
  var CC = ['#9FD8CF', '#F2A7B8', '#F6D46B', '#B9C4F0', '#9FD8CF', '#C9D3DA', '#F2A7B8'];   /* pastel seltzer cans + a silver one */
  [[-0.12, -0.1], [-0.02, -0.13], [0.1, -0.08], [-0.1, 0.06], [0.03, 0.02], [0.12, 0.1], [-0.02, 0.14]].forEach(function (q, k) {
    dm.position.set(q[0], top + 0.02, q[1]); dm.rotation.set((k % 3 - 1) * 0.18, 0, (k % 2 ? 0.15 : -0.1)); dm.updateMatrix(); cans.setMatrixAt(k, dm.matrix); cans.setColorAt(k, new T.Color(CC[k])) });
  cans.castShadow = true; g.add(cans); COOLER.push(cans, cubes);
  [[0.15, -0.15, '#5A3418'], [-0.15, 0.15, '#2F5B2E']].forEach(function (b) {
    var gl = O.mat(r, 'fBot' + b[2], b[2], { r: 0.15, op: 0.92, dw: 1 }), bt = new T.Group(); bt.position.set(b[0], top + 0.02, b[1]); bt.rotation.z = b[0] > 0 ? -0.25 : 0.22; g.add(bt); COOLER.push(bt);
    var body = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.15, 12), gl); body.position.y = 0.075; bt.add(body);
    var neck = new T.Mesh(new T.CylinderGeometry(0.012, 0.028, 0.08, 10), gl); neck.position.y = 0.19; bt.add(neck);
    var cap = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.014, 10), O.mat(r, 'fCap', '#C9A24A', { r: 0.4, m: 0.6 })); cap.position.y = 0.235; bt.add(cap);
  });
  /* the two triangles: red at +z end, blue at -z end, apex toward the middle; 4-3-2-1 holders */
  var holeG = new T.CircleGeometry(0.047, 16); holeG.rotateX(-Math.PI / 2);
  var ringG = new T.TorusGeometry(0.05, 0.012, 6, 18); ringG.rotateX(Math.PI / 2);
  var cupG = new T.CylinderGeometry(0.0475, 0.04, 0.05, 16, 1, true); cupG.translate(0, 0.02, 0);
  var holes = new T.InstancedMesh(holeG, dk, 26), hrings = new T.InstancedMesh(ringG, vinyl, 26), fcups = new T.InstancedMesh(cupG, O.mat(r, 'fCup', '#ffffff', { r: 0.4, side: T.DoubleSide }), 20), hi = 0, ci = 0;
  var starS = new T.Shape(); for (var s = 0; s < 10; s++) { var a = s / 10 * Math.PI * 2 - Math.PI / 2, rr = s % 2 ? 0.02 : 0.05; s ? starS.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : starS.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) }
  var starG = new T.ShapeGeometry(starS); starG.rotateX(-Math.PI / 2);
  var stars = new T.InstancedMesh(starG, O.mat(r, 'fStar', '#FFFFFF', { r: 0.5 }), 16), si = 0;
  var redC = new T.Color('#D02A33'), bluC = new T.Color('#1F4FA8');
  [[1, redM, redC], [-1, bluM, bluC]].forEach(function (t) {
    var sg = t[0], zb = sg * (L / 2 - 0.16), zt = sg * (L / 2 - 0.68);
    var tg = new T.ShapeGeometry(new T.Shape([new T.Vector2(-0.42, zb), new T.Vector2(0.42, zb), new T.Vector2(0, zt)])); tg.rotateX(Math.PI / 2);
    tg.computeVertexNormals(); var tm = new T.Mesh(tg, t[1]); tm.position.y = top + 0.003; tm.material.side = T.DoubleSide; g.add(tm);
    var rowZ = 0.13;
    for (var k = 0; k < 4; k++) { var n = 4 - k; for (var j = 0; j < n; j++) {
      var x = (j - (n - 1) / 2) * 0.125, z = zb - sg * (0.07 + k * rowZ);
      dm.position.set(x, top + 0.006, z); dm.rotation.set(0, 0, 0); dm.updateMatrix(); holes.setMatrixAt(hi, dm.matrix);
      dm.position.y = top + 0.012; dm.updateMatrix(); hrings.setMatrixAt(hi++, dm.matrix);
      { dm.position.y = top - 0.005; dm.updateMatrix(); fcups.setMatrixAt(ci, dm.matrix); fcups.setColorAt(ci, t[2]); CUPS.push({ i: ci++, side: sg > 0 ? 'red' : 'blue', x: x, z: z, x0: x, z0: z, y: top - 0.005, on: true, apex: k === 3 }) }
    } }
    for (var q = 0; q < 6; q++) { var u = (Math.random() - 0.5) * 0.6, zz = zb - sg * (0.05 + Math.random() * 0.4); if (Math.abs(u) > 0.42 * (1 - Math.abs(zz - zb) / Math.abs(zt - zb)) - 0.03) continue;
      dm.position.set(u, top + 0.004, zz); dm.rotation.set(0, Math.random() * 6, 0); dm.scale.setScalar(0.5 + Math.random() * 0.6); dm.updateMatrix(); stars.setMatrixAt(si++, dm.matrix); dm.scale.setScalar(1) }
    /* ring-toss cone where the apex cup would be */
    var cone = new T.Mesh(new T.ConeGeometry(0.075, 0.3, 18, 1), O.mat(r, 'fCone' + sg, '#ffffff', { r: 0.4, map: stripes(T, sg > 0 ? '#D02A33' : '#1F4FA8') }));
    cone.position.set(0, top + 0.15, zb - sg * (0.07 + 3 * rowZ)); cone.castShadow = true; g.add(cone); cones.push({ m: cone, x: 0, z: cone.position.z, col: sg > 0 ? 'red' : 'blue', n: 0 });
  });
  /* side cup holders, 3 each long side */
  [-1, 1].forEach(function (sx) { [-0.35, 0.05, 0.45].forEach(function (z) { dm.position.set(sx * (W / 2 - 0.06), top + 0.03, z); dm.rotation.set(0, 0, 0); dm.scale.setScalar(0.7); dm.updateMatrix(); holes.setMatrixAt(hi, dm.matrix); hrings.setMatrixAt(hi++, dm.matrix); dm.scale.setScalar(1) }) });
  holes.count = hrings.count = hi; fcups.count = ci; stars.count = si; FC = { m: fcups, dm: dm, top: top, zero: new T.Matrix4().makeScale(0, 0, 0) }; CUPS.forEach(function (c) { if (c.apex) cupOn(c, false) });
  [holes, hrings, fcups, stars].forEach(function (m) { g.add(m) });
  /* balls in the corner pockets */
  var balls = new T.InstancedMesh(new T.SphereGeometry(0.02, 10, 6), O.mat(r, 'fBall', '#F28C28', { r: 0.4 }), 6), b = 0;
  [[-0.43, 0.7], [-0.43, 0.65], [-0.43, 0.6], [0.43, -0.7], [0.43, -0.65], [0.39, -0.7]].forEach(function (q) { dm.position.set(q[0], top + 0.06, q[1]); dm.rotation.set(0, 0, 0); dm.updateMatrix(); balls.setMatrixAt(b++, dm.matrix) });
  g.add(balls);
  /* inflatable headrest frame off the +x side, angled up */
  var hr = new T.Group(); hr.position.set(W / 2 - 0.02, top + 0.02, 0.05); hr.rotation.z = 0.55; g.add(hr);
  var frame = new T.Mesh(puff(T, rrect(T, 0.44, 0.48, 0.08, [0.3, 0.34, 0.05]), 0.05, 0.03), vinyl); frame.rotation.x = 0; frame.position.x = 0.22; hr.add(frame);
  var pane = new T.Mesh(new T.PlaneGeometry(0.3, 0.34), O.mat(r, 'fPane', '#CFE8F2', { r: 0.1, op: 0.45 })); pane.rotation.x = -Math.PI / 2; pane.position.set(0.22, 0.05, 0); hr.add(pane);
  frame.castShadow = true;
  /* loose rings: one around the blue cone, one on the deck, one floating next to the barge */
  var rg = new T.TorusGeometry(0.13, 0.009, 6, 28);
  [['#D02A33', 0, top + 0.07, -0.305, Math.PI / 2 - 0.12, 0], ['#1F4FA8', 0.3, top + 0.02, 0.2, Math.PI / 2, 0]].forEach(function (q) {
    var m = new T.Mesh(rg, O.mat(r, 'fRing' + q[0], q[0], { r: 0.4 })); m.position.set(q[1], q[2], q[3]); m.rotation.x = q[4]; m.rotation.y = q[5]; g.add(m); rings.push(m) });
  /* toss ring (re-used each throw) */
  toss = new T.Mesh(rg, O.mat(r, 'fRingToss', '#D02A33', { r: 0.4 })); toss.visible = false; yard.add(toss);
  /* donut float: coral and white stripes */
  var dg = new T.TorusGeometry(0.42, 0.15, 12, 28); dg.rotateX(Math.PI / 2);
  var don = new T.Mesh(dg, O.mat(r, 'fDonut', '#ffffff', { r: 0.35, map: (function () { var c = document.createElement('canvas'); c.width = 64; c.height = 8; var x = c.getContext('2d'); for (var i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#F7F7F4' : '#E8705A'; x.fillRect(i * 8, 0, 8, 8) } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t })() }));
  don.position.set(DON.u, F.y + 0.05, -DON.v); don.castShadow = true; yard.add(don); G.don = don;
  g.traverse(function (o) { if (o.isMesh) o.userData.fp = 'opool' });
});

var DT = 0, DT0 = 0;
/* ---------- bob (time based; ambient ~30 fps while you're out back) ---------- */
O.tick(function (r, now) {
  if (!G) return false; var w = r.walk;
  var t = now / 1000, k = O.REDUCE ? 0 : 1, sp = window.SJPoolPong && SJPoolPong.on() ? 2.6 : 1;
  /* drift: a slow wander round its spot (faster while pool pong is on, so your aim has to follow it) */
  DT += (DT0 ? Math.min(0.05, (now - DT0) / 1000) : 0) * sp * k; DT0 = now;
  F.u = BASE.u + Math.sin(DT * 0.07) * 0.32 + Math.sin(DT * 0.19) * 0.06; F.v = BASE.v + Math.sin(DT * 0.05 + 1) * 0.38;
  G.position.x = F.u; G.position.z = -F.v;
  G.position.y = F.y + k * Math.sin(t * 1.3) * 0.012; G.rotation.x = k * Math.sin(t * 0.9) * 0.018; G.rotation.z = k * Math.sin(t * 1.1 + 1) * 0.014;
  G.rotation.y = -F.yaw * Math.PI / 180 + k * Math.sin(t * 0.11) * 0.08;
  if (G.don) { G.don.position.y = F.y + 0.05 + k * Math.sin(t * 1.5 + 2) * 0.014; G.don.rotation.y = k * t * 0.05 }
  var more = tossStep(r, now) || holdStep(r, now);
  if (w && O.outside(w)) O.ambient(r);
  return more;
});

/* ---------- ring toss from the pool edge: hold to charge (power = distance), aim by turning ---------- */
var RT = { dmin: 0.9, dmax: 5.2, per: 4400, tol: 0.22, span: 1.6, snap: 6 }, hold = null, mark = null, Lp = { u: 0, v: 0 };
function poolD(w) { var M = SJHouse3D.M, P = M.yard.pool, cu = Math.max(P.u0, Math.min(P.u1, w.u)), cv = Math.max(P.v0, Math.min(P.v1, w.v)); return Math.hypot(w.u - cu, w.v - cv) }
var TMP = null;
function coneWorld(c, out) { c.m.updateWorldMatrix(true, false); out.setFromMatrixPosition(c.m.matrixWorld); G.parent.worldToLocal(out); return out }
function from(w) { var y = w.yaw * Math.PI / 180; return { u: w.u + Math.sin(y) * 0.3, v: w.v + Math.cos(y) * 0.3, y: y } }
function nearestCone(w) {
  var r = O.rec(); TMP = TMP || new r.T.Vector3(); var f = from(w), best = null;
  cones.forEach(function (c) { coneWorld(c, TMP); var d = Math.hypot(TMP.x - f.u, -TMP.z - f.v); if (!best || d < best.d) best = { c: c, d: d, x: TMP.x, y: TMP.y, z: TMP.z } });
  return best;
}
function landAt(w, p, out) { var f = from(w), y = f.y + (hold && hold.nudge || 0), D = RT.dmin + (RT.dmax - RT.dmin) * p; out.u = f.u + Math.sin(y) * D; out.v = f.v + Math.cos(y) * D; return out }
function onFloat(u, v) { var y = -F.yaw * Math.PI / 180, du = u - F.u, dv = v - F.v, lx = du * Math.cos(y) + dv * Math.sin(y), lz = -du * Math.sin(y) + dv * Math.cos(y); return Math.abs(lx) < 0.55 && Math.abs(lz) < 0.92 }
O.act(function (r, w) {
  if (!G || !O.outside(w) || w.v < 14.6 || (window.SJPoolPong && SJPoolPong.on())) return null;
  var d = poolD(w); if (d > 1.1 || O.dist(w, F.u, F.v) > 5) return null;
  if (window.SJPoolPong && O.facing(w, F.u, F.v) < 0.8) return null;   /* not looking at the float: the pool pong pill gets the edge */
  return { id: 'ringtoss', label: hold ? 'Let go' : toss.visible ? 'Ring\'s in the air' : 'Hold to toss a ring', d: d + 0.3, down: rDown, up: rUp };
});
function rDown() {
  var w = O.W(); if (!w || toss.visible || tossT) return;
  var n = nearestCone(w); if (!n) return;
  /* the meter is centred on the nearest cone (band mid-meter), and aim within 6° snaps onto it */
  RT.dmin = Math.max(0.3, n.d - RT.span); RT.dmax = RT.dmin + 2 * RT.span;
  var f = from(w), want = Math.atan2(n.x - f.u, -n.z - f.v), dy = ((want - f.y) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  hold = { t0: performance.now(), p: 0, nudge: Math.abs(dy) < RT.snap * Math.PI / 180 ? dy : 0 };
  O.meter.show(true, [(n.d - RT.tol - RT.dmin) / (RT.dmax - RT.dmin), (n.d + RT.tol - RT.dmin) / (RT.dmax - RT.dmin)]);
  SJHouse3D.req();
}
function rUp(cancelled) {
  if (!hold) return; var p = hold.p, h = hold; O.meter.show(false); if (mark) mark.visible = false;
  var w = O.W(); if (cancelled || !w || O.quick(h.t0)) { hold = null; return } throwRing(w, p); hold = null;
}
function throwRing(w, p) {
  var r = O.rec(); if (!r || toss.visible || tossT) return;
  var n = nearestCone(w); if (!n) return;
  landAt(w, p, Lp); stat.tries++;
  var hit = Math.hypot(Lp.u - n.x, Lp.v + n.z) < RT.tol;
  var f = from(w), deck = onFloat(Lp.u, Lp.v);
  toss.material.color.set(n.c.col === 'red' ? '#1F4FA8' : '#D02A33');
  tossT = { t0: performance.now(), ms: 650 + 60 * n.d, s: [f.u, 1.25, f.v], e: hit ? [n.x, n.y + 0.1, -n.z] : [Lp.u, deck ? F.y + 0.17 : F.y + 0.04, Lp.v], hit: hit, c: n.c, deck: deck };
  toss.visible = true; O.noise(80, 1800, 0.04);
  if (O.REDUCE) tossT.t0 = -1e9;
  SJHouse3D.req();
}
function holdStep(r, now) {
  if (!hold) return false; var w = r.walk; if (!w) { hold = null; O.meter.show(false); return false }
  hold.p = O.tri(hold.t0, now, RT.per); O.meter.paint(hold.p); landAt(w, hold.p, Lp);
  if (!mark) { mark = new r.T.Mesh(new r.T.RingGeometry(0.1, 0.13, 28), new r.T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.85, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.renderOrder = 3; G.parent.add(mark) }
  mark.visible = true; mark.position.set(Lp.u, (onFloat(Lp.u, Lp.v) ? F.y + 0.17 : F.y + 0.045) + 0.005, -Lp.v);
  return true;
}
function tossStep(r, now) {
  if (!tossT || !toss) return false;
  var t = Math.min(1, (now - tossT.t0) / tossT.ms), s = tossT.s, e = tossT.e;
  var x = s[0] + (e[0] - s[0]) * t, z = s[2] + (e[2] - s[2]) * t, y = s[1] + (e[1] - s[1]) * t + Math.sin(t * Math.PI) * 0.55;
  toss.position.set(x, y, -z); toss.rotation.x = Math.PI / 2 + Math.sin(t * 9) * 0.25 * (1 - t); toss.rotation.z = t * 6;
  if (t < 1) return true;
  var c = tossT.c, hit = tossT.hit, tossT0deck = tossT.deck; tossT = null;
  if (hit) {
    stat.hits++; c.n++; O.blip(660, 90, 'triangle', 0.08); O.blip(990, 120, 'triangle', 0.06); SJ.buzz && SJ.buzz([6, 30, 10]);
    toss.visible = false;
    void('Ringer. ' + stat.hits + ' for ' + stat.tries + '.');
    if (window.SJGames) SJGames.quest('ringer', 1); try { document.dispatchEvent(new CustomEvent('sj:game', { detail: { game: 'ringtoss', ev: 'ringer' } })) } catch (e) { }
    /* park it on the cone */
    var m = rings.length < 6 ? new r.T.Mesh(toss.geometry, r.goutMats['fRingToss'].clone()) : rings[rings.length - 1];
    m.material.color.copy(toss.material.color); m.position.set(c.x, c.m.position.y - 0.1 + Math.min(4, c.n) * 0.018, c.z); m.rotation.set(Math.PI / 2, 0, 0); G.add(m); if (rings.indexOf(m) < 0) rings.push(m);
  } else {
    O.blip(220, 80, 'sine', 0.06); O.noise(160, 500, 0.05);
    void(tossT0deck ? 'Off the cone. On the deck.' : stat.tries > 5 && stat.hits === 0 ? 'Missed. In the pool again.' : 'Off the cone. In the pool.');
    setTimeout(function () { toss.visible = false; SJHouse3D.req() }, 1400);
  }
  SJHouse3D.req(); return false;
}
function cupOn(c, on) { if (!FC) return; c.on = on; FC.dm.position.set(c.x, c.y, c.z); FC.dm.rotation.set(0, 0, 0); FC.dm.scale.set(1, 1, 1); FC.dm.updateMatrix(); FC.m.setMatrixAt(c.i, on ? FC.dm.matrix : FC.zero); FC.m.instanceMatrix.needsUpdate = true; SJHouse3D.req() }
/* pool pong re-racks: cups only ever sit in the float's real holders (4-3-2-1 from the back, the apex is the cone's).
   rackPts(side, n): the holders to use for n cups, as [row, column]; 2 = gents (front-back down the middle). */
var L2 = 1.85 / 2, HOLD = { 9: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1]], 8: [[0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [3, 0]], 7: [[0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1]],
  6: [[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [3, 0]], 5: [[1, 0], [1, 1], [1, 2], [2, 0], [2, 1]], 4: [[1, 1], [2, 0], [2, 1], [3, 0]], 3: [[2, 0], [2, 1], [3, 0]], 2: [[1, 1], [3, 0]], 1: [[1, 1]] };
function rackPts(side, n) {
  var sg = side === 'red' ? 1 : -1, zb = sg * (L2 - 0.16);
  return (HOLD[n] || HOLD[9]).map(function (h) { return [(h[1] - (3 - h[0]) / 2) * 0.125, zb - sg * (0.07 + h[0] * 0.13)] });
}
function rack(side, pts) { var n = 0; CUPS.forEach(function (c) { if (c.side !== side) return; var p = pts[n++]; if (p) { c.x = p[0]; c.z = p[1]; cupOn(c, true) } else cupOn(c, false) }) }
function reset() { CUPS.forEach(function (c) { c.x = c.x0; c.z = c.z0; cupOn(c, true) }) }
function cupWorld(c, out) { out.set(c.x, c.y + 0.05, c.z); G.updateWorldMatrix(true, false); out.applyMatrix4(G.matrixWorld); G.parent.worldToLocal(out); return out }   /* in the yard frame (x = u, z = -v) */
function local(u, v, out) { var y = G.rotation.y, du = u - F.u, dz = -v - (-F.v); out[0] = du * Math.cos(y) - dz * Math.sin(y); out[1] = du * Math.sin(y) + dz * Math.cos(y); return out }   /* yard → float deck (x across, z along) */
function toWorld(lx, lz, out) { var y = G.rotation.y; out[0] = F.u + lx * Math.cos(y) + lz * Math.sin(y); out[1] = F.v - (-lx * Math.sin(y) + lz * Math.cos(y)); return out }   /* float deck → yard (u, v) */
function showCones(on) { CUPS.forEach(function (c) { if (c.apex) cupOn(c, !on) });   /* the front holder: a ring-toss cone normally, the tenth cup during pool pong */
  cones.forEach(function (c) { c.m.visible = !!on }); rings.forEach(function (m) { m.visible = !!on }); COOLER.forEach(function (m) { m.visible = !!on });   /* the cans + bottles in the cooler hid the far front cup too */
  if (window.SJHouse3D) SJHouse3D.req() }   /* pool pong hides the ring-toss cones: they block the cups at water level */
window.SJFloat = { cones: showCones, cups: function () { return CUPS }, cupOn: cupOn, rack: rack, rackPts: rackPts, reset: reset, cupWorld: cupWorld, local: local, toWorld: toWorld, get group() { return G }, BASE: BASE, TOP: 0.15, poolD: function (w) { return poolD(w) },
  toss: function (p) { var w = O.W(); if (w) throwRing(w, p == null ? 0.5 : p) }, aimAt: function () { return 0.5 }, F: F, stat: stat };
