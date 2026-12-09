/* 97k-area-yunque (areas-build): the ATV ranch in the El Yunque foothills, the trip's Mon Mar 8 (data/trip.json day 2:
   "ATV through the rainforest", PR As A Local: van pickup at the house, ATV at the ranch under El Yunque, a short trail
   and a rope-swing swimming hole, then lunch + Luquillo Beach).
   What's real: the plan's shape (van in, helmets, ATVs, a muddy loop through rainforest edge, a river swim with a rope
   swing, El Yunque's peaks behind with cloud sitting on them, which is most days). What's ILLUSTRATIVE: the ranch layout,
   the trail and the river are generic, not the operator's real property. No operator names on anything.
   Things to do: grab a helmet, ride the trail loop on an ATV (mud included), swim in the river pool, take the rope swing.
   Quests: k_yq_atv, k_yq_swing. Get there: the Island chooser (SJArea.go('yunque')). Back: "Tour van home". */
var SJ = window.SJ, I = window.SJIn, A = window.SJArea; if (!SJ || !window.SJHouse3D || !I || !A) return;
var H = A.H, REDUCE = H.REDUCE, PH = H.PH, OU = 0, OV = -3200;

/* ---------- layout (local metres) ---------- */
var YARD = [-27, 27, -12, 30], SHED = [-7, 15, 17, 29], VAN = [-36, -31.5, -1, 9];
var ROW = [-14, -8, -2, 4, 10].map(function (x) { return [x, 11] }), MYATV = 2;
var LOOP = H.Route([[-2, 11], [-2, 2], [0, -10], [8, -32], [30, -52], [62, -62], [92, -50], [106, -22], [100, 10], [80, 36], [52, 52], [22, 58], [-8, 54], [-30, 40], [-38, 22], [-26, 4], [-10, 0], [-2, 4], [-2, 11]]);
var POOL = [60, -80, 8.5], WATER = -0.9, LEDGE = [55, -70.2], PIVOT = [58.5, -76, 7.4];
var PUDDLES = [70, 185, 330];   /* metres along the loop */
var SIDE = H.Route([[62, -62], [58.5, -66], [LEDGE[0], LEDGE[1] + 0.6]]);
function riverY(x) { return -80 + 7 * Math.sin(x / 38) }
function hY(x, y) {
  var h = 2.6 * Math.sin(x * 0.035) * Math.sin(y * 0.041 + 1.1) + 1.2 * Math.sin(x * 0.09 + 2) * Math.cos(y * 0.07);
  var r = Math.hypot(x - 35, y + 5); h += Math.max(0, r - 95) * 0.16;
  if (y < -110) h += (-110 - y) * 0.3;
  var d = Math.abs(y - riverY(x)); if (d < 16) { var k = d / 16; h = h * k * k; if (d < 5.5) h = -2.6 + 2.6 * (d / 5.5) }
  var pd = Math.hypot(x - POOL[0], y - POOL[1]); if (pd < POOL[2] + 4) { var kp = Math.max(0, (pd - POOL[2]) / 4); h = Math.min(h, -3.4 + (h + 3.4) * kp) }
  var yx = Math.max(0, Math.max(YARD[0] - x, x - YARD[1]) / 10), yy = Math.max(0, Math.max(YARD[2] - y, y - YARD[3]) / 10), yk = Math.min(1, Math.hypot(yx, yy)); h = h * yk * yk;
  return h;
}
function inYard(x, y) { return x > YARD[0] && x < YARD[1] && y > YARD[2] && y < YARD[3] }
function inPool(x, y) { return Math.hypot(x - POOL[0], y - POOL[1]) < POOL[2] - 0.3 }
function nearPool(x, y) { var d = Math.hypot(x - POOL[0], y - POOL[1]); return d < POOL[2] + 3.2 && y > POOL[1] - 2 }
function onTrail(x, y) { return LOOP.project(x, y).d < 3.0 || SIDE.project(x, y).d < 1.8 }

