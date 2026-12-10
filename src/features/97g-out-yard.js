/* 97g-out-yard: the rest of the house party out back.
   - Cooler on the patio (west wall, by the pong table): 24 Medalla Lights on ice; "Grab a Medalla" opens the lid and puts
     one in your hand (party-in's hand / SJBar.give when it exists). Counts down; empty says so.
   - Party speaker against the pool fence, facing the patio: tap or "Turn it up" → light ring + woofer pulse (no audio of our own).
   - Cornhole on the driveway strip north of the house: two boards 5.5 m apart (backyard length), 4 red + 4 blue bags.
     Stand at a board → "Toss a bag" at the other one: in the hole 3, on the board 1. Round of 4, then it totals.
   - Striped towels on the three loungers, a trash can with a liner by the grill, a beach ball in the pool.
   Shared materials, solids for everything you could walk into, no per-frame work unless something moves. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var CO = { u0: -3.95, u1: -3.4, v0: 12.15, v1: 12.55, h: 0.42 }, SPK = { u: -2.75, v: 14.64 }, TR = { u: -3.95, v: 11.15 };
var CH = { u: 6.15, a: 9.2, b: 12.6, tu: 5.45, ta: 8.55, tb: 13.25 };   /* cornhole: low front edges face each other (A's at v 9.2, B's at 12.6); throwers stand beside their board (u 5.45) */
var BALL = { u: 1.05, v: 17.2 };
var Y = null, beers = 24, lid = null, spk = { on: false, t0: 0 }, ch = { bags: [], n: 0, pts: 0, round: 0, fly: null, side: 'a' };

