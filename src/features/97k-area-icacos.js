/* 97k-area-icacos (areas-build): Cayo Icacos off Fajardo, the trip's Tue Mar 9 (data/trip.json day 3: van to Puerto del
   Rey Marina, "Catamaran to Icacos": snorkel and beach at the uninhabited cays, lunch and piña coladas on board).
   What's real: a long, low, uninhabited cay with a pale sand beach, scrub and sea grape behind it, a wide turquoise shelf
   off the beach where boats anchor, rocky reef further out, main-island hills on the horizon. ILLUSTRATIVE: the cay is
   shortened, the reef patches, the boat and the anchorage are generic. No operator names on the boat.
   Things to do: piña colada at the cooler, jump off the side, climb back up the swim ladder, wade to the beach, snorkel the
   reef and spot fish (4 kinds), head back to the marina from the stern.
   Quests: k_ic_fish (3 kinds), k_ic_colada. Get there: the Island chooser (SJArea.go('icacos')). */
var SJ = window.SJ, I = window.SJIn, A = window.SJArea; if (!SJ || !window.SJHouse3D || !I || !A) return;
var H = A.H, REDUCE = H.REDUCE, PH = H.PH, OU = 3000, OV = -3200;

/* ---------- layout (local metres; the water surface is z = 0) ---------- */
var CAY = { cx: 0, cy: 40, a: 300, b: 45 };
var DECK = [-5.3, 6.8, -62.9, -57.1], DECKZ = 1.27, LADDER = [-7.6, -62.2], BAR = [-3.4, -58.2];
var SCHOOLS = [
  { k: 'sergeant', name: 'Sergeant majors', c: '#E3CF55', x: 30, y: -95, n: 12, r: 3.2, z: -2.6 },
  { k: 'tang', name: 'Blue tang', c: '#2F5FBF', x: -22, y: -104, n: 9, r: 4.0, z: -3.4 },
  { k: 'parrot', name: 'Stoplight parrotfish', c: '#3FAE7A', x: 66, y: -118, n: 5, r: 2.6, z: -4.2 },
  { k: 'snapper', name: 'Yellowtail snapper', c: '#C9CED3', x: -58, y: -90, n: 11, r: 4.6, z: -2.9 }
];
function shoreDist(x, y) { var e = Math.sqrt(Math.pow((x - CAY.cx) / CAY.a, 2) + Math.pow((y - CAY.cy) / CAY.b, 2)); return (e - 1) * CAY.b }   /* metres outside the shoreline (negative = on land), approximate */
function floorZ(x, y) {
  var d = shoreDist(x, y), z;
  if (d < 0) z = Math.min(2.6, -d * 0.16) + (d < -14 ? 0.5 * Math.sin(x * 0.08) * Math.cos(y * 0.11) : 0);
  else if (d < 60) z = -d * 0.035; else z = -2.1 - (d - 60) * 0.11;
  z = Math.max(z, -14);
  for (var i = 0; i < SCHOOLS.length; i++) { var s = SCHOOLS[i], rr = Math.hypot(x - s.x, y - s.y); if (rr < 9) z = Math.max(z, s.z + 0.4 - rr * 0.25) }
  return z;
}
function inDeck(x, y) { return x > DECK[0] && x < DECK[1] && y > DECK[2] && y < DECK[3] }
function inBounds(x, y) { return Math.abs(x) < 330 && y > -200 && y < 140 }
function beach(x, y) { var d = shoreDist(x, y); return d < 0 && d > -13 }
function water(x, y) { return shoreDist(x, y) >= 0 }