var ROUTE = H.Route([[-29, 4], [-3, 14.5], [-2, 6], [0, -10], [8, -32], [30, -52], [62, -62], [58.5, -66], [LEDGE[0], LEDGE[1] + 0.4]]);
var STOPS = [
  { id: 'drop', i: 0, yaw: 80, pitch: 0, t: 'Ranch · drop-off', x: 'Tour van from the house, about an hour. The ranch sits in the foothills under El Yunque. Bring a physical license and a Visa or Mastercard for the damage deposit.' },
  { id: 'shed', i: 1, yaw: 0, pitch: -6, t: 'Check-in + helmets', x: 'Helmets off the rack. No hats under them. Closed-toe shoes.' },
  { id: 'atvs', i: 2, yaw: 0, pitch: -14, t: 'The ATVs', x: 'Line up behind the guide, keep a gap, expect mud. Drivers need a physical license.' },
  { id: 'trail', i: 4, yaw: 120, pitch: -2, t: 'The trail', x: 'Bamboo, tree ferns, mud. A short loop.' },
  { id: 'river', i: 6, yaw: 190, pitch: -10, t: 'The river', x: 'The swimming hole. Swimsuit already on, two towels in the van.' },
  { id: 'swing', i: 8, yaw: 160, pitch: -8, t: 'Rope swing', x: 'Grab the rope, step off the rock, let go over the deep part.' }
];