function stripeTex(T, a, b, n, vert) {
  var c = document.createElement('canvas'); c.width = vert ? 64 : 8; c.height = vert ? 8 : 64; var x = c.getContext('2d');
  for (var i = 0; i < n; i++) { x.fillStyle = i % 2 ? b : a; if (vert) x.fillRect(i * 64 / n, 0, 64 / n + 1, 8); else x.fillRect(0, i * 64 / n, 8, 64 / n + 1) }
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-yard'; yard.add(g); Y = { g: g, T: T };
  function bx(w, h, d, m, x, y, z, p) { var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; (p || g).add(me); return me }
  var white = O.mat(r, 'yWhite', '#F2F2EE', { r: 0.5 });

  /* ---- cooler: blue body, white lid hinged on the wall side ---- */
  var cw = CO.u1 - CO.u0, cd = CO.v1 - CO.v0, cu = (CO.u0 + CO.u1) / 2, cv = (CO.v0 + CO.v1) / 2, cg = new T.Group(); cg.position.set(cu, 0.08, -cv); g.add(cg); Y.cooler = cg;
  var blue = O.mat(r, 'yCooler', '#2F6DB5', { r: 0.45 });
  bx(cw, 0.03, cd, blue, 0, 0.015, 0, cg);
  bx(cw, CO.h - 0.06, 0.03, blue, 0, CO.h / 2 - 0.0, -cd / 2 + 0.015, cg); bx(cw, CO.h - 0.06, 0.03, blue, 0, CO.h / 2, cd / 2 - 0.015, cg);
  bx(0.03, CO.h - 0.06, cd, blue, -cw / 2 + 0.015, CO.h / 2, 0, cg); bx(0.03, CO.h - 0.06, cd, blue, cw / 2 - 0.015, CO.h / 2, 0, cg);
  var iceM = O.mat(r, 'yIce', '#E3F3F8', { r: 0.15 }); bx(cw - 0.06, 0.02, cd - 0.06, iceM, 0, CO.h - 0.1, 0, cg).castShadow = false;
  /* can tops poking out of the ice (instanced) */
  var tops = new T.InstancedMesh(new T.CylinderGeometry(0.033, 0.033, 0.03, 12), O.mat(r, 'yCanTop', '#C9CDD3', { r: 0.3, m: 0.7 }), 12), dm = new T.Object3D(), k = 0;
  for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { dm.position.set(-cw / 2 + 0.09 + i * 0.12, CO.h - 0.085, -cd / 2 + 0.09 + j * 0.11); dm.rotation.set((i - 1.5) * 0.08, 0, (j - 1) * 0.1); dm.updateMatrix(); tops.setMatrixAt(k++, dm.matrix) }
  cg.add(tops); Y.tops = tops; Y.dm = dm;
  lid = new T.Group(); lid.position.set(-cw / 2, CO.h - 0.03, 0); cg.add(lid);   /* hinge on the west (wall) edge */
  bx(cw + 0.02, 0.05, cd + 0.02, white, cw / 2, 0.025, 0, lid);
  bx(0.05, 0.03, 0.22, O.mat(r, 'yHandle', '#D9DCE0', { r: 0.4 }), cw / 2, 0.065, 0, lid);
  [-1, 1].forEach(function (s) { bx(0.04, 0.04, 0.08, white, 0, CO.h * 0.62, s * (cd / 2 + 0.02), cg) });   /* side handles */
  O.solid(r, CO.u0 - 0.02, CO.u1 + 0.02, CO.v0 - 0.02, CO.v1 + 0.02);

  /* ---- speaker: tall black cabinet facing the patio (+u), two woofers, a light ring ---- */
  var sg = new T.Group(); sg.position.set(SPK.u, 0.08, -SPK.v); sg.rotation.y = 0;   /* against the pool fence, facing the patio */ g.add(sg); Y.spk = sg;
  var cab = O.mat(r, 'ySpk', '#16181B', { r: 0.7 }), grill = O.mat(r, 'ySpkG', '#2A2D31', { r: 0.9 });
  bx(0.36, 0.66, 0.3, cab, 0, 0.33, 0, sg);
  bx(0.31, 0.6, 0.012, O.mat(r, 'ySpkP', '#2B2E33', { r: 0.95 }), 0, 0.34, 0.152, sg);   /* front grille */
  var wg = new T.CircleGeometry(0.075, 24), cone = O.mat(r, 'ySpkW', '#0E0F11', { r: 0.6 });
  Y.woof = [[0.47, 0.6], [0.2, 1]].map(function (q) { var w = new T.Mesh(wg, cone); w.position.set(0, q[0], 0.1595); w.scale.setScalar(q[1]); sg.add(w); return w });
  var ringM = new T.MeshStandardMaterial({ color: '#111111', emissive: new T.Color('#000000'), roughness: 0.4 }); Y.ringM = ringM;
  var rg2 = new T.TorusGeometry(0.09, 0.007, 6, 32); var ring = new T.Mesh(rg2, ringM); ring.position.set(0, 0.2, 0.162); sg.add(ring);
  bx(0.12, 0.02, 0.04, O.mat(r, 'ySpkH', '#3A3E44', { r: 0.6 }), 0, 0.67, 0, sg);
  O.solid(r, SPK.u - 0.2, SPK.u + 0.2, SPK.v - 0.17, SPK.v + 0.17);

  /* ---- trash can with a liner, by the grill ---- */
  var tc = new T.Mesh(new T.CylinderGeometry(0.24, 0.21, 0.72, 18), O.mat(r, 'yTrash', '#5E6670', { r: 0.6 })); tc.position.set(TR.u, 0.08 + 0.36, -TR.v); tc.castShadow = true; g.add(tc);
  var lin = new T.Mesh(new T.TorusGeometry(0.235, 0.025, 6, 18), O.mat(r, 'yLiner', '#111214', { r: 0.4 })); lin.rotation.x = Math.PI / 2; lin.position.set(TR.u, 0.8, -TR.v); g.add(lin);
  O.solid(r, TR.u - 0.25, TR.u + 0.25, TR.v - 0.25, TR.v + 0.25);

  /* ---- towels on the loungers (71h: loungers at u 2.9, v 17.3/18.3/19.3, head toward the annex) ---- */
  var M = SJHouse3D.M, L = M.yard;
  [['#2FB3A5', '#F4F4F0'], ['#E8705A', '#F4F4F0'], ['#F2C14E', '#F4F4F0']].forEach(function (c, n) {
    var v = L.loungers[n]; if (v == null) return;
    var t = new T.Mesh(new T.BoxGeometry(1.35, 0.012, 0.5), O.mat(r, 'yTowel' + n, '#ffffff', { r: 0.95, map: stripeTex(T, c[0], c[1], 9, true) }));
    t.position.set(L.lu - 0.12 + (n - 1) * 0.04, 0.392, -v + (n - 1) * 0.02); t.rotation.y = (n - 1) * 0.04; t.receiveShadow = true; t.raycast = function () { }; g.add(t);   /* towels never eat a tap/crosshair ray (the lounger seat must win) */
    if (n === 1) { var roll = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.48, 12), t.material); roll.rotation.x = Math.PI / 2; roll.position.set(L.lu + 0.52, 0.46, -v); roll.raycast = function () { }; g.add(roll) }
  });

  /* ---- beach ball in the pool ---- */
  var bb = new T.Mesh(new T.SphereGeometry(0.2, 18, 12), O.mat(r, 'yBall', '#ffffff', { r: 0.35, map: (function () {
    var c = document.createElement('canvas'); c.width = 96; c.height = 8; var x = c.getContext('2d'), C = ['#E8705A', '#FFFFFF', '#2F6DB5', '#FFFFFF', '#F2C14E', '#FFFFFF'];
    C.forEach(function (col, i) { x.fillStyle = col; x.fillRect(i * 16, 0, 16, 8) }); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t })() }));
  bb.position.set(BALL.u, 0.2, -BALL.v); bb.castShadow = true; g.add(bb); Y.ball = bb;

  /* ---- cornhole on the driveway ---- */
  var wood = O.mat(r, 'yCH', '#1F3550', { r: 0.6 }), stripe = O.mat(r, 'yCHs', '#F2F2EE', { r: 0.6 }), legM = O.mat(r, 'yCHl', '#8A6A4A', { r: 0.8 });
  Y.boards = {};
  [['a', CH.a, -1], ['b', CH.b, 1]].forEach(function (q) {
    var bg = new T.Group(); bg.position.set(CH.u, 0.07, -q[1]); bg.rotation.y = q[2] > 0 ? 0 : Math.PI; g.add(bg);
    /* local: low front edge at z=0 (faces the other board), runs back to z=-1.22, rising to 0.3 m */
    var tilt = Math.atan2(0.2, 1.2), deck = new T.Group(); deck.position.set(0, 0.1, 0); deck.rotation.x = tilt; bg.add(deck);
    bx(0.61, 0.02, 1.22, wood, 0, 0, -0.61, deck); bx(0.08, 0.021, 1.22, stripe, 0, 0.001, -0.61, deck);
    var hole = new T.Mesh(new T.CircleGeometry(0.076, 20), O.mat(r, 'yHole', '#050608', { r: 1 })); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.012, -1.22 + 0.23); deck.add(hole);
    bx(0.04, 0.3, 0.04, legM, -0.27, 0.15, -1.18, bg); bx(0.04, 0.3, 0.04, legM, 0.27, 0.15, -1.18, bg); bx(0.04, 0.1, 0.04, legM, -0.27, 0.05, -0.02, bg); bx(0.04, 0.1, 0.04, legM, 0.27, 0.05, -0.02, bg);
    Y.boards[q[0]] = { g: bg, deck: deck, front: q[1], dir: q[2] };
    var v0 = q[2] > 0 ? q[1] : q[1] - 1.22, v1 = q[2] > 0 ? q[1] + 1.22 : q[1];
    O.solid(r, CH.u - 0.32, CH.u + 0.32, v0, v1);
  });
  var bagG = new T.BoxGeometry(0.15, 0.03, 0.15); bagG.translate(0, 0.015, 0);
  Y.bags = new T.InstancedMesh(bagG, O.mat(r, 'yBag', '#ffffff', { r: 0.95 }), 8);
  var red = new T.Color('#C8202B'), blu = new T.Color('#2F6DB5');
  for (var b = 0; b < 8; b++) Y.bags.setColorAt(b, b < 4 ? red : blu);
  Y.bags.castShadow = true; g.add(Y.bags);
  bagsHome();
  g.traverse(function (o) { if (o.isMesh && !o.userData.fp) o.userData.fp = 'oyard' });
});