var ROUTE = H.Route([[-1, -60], [-8.2, -62.2], [-12, -45], [-6, -8], [-6, 2], [50, 1], [45, -40], [30, -88], [-8.6, -62.4]]);
var STOPS = [
  { id: 'deck', i: 0, yaw: 20, pitch: -4, t: 'On board · anchored off Icacos', x: 'Out from Puerto del Rey Marina. Uninhabited cay, pale sand, turquoise water. Reef-safe sunscreen only.' },
  { id: 'ladder', i: 1, yaw: 20, pitch: -6, t: 'Swim ladder', x: 'Down the ladder, or off the side. Over your head here; it shallows toward the beach.' },
  { id: 'beach', i: 4, yaw: 90, pitch: -2, t: 'The beach', x: 'Icacos. Nobody lives here. Sand, sea grape, no shade to speak of.' },
  { id: 'shallows', i: 6, yaw: 200, pitch: -10, t: 'The shallows', x: 'Waist to chest deep for a long way out. Clear enough to see your feet.' },
  { id: 'reef', i: 7, yaw: 200, pitch: -20, t: 'The reef', x: 'Deeper: rocks and coral heads. Snorkel and look for fish. The crew has masks.' },
  { id: 'back', i: 8, yaw: 70, pitch: 0, t: 'Back to the boat', x: 'Swim ladder on the stern. Lunch and drinks are on board.' }
];

