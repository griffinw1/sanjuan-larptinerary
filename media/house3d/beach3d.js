/* Beach walk scene for the house 3D (71h-house3d.js). Loaded only when "Walk to the beach" starts.
   Data: beach3d.json (built by _dev/beach/build_beach.py). House frame: x = u (W->E), z = -v (front->back, ~north).
   Everything is merged or instanced: ~14 draw calls for the whole street + beach. Waves are a cheap shader (no canvas work
   per frame). The ground is ONE canvas texture drawn once from the vector data (roads, sidewalks, park, sand). */
(function () {
'use strict';
window.SJBeach3D = function (T, rec, D, opt) {
  opt = opt || {};
  var root = rec.root, G = new T.Group(); G.name = 'beach'; root.add(G);
  var C = D.cols, tr = D.terr, phone = !!opt.phone, dark = !!opt.dark;
  function col(h) { return new T.Color(h) }

  /* ---------- terrain height ---------- */
  function ground(u, v) {
    var x = (u - tr.u0) / tr.d, y = (v - tr.v0) / tr.d, i = Math.floor(x), j = Math.floor(y);
    if (i < 0) { i = 0; x = 0 } if (j < 0) { j = 0; y = 0 } if (i > tr.nu - 2) { i = tr.nu - 2; x = i + 1 } if (j > tr.nv - 2) { j = tr.nv - 2; y = j + 1 }
    var fx = x - i, fy = y - j, h = tr.h, n = tr.nu;
    return (h[j * n + i] * (1 - fx) * (1 - fy) + h[j * n + i + 1] * fx * (1 - fy) + h[(j + 1) * n + i] * (1 - fx) * fy + h[(j + 1) * n + i + 1] * fx * fy) / 100;
  }
  function pairs(a) { var o = []; for (var i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o }
  var shore = pairs(D.shore), sandS = pairs(D.sandS), route = pairs(D.route), cum = D.cum;
  function shoreV(u) {
    if (u <= shore[0][0]) return shore[0][1];
    for (var i = 1; i < shore.length; i++) if (u <= shore[i][0]) { var a = shore[i - 1], b = shore[i], f = (u - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * f }
    return shore[shore.length - 1][1];
  }

  /* ---------- ground texture: drawn once ---------- */
  var X = D.tex, K = phone ? 2.6 : 4, cw = Math.round((X.u1 - X.u0) * K), ch = Math.round((X.v1 - X.v0) * K);
  var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; var g = cv.getContext('2d');
  function P(u, v) { return [(u - X.u0) * K, (X.v1 - v) * K] }
  function path(pts, close) { g.beginPath(); pts.forEach(function (p, i) { var q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]) }); if (close) g.closePath() }
  C = lift(C, ['ground', 'sand', 'wetsand', 'grass', 'plaza', 'parking'], 1.12);
  g.fillStyle = C.ground; g.fillRect(0, 0, cw, ch);
  /* sea floor north of the line (seen through the water), sand band, wet sand */
  var sea = shore.concat([[shore[shore.length - 1][0] + 40, X.v1 + 5], [shore[0][0] - 40, X.v1 + 5]]);
  path(sea, true); g.fillStyle = C.shallow; g.fill();
  path(shore.concat(sandS.slice().reverse()), true); g.fillStyle = C.sand; g.fill();
  g.lineJoin = g.lineCap = 'round';
  path(shore); g.strokeStyle = C.wetsand; g.lineWidth = 4.5 * K; g.stroke();
  D.areas.forEach(function (a) { path(pairs(a[1]), true); g.fillStyle = a[2] || C[a[0]] || C.grass; g.fill() });
  /* roads: sidewalk band, curb line, asphalt, then footpaths on top */
  var car = D.roads.filter(function (r) { return r[0] === 'car' }), foot = D.roads.filter(function (r) { return r[0] !== 'car' });
  car.forEach(function (r) { if (!r[2]) return; path(pairs(r[3])); g.strokeStyle = C.sidewalk; g.lineWidth = (r[1] + 2 * r[2]) * K; g.stroke() });
  car.forEach(function (r) { path(pairs(r[3])); g.strokeStyle = C.curb; g.lineWidth = (r[1] + 0.45) * K; g.stroke() });
  car.forEach(function (r) { path(pairs(r[3])); g.strokeStyle = C.asphalt; g.lineWidth = r[1] * K; g.stroke() });
  car.forEach(function (r) { if (r[1] < 7) return; path(pairs(r[3])); g.strokeStyle = 'rgba(232,196,72,.85)'; g.lineWidth = Math.max(1, 0.14 * K); g.setLineDash([3 * K, 3.5 * K]); g.stroke(); g.setLineDash([]) });
  foot.forEach(function (r) { path(pairs(r[3])); g.strokeStyle = C.plaza; g.lineWidth = r[1] * K; g.stroke() });
  /* zebra crossings where the walk crosses a street (guess: painted crossings are common, not confirmed) */
  (D.zebra || []).forEach(function (z) {
    var a = P(z[0], z[1]), ang = Math.atan2(-(z[3]), z[2]); g.save(); g.translate(a[0], a[1]); g.rotate(ang); g.fillStyle = 'rgba(240,240,236,.92)';
    for (var k = -z[4] / 2; k < z[4] / 2; k += 1.0) g.fillRect(k * K, -1.5 * K, 0.5 * K, 3 * K); g.restore();
  });
  /* the walk, as a dotted line on the ground */
  path(route); g.strokeStyle = 'rgba(27,154,160,.75)'; g.lineWidth = 0.32 * K; g.setLineDash([0.9 * K, 1.4 * K]); g.stroke(); g.setLineDash([]);
  var tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = Math.min(8, rec.renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;

  /* ---------- terrain mesh ---------- */
  var nu = tr.nu, nv = tr.nv, pos = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2), idx = [];
  for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) {
    var k = j * nu + i, u = tr.u0 + i * tr.d, v = tr.v0 + j * tr.d;
    pos[k * 3] = u; pos[k * 3 + 1] = tr.h[k] / 100 - 0.03; pos[k * 3 + 2] = -v;
    uv[k * 2] = (u - X.u0) / (X.u1 - X.u0); uv[k * 2 + 1] = (v - X.v0) / (X.v1 - X.v0);
    if (i < nu - 1 && j < nv - 1) idx.push(k, k + 1, k + nu, k + 1, k + nu + 1, k + nu);
  }
  var tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(pos, 3)); tg.setAttribute('uv', new T.BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  var groundMat = new T.MeshLambertMaterial({ map: tex });
  var terr = new T.Mesh(tg, groundMat); terr.receiveShadow = true; terr.name = 'terrain'; G.add(terr);
  /* outer ground to the horizon (W, E, S), flat, fogged out */
  var outerMat = new T.MeshLambertMaterial({ color: C.ground });
  [[-1400, tr.u0, -1400, shore[0][1] - 25], [tr.u0 + (nu - 1) * tr.d, 1400, -1400, shore[shore.length - 1][1] - 25], [tr.u0, tr.u0 + (nu - 1) * tr.d, -1400, tr.v0]].forEach(function (r) {
    var m = new T.Mesh(new T.PlaneGeometry(r[1] - r[0], r[3] - r[2]), outerMat); m.rotation.x = -Math.PI / 2; m.position.set((r[0] + r[1]) / 2, -0.45, -(r[2] + r[3]) / 2); G.add(m) });

  /* ---------- buildings: one merged mesh, vertex colours ---------- */
  var WALL = ['#F2EEE6', '#EDE3D1', '#E9D9C3', '#DCE6E4', '#F0E2CF', '#E6E1D8', '#F3E9D8', '#E4D7E0', '#D9E4D3'];
  var bp = [], bc = [], bu = [], solids = [], FW = 3.2, FH = 3.0;   /* one window per 3.2 m x 3 m storey (generic, not surveyed) */
  function tri(a, b, c, cl, cl2, cl3, ua, ub, uc) { bp.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); [cl, cl2 || cl, cl3 || cl].forEach(function (q) { bc.push(q.r, q.g, q.b) }); bu.push.apply(bu, (ua || [0.04, 0.04]).concat(ub || [0.04, 0.04], uc || [0.04, 0.04])) }
  D.blds.forEach(function (b, bi) {
    var ring = pairs(b[2]), h = b[0], base = 1e9;
    ring.forEach(function (p) { base = Math.min(base, ground(p[0], p[1])) }); base -= 0.25;
    var top = base + h + 0.25, roof = col(b[1]), wall = col(WALL[(bi * 7 + ring.length) % WALL.length]);
    var low = wall.clone().multiplyScalar(0.8), hi = wall.clone();
    for (var i = 0; i < ring.length; i++) {
      var a = ring[i], c = ring[(i + 1) % ring.length];
      var A0 = [a[0], base, -a[1]], A1 = [a[0], top, -a[1]], B0 = [c[0], base, -c[1]], B1 = [c[0], top, -c[1]];
      var L = Math.hypot(c[0] - a[0], c[1] - a[1]), su = Math.max(1, Math.round(L / FW)), sv = (top - base) / FH;
      tri(A0, B0, B1, low, low, hi, [0, 0], [su, 0], [su, sv]); tri(A0, B1, A1, low, hi, hi, [0, 0], [su, sv], [0, sv]);
    }
    var cont = ring.map(function (p) { return new T.Vector2(p[0], p[1]) }), tris = T.ShapeUtils.triangulateShape(cont, []);
    var rf = roof.clone();
    tris.forEach(function (t3) { var a = ring[t3[0]], b2 = ring[t3[1]], c = ring[t3[2]]; tri([a[0], top, -a[1]], [b2[0], top, -b2[1]], [c[0], top, -c[1]], rf) });
    /* parapet lip so flat roofs read as roofs */
    var us = ring.map(function (p) { return p[0] }), vs = ring.map(function (p) { return p[1] });
    solids.push({ r: ring, b: [Math.min.apply(0, us), Math.max.apply(0, us), Math.min.apply(0, vs), Math.max.apply(0, vs)] });
  });
  var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(bu, 2)); bg.computeVertexNormals();
  var wc = document.createElement('canvas'); wc.width = wc.height = 64; var wx = wc.getContext('2d');
  wx.fillStyle = '#fff'; wx.fillRect(0, 0, 64, 64); wx.fillStyle = '#5E6A72'; wx.fillRect(18, 10, 28, 26); wx.fillStyle = '#E8E8E8'; wx.fillRect(18, 35, 28, 3);   /* window + sill; bottom-left corner stays plain for roofs */
  var winT = new T.CanvasTexture(wc); winT.wrapS = winT.wrapT = T.RepeatWrapping; winT.colorSpace = T.SRGBColorSpace; winT.anisotropy = 4;
  var bldMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: winT });
  var blds = new T.Mesh(bg, bldMat); blds.name = 'buildings'; G.add(blds);

  /* ---------- trees (instanced): broadleaf + palms ---------- */
  /* keep street trees out of the colmado (TW builds it on the empty lot at u -61..-53, v -11..-3) */
  D.trees = D.trees.filter(function (t) { var m = t[3] ? 0.8 : 2.2; return !(t[0] > -61 - m && t[0] < -53 + m && t[1] > -11 - m && t[1] < -3 + m) });
  var dummy = new T.Object3D(), tb = D.trees.filter(function (t) { return !t[3] }), tp = D.trees.filter(function (t) { return t[3] });
  var trunkMat = new T.MeshLambertMaterial({ color: '#6B5A48' }), leafMat = new T.MeshLambertMaterial({ color: '#ffffff' }), frondMat = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide });
  function inst(geo, mat, n) { var m = new T.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; G.add(m); return m }
  var trunkG = new T.CylinderGeometry(0.16, 0.24, 1, 5); trunkG.translate(0, 0.5, 0);
  var crownG = new T.IcosahedronGeometry(1, 1);
  var tTr = inst(trunkG, trunkMat, tb.length + tp.length), tCr = inst(crownG, leafMat, tb.length), lc = new T.Color(), rnd = mulberry(11);
  tb.forEach(function (t, i) {
    var y = ground(t[0], t[1]), h = t[2], r = Math.max(1.6, Math.min(5.2, h * 0.36));
    dummy.position.set(t[0], y, -t[1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h * 0.55, 1); dummy.updateMatrix(); tTr.setMatrixAt(i, dummy.matrix);
    dummy.position.set(t[0], y + h - r * 0.8, -t[1]); dummy.rotation.set(0, rnd() * 6.28, 0); dummy.scale.set(r, r * 0.8, r * (0.85 + rnd() * 0.3)); dummy.updateMatrix(); tCr.setMatrixAt(i, dummy.matrix);
    lc.setHSL(0.24 + rnd() * 0.06, 0.38 + rnd() * 0.15, 0.27 + rnd() * 0.08); tCr.setColorAt(i, lc);
  });
  /* palm crown: 8 arched fronds, merged */
  var fp = [], fi = [];
  for (var f = 0; f < 8; f++) {
    var ang = f / 8 * Math.PI * 2 + (f % 2) * 0.2, droop = f % 2 ? 0.55 : 0.35, o = fp.length / 3;
    var segs = [[0, 0], [0.9, 0.28], [1.8, 0.2], [2.6, -0.35 - droop], [3.1, -1.0 - droop]];
    segs.forEach(function (s, si) { var w = si === 0 || si === 4 ? 0.05 : 0.42 - si * 0.06; for (var sd = -1; sd <= 1; sd += 2) { var x = s[0], y = s[1], z = sd * w; fp.push(Math.cos(ang) * x - Math.sin(ang) * z, y, Math.sin(ang) * x + Math.cos(ang) * z) } });
    for (var q = 0; q < 4; q++) fi.push(o + q * 2, o + q * 2 + 1, o + q * 2 + 2, o + q * 2 + 1, o + q * 2 + 3, o + q * 2 + 2);
  }
  var frG = new T.BufferGeometry(); frG.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); frG.setIndex(fi); frG.computeVertexNormals();
  var pCr = inst(frG, frondMat, tp.length);
  tp.forEach(function (t, i) {
    var y = ground(t[0], t[1]), h = t[2], lean = (rnd() - 0.5) * 0.18;
    dummy.position.set(t[0], y, -t[1]); dummy.rotation.set(lean, 0, (rnd() - 0.5) * 0.18); dummy.scale.set(0.62, h, 0.62); dummy.updateMatrix(); tTr.setMatrixAt(tb.length + i, dummy.matrix);
    dummy.position.set(t[0] + Math.sin(dummy.rotation.z) * -h * 0.5, y + h, -t[1] + Math.sin(lean) * h * 0.5); dummy.rotation.set(0, rnd() * 6.28, 0); dummy.scale.setScalar(0.85 + h / 22); dummy.updateMatrix(); pCr.setMatrixAt(i, dummy.matrix);
    lc.setHSL(0.22 + rnd() * 0.05, 0.42, 0.3 + rnd() * 0.08); pCr.setColorAt(i, lc);
  });
  [tTr, tCr, pCr].forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true });

  /* ---------- parked cars (illustrative, not real cars) ---------- */
  var cg = new T.BoxGeometry(1.8, 0.62, 4.4); cg.translate(0, 0.66, 0);
  var cab = new T.BoxGeometry(1.62, 0.52, 2.2); cab.translate(0, 1.23, -0.2);
  var roofB = new T.BoxGeometry(1.5, 0.06, 1.9); roofB.translate(0, 1.52, -0.25);
  var wh = new T.BoxGeometry(1.86, 0.5, 3.9); wh.translate(0, 0.27, 0);
  var carG = mergeBoxes(T, [[cg, 1], [cab, 0.22], [roofB, 1], [wh, 0.08]]);
  var carMat = new T.MeshLambertMaterial({ vertexColors: true }), cars = inst(carG, carMat, D.cars.length);
  D.cars.forEach(function (c, i) {
    dummy.position.set(c[0], ground(c[0], c[1]), -c[1]); dummy.rotation.set(0, -c[2] * Math.PI / 180, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); cars.setMatrixAt(i, dummy.matrix);
    cars.setColorAt(i, col(D.carcols[c[3]]));
  });
  cars.instanceMatrix.needsUpdate = true; if (cars.instanceColor) cars.instanceColor.needsUpdate = true;

  /* ---------- street lights: the OSM one + a guessed row along the walk (every ~32 m, curb side) ---------- */
  var lamps = D.lamps.slice(), acc = 0;
  for (var li = 2; li < route.length - 3; li++) {
    var a = route[li], b = route[li + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (var s = (32 - acc) % 32; s < L; s += 32) { var fx = s / L, du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L; lamps.push([a[0] + du * s - dv * 1.3, a[1] + dv * s + du * 1.3, Math.atan2(du, dv)]) }
    acc = (acc + L) % 32;
  }
  var poleG = new T.CylinderGeometry(0.07, 0.1, 7.5, 5); poleG.translate(0, 3.75, 0);
  var headG = new T.BoxGeometry(0.35, 0.16, 1.1); headG.translate(0, 7.45, 0.45);
  var poleMat = new T.MeshLambertMaterial({ color: '#6E7175' }), headMat = new T.MeshLambertMaterial({ color: '#D9D6CF', emissive: 0x000000 });
  var poles = inst(poleG, poleMat, lamps.length), heads = inst(headG, headMat, lamps.length);
  lamps.forEach(function (p, i) {
    dummy.position.set(p[0], ground(p[0], p[1]), -p[1]); dummy.rotation.set(0, p[2] != null ? -p[2] + Math.PI / 2 : 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix); heads.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;

  /* ---------- tennis court fences (3 m chain-link, height is a guess) ---------- */
  var fl = [], fm = [];
  D.areas.forEach(function (a) {
    if (a[0] !== 'court') return; var r = pairs(a[1]);
    for (var i = 0; i < r.length; i++) {
      var p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3));
      for (var k = 0; k <= n; k++) { var x = p[0] + (q[0] - p[0]) * k / n, z = p[1] + (q[1] - p[1]) * k / n, y = ground(x, z); fl.push(x, y, -z, x, y + 3, -z) }
      var y0 = ground(p[0], p[1]), y1 = ground(q[0], q[1]); fl.push(p[0], y0 + 3, -p[1], q[0], y1 + 3, -q[1], p[0], y0 + 1.5, -p[1], q[0], y1 + 1.5, -q[1]);
      fm.push(p[0], y0, -p[1], q[0], y1, -q[1], q[0], y1 + 3, -q[1], p[0], y0, -p[1], q[0], y1 + 3, -q[1], p[0], y0 + 3, -p[1]);
    }
  });
  if (fl.length) {
    var flg = new T.BufferGeometry(); flg.setAttribute('position', new T.Float32BufferAttribute(fl, 3)); G.add(new T.LineSegments(flg, new T.LineBasicMaterial({ color: '#39443E' })));
    var fmg = new T.BufferGeometry(); fmg.setAttribute('position', new T.Float32BufferAttribute(fm, 3)); G.add(new T.Mesh(fmg, new T.MeshBasicMaterial({ color: '#39443E', transparent: true, opacity: 0.1, side: T.DoubleSide, depthWrite: false })));
  }

  /* ---------- street name signs (canvas drawn once) ---------- */
  function sign(text, u, v, yaw, hy) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 48; var x = c.getContext('2d');
    x.fillStyle = '#1F6B45'; x.fillRect(0, 0, 256, 48); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(4, 4, 248, 40);
    x.fillStyle = '#fff'; x.font = '700 24px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 25);
    var st = new T.CanvasTexture(c); st.colorSpace = T.SRGBColorSpace;
    var y = ground(u, v), m = new T.Mesh(new T.PlaneGeometry(1.2, 0.225), new T.MeshBasicMaterial({ map: st, side: T.DoubleSide }));
    m.position.set(u, y + (hy || 2.75), -v); m.rotation.y = yaw; G.add(m);
    var p = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.9, 5), poleMat); p.position.set(u, y + 1.45, -v); G.add(p);
  }
  (D.signs || []).forEach(function (s) { sign(s[0], s[1], s[2], s[3], s[4]) });

  /* ---------- you-are-here pin, shown in the overview ---------- */
  var pin = new T.Group(), pinM = new T.MeshBasicMaterial({ color: '#E8705A', fog: false });
  var cone = new T.Mesh(new T.ConeGeometry(6, 18, 12), pinM); cone.rotation.x = Math.PI; cone.position.y = 11; pin.add(cone);
  var ball = new T.Mesh(new T.SphereGeometry(6.5, 14, 10), pinM); ball.position.y = 22; pin.add(ball);
  /* the route as a wide ribbon, readable from above */
  var rp = [], ri = [];
  route.forEach(function (p, i) { var a = route[Math.max(0, i - 1)], b = route[Math.min(route.length - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv) || 1, nx = dv / L * 1.6, nz = -du / L * 1.6, y = ground(p[0], p[1]) + 0.5;
    rp.push(p[0] + nx, y, -(p[1] + nz), p[0] - nx, y, -(p[1] - nz)); if (i) { var o = (i - 1) * 2; ri.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) } });
  var rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg.setIndex(ri);
  var ribbon = new T.Mesh(rg, new T.MeshBasicMaterial({ color: '#1B9AA0', side: T.DoubleSide, fog: false })); pin.userData.ribbon = ribbon; ribbon.visible = false; G.add(ribbon);
  pin.visible = false; G.add(pin);

  /* ---------- the house from a distance: a plain proxy box, shown when the detailed model is hidden ---------- */
  var M = opt.M, proxy = new T.Group();
  if (M) {
    var pm = new T.MeshLambertMaterial({ color: '#D99A45' }), B = M.body, St = M.stone;
    [[B.u0, B.u1, B.v0, B.v1], [St.u0, St.u1, St.v0, St.v1]].forEach(function (r) { var m = new T.Mesh(new T.BoxGeometry(r[1] - r[0], M.h, r[3] - r[2]), pm); m.position.set((r[0] + r[1]) / 2, M.h / 2, -(r[2] + r[3]) / 2); proxy.add(m) });
    proxy.visible = false; G.add(proxy);
  }

  /* ---------- water: one mesh, cheap shader ---------- */
  var wu0 = -1400, wu1 = 1400, cols = phone ? 120 : 180, rows = [];
  for (var r0 = -6; r0 < 40; r0 += 1.5) rows.push(r0);
  for (var r1 = 40; r1 < 1500; r1 *= 1.35) rows.push(r1);
  var wp = [], wsd = [], wi = [];
  for (var jj = 0; jj < rows.length; jj++) for (var ii = 0; ii <= cols; ii++) {
    var f2 = ii / cols, uu = wu0 + (wu1 - wu0) * (f2 < 0.5 ? 0.5 - Math.pow(1 - 2 * f2, 2.2) / 2 : 0.5 + Math.pow(2 * f2 - 1, 2.2) / 2);  /* denser in the middle */
    var vv = shoreV(Math.max(shore[0][0], Math.min(shore[shore.length - 1][0], uu))) + rows[jj];
    wp.push(uu, D.sea, -vv); wsd.push(rows[jj]);
    if (ii < cols && jj < rows.length - 1) { var a0 = jj * (cols + 1) + ii; wi.push(a0, a0 + 1, a0 + cols + 1, a0 + 1, a0 + cols + 2, a0 + cols + 1) }
  }
  var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('sd', new T.Float32BufferAttribute(wsd, 1)); wg.setIndex(wi);
  var U = T.UniformsUtils.merge([T.UniformsLib.fog, {
    uT: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 0.95, 0.85) },
    uDeep: { value: col(C.sea) }, uShal: { value: col(C.shallow).lerp(col('#7FD8CF'), 0.5) }, uSky: { value: col('#D6EAF0') }, uNight: { value: 0 }
  }]);
  var waterMat = new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: true,
    vertexShader: [
      'attribute float sd; uniform float uT; varying float vSd; varying vec3 vW;',
      '#include <fog_pars_vertex>',
      'void main(){ vec3 p = position; vSd = sd;',
      '  float near = 1.0 - smoothstep(0.0, 30.0, sd);',
      '  p.y += 0.05 * sin(p.x * 0.11 + uT * 0.9) * (1.0 - near * 0.5);',
      /* swash: water rides up the slope and back every ~9 s */
      '  p.y += near * (0.07 + 0.07 * sin(uT * 0.7 + p.x * 0.015)) ;',
      '  vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz;',
      '  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;',
      '  #include <fog_vertex>',
      '}'].join('\n'),
    fragmentShader: [
      'uniform float uT; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uDeep; uniform vec3 uShal; uniform vec3 uSky; uniform float uNight;',
      'varying float vSd; varying vec3 vW;',
      '#include <fog_pars_fragment>',
      'void main(){',
      '  float sd = vSd;',
      '  vec2 q = vW.xz;',
      '  float a = sin(q.x * 0.35 + q.y * 0.21 + uT * 1.3) + sin(q.x * -0.23 + q.y * 0.41 + uT * 1.1) * 0.7 + sin(q.x * 0.9 - q.y * 0.6 + uT * 2.1) * 0.25;',
      '  vec3 n = normalize(vec3(cos(q.x * 0.35 + q.y * 0.21 + uT * 1.3) * 0.08 + cos(q.x * 0.9 - q.y * 0.6 + uT * 2.1) * 0.05, 1.0, cos(q.x * -0.23 + q.y * 0.41 + uT * 1.1) * 0.07));',
      '  vec3 V = normalize(cameraPosition - vW);',
      '  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);',
      '  vec3 c = mix(uShal, uDeep, smoothstep(2.0, 70.0, sd));',
      '  c = mix(c, uSky, fres * 0.55);',
      '  vec3 R = reflect(-normalize(uSun), n); float sp = pow(max(dot(R, V), 0.0), 90.0);',
      '  c += uSunCol * sp * 1.4;',
      /* foam: lines rolling in toward the beach, plus the swash edge */
      '  float roll = fract(sd * 0.075 + uT * 0.055 + sin(vW.x * 0.03) * 0.12);',
      '  float foam = smoothstep(0.88, 0.97, roll) * (1.0 - smoothstep(3.0, 30.0, sd)) * (0.55 + 0.25 * a);',
      '  foam += 1.0 - smoothstep(0.0, 2.2 + sin(uT * 0.7 + vW.x * 0.015) * 0.8, sd + 0.6);',
      '  c = mix(c, vec3(0.97, 0.98, 0.97) * (1.0 - uNight * 0.6), clamp(foam, 0.0, 1.0) * 0.85);',
      '  float al = mix(0.45, 0.93, smoothstep(-1.0, 14.0, sd)); al = max(al, clamp(foam, 0.0, 1.0) * 0.9);',
      '  gl_FragColor = vec4(c, al);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '  #include <fog_fragment>',
      '}'].join('\n')
  });
  var water = new T.Mesh(wg, waterMat); water.renderOrder = 2; water.frustumCulled = false; G.add(water);

  /* ---------- sky: gradient dome, matches the fog at the horizon ---------- */
  var skyG = new T.SphereGeometry(1100, 24, 12), skyC = [], skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false });
  var sky = new T.Mesh(skyG, skyMat); sky.renderOrder = -1; sky.frustumCulled = false; G.add(sky);
  function paintSky(n) {
    var zen = col(n ? '#061624' : '#5FA8D8'), hor = col(n ? '#1C3A4E' : '#D6EAF0'), glow = col('#5A4A52'), p = skyG.attributes.position, cc = [];
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i) / 1100, k = Math.pow(Math.max(0, y), 0.55), c = hor.clone().lerp(zen, k);
      /* night: the city glow low on the western horizon (Condado / Old San Juan are west along the coast) */
      if (n) { var w = Math.max(0, -p.getX(i) / 1100); c.lerp(glow, Math.pow(w, 1.5) * Math.pow(1 - Math.min(1, Math.max(0, y) * 4), 2) * 0.85) }
      cc.push(c.r, c.g, c.b);
    }
    skyG.setAttribute('color', new T.Float32BufferAttribute(cc, 3));
    stars.visible = !!n;
  }
  /* night stars: drawn once, a fixed point cloud on the dome (new moon Mar 8, so no moon that week) */
  var stars = (function () {
    var sp = [], sc = [], rnd = 7;
    function r() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647 }
    for (var i = 0; i < (phone ? 420 : 700); i++) {
      var a = r() * Math.PI * 2, alt = (r() < 0.7 ? 5 + r() * 30 : 35 + r() * 55) * Math.PI / 180, y = Math.sin(alt), h = Math.sqrt(1 - y * y), R = 1050;   /* most stars low, where the walk camera actually looks */
      sp.push(Math.cos(a) * h * R, y * R, Math.sin(a) * h * R);
      var b = 0.45 + r() * 0.55; sc.push(b, b, b * (0.92 + r() * 0.12));
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); g.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
    var m = new T.PointsMaterial({ size: phone ? 1.6 : 1.9, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, opacity: 0.9 });
    var pts = new T.Points(g, m); pts.renderOrder = -1; pts.frustumCulled = false; pts.visible = false; G.add(pts); return pts;
  })();

  /* ---------- solids for the free walk ---------- */
  var cell = 12, hash = {};
  solids.forEach(function (s, si) { for (var a = Math.floor(s.b[0] / cell); a <= Math.floor(s.b[1] / cell); a++) for (var b = Math.floor(s.b[2] / cell); b <= Math.floor(s.b[3] / cell); b++) (hash[a + ':' + b] = hash[a + ':' + b] || []).push(si) });
  function pip(x, y, ring) { var ins = false; for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) { var a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0]) ins = !ins } return ins }
  function segD(x, y, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) }
  function blocked(u, v, r) {
    var lst = hash[Math.floor(u / cell) + ':' + Math.floor(v / cell)]; if (!lst) return false;
    for (var i = 0; i < lst.length; i++) {
      var s = solids[lst[i]]; if (u < s.b[0] - r || u > s.b[1] + r || v < s.b[2] - r || v > s.b[3] + r) continue;
      if (pip(u, v, s.r)) return true;
      for (var k = 0; k < s.r.length; k++) if (segD(u, v, s.r[k], s.r[(k + 1) % s.r.length]) < r) return true;
    }
    return false;
  }
  function ok(u, v, r) {
    if (u < tr.u0 + 2 || u > tr.u0 + (nu - 1) * tr.d - 2 || v < tr.v0 + 2 || v > tr.v0 + (nv - 1) * tr.d - 2) return false;
    if (ground(u, v) < D.sea - 0.5) return false;      /* knee deep: far enough */
    var rr = r || 0.25, X = TW.solids; for (var i = 0; i < X.length; i++) { var b = X[i]; if (u > b[0] - rr && u < b[1] + rr && v > b[2] - rr && v < b[3] + rr) return false }
    return !blocked(u, v, rr);
  }

  /* ---------- route helpers ---------- */
  function at(s) {
    s = Math.max(0, Math.min(cum[cum.length - 1], s));
    for (var i = 1; i < route.length; i++) if (s <= cum[i] || i === route.length - 1) {
      var a = route[i - 1], b = route[i], L = cum[i] - cum[i - 1] || 1, f = Math.max(0, Math.min(1, (s - cum[i - 1]) / L));
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI];
    }
  }
  function project(u, v) {
    var best = 1e9, bs = 0;
    for (var i = 1; i < route.length; i++) {
      var a = route[i - 1], b = route[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / L));
      var d = Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t); if (d < best) { best = d; bs = cum[i - 1] + t * (cum[i] - cum[i - 1]) }
    }
    return { s: bs, d: best };
  }
  function area(u, v) {
    var sv = shoreV(u), gr = ground(u, v);
    if (v > sv - 0.5) return gr < D.sea - 0.15 ? 'In the water' : 'Water\'s edge';
    var sS = sandS.length ? sandS[0][1] : sv - 30;
    for (var i = 1; i < sandS.length; i++) if (u <= sandS[i][0]) { var a = sandS[i - 1], b = sandS[i]; sS = a[1] + (b[1] - a[1]) * (u - a[0]) / ((b[0] - a[0]) || 1); break }
    if (v > sS) return 'On the sand';
    var CM = TW.colmado; if (u > CM.u0 && u < CM.u1 && v > CM.v0 && v < CM.v1) return 'Inside the colmado';
    if (u > CM.u0 - 3 && u < CM.u1 + 1 && v > CM.v0 - 3 && v < CM.v1 + 1) return 'The colmado · corner of Las Américas';
    var p = project(u, v);
    if (p.d > 25) return 'Ocean Park';
    var best = null; D.stops.forEach(function (s) { if (s.s <= p.s + 8) best = s });
    return best ? best.t : 'Calle Loíza';
  }

  function setNight(n) {
    U.uNight.value = n ? 1 : 0; U.uSky.value.set(n ? '#3A5A70' : '#D6EAF0');   /* night: the sky's glow on the water reads as a lighter band */
    U.uDeep.value.set(n ? '#0A2A36' : C.sea); U.uShal.value.copy(col(n ? '#0E3A44' : C.shallow).lerp(col(n ? '#0E3A44' : '#7FD8CF'), 0.5));
    headMat.emissive.set(n ? 0xffd38a : 0x000000); paintSky(n);
    groundMat.color.set(n ? '#7D8794' : '#ffffff'); outerMat.color.set(n ? '#2a333a' : C.ground);
    if (typeof TW !== 'undefined' && TW.night) TW.night(n);
    bldMat.color.set(n ? '#6C7684' : '#ffffff'); leafMat.color.set(n ? '#7f8c95' : '#ffffff'); frondMat.color.set(n ? '#7f8c95' : '#ffffff');
  }
  /* ---------- r3-world: the town on the walk (Dec 8). ILLUSTRATIVE: generic shop names, no real businesses.
     A colmado you can walk into on the NE corner of Calle Loíza + Av. Las Américas (an empty lot in OSM), shop fronts on the
     buildings across Calle Loíza, a domino table, street cats, a few people, cars driving Calle Loíza + Las Américas, a
     piragua cart at the beach access, palms that sway (vertex shader, no per-frame CPU). Interactions: 97h-world-town.js. ---------- */
  var TW = (function () {
    var out = { solids: [], cats: [], movers: [], spots: {} }, R2 = mulberry(77);
    var tp = [], tn = [], tc = [], tcol = new T.Color();
    function box(cx, cz, w, d, y0, h, c, ry) {   /* centre (u, v), size along u / v, bottom y, height; merged, vertex-coloured */
      var g = new T.BoxGeometry(w, h, d).toNonIndexed(); if (ry) g.rotateY(ry); g.translate(cx, y0 + h / 2, -cz);
      var p = g.attributes.position.array, n = g.attributes.normal.array; tcol.set(c);
      for (var i = 0; i < p.length; i++) { tp.push(p[i]); tn.push(n[i]) }
      for (var k = 0; k < p.length / 3; k++) { var s = n[k * 3 + 1] > 0.5 ? 1 : n[k * 3 + 1] < -0.5 ? 0.62 : 0.86; tc.push(tcol.r * s, tcol.g * s, tcol.b * s) }
      g.dispose();
    }
    function sol(u0, u1, v0, v1) { out.solids.push([Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)]) }
    function canvasTex(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }
    function plane(t, w, h, u, y, v, ry, basic) { var m = new T.Mesh(new T.PlaneGeometry(w, h), basic ? new T.MeshBasicMaterial({ map: t, toneMapped: false }) : new T.MeshLambertMaterial({ map: t })); m.position.set(u, y, -v); m.rotation.y = ry || 0; G.add(m); return m }
    var SANS = '"Outfit", system-ui, sans-serif';

    /* --- the colmado: 8 x 8 m, door on the west side (the walk), open inside --- */
    var C = { u0: -61, u1: -53, v0: -11, v1: -3, h: 3.3 }, cy = ground(-57, -7) + 0.02, wt = 0.2, dv0 = -8.2, dv1 = -6.4;
    out.colmado = C; out.cy = cy;
    var wall = '#F0D98C', trim = '#2E7D4F';
    box(-57, -7, 8, 8, cy - 0.3, 0.32, '#CFC6B4');                                   /* slab */
    box(-57, -7, 8.3, 8.3, cy + C.h, 0.22, '#E9E4D8');                                /* roof */
    box(-57, C.v0 + wt / 2, 8, wt, cy, C.h, wall); sol(C.u0, C.u1, C.v0, C.v0 + wt);   /* south */
    box(-57, C.v1 - wt / 2, 8, wt, cy, C.h, wall); sol(C.u0, C.u1, C.v1 - wt, C.v1);   /* north */
    box(C.u1 - wt / 2, -7, wt, 8, cy, C.h, wall); sol(C.u1 - wt, C.u1, C.v0, C.v1);    /* east */
    box(C.u0 + wt / 2, (C.v0 + dv0) / 2, wt, dv0 - C.v0, cy, C.h, wall); sol(C.u0, C.u0 + wt, C.v0, dv0);   /* west, either side of the door */
    box(C.u0 + wt / 2, (dv1 + C.v1) / 2, wt, C.v1 - dv1, cy, C.h, wall); sol(C.u0, C.u0 + wt, dv1, C.v1);
    box(C.u0 + wt / 2, (dv0 + dv1) / 2, wt, dv1 - dv0, cy + 2.35, C.h - 2.35, wall);  /* over the door */
    box(C.u0 - 0.06, (dv0 + dv1) / 2, 0.14, dv1 - dv0 + 0.2, cy + 2.35, 0.32, '#9AA0A6');   /* rolled-up gate */
    box(-57, C.v0 - 0.06, 8.1, 0.1, cy, 0.5, trim); box(C.u0 - 0.06, -7, 0.1, 8.1, cy, 0.5, trim);   /* green skirting */
    /* sign + painted side text */
    var sg = canvasTex(512, 96, function (x, w, h) { x.fillStyle = '#2E7D4F'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFF6D8'; x.font = '800 54px ' + SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COLMADO', w / 2, h / 2 + 3) });
    plane(sg, 4.2, 0.8, C.u0 - 0.04, cy + 2.85, (dv0 + dv1) / 2 + 0.4, -Math.PI / 2);
    var sd = canvasTex(512, 128, function (x, w, h) { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.fillStyle = '#B3242F'; x.font = '800 46px ' + SANS; x.textAlign = 'center'; x.fillText('CERVEZA FRÍA', w / 2, 52); x.fillStyle = '#1F3F8C'; x.font = '700 34px ' + SANS; x.fillText('HIELO · CAFÉ · LOTERÍA', w / 2, 102) });
    var sdm = plane(sd, 5.2, 1.3, -57, cy + 1.9, C.v0 - 0.03, 0); sdm.material.transparent = true;
    /* inside: tile floor, shelves (N + E walls), glass cooler (NW), counter (SE), chest freezer, a strip light */
    var ft = canvasTex(128, 128, function (x) { x.fillStyle = '#D8D2C6'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#B9B2A4'; for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32) });
    ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(4, 4);
    var fl = new T.Mesh(new T.PlaneGeometry(7.6, 7.6), new T.MeshLambertMaterial({ map: ft })); fl.rotation.x = -Math.PI / 2; fl.position.set(-57, cy + 0.025, 7); G.add(fl);
    var shelfCol = '#8A7560';
    box(-56.2, C.v1 - 0.45, 5.4, 0.5, cy, 2.1, shelfCol); sol(-58.9, -53.5, C.v1 - 0.95, C.v1);
    box(C.u1 - 0.45, -7.6, 0.5, 5.2, cy, 2.1, shelfCol); sol(C.u1 - 0.95, C.u1, -10.2, -5);
    var prod = [], pcols = ['#C8202A', '#F2C14E', '#2F6F9E', '#3D7A3A', '#E8705A', '#F4F1EA', '#8C5BB0', '#E39B2D', '#1D4E9E'];
    for (var lv = 0; lv < 4; lv++) {
      for (var i = 0; i < 20; i++) prod.push([-58.7 + i * 0.26, C.v1 - 0.45, cy + 0.25 + lv * 0.5, pcols[(i * 3 + lv) % pcols.length], 0]);
      for (var j = 0; j < 18; j++) prod.push([C.u1 - 0.45, -10.0 + j * 0.27, cy + 0.25 + lv * 0.5, pcols[(j * 5 + lv) % pcols.length], 1]);
      box(-56.2, C.v1 - 0.8, 5.4, 0.22, cy + 0.22 + lv * 0.5, 0.03, '#8A7966'); box(C.u1 - 0.8, -7.6, 0.22, 5.2, cy + 0.22 + lv * 0.5, 0.03, '#8A7966');   /* ledges the goods stand on */
    }
    var pg = new T.BoxGeometry(0.2, 0.28, 0.16), pim = inst(pg, new T.MeshLambertMaterial({ color: '#ffffff' }), prod.length);
    prod.forEach(function (p, i) { var sc = 0.75 + R2() * 0.5; dummy.position.set(p[0] - (p[4] ? 0.36 : 0), p[2] + 0.141 * sc + 0.006, -p[1] + (p[4] ? 0 : 0.36)); dummy.rotation.set(0, p[4] ? Math.PI / 2 : 0, 0); dummy.scale.set(1, sc, 1);   /* in front of the shelf face, standing on the ledge */ dummy.updateMatrix(); pim.setMatrixAt(i, dummy.matrix); pim.setColorAt(i, col(p[3])) });
    pim.instanceMatrix.needsUpdate = true; pim.instanceColor.needsUpdate = true;
    /* glass-door cooler on the north wall, west end: steel frame, lit, rows of blue-and-white cans */
    var K0 = { u: -59.8, v: C.v1 - 0.5 };
    box(K0.u, K0.v, 1.7, 0.75, cy, 2.05, '#C9CDD2'); sol(K0.u - 0.9, K0.u + 0.9, K0.v - 0.45, C.v1);
    var ct = canvasTex(256, 320, function (x, w, h) {
      x.fillStyle = '#EAF4F7'; x.fillRect(0, 0, w, h); x.fillStyle = '#B9C3C8'; for (var s = 1; s < 5; s++) x.fillRect(0, s * h / 5 - 3, w, 4);
      for (var r = 0; r < 5; r++) for (var q = 0; q < 9; q++) { var bl = r < 3 ? (q % 4 === 3 ? '#B3242F' : '#1D4E9E') : (q % 3 ? '#E3C56C' : '#F4F4F2'); x.fillStyle = '#F3F4F6'; x.fillRect(8 + q * 27, r * h / 5 + 14, 20, 44); x.fillStyle = bl; x.fillRect(8 + q * 27, r * h / 5 + 26, 20, 16) }
      x.strokeStyle = '#8D959B'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
    });
    out.coolerFace = plane(ct, 1.6, 1.9, K0.u, cy + 1.02, K0.v - 0.39, 0, true); out.spots.cooler = [K0.u, K0.v - 0.4];
    /* counter with a register, a lottery stand-in (plain), a jar of mints */
    box(-54.6, -9.6, 1.5, 0.7, cy, 1.0, '#7A5A3A'); box(-54.6, -9.6, 1.62, 0.8, cy + 1.0, 0.05, '#E9E4D8'); sol(-55.4, -53.8, -10.05, -9.15);
    box(-54.3, -9.6, 0.36, 0.3, cy + 1.05, 0.2, '#2A2D31'); box(-54.9, -9.65, 0.14, 0.14, cy + 1.05, 0.18, '#F2C14E');
    out.spots.counter = [-54.6, -9.6];
    box(-58.6, -10.3, 1.3, 0.7, cy, 0.85, '#F4F4F2'); sol(-59.3, -57.9, -10.8, -9.9);   /* chest freezer: HIELO */
    var ht = canvasTex(256, 64, function (x, w, h) { x.fillStyle = '#F4F4F2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1F6FB0'; x.font = '800 40px ' + SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('HIELO', w / 2, h / 2 + 2) });
    plane(ht, 1.0, 0.25, -58.6, cy + 0.6, -9.94, Math.PI, false);
    var lightM = new T.MeshBasicMaterial({ color: '#F6F7F2', toneMapped: false }), strip = new T.Mesh(new T.BoxGeometry(2.4, 0.05, 0.14), lightM); strip.position.set(-57, cy + C.h - 0.08, 7); G.add(strip);
    var strip2 = strip.clone(); strip2.position.z = 5.6; G.add(strip2);
    /* outside: a domino table with 4 plastic chairs on the Loíza side, a bench */
    var DT = [-57.5, -12.6]; out.spots.domino = DT;
    box(DT[0], DT[1], 0.9, 0.9, cy, 0.74, '#E9E7E2'); sol(DT[0] - 0.5, DT[0] + 0.5, DT[1] - 0.5, DT[1] + 0.5);
    [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]].forEach(function (o) { box(DT[0] + o[0], DT[1] + o[1], 0.44, 0.44, cy, 0.45, '#ECEAE4'); box(DT[0] + o[0] * 1.3, DT[1] + o[1] * 1.3, o[0] ? 0.05 : 0.44, o[0] ? 0.44 : 0.05, cy + 0.45, 0.42, '#ECEAE4') });
    for (var dmi = 0; dmi < 14; dmi++) box(DT[0] - 0.3 + (dmi % 7) * 0.09, DT[1] - 0.15 + Math.floor(dmi / 7) * 0.3, 0.045, 0.09, cy + 0.74, 0.02, '#F7F4EC', (dmi % 3) * 0.3);

    /* --- shop fronts on the big building across Calle Loíza (north face) and the corner across Las Américas --- */
    var SHOPS = [['FARMACIA', '#2E8B57', '#FFFFFF'], ['PANADERÍA', '#C27C2C', '#FFF6E6'], ['LAVANDERÍA', '#2F6F9E', '#FFFFFF'], ['CAFÉ', '#5B3A29', '#F4E3C9'], ['BARBERÍA', '#B3242F', '#FFFFFF'], ['FERRETERÍA', '#E0A030', '#2A2015']];
    out.shops = [];
    function faceV(u, v) {   /* snap onto the OSM outline: the north-most wall crossing x = u within 6 m of the guess */
      var best = null; D.blds.forEach(function (bd) { var r = pairs(bd[2]); for (var i = 0; i < r.length; i++) { var p = r[i], q = r[(i + 1) % r.length]; if ((p[0] - u) * (q[0] - u) > 0 || p[0] === q[0]) continue; var y = p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0]); if (y < v + 4 && y > v - 20 && (best === null || y > best)) best = y } });
      return best === null ? v : best + 0.04;
    }
    function front(u, v, ry, k) {   /* a 4 m shop front: lit window + door, striped awning, sign; ry = which way it faces */
      if (ry == null) { var f0 = faceV(u - 1.5, v), f1 = faceV(u + 1.5, v); v = faceV(u, v); ry = Math.atan2(-(f1 - f0) / 3, -1) }   /* face north, square to the wall */
      var s = SHOPS[k % SHOPS.length], y = ground(u, v);
      var t = canvasTex(256, 160, function (x, w, h) {
        x.fillStyle = s[1]; x.fillRect(0, 0, w, 34); x.fillStyle = s[2]; x.font = '800 24px ' + SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s[0], w / 2, 18);
        x.fillStyle = '#3A3F44'; x.fillRect(0, 34, w, h - 34); x.fillStyle = '#F3D9A2'; x.fillRect(10, 46, 150, 104); x.fillStyle = '#2A2D31'; x.fillRect(176, 46, 70, 114);
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(10, 46, 150, 6); for (var i = 0; i < 5; i++) { x.fillStyle = ['#C8202A', '#2F6F9E', '#F2C14E', '#3D7A3A', '#F4F1EA'][i]; x.fillRect(20 + i * 28, 96 + (i % 2) * 14, 18, 30) }
        x.fillStyle = '#C9A46A'; x.fillRect(206, 100, 6, 6);
      });
      var m = new T.Mesh(new T.PlaneGeometry(4, 2.6), new T.MeshLambertMaterial({ map: t, emissive: '#000000', emissiveMap: t })); m.position.set(u, y + 1.3, -v); m.rotation.y = ry; G.add(m); out.shops.push(m);
      var aw = new T.Group(); aw.position.set(u, y + 2.75, -v); aw.rotation.y = ry; G.add(aw);
      for (var i = 0; i < 8; i++) { var st = new T.Mesh(new T.BoxGeometry(0.5, 0.04, 1.1), new T.MeshLambertMaterial({ color: i % 2 ? '#F4EFE6' : s[1] })); st.position.set(-1.75 + i * 0.5, 0, 0.5); st.rotation.x = 0.32; aw.add(st) }
    }
    /* building across Calle Loíza: north face roughly v -33, u -50 .. -14 (OSM outline is ragged; fronts sit on its line) */
    [-39.6, -35.6, -28, -23.4, -18.8, -89].forEach(function (u, i) { front(u, -30, null, i) });   /* on the measured walls: u -42..-34 (v ≈ -34), -30..-18 (v ≈ -47), -92..-84 (v ≈ -32) */
    /* café tables in front of the CAFÉ (index 3) */
    [[-24.9, -44.6], [-21.8, -45.3]].forEach(function (p) { var y = ground(p[0], p[1]); box(p[0], p[1], 0.7, 0.7, y, 0.74, '#2A2D31'); sol(p[0] - 0.4, p[0] + 0.4, p[1] - 0.4, p[1] + 0.4) });

    /* --- piragua cart at the beach access, on the sand side of the coast road --- */
    var PC = [-50.5, 330.5], pcy = ground(PC[0], PC[1]); out.spots.piragua = PC;
    box(PC[0], PC[1], 1.5, 0.9, pcy + 0.25, 0.8, '#F3F1EA'); box(PC[0], PC[1], 1.6, 1.0, pcy + 1.05, 0.05, '#9CA3A8');
    ['#C8202A', '#F2A93B', '#7A3C1A', '#E9E2D0', '#3D7A3A'].forEach(function (c, i) { box(PC[0] - 0.52 + i * 0.26, PC[1], 0.08, 0.08, pcy + 1.1, 0.28, c) });
    box(PC[0], PC[1] + 0.38, 0.06, 0.06, pcy + 1.1, 1.2, '#9CA3A8'); sol(PC[0] - 0.85, PC[0] + 0.85, PC[1] - 0.55, PC[1] + 0.55);
    var umb = new T.Mesh(new T.ConeGeometry(1.25, 0.5, 8, 1, true), new T.MeshLambertMaterial({ color: '#F0D9A0', side: T.DoubleSide })); umb.position.set(PC[0], pcy + 2.45, -(PC[1] + 0.38)); G.add(umb);
    plane(canvasTex(256, 64, function (x, w, h) { x.fillStyle = '#2E6F9E'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '800 34px ' + SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PIRAGUAS', w / 2, h / 2 + 2) }), 1.3, 0.34, PC[0], pcy + 0.68, PC[1] - 0.47, 0);

    /* --- people: a few, standing where people stand (colmado door, bus stop, beach access, the sand) --- */
    var fig = mergeBoxes(T, [[(function () { var g = new T.CylinderGeometry(0.13, 0.11, 0.85, 6); g.translate(0, 0.43, 0); return g })(), 0.35], [(function () { var g = new T.CylinderGeometry(0.2, 0.15, 0.62, 7); g.translate(0, 1.16, 0); return g })(), 1]]);
    var hg = new T.SphereGeometry(0.12, 8, 6); hg.translate(0, 1.6, 0);
    var PPL = [[-62.3, -11.9, -1.2], [-58.6, -13.6, 0.2], [-56.3, -13.5, -0.3], [-64.5, 61.5, 2.9], [-61.8, 69.2, -2.5], [-52.5, 329.5, 3.0], [-49, 332.2, -2.8], [-66, 358, 0.5], [-58, 362, 2.2], [-45, 349, 1.2], [-26.2, -44.0, 2.7], [-22.8, -43.6, 3.4]];
    var pM = inst(fig, new T.MeshLambertMaterial({ vertexColors: true }), PPL.length), hM = inst(hg, new T.MeshLambertMaterial({ color: '#ffffff' }), PPL.length);
    var shirts = ['#E8E4DA', '#1F2937', '#C8463A', '#2F6F9E', '#F2C14E', '#6BA368', '#E58FA8', '#ffffff', '#8C5BB0', '#F08A4B'], skins = ['#8A5A3C', '#C99A73', '#6B4430', '#E0B48F', '#A9714D'];
    PPL.forEach(function (p, i) { dummy.position.set(p[0], ground(p[0], p[1]), -p[1]); dummy.rotation.set(0, p[2], 0); dummy.scale.set(1, 0.92 + R2() * 0.16, 1); dummy.updateMatrix(); pM.setMatrixAt(i, dummy.matrix); hM.setMatrixAt(i, dummy.matrix); pM.setColorAt(i, col(shirts[i % shirts.length])); hM.setColorAt(i, col(skins[(i * 3) % skins.length])); sol(p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25) });
    [pM, hM].forEach(function (m) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true });

    /* --- street cats: 4, merged low-poly (body, head, ears, tail), one walks the sidewalk --- */
    var catG = (function () {
      var parts = [], b = new T.SphereGeometry(0.13, 8, 6); b.scale(1, 0.8, 2.0); b.translate(0, 0.2, 0); parts.push([b, 1]);
      var h = new T.SphereGeometry(0.085, 8, 6); h.translate(0, 0.32, 0.27); parts.push([h, 1]);
      [-0.045, 0.045].forEach(function (x) { var e = new T.ConeGeometry(0.03, 0.06, 4); e.translate(x, 0.41, 0.26); parts.push([e, 0.8]) });
      var t = new T.CylinderGeometry(0.015, 0.02, 0.3, 4); t.rotateX(-0.9); t.translate(0, 0.3, -0.33); parts.push([t, 1]);
      [[-0.06, 0.15], [0.06, 0.15], [-0.06, -0.15], [0.06, -0.15]].forEach(function (q) { var l = new T.CylinderGeometry(0.022, 0.022, 0.14, 4); l.translate(q[0], 0.07, q[1]); parts.push([l, 0.9]) });
      return mergeBoxes(T, parts);
    })();
    var CATS = [[-60.4, -12.0, 2.6, '#D9893A', 'sit'], [-75.2, 80.2, 0.3, '#2A2A2E', 'lie'], [-66.2, 0, 3.1, '#9A9AA0', 'walk'], [-57.5, 334.0, -1.4, '#F2EEE6', 'sit']];
    var catM = inst(catG, new T.MeshLambertMaterial({ vertexColors: true }), CATS.length);
    CATS.forEach(function (c, i) { out.cats.push({ u: c[0], v: c[1], yaw: c[2], kind: c[4], i: i, col: c[3], v0: c[1] }); catM.setColorAt(i, col(c[3])) });
    catM.instanceColor.needsUpdate = true; out.catM = catM;
    function poseCat(c, t) {
      var y = ground(c.u, c.v) + (c.u > -61 && c.u < -53 && c.v > -12.5 && c.v < -11 ? cy - ground(c.u, c.v) + 0.0 : 0);
      dummy.position.set(c.u, y, -c.v); dummy.rotation.set(0, c.yaw, 0); dummy.scale.set(1, c.kind === 'lie' ? 0.55 : 1, c.kind === 'sit' ? 0.8 : 1); dummy.updateMatrix(); catM.setMatrixAt(c.i, dummy.matrix);
    }
    out.cats.forEach(function (c) { poseCat(c, 0) }); catM.instanceMatrix.needsUpdate = true;

    /* --- traffic: 5 cars on loops (Calle Loíza both ways, Las Américas both ways); they wait if you're in the lane --- */
    var LANES = [
      { p: [[-200, -22.3], [-68, -22.0], [120, -21.0]], k: 0 }, { p: [[120, -18.6], [-68, -19.0], [-200, -18.2]], k: 1 },
      { p: [[-67.5, -30], [-68.4, 65], [-69.4, 134], [-68.6, 183], [-66.5, 212], [-59.8, 272]], k: 2 }, { p: [[-63.2, 272], [-69.6, 212], [-71.5, 183], [-72.4, 134], [-71.4, 65], [-70.5, -30]], k: 3 },
      { p: [[-200, -22.3], [-68, -22.0], [120, -21.0]], k: 4, off: 0.55 }
    ];
    var MCOL = ['#E9E9E6', '#B3242F', '#2A2C30', '#8E949A', '#2F6F9E'];
    LANES.forEach(function (L) { var c = [0]; for (var i = 1; i < L.p.length; i++) c.push(c[i - 1] + Math.hypot(L.p[i][0] - L.p[i - 1][0], L.p[i][1] - L.p[i - 1][1])); L.cum = c; L.len = c[c.length - 1]; L.s = (L.off || R2()) * L.len; L.sp = 7 + R2() * 3 });
    var movM = inst(carG, carMat, LANES.length); LANES.forEach(function (L, i) { movM.setColorAt(i, col(MCOL[i])) }); if (movM.instanceColor) movM.instanceColor.needsUpdate = true;
    function lanePt(L, s) { for (var i = 1; i < L.p.length; i++) if (s <= L.cum[i] || i === L.p.length - 1) { var a = L.p[i - 1], b = L.p[i], f = Math.max(0, Math.min(1, (s - L.cum[i - 1]) / ((L.cum[i] - L.cum[i - 1]) || 1))); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1])] } }
    var lastT = 0;
    out.tick = function (t, me) {
      var dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      LANES.forEach(function (L, i) {
        var p = lanePt(L, L.s), ahead = lanePt(L, Math.min(L.len, L.s + 6));
        var wait = me && Math.hypot(me[0] - ahead[0], me[1] - ahead[1]) < 2.6;
        if (!wait) { L.s += L.sp * dt; if (L.s > L.len) L.s = 0 }
        dummy.position.set(p[0], ground(p[0], p[1]), -p[1]); dummy.rotation.set(0, p[2] + Math.PI, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); movM.setMatrixAt(i, dummy.matrix);
      });
      movM.instanceMatrix.needsUpdate = true;
      var c = out.cats[2]; if (c && !c.petted) { c.v = c.v0 + Math.sin(t * 0.05) * 9; c.yaw = Math.cos(t * 0.05) > 0 ? 0 : Math.PI; poseCat(c, t); catM.instanceMatrix.needsUpdate = true }
    };
    out.poseCat = poseCat;
    out.night = function (n) { out.shops.forEach(function (m) { m.material.emissive.set(n ? '#B8A68A' : '#000000') }); lightM.color.set(n ? '#FFF6E0' : '#F6F7F2') };

    var tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new T.Float32BufferAttribute(tn, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(tc, 3));
    var town = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); town.name = 'town'; town.receiveShadow = true; G.add(town);

    /* --- palms sway: fronds bend with height, a few cm, per-instance phase from its position --- */
    var swayU = { value: 0 };
    frondMat.onBeforeCompile = function (sh) {
      sh.uniforms.uSway = swayU;
      sh.vertexShader = 'uniform float uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  #ifdef USE_INSTANCING\n  float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;\n  #else\n  float ph = 0.0;\n  #endif\n  float bend = max(0.0, position.x * position.x + position.z * position.z) * 0.018;\n  transformed.x += sin(uSway * 1.1 + ph) * bend;\n  transformed.z += cos(uSway * 0.8 + ph) * bend * 0.6;\n  transformed.y += sin(uSway * 1.7 + ph) * bend * 0.3;');
    };
    out.sway = swayU;
    return out;
  })();

  setNight(dark);
  return {
    group: G, proxy: proxy, pin: pin, ground: ground, ok: ok, area: area, at: at, project: project, total: cum[cum.length - 1], stops: D.stops, sea: D.sea, shoreV: shoreV,
    tick: function (t, sunPos, me) { U.uT.value = t; if (sunPos) U.uSun.value.copy(sunPos).normalize(); TW.sway.value = t; TW.tick(t, me || (rec.walk && rec.walk.beach ? [rec.walk.u, rec.walk.v] : null)) },
    town: TW,
    night: setNight, water: water, stats: D.stats,
    dispose: function () { G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose() } }); root.remove(G) }
  };
};
function lift(C, keys, k) {
  var o = {}; Object.keys(C).forEach(function (n) { o[n] = C[n] });
  keys.forEach(function (n) { var h = o[n]; if (!h) return; var r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
    o[n] = '#' + [r, g, b].map(function (x) { return ('0' + Math.min(255, Math.round(x * k)).toString(16)).slice(-2) }).join('') });
  return o;
}
function mergeBoxes(T, list) {
  var p = [], n = [], c = [], idx = [];
  list.forEach(function (it) {
    var g = it[0], o = p.length / 3; p.push.apply(p, g.attributes.position.array); n.push.apply(n, g.attributes.normal.array);
    for (var k = 0; k < g.attributes.position.count; k++) c.push(it[1], it[1], it[1]);
    for (var k2 = 0; k2 < g.index.count; k2++) idx.push(g.index.array[k2] + o);
  });
  var m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(p, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); m.setAttribute('color', new T.Float32BufferAttribute(c, 3)); m.setIndex(idx);
  return m;
}
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
})();