/* ---------- the scene ---------- */
function build(rec) {
  var T = rec.T, G = new T.Group(); G.name = 'area-yunque'; G.position.set(OU, 0, -OV); rec.root.add(G);
  var mats = [], solids = [], R = H.rnd(53), K = H.Kit(T), dm = new T.Object3D(), tc = new T.Color();
  function lam(c, o) { var m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); mats.push(m); return m }
  function solid(x0, x1, y0, y1) { solids.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]) }

  /* terrain */
  var gA = new T.Color('#4E7F35'), gB = new T.Color('#6C9A45'), mud = new T.Color('#7A5E3E'), gravel = new T.Color('#B49A72');
  var tg = H.grid(T, -170, 210, -190, 160, PH ? 56 : 80, PH ? 52 : 74, hY, function (x, y, z, c) {
    var n = 0.5 + 0.5 * Math.sin(x * 0.13 + y * 0.05) * Math.cos(x * 0.04 - y * 0.11);
    c.copy(gA).lerp(gB, n); if (inYard(x, y)) c.copy(gravel); var d = Math.abs(y - riverY(x)); if (d < 8 || Math.hypot(x - POOL[0], y - POOL[1]) < POOL[2] + 3) c.lerp(mud, 0.75); if (z > 18) c.lerp(tc.set('#3E6A2E'), Math.min(1, (z - 18) / 20));
  });
  G.add(new T.Mesh(tg, lam('#ffffff', { vertexColors: true })));
  /* the trail: a muddy ribbon on the ground, puddles */
  function ribbon(route, w, col, lift) {
    var P = route.pts;
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(L / 3), nx = -(b[1] - a[1]) / L * w, ny = (b[0] - a[0]) / L * w;
      for (var s = 0; s < n; s++) { var f0 = s / n, f1 = (s + 1) / n, x0 = a[0] + (b[0] - a[0]) * f0, y0 = a[1] + (b[1] - a[1]) * f0, x1 = a[0] + (b[0] - a[0]) * f1, y1 = a[1] + (b[1] - a[1]) * f1;
        K.quad([x0 - nx, y0 - ny, hY(x0 - nx, y0 - ny) + lift], [x1 - nx, y1 - ny, hY(x1 - nx, y1 - ny) + lift], [x1 + nx, y1 + ny, hY(x1 + nx, y1 + ny) + lift], [x0 + nx, y0 + ny, hY(x0 + nx, y0 + ny) + lift], col, null) }
    }
  }
  ribbon(LOOP, 1.9, '#8A6440', 0.07); ribbon(SIDE, 0.9, '#8A6440', 0.07);
  var pt = [0, 0, 0];
  PUDDLES.forEach(function (s, i) { LOOP.at(s, pt); var pg = new T.CircleGeometry(1.6, 12); pg.rotateX(-Math.PI / 2); K.geo(pg, '#4A3522', pt[0], pt[1], hY(pt[0], pt[1]) + 0.1, i, 1.4, 1, 0.9) });

  /* the river + the pool: one water surface, flowing sparkle */
  var rp = [], ri = [];
  for (var x = -170; x <= 210; x += 5) { var ry = riverY(x); rp.push(x, WATER, -(ry - 4.2), x, WATER, -(ry + 4.2)) }
  for (var k = 0; k < rp.length / 6 - 1; k++) { var a = k * 2; ri.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  var rgeo = new T.BufferGeometry(); rgeo.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rgeo.setIndex(ri); rgeo.computeVertexNormals();
  var uv = []; for (var u = 0; u < rp.length / 3; u++) uv.push(rp[u * 3] / 12, (u % 2) * 0.7); rgeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  var wM = lam('#4F8F86', { transparent: true, opacity: 0.86, side: T.DoubleSide }), river = new T.Mesh(rgeo, wM); G.add(river);
  var poolG = new T.CircleGeometry(POOL[2] + 0.4, 28); poolG.rotateX(-Math.PI / 2); var pool = new T.Mesh(poolG, wM); pool.position.set(POOL[0], WATER + 0.01, -POOL[1]); G.add(pool);
  var spk = H.sparkleTex(T, [1, 1], 0.5), spM = lam('#ffffff', { map: spk, transparent: true, opacity: 0.5, depthWrite: false }); spk.wrapS = spk.wrapT = T.RepeatWrapping;
  var rs = new T.Mesh(rgeo, spM); rs.position.y = 0.02; G.add(rs);
  /* rocks along the pool + the ledge */
  var rockG = new T.IcosahedronGeometry(1, 0);
  for (var rk = 0; rk < 16; rk++) { var ang = -0.4 + rk / 15 * (Math.PI + 0.8), rr = POOL[2] + 0.6 + R() * 1.2, rx = POOL[0] + Math.cos(ang) * rr, ry2 = POOL[1] + Math.sin(ang) * rr; if (Math.hypot(rx - LEDGE[0], ry2 - LEDGE[1]) < 2.6) continue; K.geo(rockG.clone(), ['#7D7A72', '#6B6862', '#8B887E'][rk % 3], rx, ry2, -0.6, R() * 3, 1.1 + R() * 0.9, 0.7 + R() * 0.5, 1 + R() * 0.8) }
  K.geo(rockG.clone(), '#77746B', LEDGE[0], LEDGE[1], 0.2, 0.4, 2.0, 1.25, 1.6);
  /* the rope tree: big trunk, a branch over the pool */
  var TR = [50.5, -67.5]; K.geo(new T.CylinderGeometry(0.55, 0.85, 11, 8), '#5E4A36', TR[0], TR[1], 5.5); solid(TR[0] - 0.9, TR[0] + 0.9, TR[1] - 0.9, TR[1] + 0.9);
  var br = new T.CylinderGeometry(0.22, 0.34, Math.hypot(PIVOT[0] - TR[0], PIVOT[1] - TR[1]) + 1, 6); br.rotateZ(Math.PI / 2);
  K.geo(br, '#5E4A36', (TR[0] + PIVOT[0]) / 2, (TR[1] + PIVOT[1]) / 2, PIVOT[2] + 0.4, Math.atan2(-(PIVOT[1] - TR[1]), PIVOT[0] - TR[0]));
  [[0, 0, 11.5, 4.2], [2.5, -2, 10.4, 3.2], [-2, 1.5, 10.2, 3.0], [4.5, -5.5, 9, 2.6]].forEach(function (c) { K.geo(new T.IcosahedronGeometry(c[3], 0), '#3F7A2E', TR[0] + c[0], TR[1] + c[1], c[2], R() * 3, 1, 0.75, 1) });
  var ropeP = new Float32Array(6), ropeG = new T.BufferGeometry(); ropeG.setAttribute('position', new T.BufferAttribute(ropeP, 3)); ropeG.attributes.position.setUsage(T.DynamicDrawUsage);
  var rope = new T.LineSegments(ropeG, new T.LineBasicMaterial({ color: '#C9B48A' })); mats.push(rope.material); rope.frustumCulled = false; G.add(rope);
  function setRope(x, y, z) { ropeP[0] = PIVOT[0]; ropeP[1] = PIVOT[2]; ropeP[2] = -PIVOT[1]; ropeP[3] = x; ropeP[4] = z; ropeP[5] = -y; ropeG.attributes.position.needsUpdate = true }
  setRope(LEDGE[0] + 0.8, LEDGE[1] - 0.9, 2.2);

  /* the ranch: open shed with a helmet rack, a bench, the tour van, the sign */
  [[SHED[0], SHED[2]], [SHED[1], SHED[2]], [SHED[0], SHED[3]], [SHED[1], SHED[3]], [(SHED[0] + SHED[1]) / 2, SHED[2]], [(SHED[0] + SHED[1]) / 2, SHED[3]]].forEach(function (p) { K.box(p[0] - 0.13, p[0] + 0.13, p[1] - 0.13, p[1] + 0.13, 0, 3.4, '#7A5A3C'); solid(p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25) });
  var rc = [SHED[0] - 0.6, SHED[2] - 0.8, SHED[1] + 0.6, SHED[3] + 0.6];
  K.quad([rc[0], rc[1], 3.55], [rc[2], rc[1], 3.55], [rc[2], rc[3], 3.0], [rc[0], rc[3], 3.0], '#A3402F', null);
  K.quad([rc[0], rc[1], 3.5], [rc[2], rc[1], 3.5], [rc[2], rc[3], 2.95], [rc[0], rc[3], 2.95], '#7E3326', [(rc[0] + rc[2]) / 2, (rc[1] + rc[3]) / 2, 10]);
  for (var cr = rc[0]; cr < rc[2]; cr += 0.7) K.box(cr, cr + 0.08, rc[1], rc[3], 3.0, 3.58, '#8E3628');
  K.box(SHED[0], SHED[1], SHED[3] - 0.2, SHED[3], 0, 2.9, '#8A6A48'); solid(SHED[0], SHED[1], SHED[3] - 0.5, SHED[3] + 0.3);
  K.box(SHED[0] + 0.5, SHED[1] - 0.5, SHED[3] - 0.7, SHED[3] - 0.2, 1.15, 1.22, '#6B5038');
  var HC = ['#E8705A', '#1F2937', '#F2B544', '#2F6F9E', '#E9E5DC', '#6BA368', '#C8463A'];
  for (var hx = SHED[0] + 1, hi = 0; hx < SHED[1] - 1; hx += 0.85, hi++) K.geo(new T.SphereGeometry(0.21, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), HC[hi % HC.length], hx, SHED[3] - 0.45, 1.22);
  K.box(SHED[0] + 2, SHED[0] + 7, SHED[2] + 3, SHED[2] + 3.5, 0.42, 0.5, '#8A6A48'); solid(SHED[0] + 1.8, SHED[0] + 7.2, SHED[2] + 2.8, SHED[2] + 3.7);
  var sgn = new T.Mesh(new T.PlaneGeometry(3.6, 0.6), lam('#ffffff', { map: H.signTex(T, 'CHECK-IN', '#F4EFE6', '#3A2A1A', 384, 64) })); sgn.position.set((SHED[0] + SHED[1]) / 2, 3.0, -(SHED[2] - 0.82)); G.add(sgn);
  K.box(VAN[0], VAN[1], VAN[2], VAN[3], 0.55, 2.7, '#F2F2EE'); K.box(VAN[0] - 0.02, VAN[1] + 0.02, VAN[2] + 1.6, VAN[3] - 0.3, 1.75, 2.35, '#2B3640'); K.box(VAN[0] + 0.2, VAN[1] - 0.2, VAN[2] - 0.6, VAN[2], 0.55, 1.7, '#F2F2EE');
  [[VAN[0], VAN[2] + 1.2], [VAN[1], VAN[2] + 1.2], [VAN[0], VAN[3] - 1.5], [VAN[1], VAN[3] - 1.5]].forEach(function (w) { var wg = new T.CylinderGeometry(0.42, 0.42, 0.3, 10); wg.rotateZ(Math.PI / 2); K.geo(wg, '#1E1F22', w[0], w[1], 0.42) });
  solid(VAN[0] - 0.2, VAN[1] + 0.2, VAN[2] - 0.8, VAN[3] + 0.2);

  /* ATVs: one merged model, instanced; yours (MYATV) moves */
  var AK = H.Kit(T);
  AK.box(-0.55, 0.55, -0.95, 0.95, 0.45, 0.85, '#ffffff'); AK.box(-0.6, 0.6, 0.55, 1.05, 0.75, 0.95, '#ffffff'); AK.box(-0.6, 0.6, -1.05, -0.5, 0.75, 0.95, '#ffffff');
  AK.box(-0.3, 0.3, -0.5, 0.25, 0.85, 1.02, '#1C1D20'); AK.box(-0.05, 0.05, 0.35, 0.45, 0.85, 1.25, '#2A2B2F'); AK.box(-0.45, 0.45, 0.36, 0.44, 1.22, 1.28, '#2A2B2F');
  [[-0.62, 0.62], [0.62, 0.62], [-0.62, -0.62], [0.62, -0.62]].forEach(function (w) { var wg = new T.CylinderGeometry(0.34, 0.34, 0.3, 10); wg.rotateZ(Math.PI / 2); AK.geo(wg, '#1A1A1C', w[0], w[1], 0.34) });
  var atvs = new T.InstancedMesh(AK.geometry(), lam('#ffffff', { vertexColors: true }), ROW.length); atvs.instanceMatrix.setUsage(T.DynamicDrawUsage); atvs.frustumCulled = false;
  var AC = ['#C8463A', '#2F6F9E', '#E07B2E', '#3D7A3A', '#C8463A'];
  function parkATV(i) { dm.position.set(ROW[i][0], 0, -ROW[i][1]); dm.rotation.set(0, Math.PI, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); atvs.setMatrixAt(i, dm.matrix) }
  ROW.forEach(function (p, i) { parkATV(i); tc.set(AC[i]); atvs.setColorAt(i, tc); if (i !== MYATV) solid(p[0] - 0.75, p[0] + 0.75, p[1] - 1.15, p[1] + 1.15) });
  G.add(atvs);
  function placeATV(x, y, z, yawDeg, pitch) { dm.position.set(x, z, -y); dm.rotation.set(pitch || 0, -yawDeg * Math.PI / 180 + Math.PI, 0, 'YXZ'); dm.updateMatrix(); atvs.setMatrixAt(MYATV, dm.matrix); atvs.instanceMatrix.needsUpdate = true; dm.rotation.set(0, 0, 0, 'XYZ') }

  /* far mountains: El Yunque's ridge to the south-west with cloud on top */
  K.prism([[-900, -700], [-300, -520], [150, -600], [500, -820], [-200, -1100]], -2, 120, '#5D7F5A', 70, '#5D7F5A');
  K.prism([[-520, -760], [-300, -660], [-120, -760], [-330, -900]], 100, 260, '#56775A', 45, '#55765A');
  K.prism([[-140, -700], [40, -640], [160, -760], [-40, -860]], 90, 210, '#5A7B5C', 40, '#5A7B5C');
  var cloudM = lam('#FFFFFF', { transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  [[-330, -770, 250, 90], [-230, -730, 240, 70], [-420, -790, 230, 60], [-20, -760, 205, 70], [60, -730, 200, 50]].forEach(function (c) { var cm = new T.Mesh(new T.IcosahedronGeometry(1, 1), cloudM); cm.scale.set(c[3], c[3] * 0.32, c[3] * 0.6); cm.position.set(c[0], c[2], -c[1]); G.add(cm) });
  var mesh = K.mesh(lam('#ffffff', { vertexColors: true })); G.add(mesh);

  /* vegetation: broadleaf trees, tree ferns, bamboo clumps (instanced) */
  var tk = H.Kit(T); tk.geo(new T.CylinderGeometry(0.22, 0.35, 5, 6), '#6B5440', 0, 0, 2.5); tk.geo(new T.IcosahedronGeometry(2.6, 0), '#4C8A3A', 0, 0, 6.2, 0, 1, 0.8, 1); tk.geo(new T.IcosahedronGeometry(1.8, 0), '#5C9A45', 1.2, 0.6, 7.3, 0.6, 1, 0.8, 1);
  var fk = H.Kit(T); H.palm(T, fk, 0, 0, 0, 3.4, 5);
  var bk = H.Kit(T); for (var bb = 0; bb < 7; bb++) { var ba = bb / 7 * 6.28, bl = 0.18; bk.geo(new T.CylinderGeometry(0.07, 0.09, 9, 5), bb % 2 ? '#8DA64A' : '#7C9640', Math.cos(ba) * 0.45, Math.sin(ba) * 0.45, 4.4, 0, 1, 1, 1, Math.sin(ba) * bl, -Math.cos(ba) * bl) } bk.geo(new T.IcosahedronGeometry(1.6, 0), '#7FA346', 0, 0, 8.6, 0, 1.2, 0.6, 1.2);
  var lists = [[], [], []], R4 = H.rnd(88), NT = [PH ? 150 : 280, PH ? 60 : 110, PH ? 16 : 30];
  function okTree(x, y, m) { if (x > YARD[0] - 4 && x < YARD[1] + 4 && y > YARD[2] - 4 && y < YARD[3] + 4) return false; if (Math.abs(y - riverY(x)) < 6) return false; if (Math.hypot(x - POOL[0], y - POOL[1]) < POOL[2] + 5) return false; if (LOOP.project(x, y).d < m || SIDE.project(x, y).d < m) return false; if (x > VAN[0] - 6 && x < VAN[1] + 4 && y > VAN[2] - 6 && y < VAN[3] + 6) return false; return true }
  for (var tt = 0; tt < 3; tt++) { var tries = 0; while (lists[tt].length < NT[tt] && tries++ < 6000) { var x2 = -160 + R4() * 360, y2 = -150 + R4() * 300; if (tt === 1 || tt === 2) { var near = LOOP.at(R4() * LOOP.total, [0, 0, 0]); x2 = near[0] + (R4() - 0.5) * 22; y2 = near[1] + (R4() - 0.5) * 22 } if (!okTree(x2, y2, tt === 1 ? 3.6 : 4.8)) continue; lists[tt].push([x2, y2, R4()]) } }
  [tk, fk, bk].forEach(function (kit, ti) {
    var L = lists[ti]; if (!L.length) return; var im = new T.InstancedMesh(kit.geometry(), lam('#ffffff', { vertexColors: true }), L.length);
    L.forEach(function (p, i) { var s = ti === 0 ? 0.75 + p[2] * 0.9 : ti === 1 ? 0.8 + p[2] * 0.6 : 0.8 + p[2] * 0.4; dm.position.set(p[0], hY(p[0], p[1]) - 0.1, -p[1]); dm.rotation.set(0, p[2] * 6.28, 0); dm.scale.set(s, s, s); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); tc.setHSL(0.27 + p[2] * 0.06, 0.25 + p[2] * 0.3, 0.85 + p[2] * 0.15); im.setColorAt(i, tc) });
    G.add(im);
  });
  /* the rest of the group, by the shed and at the pool (static) */
  var ppl = [], R5 = H.rnd(19);
  for (var pp = 0; pp < (PH ? 6 : 9); pp++) { var px = SHED[0] + 3 + R5() * 14, py = SHED[2] - 2 - R5() * 4; ppl.push([px, py, R5() * 6, 0]); solids.push([px - 0.22, px + 0.22, py - 0.22, py + 0.22]) }
  [[-0.9, 2.5], [1.1, 4.2], [3.4, 1.4], [-3.6, 3.4]].forEach(function (o) { var px = POOL[0] + o[0], py = POOL[1] + o[1]; ppl.push([px, py, R5() * 6, WATER - 1.35]) });
  H.crowd(T, G, ppl, mats, 6);

  var skyM = H.sky(T, '#8DBFD8', '#DCEBE2'); mats.push(skyM.material); G.add(skyM);
  var fog = new T.Fog('#D4E5DB', 90, 720), bg = new T.Color('#D4E5DB');

  var ride = { on: false, s: 0, v: 0, last: 0, mud: {}, t0: 0 }, swing = { on: false, t0: 0, z: 0, x: 0, y: 0, rel: false, fall: false };
  function okL(x, y, r) {
    if (ride.on) return true;
    if (!(inYard(x, y) || onTrail(x, y) || nearPool(x, y))) return false;
    if (Math.abs(y - riverY(x)) < 5 && !nearPool(x, y)) return false;
    return !H.hitAny(solids, x, y, r);
  }
  function groundL(x, y) {
    if (swing.on) return swing.z;
    if (inPool(x, y)) return WATER - 1.3;
    var g = Math.max(hY(x, y), WATER - 1.3) + 0.06;
    if (Math.hypot(x - LEDGE[0], y - LEDGE[1]) < 1.5) g = Math.max(g, 1.45);
    return g + (ride.on ? 0.55 : 0);
  }
  function areaL(x, y) {
    if (ride.on) return 'On the ATV';
    if (inPool(x, y)) return 'In the river';
    if (Math.hypot(x - LEDGE[0], y - LEDGE[1]) < 2.5) return 'The rope swing';
    if (nearPool(x, y)) return 'The swimming hole';
    if (x > SHED[0] - 1 && x < SHED[1] + 1 && y > SHED[2] - 2 && y < SHED[3] + 1) return 'Check-in shed';
    if (inYard(x, y)) return x < VAN[1] + 4 ? 'Van' : 'The ranch';
    return 'The trail';
  }
  var last = -1;
  var B = H.scene(rec, {
    id: 'yunque', G: G, OU: OU, OV: OV, route: ROUTE, stops: STOPS, name: 'ATV ranch', mats: mats, fog: fog, bg: bg,
    ok: okL, ground: groundL, area: areaL,
    tick: function (t) { if (REDUCE || t - last < 0.033) return; last = t; spk.offset.set(-t * 0.02, 0) }
  });
  B.ride = ride; B.swing = swing; B.placeATV = placeATV; B.parkATV = function () { parkATV(MYATV); atvs.instanceMatrix.needsUpdate = true }; B.setRope = setRope; B.hY = hY;
  return B;
}

/* ---------- things to do ---------- */
var D = {
  id: 'yunque', short: 'ATV ranch', build: build,
  how: ['Tour van · about an hour', 'East on the PR-3 past Loíza and Río Grande, then up a side road into the foothills.'],
  bye: ['Tour van home · about an hour', 'The real tour does lunch and Luquillo Beach first. Then Calle Loíza.'],
  hello: 'The ranch. Helmets are in the shed.',
  light: { sun: [40, 60, 30], sunCol: '#FFF2DA', sunI: 2.0, amb: 0.45, hemi: ['#D8EEF0', '#4A6A3A', 0.4] },
  leave: function () { var B = D.B; if (!B) return; if (B.ride.on) endRide(true); B.swing.on = false; B.setRope(LEDGE[0] + 0.8, LEDGE[1] - 0.9, 2.2) }
};
A.add(D);
var helmet = false;
function here(r, W) { return D.B && r.beach === D.B && W && W.beach && !W.over }
function loc(W) { return [W.u - OU, W.v - OV] }
SJHouse3D.act(function (r, W) {
  if (!here(r, W) || I.panel.id) return null;
  var B = D.B, l = loc(W), x = l[0], y = l[1], best = null;
  function offer(o) { if (!best || o.d < best.d) best = o }
  if (B.ride.on) return { id: 'yq-stop', label: 'Stop the ATV', d: 0.2, run: function () { endRide(false) } };
  if (B.swing.on) return null;
  if (x < VAN[1] + 4 && x > VAN[0] - 3 && y > VAN[2] - 3 && y < VAN[3] + 3) offer({ id: 'yq-home', label: 'Tour van home', d: 1.6, run: function () { A.back() } });
  if (x > SHED[0] && x < SHED[1] && y > SHED[2] - 3 && y < SHED[3]) offer({ id: 'yq-helm', label: helmet ? 'Helmet on' : 'Grab a helmet', d: 1.2, run: function () { if (helmet) { I.say('Already on.', 1400); return } helmet = true; I.snd('click'); I.say('Helmet on.', 1600) } });
  var me = ROW[MYATV], da = Math.hypot(x - me[0], y - me[1]); if (da < 5.5) offer({ id: 'yq-ride', label: helmet ? 'Ride the trail' : 'Get a helmet first · shed', d: da, run: startRide });
  if (Math.hypot(x - LEDGE[0], y - LEDGE[1]) < 2.2 && W.y > 0.8) offer({ id: 'yq-swing', label: 'Rope swing', d: 0.5, run: startSwing });
  return best;
}, { beach: true });
function startRide() {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!W || !B) return;
  if (!helmet) { I.say('Need a helmet first. They\'re in the shed.', 2200); return }
  B.ride.on = true; B.ride.s = 0; B.ride.v = 0; B.ride.last = performance.now(); B.ride.mud = {}; W.mode = 'free'; W.target = null; W.glide = null;
  I.say('Okay, go. Stay behind the guide.', 2000); SJHouse3D.req();
  A.emit('yunque', 'ride');
}
function endRide(silent) {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!B || !B.ride.on) return;
  var done = B.ride.s >= LOOP.total - 2; B.ride.on = false; B.parkATV();
  if (W && r.beach === B) SJHouse3D.walkTo(ROW[MYATV][0] + 1.6 + OU, ROW[MYATV][1] - 1.2 + OV, 200, -6);
  if (silent) return;
  if (done) { try { window.SJQuest && SJQuest.done('k_yq_atv') } catch (e) { } I.say('Done. Covered in mud.', 2200) }
  else I.say('Parked.', 1400);
}
var tmp = [0, 0, 0], ahead = [0, 0, 0];
SJHouse3D.hook(function (r, now) {
  var B = D.B; if (!B || r.beach !== B) return false; var W = r.walk; if (!W) return false;
  if (B.ride.on) {
    var dt = Math.min(0.06, (now - B.ride.last) / 1000); B.ride.last = now;
    var left = LOOP.total - B.ride.s, vmax = left < 20 ? Math.max(2, left * 0.45) : 9; B.ride.v += (vmax - B.ride.v) * Math.min(1, dt * 1.6);
    B.ride.s = Math.min(LOOP.total, B.ride.s + B.ride.v * dt);
    LOOP.at(B.ride.s, tmp); LOOP.at(B.ride.s + 7, ahead);
    var hd = Math.atan2(ahead[0] - tmp[0], ahead[1] - tmp[1]) * 180 / Math.PI;
    W.u = tmp[0] + OU; W.v = tmp[1] + OV; W.keys = {}; W.mode = 'free';
    var dy = ((hd - W.yaw) % 360 + 540) % 360 - 180; W.yaw += dy * Math.min(1, dt * 4);
    var bump = REDUCE ? 0 : Math.sin(now / 1000 * 9.5) * 1.1 + Math.sin(now / 1000 * 4.3) * 0.7;
    W.pitch = -9 + bump;
    var g = B.hY(tmp[0], tmp[1]), g2 = B.hY(ahead[0], ahead[1]);
    B.placeATV(tmp[0], tmp[1], g, W.yaw, Math.atan2(g2 - g, 7) * 0.8);
    for (var i = 0; i < PUDDLES.length; i++) if (!B.ride.mud[i] && Math.abs(B.ride.s - PUDDLES[i]) < 2) { B.ride.mud[i] = 1; H.tint('mud', true, 1300); if (i === 0) I.say('Oh that\'s a lot of mud.', 2000); }
    if (B.ride.s >= LOOP.total - 0.05) endRide(false);
    return true;
  }
  if (B.swing.on) {
    var t = (now - B.swing.t0) / 1000, SW = B.swing;
    if (!SW.rel) {
      var f = Math.min(1, t / (REDUCE ? 0.01 : 1.5)), e = f * f * (3 - 2 * f);
      SW.x = LEDGE[0] + (POOL[0] - 0.5 - LEDGE[0]) * e; SW.y = LEDGE[1] + (POOL[1] + 1.2 - LEDGE[1]) * e;
      SW.z = 1.45 + 1.7 * e - 1.9 * Math.sin(e * Math.PI);
      W.u = SW.x + OU; W.v = SW.y + OV; W.y = SW.z; W.keys = {}; W.mode = 'free';
      B.setRope(SW.x, SW.y, SW.z + 1.9);
      if (f >= 1) { SW.rel = true; B.setRope(PIVOT[0] - 0.8, PIVOT[1] + 1.2, 2.8); SW.fall = true; SW.last = now; I.say('Let go.', 1000) }
      return true;
    }
    /* the drop: eased by hand (not the walker's gravity) so it lands as a swim, not a fall */
    var dtf = Math.min(0.05, (now - SW.last) / 1000); SW.last = now; SW.z = Math.max(WATER - 1.3, SW.z - (REDUCE ? 99 : 5) * dtf); W.y = SW.z; W.air = false;
    if (SW.z <= WATER - 1.3 + 1e-3) { SW.on = false } else return true;
  }
  if (B.swing.fall && !B.swing.on) {
    B.swing.fall = false; B.swing.rel = false; H.tint('splash', true, 900); I.snd('plop');
    I.say('Holy shit that\'s cold.', 2200);
    try { window.SJQuest && SJQuest.done('k_yq_swing') } catch (e) { }
    A.emit('yunque', 'swing');
  }
  return !!B.swing.fall;
});
function startSwing() {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!W || !B) return;
  B.swing.on = true; B.swing.rel = false; B.swing.t0 = performance.now(); W.mode = 'free'; W.target = null; W.glide = null;
  var yaw = Math.atan2(POOL[0] - LEDGE[0], POOL[1] - LEDGE[1]) * 180 / Math.PI; W.yaw = yaw; W.pitch = -12;
  I.say('Okay. Go.', 1000); SJHouse3D.req();
}

/* ---------- quests ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var Q = window.SJQuest; if (!Q) return;
  function on() { return A.day() === 2 || A.seen('yunque') }
  Q.define('k_yq_atv', { t: 'Ride the ATV loop under El Yunque', reward: 'water', hint: 'Island → ATV ranch. Helmet from the shed, then the ATV in the middle of the row.', when: on });
  Q.define('k_yq_swing', { t: 'Take the rope swing at the river', reward: 'flops', hint: 'ATV ranch: follow the trail to the swimming hole, stand on the rock.', when: function () { return A.seen('yunque') } });
});