/* ---------- the scene ---------- */
function build(rec) {
  var T = rec.T, G = new T.Group(); G.name = 'area-icacos'; G.position.set(OU, 0, -OV); rec.root.add(G);
  var mats = [], solids = [], R = H.rnd(67), K = H.Kit(T), dm = new T.Object3D(), tc = new T.Color();
  function lam(c, o) { var m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); mats.push(m); return m }

  /* sea floor + the cay, one grid */
  var sand = new T.Color('#F1E6CC'), wet = new T.Color('#E3D6B6'), shelf = new T.Color('#9BCFC4'), deep = new T.Color('#2C6E8E'), scrub = new T.Color('#5F8F45'), reef = new T.Color('#8A7356'), grass = new T.Color('#5E7A4A');
  var gg = H.grid(T, -340, 340, -210, 150, PH ? 70 : 110, PH ? 40 : 60, floorZ, function (x, y, z, c) {
    if (z > 0.05) { c.copy(sand); if (z > 1.3) c.lerp(scrub, Math.min(1, (z - 1.3) / 0.6)) }
    else if (z > -1.2) c.copy(wet).lerp(shelf, -z / 1.2);
    else c.copy(shelf).lerp(deep, Math.min(1, (-z - 1.2) / 6));
    if (z < -0.6) { var nn = Math.sin(x * 0.21 + Math.sin(y * 0.13) * 2) * Math.cos(y * 0.17 - x * 0.05); if (nn > 0.45) c.lerp(grass, Math.min(0.8, (nn - 0.45) * 2.2)); c.multiplyScalar(0.92 + 0.12 * Math.sin(x * 0.9) * Math.sin(y * 0.7)) }
    for (var i = 0; i < SCHOOLS.length; i++) { var rr = Math.hypot(x - SCHOOLS[i].x, y - SCHOOLS[i].y); if (rr < 10) c.lerp(reef, 0.7 * (1 - rr / 10)) }
  });
  G.add(new T.Mesh(gg, lam('#ffffff', { vertexColors: true })));
  var deepP = new T.Mesh(new T.PlaneGeometry(3600, 3600), lam('#165E86')); deepP.rotation.x = -Math.PI / 2; deepP.position.y = -14.5; G.add(deepP);
  /* coral heads + rocks on the reef patches */
  var rockG = new T.IcosahedronGeometry(1, 0), CC = ['#9C6B4E', '#B8875A', '#7E6A8C', '#C9A24A', '#6E7C62'];
  SCHOOLS.forEach(function (s, si) { for (var i = 0; i < 9; i++) { var a = R() * 6.28, rr = R() * 6, x = s.x + Math.cos(a) * rr, y = s.y + Math.sin(a) * rr; K.geo(rockG.clone(), CC[(i + si) % CC.length], x, y, floorZ(x, y) + 0.2, R() * 3, 0.7 + R() * 1.1, 0.5 + R() * 0.9, 0.7 + R() * 1.1) } });
  /* scattered coral heads, rocks and sea fans across the reef zone (instanced) */
  var cl = [], R3 = H.rnd(31), nc = PH ? 70 : 150;
  for (var ci = 0; ci < nc * 4 && cl.length < nc; ci++) { var cx = -150 + R3() * 300, cy = -150 + R3() * 85, cz = floorZ(cx, cy); if (cz > -1.8) continue; cl.push([cx, cy, cz, R3()]) }
  var corI = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), lam('#ffffff'), cl.length);
  cl.forEach(function (p, i) { var s = 0.35 + p[3] * 1.1; dm.position.set(p[0], p[2] + s * 0.3, -p[1]); dm.rotation.set(p[3] * 2, p[3] * 6, 0); dm.scale.set(s, s * (0.5 + p[3]), s); dm.updateMatrix(); corI.setMatrixAt(i, dm.matrix); tc.set(CC[i % CC.length]); corI.setColorAt(i, tc) });
  G.add(corI);
  /* scrub + sea grape on the cay, a few palms */
  var sk = H.Kit(T); sk.geo(new T.IcosahedronGeometry(1.4, 0), '#ffffff', 0, 0, 0.8, 0, 1, 0.6, 1); sk.geo(new T.IcosahedronGeometry(1.0, 0), '#ffffff', 0.9, 0.5, 1.1, 0, 1, 0.6, 1);
  var sl = [], R2 = H.rnd(12), ns = PH ? 110 : 220, tries = 0;
  while (sl.length < ns && tries++ < 4000) { var x = -290 + R2() * 580, y = 0 + R2() * 85; var d = shoreDist(x, y); if (d > -15) continue; sl.push([x, y, R2()]) }
  var scrubI = new T.InstancedMesh(sk.geometry(), lam('#ffffff', { vertexColors: true }), sl.length);
  sl.forEach(function (p, i) { var s = 0.9 + p[2] * 1.6; dm.position.set(p[0], floorZ(p[0], p[1]) - 0.2, -p[1]); dm.rotation.set(0, p[2] * 6.28, 0); dm.scale.set(s, s * (0.8 + p[2] * 0.5), s); dm.updateMatrix(); scrubI.setMatrixAt(i, dm.matrix); tc.setHSL(0.25 + p[2] * 0.08, 0.4, 0.3 + p[2] * 0.1); scrubI.setColorAt(i, tc) });
  G.add(scrubI);
  for (var pmi = 0; pmi < 9; pmi++) { var px = -120 + pmi * 31 + R() * 10, py = 13 + R() * 8; H.palm(T, K, px, py, floorZ(px, py) - 0.1, 6 + R() * 3, 70 + pmi); solids.push([px - 0.3, px + 0.3, py - 0.3, py + 0.3]) }

  /* the catamaran: two hulls, deck, trampoline, bimini, mast, swim ladder, cooler */
  var cy0 = (DECK[2] + DECK[3]) / 2;
  [DECK[2] + 0.55, DECK[3] - 0.55].forEach(function (hy) {
    K.prism([[-6.6, hy - 0.65], [5.2, hy - 0.65], [7.6, hy], [5.2, hy + 0.65], [-6.6, hy + 0.65]], -0.7, 1.05, '#F4F4F0', 0.12, '#EDEDE8');
    K.box(-6.6, 7.0, hy - 0.66, hy + 0.66, 0.02, 0.14, '#1F5E8A');
  });
  K.box(DECK[0], 4.6, DECK[2], DECK[3], 1.02, 1.25, '#F7F7F3');
  var net = new T.Mesh(new T.PlaneGeometry(2.3, DECK[3] - DECK[2] - 2.4), lam('#2B3238', { transparent: true, opacity: 0.85, side: T.DoubleSide })); net.rotation.x = -Math.PI / 2; net.position.set(5.75, 1.1, -cy0); G.add(net);
  [[-5, DECK[2] + 0.3], [-5, DECK[3] - 0.3], [0.8, DECK[2] + 0.3], [0.8, DECK[3] - 0.3]].forEach(function (p) { K.box(p[0] - 0.05, p[0] + 0.05, p[1] - 0.05, p[1] + 0.05, 1.25, 3.25, '#C9CDD0') });
  K.box(-5.3, 1.1, DECK[2] + 0.1, DECK[3] - 0.1, 3.25, 3.35, '#E8DEC6');
  K.geo(new T.CylinderGeometry(0.1, 0.13, 15, 8), '#D9DCDF', 1.5, cy0, 8.7); solids.push([1.2, 1.8, cy0 - 0.3, cy0 + 0.3]);
  var boom = new T.CylinderGeometry(0.07, 0.07, 6, 6); boom.rotateZ(Math.PI / 2); K.geo(boom, '#D9DCDF', -1.5, cy0, 3.7);
  K.box(-4.2, -2.6, BAR[1] - 0.45, BAR[1] + 0.45, 1.25, 2.05, '#2E8FA8'); K.box(-4.25, -2.55, BAR[1] - 0.5, BAR[1] + 0.5, 2.05, 2.15, '#F4F4F0'); solids.push([-4.4, -2.4, BAR[1] - 0.65, BAR[1] + 0.65]);
  K.box(-4.6, -3.8, -61.8, -60.0, 1.25, 2.2, '#3B4148'); solids.push([-4.8, -3.6, -62, -59.8]);
  for (var lz = 0; lz < 4; lz++) K.box(-7.2, -6.5, LADDER[1] - 0.35, LADDER[1] + 0.35, 1.0 - lz * 0.45, 1.06 - lz * 0.45, '#C9CDD0');
  K.box(-7.25, -7.15, LADDER[1] - 0.38, LADDER[1] - 0.3, -0.6, 1.6, '#C9CDD0'); K.box(-7.25, -7.15, LADDER[1] + 0.3, LADDER[1] + 0.38, -0.6, 1.6, '#C9CDD0');
  /* other boats at anchor, the main island on the horizon, Palominos to the south */
  [[140, -120, 0.9], [-170, -140, 1.1], [260, -70, 0.8]].forEach(function (b, i) { K.prism([[b[0] - 5 * b[2], b[1] - 1.5], [b[0] + 4 * b[2], b[1] - 1.5], [b[0] + 6 * b[2], b[1]], [b[0] + 4 * b[2], b[1] + 1.5], [b[0] - 5 * b[2], b[1] + 1.5]], -0.4, 1.1, '#F2F2EE', 0.2, '#ECECE6'); K.box(b[0] - 2, b[0] + 1.5, b[1] - 1, b[1] + 1, 1.1, 2.4, i % 2 ? '#2E5A8C' : '#E9E9E4'); if (i !== 1) K.geo(new T.CylinderGeometry(0.06, 0.08, 11 * b[2], 6), '#D9DCDF', b[0], b[1], 1 + 5.5 * b[2]) });
  K.prism([[-1700, -900], [-1350, -300], [-1300, 400], [-1700, 900]], -1, 60, '#6E8F86', 25, '#6E8F86');
  K.prism([[-1650, -700], [-1450, -560], [-1420, -350], [-1640, -300]], 40, 190, '#6A8A84', 60, '#6A8A84');
  K.prism([[120, -1050], [360, -980], [420, -1060], [200, -1120]], -1, 22, '#7C9A78', 10, '#7C9A78');
  var mesh = K.mesh(lam('#ffffff', { vertexColors: true })); G.add(mesh);

  /* the water surface, seen from above and below */
  var wM = lam('#3EC3CC', { transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false }), surf = new T.Mesh(new T.PlaneGeometry(3600, 3600), wM); surf.rotation.x = -Math.PI / 2; surf.position.y = 0; surf.renderOrder = 2; G.add(surf);
  var spk = H.sparkleTex(T, [220, 220], 0.45), spM = lam('#ffffff', { map: spk, transparent: true, opacity: 0.6, depthWrite: false }), sp = new T.Mesh(new T.PlaneGeometry(3600, 3600), spM); sp.rotation.x = -Math.PI / 2; sp.position.y = 0.02; sp.renderOrder = 3; G.add(sp);
  /* a soft white line where the water meets the sand */
  var lp = []; for (var a = 0; a <= 64; a++) { var t = a / 64 * Math.PI * 2, xx = CAY.cx + Math.cos(t) * (CAY.a + 0.6), yy = CAY.cy + Math.sin(t) * (CAY.b + 0.6); lp.push(new T.Vector3(xx, 0.04, -yy)) }
  var foam = new T.Line(new T.BufferGeometry().setFromPoints(lp), new T.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.8 })); mats.push(foam.material); G.add(foam);

  /* fish: one instanced body, schools circle their coral heads */
  var fk = H.Kit(T); fk.geo(new T.SphereGeometry(0.16, 8, 6), '#ffffff', 0, 0, 0, 0, 1.0, 0.9, 1.9); fk.tri([0, -0.28, 0], [0.0, -0.48, 0.14], [0.0, -0.48, -0.14], '#ffffff', [0.3, -0.4, 0]); fk.tri([0, -0.28, 0], [0.0, -0.48, 0.14], [0.0, -0.48, -0.14], '#ffffff', [-0.3, -0.4, 0]);
  var NF = 0; SCHOOLS.forEach(function (s) { s.i0 = NF; NF += s.n });
  var fish = new T.InstancedMesh(fk.geometry(), lam('#ffffff', { vertexColors: true, side: T.DoubleSide }), NF); fish.instanceMatrix.setUsage(T.DynamicDrawUsage); fish.frustumCulled = false;
  SCHOOLS.forEach(function (s) { for (var i = 0; i < s.n; i++) { tc.set(s.c); tc.offsetHSL(0, 0, (i % 3 - 1) * 0.04); fish.setColorAt(s.i0 + i, tc) } });
  G.add(fish);
  function poseFish(t) {
    SCHOOLS.forEach(function (s, si) {
      for (var i = 0; i < s.n; i++) {
        var ph = i / s.n * 6.28 + si, w = (0.35 + (si % 2) * 0.15) * (si % 2 ? -1 : 1), a = ph + t * w, rr = s.r * (0.75 + 0.25 * Math.sin(i * 1.7)), x = s.x + Math.cos(a) * rr, y = s.y + Math.sin(a) * rr, z = s.z + Math.sin(t * 0.9 + i) * 0.3 + (i % 3) * 0.25;
        dm.position.set(x, z, -y); dm.rotation.set(0, a + (w > 0 ? 0 : Math.PI), 0); dm.scale.set(1.7, 1.7, 1.7); dm.updateMatrix(); fish.setMatrixAt(s.i0 + i, dm.matrix);
      }
    });
    fish.instanceMatrix.needsUpdate = true;
  }
  poseFish(0);
  /* the group: some on the beach, some in the shallows, a few on deck */
  var ppl = [], R5 = H.rnd(23);
  for (var pp = 0; pp < (PH ? 6 : 10); pp++) { var bx = -30 + R5() * 70, by = -6 + R5() * 9, bz = floorZ(bx, by); if (bz < -1.1) continue; ppl.push([bx, by, R5() * 6, Math.min(0, bz) < 0 ? bz : bz + 0.02]); solids.push([bx - 0.22, bx + 0.22, by - 0.22, by + 0.22]) }
  [[2.6, -59], [3.4, -61.4], [-1.4, -61.9]].forEach(function (p) { ppl.push([p[0], p[1], R5() * 6, DECKZ]); solids.push([p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25]) });
  H.crowd(T, G, ppl, mats, 4);

  var skyM = H.sky(T, '#2F8FD0', '#D6F1F7'); mats.push(skyM.material); G.add(skyM);
  var FOGC = '#CFEFF6', fog = new T.Fog(FOGC, 260, 1600), bg = new T.Color('#C5EAF4');
  var st = { onBoard: true, snork: false, fall: null, last: 0 };
  function deckSolid(x, y, r) { for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (x > s[0] - r && x < s[1] + r && y > s[2] - r && y < s[3] + r) return true } return false }
  function okL(x, y, r) {
    if (st.onBoard) return inDeck(x, y) && !deckSolid(x, y, r);
    if (!inBounds(x, y)) return false;
    if (x > DECK[0] - 1.6 && x < DECK[1] + 0.9 && y > DECK[2] - 0.4 && y < DECK[3] + 0.4) return false;   /* the hulls */
    if (!(beach(x, y) || water(x, y))) return false;
    return !deckSolid(x, y, r);
  }
  function groundL(x, y) {
    if (st.fall != null) return st.fall;
    if (st.onBoard && inDeck(x, y)) return x > 4.6 ? 1.12 : DECKZ;
    var z = floorZ(x, y);
    if (z > 0) return z + 0.02;
    if (-z > 1.35) return st.snork ? -1.75 : -1.3;
    return z + 0.02;
  }
  function areaL(x, y) {
    if (st.onBoard) return Math.hypot(x - BAR[0], y - BAR[1]) < 2 ? 'The cooler' : x > 4.6 ? 'The trampoline' : 'On board';
    var z = floorZ(x, y);
    if (z > 0) return 'The beach';
    if (st.snork) return 'Under water';
    for (var i = 0; i < SCHOOLS.length; i++) if (Math.hypot(x - SCHOOLS[i].x, y - SCHOOLS[i].y) < 14) return 'The reef';
    return -z > 1.35 ? 'Swimming' : 'The shallows';
  }
  var last = -1;
  var B = H.scene(rec, {
    id: 'icacos', G: G, OU: OU, OV: OV, route: ROUTE, stops: STOPS, name: 'Cayo Icacos', mats: mats, fog: fog, bg: bg,
    ok: okL, ground: groundL, area: areaL,
    tick: function (t) { if (REDUCE || t - last < 0.033) return; last = t; spk.offset.set(t * 0.006, t * 0.004); poseFish(t) }
  });
  B.st = st; B.FOGC = FOGC; B.bgC = '#C5EAF4';
  return B;
}