/* ---------- cooler ---------- */
var lidA = null;
function grab() {
  var r = O.rec(); if (!r) return; O.look((CO.u0 + CO.u1) / 2, 0.3, (CO.v0 + CO.v1) / 2);
  if (window.SJWorld && SJWorld.cooler && SJWorld.cooler(function () { beers = Math.max(0, beers - 1); lidA = { t0: performance.now() }; if (Y.tops) { Y.tops.count = Math.min(12, beers); Y.tops.instanceMatrix.needsUpdate = true } SJHouse3D.req() })) return;   /* r3-world: pick a beer (97h-world-beer) */
  if (beers <= 0) { O.say('Cooler\'s empty.'); return }
  beers--; lidA = { t0: performance.now() };
  if (Y.tops) { Y.tops.count = Math.min(12, beers); Y.tops.instanceMatrix.needsUpdate = true }
  var given = false;
  try {
    if (window.SJBar && SJBar.give) given = SJBar.give('beer', 'Medalla Light') !== false;
    else if (window.SJIn && SJIn.can && SJIn.hand) { SJIn.hand.set(r, SJIn.can(r, 'beer'), 'can'); SJIn.snd && SJIn.snd('can'); given = true }
  } catch (e) { }
  if (!given) O.noise(200, 3000, 0.05);
  SJ.buzz && SJ.buzz(8);
  O.say('Medalla Light, off the ice.' + (beers === 0 ? ' That was the last one.' : ' ' + beers + ' left in the cooler.'), 2400);
  SJHouse3D.req();
}
O.act(function (r, w) {
  if (!Y || !O.outside(w) || w.v > 15) return null;
  var cu = (CO.u0 + CO.u1) / 2, cv = (CO.v0 + CO.v1) / 2, d = O.dist(w, cu, cv) - 0.3;
  if (d > 1.0 || O.facing(w, cu, cv) < 0.4) return null;
  return { id: 'cooler', label: window.SJWorld && SJWorld.cooler ? 'Open the cooler' : beers ? 'Grab a Medalla' : 'Cooler\'s empty', d: d, run: grab };
});
O.tap(function () { return Y && Y.cooler ? [Y.cooler] : null }, function () {
  var w = O.W(), cu = (CO.u0 + CO.u1) / 2, cv = (CO.v0 + CO.v1) / 2; if (!w) return;
  if (O.dist(w, cu, cv) < 1.3) { grab(); return }
  O.goTo(CO.u1 + 0.6, cv, -90, -30, function () { O.say(beers ? 'Medallas on ice. ' + beers + ' left.' : 'Cooler\'s empty.') });   /* walk up to it, facing it */
});

/* ---------- speaker ---------- */
function speaker() {
  O.look(SPK.u, 0.4, SPK.v);
  spk.on = !spk.on; spk.t0 = performance.now();
  O.say(spk.on ? 'Speaker\'s on. Whoever connects first gets aux.' : 'Speaker off.');
  if (!spk.on && Y) Y.ringM.emissive.set('#000000');
  SJ.buzz && SJ.buzz(5); SJHouse3D.req();
}
O.act(function (r, w) {
  if (!Y || !O.outside(w) || w.v > 15.2) return null;
  var d = O.dist(w, SPK.u, SPK.v) - 0.2; if (d > 1.2 || O.facing(w, SPK.u, SPK.v) < 0.5) return null;
  return { id: 'speaker', label: spk.on ? 'Turn it off' : 'Turn it up', d: d, run: speaker };
});
O.tap(function () { return Y && Y.spk ? [Y.spk] : null }, speaker);

/* ---------- cornhole ---------- */
function bagsHome() {   /* 4 red stacked by board A, 4 blue by board B */
  if (!Y || !Y.bags) return; var dm = Y.dm;
  for (var b = 0; b < 8; b++) { var red = b < 4; dm.position.set(CH.u + 0.62, 0.07 + (b % 4) * 0.032, -(red ? CH.ta : CH.tb)); dm.rotation.set(0, (b % 4) * 0.3, 0); dm.updateMatrix(); Y.bags.setMatrixAt(b, dm.matrix) }
  Y.bags.instanceMatrix.needsUpdate = true; ch.bags = []; ch.n = 0; ch.pts = 0;
}
function atBoard(w) {
  var a = O.dist(w, CH.tu, CH.ta), b = O.dist(w, CH.tu, CH.tb);
  if (a < 0.9 && O.facing(w, CH.u, CH.b + 1) > 0.7) return 'a';
  if (b < 0.9 && O.facing(w, CH.u, CH.a - 1) > 0.7) return 'b';
  return null;
}
O.act(function (r, w) {
  if (!Y || !Y.bags || w.lvl !== 'f1' || w.beach || w.u < 4.9 || w.v < 6 || w.v > 15) return null;
  var s = atBoard(w);
  if (s) {
    if (ch.n >= 4 && !ch.fly) return { id: 'cornholenew', label: 'New round', d: 0.2, run: function () { bagsHome(); ch.round++; var tb = s === 'a' ? Y.boards.b : Y.boards.a; O.look(CH.u, 0.25, tb.front + tb.dir * 0.6); O.say('New round. Four bags.'); SJHouse3D.req() } };
    return { id: 'cornhole', label: chHold ? 'Let go' : ch.fly ? 'Bag\'s in the air' : 'Hold to toss a bag', d: 0.2, down: function () { chDown(s) }, up: chUp };
  }
  var d = Math.min(O.dist(w, CH.tu, CH.ta), O.dist(w, CH.tu, CH.tb)); if (d > 2.2) return null;
  return { id: 'cornholego', label: 'Play cornhole', d: d, run: function () {
    var a = O.dist(w, CH.tu, CH.ta) < O.dist(w, CH.tu, CH.tb);
    O.goTo(CH.tu, a ? CH.ta : CH.tb, a ? 8 : 172, -10, function () { O.say('Four bags. In the hole is 3, on the board is 1.', 2600) });
  } };
});
/* hold to charge: power = distance along where you face; the bag lands there (small scatter). Hole = within 9 cm of it. */
var CHR = { dmin: 1.5, dmax: 6.5, per: 4400, span: 2.2, snap: 5 }, chHold = null, chMark = null, CL = { u: 0, v: 0 };
function chFrom(w) { var y = w.yaw * Math.PI / 180; return { u: w.u + Math.sin(y) * 0.3, v: w.v + Math.cos(y) * 0.3, y: y } }
function chLand(w, p, out) { var f = chFrom(w), y = f.y + (chHold && chHold.nudge || 0), D = CHR.dmin + (CHR.dmax - CHR.dmin) * p; out.u = f.u + Math.sin(y) * D; out.v = f.v + Math.cos(y) * D; return out }
function chDown(side) {
  if (ch.fly || chHold || ch.n >= 4) return; var w = O.W(); if (!w) return;
  var tgt = side === 'a' ? Y.boards.b : Y.boards.a, f = chFrom(w), dF = Math.abs(tgt.front - f.v), dB = Math.abs(tgt.front + tgt.dir * 1.22 - f.v);
  var hv = tgt.front + tgt.dir * 0.99, dh = Math.hypot(CH.u - f.u, hv - f.v), want = Math.atan2(CH.u - f.u, hv - f.v), dy = ((want - f.y) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  CHR.dmin = Math.max(0.5, dh - CHR.span); CHR.dmax = CHR.dmin + 2 * CHR.span;   /* hole sits mid-meter; aim within 5° snaps onto it */
  chHold = { t0: performance.now(), p: 0, side: side, nudge: Math.abs(dy) < CHR.snap * Math.PI / 180 ? dy : 0 };
  O.meter.show(true, [(Math.min(dF, dB) - CHR.dmin) / (CHR.dmax - CHR.dmin), (Math.max(dF, dB) - CHR.dmin) / (CHR.dmax - CHR.dmin)]);
  SJHouse3D.req();
}
function chUp(cancelled) {
  if (!chHold) return; var h = chHold; O.meter.show(false); if (chMark) chMark.visible = false;
  if (!cancelled && !O.quick(h.t0)) tossBag(h.side, h.p); chHold = null;
}
function onBoard(tgt, u, v) { var x = (v - tgt.front) * tgt.dir; return Math.abs(u - CH.u) < 0.3 && x > 0 && x < 1.22 ? x : -1 }
function tossBag(side, p) {
  if (ch.fly || ch.n >= 4) return;
  var w = O.W(); if (!w) return;
  var tgt = side === 'a' ? Y.boards.b : Y.boards.a, dir = tgt.dir;   /* dir +1: board runs north from its front edge */
  chLand(w, p == null ? 0.5 : p, CL);
  var lu = CL.u + (Math.random() - 0.5) * 0.06, lv = CL.v + (Math.random() - 0.5) * 0.06, ly = 0.07, res = 0;
  var hv = tgt.front + dir * (1.22 - 0.23), x = onBoard(tgt, lu, lv);
  if (Math.hypot(lu - CH.u, lv - hv) < 0.11) { res = 3; lu = CH.u; lv = hv; ly = 0.36 }
  else if (x >= 0) { res = 1; ly = 0.17 + 0.2 * x / 1.22 }
  var bi = (side === 'a' ? 0 : 4) + ch.n; ch.n++;
  var yw = w.yaw * Math.PI / 180;
  ch.fly = { t0: performance.now(), ms: 900, s: [w.u + Math.sin(yw) * 0.3, 1.1, w.v + Math.cos(yw) * 0.3], e: [lu, ly, lv], bi: bi, res: res, tilt: res === 1 ? Math.atan2(0.2, 1.2) * dir : 0 };
  ch.pts += res; O.noise(90, 900, 0.04);
  if (O.REDUCE) ch.fly.t0 = -1e9;
  SJHouse3D.req();
}
var chT = 0;
function chBoard(fl) {   /* score at the top, same board as pong */
  var S = window.SJGames; if (!S || !S.board) return; clearTimeout(chT);
  S.board({ mode: 'Cornhole', side: 'a', a: { n: ch.pts, dots: [] }, b: { n: '', dots: [] }, turn: { text: ch.n >= 4 ? 'Round over' : (4 - ch.n) + (ch.n === 3 ? ' bag left' : ' bags left') }, note: '', flash: fl });
  chT = setTimeout(function () { S.board(null) }, ch.n >= 4 ? 3500 : 6000);
}
function chStep(now) {
  var f = ch.fly; if (!f) return false;
  var t = Math.min(1, (now - f.t0) / f.ms), s = f.s, e = f.e, dm = Y.dm;
  var hole = f.res === 3 && t > 0.92;
  dm.position.set(s[0] + (e[0] - s[0]) * t, (hole ? 0.36 - (t - 0.92) * 3 : s[1] + (e[1] - s[1]) * t + Math.sin(t * Math.PI) * 0.9), -(s[2] + (e[2] - s[2]) * t));
  dm.rotation.set(t < 1 ? t * 8 : f.tilt, t * 3, 0); dm.updateMatrix(); Y.bags.setMatrixAt(f.bi, dm.matrix); Y.bags.instanceMatrix.needsUpdate = true;
  if (t < 1) return true;
  if (f.res === 3) { dm.position.set(0, -5, 0); dm.updateMatrix(); Y.bags.setMatrixAt(f.bi, dm.matrix); Y.bags.instanceMatrix.needsUpdate = true }
  ch.fly = null;
  var line = f.res === 3 ? 'In the hole. 3.' : f.res === 1 ? 'On the board. 1.' : 'Off. 0.';
  chBoard(f.res === 3 ? 'In the hole · 3' : f.res === 1 ? 'On the board · 1' : 'Miss');
  if (f.res === 3) { O.blip(180, 160, 'sine', 0.1, 90); SJ.buzz && SJ.buzz([6, 30, 10]) } else if (f.res === 1) O.blip(240, 60, 'square', 0.04);
  if (ch.n >= 4) line += ' Round: ' + ch.pts + (ch.pts === 1 ? ' point.' : ' points.') + (ch.pts >= 12 ? ' Four in the hole.' : ch.pts === 0 ? ' Bad round.' : '');
  O.say(line, 2600);
  return false;
}

/* ---------- motion: cooler lid, speaker pulse, beach ball bob, cornhole bag ---------- */
O.tick(function (r, now) {
  if (!Y) return false; var more = false, w = r.walk;
  if (lidA && lid) {
    var t = (now - lidA.t0) / 1300, a = t < 0.25 ? t / 0.25 : t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
    if (O.REDUCE) a = 0;
    lid.rotation.z = O.ease(a) * 1.6; if (t >= 1) { lidA = null; lid.rotation.z = 0 } else more = true;
  }
  var t2 = now / 1000;
  if (Y.ball) { Y.ball.position.y = 0.17 + (O.REDUCE ? 0 : Math.sin(t2 * 1.4) * 0.02); Y.ball.rotation.y = O.REDUCE ? 0 : t2 * 0.15; Y.ball.rotation.z = O.REDUCE ? 0 : Math.sin(t2 * 0.8) * 0.2 }
  if (spk.on) {
    var beat = O.REDUCE ? 0 : Math.pow(Math.max(0, Math.sin(t2 * Math.PI * 2 * 2.03)), 8);   /* ~122 bpm */
    Y.ringM.emissive.setHSL((t2 * 0.08) % 1, 0.85, 0.32 + beat * 0.28);
  }
  if (chStep(now)) more = true;
  if (chHold && w) {
    chHold.p = O.tri(chHold.t0, now, CHR.per); O.meter.paint(chHold.p); chLand(w, chHold.p, CL);
    if (!chMark) { chMark = new Y.T.Mesh(new Y.T.RingGeometry(0.07, 0.095, 24), new Y.T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.9, depthWrite: false })); chMark.rotation.x = -Math.PI / 2; chMark.renderOrder = 3; Y.g.add(chMark) }
    var tg2 = chHold.side === 'a' ? Y.boards.b : Y.boards.a, bx2 = onBoard(tg2, CL.u, CL.v);
    chMark.visible = true; chMark.position.set(CL.u, (bx2 >= 0 ? 0.18 + 0.2 * bx2 / 1.22 : 0.08) + 0.006, -CL.v); more = true;
  }
  if (w && !w.beach && !w.over && (O.outside(w) || (w.u > 4.2 && w.v > 3))) O.ambient(r);
  return more;
});
window.SJYard = { grab: grab, speaker: speaker, toss: tossBag, holeP: function () { return 0.5 }, CH: CH, get beers() { return beers } };