/* ---------- things to do ---------- */
var D = {
  id: 'icacos', short: 'Icacos', build: build,
  how: ['Van to Puerto del Rey, then the catamaran', 'About an hour in the van to Fajardo. Out past the point to Cayo Icacos.'],
  bye: ['Catamaran back to Puerto del Rey', 'Then the van, about an hour, to Calle Loíza.'],
  hello: 'Anchored off Icacos.',
  light: { sun: [30, 90, 20], sunCol: '#FFF6E6', sunI: 2.5, amb: 0.5, hemi: ['#CFF0FA', '#E8DDBF', 0.45] },
  arrive: function () { var B = D.B; B.st.onBoard = true; under(false) },
  leave: function () { under(false) }
};
A.add(D);
function here(r, W) { return D.B && r.beach === D.B && W && W.beach && !W.over }
function loc(W) { return [W.u - OU, W.v - OV] }
function under(on) {
  var B = D.B, r = SJHouse3D._R; if (!B) return; B.st.snork = !!on; D.dim = !!on;
  B.fog.color.set(on ? '#1C8197' : B.FOGC); B.fog.near = on ? 1 : 260; B.fog.far = on ? 30 : 1600; B.bg.set(on ? '#1C8197' : B.bgC);
  if (r) r.sun.intensity = on ? 0.9 : D.light.sunI;
  H.tint('under', !!on);
}
function spotted() { var o = {}; try { o = SJ.LS.get('sjIcacosFish', {}) || {} } catch (e) { } return o }
SJHouse3D.act(function (r, W) {
  if (!here(r, W) || I.panel.id) return null;
  var B = D.B, st = B.st, l = loc(W), x = l[0], y = l[1], best = null;
  function offer(o) { if (!best || o.d < best.d) best = o }
  if (st.onBoard) {
    var db = Math.hypot(x - BAR[0], y - BAR[1]);
    if (db < 2) offer({ id: 'ic-col', label: 'Piña colada', d: db, run: colada });
    else if (x < -3.6) offer({ id: 'ic-home', label: 'Head back to the marina', d: 1.5, run: function () { A.back(false) } });
    else offer({ id: 'ic-jump', label: 'Jump in', d: 2.5, run: jumpIn });
    return best;
  }
  var dl = Math.hypot(x - LADDER[0], y - LADDER[1]); if (dl < 2.6 && !st.snork) offer({ id: 'ic-up', label: 'Climb aboard', d: dl, run: aboard });
  var z = floorZ(x, y);
  if (-z > 1.35) {
    if (!st.snork) offer({ id: 'ic-snork', label: 'Snorkel', d: 2.8, run: function () { under(true); SJHouse3D.req(); var nb = null, nd = 1e9; SCHOOLS.forEach(function (q) { var dq = Math.hypot(x - q.x, y - q.y); if (dq < nd) { nd = dq; nb = q } }); I.say(nd < 25 ? 'Mask on.' : 'Nothing here. Reef\'s further out.', 1800); if (nb && nd < 25) SJHouse3D.lookAt(nb.x + OU, nb.z, nb.y + OV, REDUCE ? 0 : 500); else SJHouse3D.lookAt(W.u + Math.sin(W.yaw * Math.PI / 180) * 8, -3.5, W.v + Math.cos(W.yaw * Math.PI / 180) * 8, REDUCE ? 0 : 500) } });
    else {
      offer({ id: 'ic-surf', label: 'Surface', d: 3.5, run: function () { under(false); SJHouse3D.req(); I.say('Air.', 1200) } });
      SCHOOLS.forEach(function (s) { var ds = Math.hypot(x - s.x, y - s.y); if (ds < 12 && SJHouse3D.facing(W, s.x + OU, s.y + OV) < 60) offer({ id: 'ic-f-' + s.k, label: 'Spot: ' + s.name, d: ds * 0.2, run: function () { spot(s) } }) });
    }
  }
  return best;
}, { beach: true });
var FL = { sergeant: 'Sergeant majors. Tons of them.', tang: 'Blue tang.', parrot: 'Parrotfish. Big one.', snapper: 'Yellowtail snapper.' };
function spot(s) {
  var o = spotted(), first = !o[s.k]; I.say(FL[s.k], 2800); I.snd('plop');
  if (first) { o[s.k] = 1; SJ.LS.set('sjIcacosFish', o); A.quest('k_ic_fish') }
}
function colada() {
  I.snd('pour'); try { window.SJDrunk && SJDrunk.add(0.8, 'piña colada') } catch (e) { }
  try { document.dispatchEvent(new CustomEvent('sj:drink', { detail: { kind: 'colada', name: 'Piña colada', abv: 10, from: 'icacos' } })) } catch (e) { }
  try { window.SJQuest && SJQuest.done('k_ic_colada') } catch (e) { }
  I.say('Piña colada.', 1600);
}
function jumpIn() {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!W || !B) return;
  B.st.onBoard = false; var l = loc(W), side = l[1] < (DECK[2] + DECK[3]) / 2 ? DECK[2] - 2.2 : DECK[3] + 2.2;
  SJHouse3D.walkTo(Math.max(-4, Math.min(4, l[0])) + OU, side + OV, W.yaw, -6);
  B.st.fall = DECKZ + 0.5; B.st.last = performance.now(); W.y = B.st.fall; W.air = false;
  D._splash = true; SJHouse3D.req();
}
function aboard() {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!W || !B) return;
  B.st.onBoard = true; SJHouse3D.walkTo(-4.6 + OU, -62.2 + OV + 0.9, 70, -4); I.say('Back on the boat.', 1600);
}
SJHouse3D.hook(function (r) {
  var B = D.B; if (!B || r.beach !== B) return false; var W = r.walk; if (!W) return false;
  var l = loc(W), st = B.st;
  if (W.glide) { var on = inDeck(l[0], l[1]); if (on !== st.onBoard) st.onBoard = on }   /* the tour glides between the deck and the water */
  else if (st.onBoard && !inDeck(l[0], l[1])) st.onBoard = false;
  if (st.snork && -floorZ(l[0], l[1]) < 1.6) { under(false); I.say('Too shallow.', 1400) }
  if (st.fall != null) { var now2 = performance.now(), dtf = Math.min(0.05, (now2 - st.last) / 1000); st.last = now2; var tgt = -1.3; st.fall = Math.max(tgt, st.fall - (REDUCE ? 99 : 4.5) * dtf); W.y = st.fall; W.air = false; if (st.fall <= tgt + 1e-3) st.fall = null }
  if (D._splash && st.fall == null) { D._splash = false; H.tint('splash', true, 700); I.snd('plop'); I.say('Water\'s warm.', 1600) }
  return !!D._splash || st.fall != null;
});

/* ---------- quests ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var Q = window.SJQuest; if (!Q) return;
  function on() { return A.day() === 3 || A.seen('icacos') }
  Q.define('k_ic_fish', { t: 'Spot 3 kinds of fish off Icacos', n: 3, reward: 'water', hint: 'Island → Cayo Icacos. Swim out past the boat, Snorkel, face the fish.', when: on });
  Q.define('k_ic_colada', { t: 'Piña colada on the catamaran', hint: 'The cooler on deck, by the bimini.', when: function () { return A.seen('icacos') } });
  var o = spotted(), n = Object.keys(o).length; if (n) setTimeout(function () { try { Q.set('k_ic_fish', n) } catch (e) { } }, 0);
});
