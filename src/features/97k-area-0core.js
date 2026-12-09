/* 97k-area-0core (areas-build): the Island. A shared kit for the trip areas you can travel to from the 3D walk, and
   the one chooser that lists every place by trip day.
   New areas: 97k-area-morro (Sun Mar 7, El Morro + Calle del Cristo), 97k-area-yunque (Mon Mar 8, the ATV ranch under
   El Yunque), 97k-area-icacos (Tue Mar 9, the catamaran at Cayo Icacos). The chooser also lists the places that already
   existed: the house, La Placita (97h-world-placita), the Old San Juan rooftops (97h-world-parkour) and the beach walk.
   Plug-in pattern is La Placita's: an area builds a scene object with the SJBeach3D interface and swaps it onto
   rec.beach; the real beach is put back when you leave, so walking, the joystick, Back/Next stops, full screen and the
   shared action pill all work. No hooks were added to 71h.
   Each area sits far from the house in the house frame (camera far is 1.7 km in beach mode):
     Morro (0, 3200) · Yunque (0, -3200) · Icacos (3000, -3200)   [La Placita (3000, 0), rooftops (-3000, 400)]
   Ways in: the "Island" button on the 3D stage (any time the 3D is loaded), and "Where to?" on the sidewalk out front.
   API window.SJArea {add, go, home, here, open, close, seen, H}. Seen areas: localStorage sjAreaSeen (per device). */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !window.SJHouse3D || !I) return;
var W0 = window.SJWorld = window.SJWorld || {};
var REDUCE = I.REDUCE, PH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
var DEFS = {}, ORDER = [], cur = null, realBeach = null, going = false, save = null;
function rec() { return SJHouse3D._R }
function day() { try { return window.SJSleep ? SJSleep.now().d : 0 } catch (e) { return 0 } }
function seen(id) { var o = SJ.LS.get('sjAreaSeen', {}) || {}; return id ? !!o[id] : o }
function markSeen(id) { var o = SJ.LS.get('sjAreaSeen', {}) || {}; if (o[id]) return false; o[id] = Date.now(); SJ.LS.set('sjAreaSeen', o); return true }
function emit(id, ev) { try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: id, ev: ev } })) } catch (e) { } }
function quest(id, k) { try { window.SJQuest && SJQuest.progress(id, k) } catch (e) { } }

/* ---------- build helpers (local metres: x east, y north, z up; three = (x, z, -y)) ---------- */
function rnd(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
/* merged, vertex-coloured geometry: everything a kit gets is one draw call */
function Kit(T) {
  var P = [], N = [], C = [], col = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), vp = new T.Vector3(), vs = new T.Vector3();
  var A3 = new T.Vector3(), B3 = new T.Vector3(), C3 = new T.Vector3(), E1 = new T.Vector3(), E2 = new T.Vector3(), NN = new T.Vector3(), M3 = new T.Vector3(), R3 = new T.Vector3();
  function sh(ny) { return ny > 0.5 ? 1 : ny < -0.5 ? 0.66 : 0.88 }
  function push(g, c) {
    var gg = g.index ? g.toNonIndexed() : g, p = gg.attributes.position.array, n = gg.attributes.normal.array; col.set(c);
    for (var i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]) }
    for (var k = 0; k < p.length / 3; k++) { var s = sh(n[k * 3 + 1]); C.push(col.r * s, col.g * s, col.b * s) }
    if (gg !== g) gg.dispose(); g.dispose();
  }
  function L(v, o) { o.set(v[0], v[2], -v[1]); return o }
  /* one triangle facing away from ref (a local point it should face away from), or up if ref is null */
  function tri(a, b, c, cc, ref) {
    L(a, A3); L(b, B3); L(c, C3); E1.subVectors(B3, A3); E2.subVectors(C3, A3); NN.crossVectors(E1, E2).normalize();
    var flip; if (ref) { M3.copy(A3).add(B3).add(C3).multiplyScalar(1 / 3); L(ref, R3); flip = NN.dot(M3.sub(R3)) < 0 } else flip = NN.y < 0;
    if (flip) { NN.negate(); var t = B3.clone(); B3.copy(C3); C3.copy(t) }
    col.set(cc); var s = sh(NN.y);
    [A3, B3, C3].forEach(function (v) { P.push(v.x, v.y, v.z); N.push(NN.x, NN.y, NN.z); C.push(col.r * s, col.g * s, col.b * s) });
  }
  var K = {
    tri: tri,
    quad: function (a, b, c, d, cc, ref) { tri(a, b, c, cc, ref); tri(a, c, d, cc, ref) },
    box: function (x0, x1, y0, y1, z0, z1, c) { var g = new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0), Math.abs(y1 - y0)); g.translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2); push(g, c) },
    /* any three geometry: rx/ry/rz in three's frame (ry = turn about up, + is counter-clockwise seen from above) */
    geo: function (g, c, x, y, z, ry, sx, sy, sz, rx, rz) { eu.set(rx || 0, ry || 0, rz || 0); q.setFromEuler(eu); vp.set(x, z, -y); vs.set(sx || 1, sy || sx || 1, sz || sx || 1); m4.compose(vp, q, vs); g.applyMatrix4(m4); push(g, c) },
    /* a box whose top slopes along x (ramps, stepped walls): top z0t at x0, z1t at x1, bottom zb */
    slab: function (x0, x1, y0, y1, z0t, z1t, zb, c) {
      var ctr = [(x0 + x1) / 2, (y0 + y1) / 2, (zb + (z0t + z1t) / 2) / 2];
      var a = [x0, y0, zb], b = [x1, y0, zb], cc = [x1, y1, zb], d = [x0, y1, zb], e = [x0, y0, z0t], f = [x1, y0, z1t], g = [x1, y1, z1t], h = [x0, y1, z0t];
      K.quad(e, f, g, h, c, ctr); K.quad(a, b, f, e, c, ctr); K.quad(b, cc, g, f, c, ctr); K.quad(cc, d, h, g, c, ctr); K.quad(d, a, e, h, c, ctr);
    },
    /* polygon prism with a battered (sloped) wall: bottom ring = poly at z0, top ring = poly inset by `inset` at z1 */
    prism: function (poly, z0, z1, c, inset, cTop) {
      var top = inset ? offset(poly, inset) : poly, cx = 0, cy = 0; poly.forEach(function (p) { cx += p[0]; cy += p[1] }); cx /= poly.length; cy /= poly.length;
      var ctr = [cx, cy, (z0 + z1) / 2];
      for (var i = 0; i < poly.length; i++) { var j = (i + 1) % poly.length; K.quad([poly[i][0], poly[i][1], z0], [poly[j][0], poly[j][1], z0], [top[j][0], top[j][1], z1], [top[i][0], top[i][1], z1], c, ctr) }
      var cont = top.map(function (p) { return new T.Vector2(p[0], p[1]) }), tris = T.ShapeUtils.triangulateShape(cont, []);
      tris.forEach(function (t) { tri([top[t[0]][0], top[t[0]][1], z1], [top[t[1]][0], top[t[1]][1], z1], [top[t[2]][0], top[t[2]][1], z1], cTop || c, null) });
      return top;
    },
    /* a wall along a segment: thickness th, from z0 to z1 */
    wall: function (x0, y0, x1, y1, th, z0, z1, c) { var len = Math.hypot(x1 - x0, y1 - y0), g = new T.BoxGeometry(len, z1 - z0, th); K.geo(g, c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(y1 - y0, x1 - x0)) },
    count: function () { return P.length / 3 },
    mesh: function (mat) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); P = []; N = []; C = []; return new T.Mesh(g, mat) },
    geometry: function () { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); P = []; N = []; C = []; return g }
  };
  return K;
}
/* polygon helpers (x east, y north) */
function area2(poly) { var s = 0; for (var i = 0; i < poly.length; i++) { var j = (i + 1) % poly.length; s += poly[i][0] * poly[j][1] - poly[j][0] * poly[i][1] } return s / 2 }
function offset(poly, d) {   /* inset by d (negative = outset); mitred */
  var ccw = area2(poly) > 0, n = poly.length, out = [];
  for (var i = 0; i < n; i++) {
    var a = poly[(i + n - 1) % n], b = poly[i], c = poly[(i + 1) % n];
    var e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(e1[0], e1[1]), l2 = Math.hypot(e2[0], e2[1]);
    var n1 = ccw ? [-e1[1] / l1, e1[0] / l1] : [e1[1] / l1, -e1[0] / l1], n2 = ccw ? [-e2[1] / l2, e2[0] / l2] : [e2[1] / l2, -e2[0] / l2];   /* inward normals */
    var k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; k = Math.max(0.25, k);
    out.push([b[0] + (n1[0] + n2[0]) / k * d, b[1] + (n1[1] + n2[1]) / k * d]);
  }
  return out;
}
function inPoly(poly, x, y) { var c = false; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) { var a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c }
/* a polyline route: at(s) → [x, y, headingDeg], project(x, y) → {s, d} */
function Route(pts) {
  var cum = [0]; for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  var R = { pts: pts, cum: cum, total: cum[cum.length - 1], out: [0, 0, 0] };
  R.at = function (s, o) {
    o = o || [0, 0, 0]; s = Math.max(0, Math.min(R.total, s));
    for (var i = 1; i < pts.length; i++) if (s <= cum[i] || i === pts.length - 1) {
      var a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1] || 1, f = Math.max(0, Math.min(1, (s - cum[i - 1]) / L));
      o[0] = a[0] + (b[0] - a[0]) * f; o[1] = a[1] + (b[1] - a[1]) * f; o[2] = Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI; return o;
    }
    return o;
  };
  R.project = function (x, y) {
    var best = 1e9, bs = 0;
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) { best = d; bs = cum[i - 1] + t * (cum[i] - cum[i - 1]) } }
    return { s: bs, d: best };
  };
  return R;
}
/* a terrain grid: h(x, y) → z, c(x, y, z, colour) sets the vertex colour */
function grid(T, x0, x1, y0, y1, nx, ny, h, c) {
  var g = new T.PlaneGeometry(x1 - x0, y1 - y0, nx, ny); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, -(y0 + y1) / 2);
  var p = g.attributes.position, cols = new Float32Array(p.count * 3), cc = new T.Color();
  for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = -p.getZ(i), z = h(x, y); p.setY(i, z); c(x, y, z, cc); cols[i * 3] = cc.r; cols[i * 3 + 1] = cc.g; cols[i * 3 + 2] = cc.b }
  g.setAttribute('color', new T.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}
function canvasTex(T, w, h, draw, rep) {
  var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]) } return t;
}
function signTex(T, text, bg, fg, w, h) {
  return canvasTex(T, w || 512, h || 64, function (x, W, H) { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.font = '700 ' + Math.round(H * 0.5) + 'px ' + I.SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H * 0.54) });
}
function sky(T, zen, hor) {
  var s = new T.Mesh(new T.SphereGeometry(800, 24, 12), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
  var p = s.geometry.attributes.position, c = [], z = new T.Color(zen), h = new T.Color(hor), t = new T.Color();
  for (var i = 0; i < p.count; i++) { var yy = Math.max(0, p.getY(i) / 800); t.copy(h).lerp(z, Math.pow(yy, 0.5)); c.push(t.r, t.g, t.b) }
  s.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.renderOrder = -1; s.frustumCulled = false; return s;
}
/* a static crowd: [x, y, yaw, z] → instanced bodies + heads. Same figure as La Placita */
var SHIRTS = ['#E8E4DA', '#1F2937', '#C8463A', '#2F6F9E', '#F2C14E', '#6BA368', '#E58FA8', '#ffffff', '#8C5BB0', '#F08A4B'], SKINS = ['#8A5A3C', '#C99A73', '#6B4430', '#E0B48F', '#A9714D'];
function crowd(T, G, list, mats, seed) {
  if (!list.length) return null;
  var K = Kit(T); K.geo(new T.CylinderGeometry(0.13, 0.11, 0.85, 6), '#3A3D46', 0, 0, 0.43); K.geo(new T.CylinderGeometry(0.2, 0.15, 0.62, 7), '#ffffff', 0, 0, 1.16);
  var fig = K.geometry(), hg = new T.SphereGeometry(0.12, 8, 6); hg.translate(0, 1.6, 0);
  var bm = new T.MeshLambertMaterial({ vertexColors: true }), hm = new T.MeshLambertMaterial(); mats.push(bm, hm);
  var body = new T.InstancedMesh(fig, bm, list.length), head = new T.InstancedMesh(hg, hm, list.length), dm = new T.Object3D(), c = new T.Color(), R = rnd(seed || 3);
  list.forEach(function (p, i) {
    var sc = 0.88 + R() * 0.3, hh = 0.9 + R() * 0.18; dm.position.set(p[0], p[3] || 0, -p[1]); dm.rotation.set(0, p[2] || 0, 0); dm.scale.set(sc, hh, sc); dm.updateMatrix();
    body.setMatrixAt(i, dm.matrix); head.setMatrixAt(i, dm.matrix);
    c.set(SHIRTS[(i * 3 + (seed || 0)) % SHIRTS.length]); body.setColorAt(i, c); c.set(SKINS[(i * 7) % SKINS.length]); head.setColorAt(i, c);
  });
  G.add(body); G.add(head); return { body: body, head: head };
}
/* scrolling sparkle texture for water surfaces (offset only: no allocations per frame) */
function sparkleTex(T, rep, a) {
  var R = rnd(11);
  return canvasTex(T, 256, 256, function (x) {
    x.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 140; i++) { x.strokeStyle = 'rgba(255,255,255,' + ((a || 0.35) * (0.4 + R() * 0.6)).toFixed(2) + ')'; x.lineWidth = 1 + R() * 1.5; var px = R() * 256, py = R() * 256, l = 6 + R() * 18; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py - 2, px + l, py); x.stroke() }
  }, rep);
}

/* a low-poly palm into a kit: curved trunk, 8 drooping fronds. h = height */
function palm(T, K, x, y, z, h, seed) {
  var R = rnd(seed || 1), lean = (R() - 0.5) * 0.5, la = R() * 6.28, n = 4, px = x, py = y;
  for (var i = 0; i < n; i++) { var f = (i + 1) / n, nx = x + Math.cos(la) * lean * h * f * f, ny = y + Math.sin(la) * lean * h * f * f; var g = new T.CylinderGeometry(0.16 - i * 0.02, 0.2 - i * 0.02, h / n + 0.05, 6); K.geo(g, i % 2 ? '#8A7458' : '#7B654B', (px + nx) / 2, (py + ny) / 2, z + h * (i + 0.5) / n, 0, 1, 1, 1, Math.sin(la) * lean * 0.5, -Math.cos(la) * lean * 0.5); px = nx; py = ny }
  for (var k = 0; k < 8; k++) { var a = k / 8 * 6.28 + R() * 0.3, g2 = new T.BoxGeometry(0.5, 0.04, 2.6); g2.translate(0, 0, -1.25); K.geo(g2, k % 2 ? '#4E8A3A' : '#5E9C45', px, py, z + h, a, 1, 1, 1, -0.45 - R() * 0.3, 0) }
}
/* a full-stage tint (underwater, mud, splash). kind on/off; pulse = on then off after ms */
function tint(kind, on, ms) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.ka-tint.' + kind); if (!el) { el = document.createElement('div'); el.className = 'ka-tint ' + kind; st.appendChild(el) }
  el.classList.toggle('on', !!on); if (on && ms) setTimeout(function () { el.classList.remove('on') }, ms);
}
/* the standard scene object (the SJBeach3D interface 71h expects). o: {G, OU, OV, route, stops, ok(x,y,r), ground(x,y),
   area(x,y), tick(t), name, fog, bg, physics} — the area's functions take LOCAL metres */
function scene(rec, o) {
  var T = rec.T, pin = new T.Group(); pin.userData.ribbon = new T.Group(); pin.visible = false;
  o.stops.forEach(function (s) { s.s = o.route.cum[s.i] });
  var tmp = [0, 0, 0];
  var B = {
    group: o.G, proxy: new T.Group(), pin: pin, total: o.route.total, stops: o.stops, sea: -99, stats: { place: o.name }, area: null,
    ground: function (u, v) { return o.ground(u - o.OU, v - o.OV) },
    ok: function (u, v, r) { return o.ok(u - o.OU, v - o.OV, r || 0.25) },
    at: function (s) { o.route.at(s, tmp); return [tmp[0] + o.OU, tmp[1] + o.OV, tmp[2]] },
    project: function (u, v) { return o.route.project(u - o.OU, v - o.OV) },
    shoreV: function () { return 1e6 },
    tick: function (t) { if (o.tick && rec.walk && rec.walk.beach) o.tick(t) },
    night: function () { },
    dispose: function () { o.G.traverse(function (x) { if (x.geometry) x.geometry.dispose() }); (o.mats || []).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose() }); rec.root.remove(o.G) },
    fog: o.fog, bg: o.bg, OU: o.OU, OV: o.OV, _area: o.id
  };
  B.area = function (u, v) { return o.area(u - o.OU, v - o.OV) };
  if (o.physics) B.physics = o.physics;
  return B;
}
/* solid list hit test, [x0, x1, y0, y1] */
function hitAny(sol, x, y, r) { for (var i = 0; i < sol.length; i++) { var s = sol[i]; if (x > s[0] - r && x < s[1] + r && y > s[2] - r && y < s[3] + r) return true } return false }

/* ---------- going there and back ---------- */
function fade(on, text) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.wh-fade'); if (!el) { el = document.createElement('div'); el.className = 'wh-fade'; el.innerHTML = '<b></b><small></small>'; st.appendChild(el) }
  if (text) { el.querySelector('b').textContent = text[0]; el.querySelector('small').textContent = text[1] || '' }
  el.classList.toggle('on', !!on);
}
function wrapEl() { return document.getElementById('sjHouse3d') }
function isFs() { return !!document.querySelector('#sjHouse3d .h3-stage.fs') }
function keepFs(was) { if (was && !isFs()) { var b = document.querySelector('#sjHouse3d [data-h3t=fs]'); if (b) b.click() } }
function isOurs(b) { return !!(b && (b._area || b.placita || b.physics === 'own')) }
/* leave La Placita / the rooftops (their own silent "home"); returns true if we had to */
function leaveOthers() {
  var did = false;
  try { if (W0.inPlacita && W0.inPlacita() && W0.placitaHome) { W0.placitaHome(true); did = true } } catch (e) { }
  try { if (W0.inParkour && W0.inParkour() && W0.parkourHome) { W0.parkourHome(true); did = true } } catch (e) { }
  return did;
}
function light(r, d, on) {
  if (on) {
    if (!save) save = { s: r.sun.intensity, sc: r.sun.color.getHex(), sp: r.sun.position.clone(), a: r.amb.intensity, h: r.hemi ? r.hemi.intensity : 0, hc: r.hemi ? r.hemi.color.getHex() : 0, hg: r.hemi ? r.hemi.groundColor.getHex() : 0 };
    var L = d.light; r.sun.position.set(L.sun[0], L.sun[1], L.sun[2]); r.sun.color.set(L.sunCol); r.sun.intensity = L.sunI; r.amb.intensity = L.amb;
    if (r.hemi) { r.hemi.intensity = L.hemi[2]; r.hemi.color.set(L.hemi[0]); r.hemi.groundColor.set(L.hemi[1]) }
    r.scene.fog = d.B.fog; r.scene.background = d.B.bg;
  } else if (save) {
    r.sun.intensity = save.s; r.sun.color.setHex(save.sc); r.sun.position.copy(save.sp); r.amb.intensity = save.a;
    if (r.hemi) { r.hemi.intensity = save.h; r.hemi.color.setHex(save.hc); r.hemi.groundColor.setHex(save.hg) }
    save = null; try { SJHouse3D.sun(SJClock.get()) } catch (e) { }
  }
}
function go(id) {
  var d = DEFS[id], r = rec(); if (!d || !r || going) return;
  if (cur === d && r.beach === d.B && r.walk) { I.say('Already here.', 1400); return }
  closeSheet();
  if (leaveOthers()) { going = true; fade(true, d.how); setTimeout(function () { going = false; go2(d) }, 360); return }
  go2(d);
}
function go2(d) {
  var r = rec(); if (!r || going) return; going = true; var fs0 = isFs();
  fade(true, d.how);
  setTimeout(function () {
    try {
      if (cur && cur !== d) restore(r);
      if (!d.B) { d.B = d.build(r, H); d.B.group.visible = false }
      if (!isOurs(r.beach)) realBeach = r.beach;
      if (r.walk) SJHouse3D.walkExit();
      r.beach = d.B; cur = d;
      SJHouse3D.beach(0).then(function () {
        var w = wrapEl(); if (w) { w.classList.add('wplac', 'ka-in', 'ka-' + d.id) } keepFs(fs0);
        light(r, d, true); if (d.arrive) d.arrive(r); SJHouse3D.req(); paintBtn();
        var first = markSeen(d.id); if (first) quest('k_island');
        setTimeout(function () { fade(false); going = false; I.say(d.hello, 3200) }, 250);
        emit(d.id, 'arrive');
      }).catch(function (e) { console.warn('area ' + d.id, e); going = false; back(true) });
    } catch (e) { console.warn('area ' + d.id, e); going = false; fade(false) }
  }, REDUCE ? 50 : 650);
}
function back(silent, text) {
  var r = rec(); if (!r) return; var d = cur; going = true;
  if (!silent) fade(true, text || (d && d.bye) || ['Uber XL home', 'Back to Calle Loíza.']); var fs0 = isFs();
  setTimeout(function () {
    if (r.walk && d && r.beach === d.B) SJHouse3D.walkExit();
    restore(r);
    SJHouse3D.walk(0); keepFs(fs0); paintBtn();
    setTimeout(function () { fade(false); going = false; if (!silent) I.say('Home.', 2200) }, 250);
  }, silent || REDUCE ? 30 : 600);
}
function restore(r) {
  var d = cur; if (!d) return;
  if (d.leave) { try { d.leave(r) } catch (e) { } }
  ['under', 'mud', 'splash'].forEach(function (k) { tint(k, false) });
  if (r.beach === d.B) r.beach = realBeach;
  if (d.B) d.B.group.visible = false;
  var w = wrapEl(); if (w) { w.classList.remove('wplac', 'ka-in', 'ka-' + d.id) }
  light(r, d, false); cur = null;
}
/* keep the area's sky (71h re-applies its beach fog on a theme switch); clean up if the walk ends some other way */
SJHouse3D.hook(function (r) {
  if (!cur) return false;
  var d = cur, here = r.beach === d.B && r.walk && r.walk.beach;
  if (here) {
    if (r.scene.fog !== d.B.fog) { r.scene.fog = d.B.fog; r.scene.background = d.B.bg }
    if (save && Math.abs(r.sun.intensity - d.light.sunI) > 1e-3 && !d.dim) r.sun.intensity = d.light.sunI;
  } else if (!going) {
    if (r.beach === d.B) restore(r); else { var w = wrapEl(); if (w) w.classList.remove('wplac', 'ka-in', 'ka-' + d.id); if (d.B) d.B.group.visible = false; if (d.leave) try { d.leave(r) } catch (e) { } light(r, d, false); cur = null }
    paintBtn();
  }
  return false;
});
function hereId() { var r = rec(); return cur && r && r.beach === cur.B && r.walk && r.walk.beach ? cur.id : null }

/* ---------- the Island chooser ---------- */
/* every place, in trip order. lon/lat are rough points for the map (house: Ocean Park; ranch: El Yunque foothills, approximate) */
var PLACES = [
  { k: 'home', day: 'Base', name: 'The house', sub: 'Ocean Park, by Parque Barbosa', lon: -66.050, lat: 18.452, sj: 1 },
  { k: 'beach', day: 'Wed Mar 10', d: 4, name: 'Ocean Park beach', sub: 'The walk from the gate · 440 m', lon: -66.046, lat: 18.457, sj: 1 },
  { k: 'placita', day: 'Sat Mar 6 · Wed Mar 10', d: 0, d2: 4, name: 'La Placita', sub: 'Santurce · Uber ~8 min · night', lon: -66.066, lat: 18.450, sj: 1 },
  { k: 'morro', day: 'Sun Mar 7', d: 1, name: 'El Morro + Calle del Cristo', sub: 'Old San Juan · Uber ~15 min · forts open at 9', lon: -66.124, lat: 18.471, sj: 1 },
  { k: 'roofs', day: 'Sun Mar 7', d: 1, name: 'Old San Juan rooftops', sub: 'A parkour run. Not on the plan.', lon: -66.116, lat: 18.465, sj: 1 },
  { k: 'yunque', day: 'Mon Mar 8', d: 2, name: 'ATV ranch, El Yunque foothills', sub: 'Tour van ~1 hr · ATV, trail, rope swing', lon: -65.805, lat: 18.352 },
  { k: 'icacos', day: 'Tue Mar 9', d: 3, name: 'Cayo Icacos', sub: 'Van to Fajardo, catamaran out · snorkel', lon: -65.588, lat: 18.388 }
];
var MAP = { lon0: -66.20, lon1: -65.22, lat0: 18.05, lat1: 18.53, w: 360, h: 0 }; MAP.h = Math.round(MAP.w * (MAP.lat1 - MAP.lat0) / ((MAP.lon1 - MAP.lon0) * Math.cos(18.3 * Math.PI / 180)));
function mx(lon) { return ((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0) * MAP.w).toFixed(1) }
function my(lat) { return ((MAP.lat1 - lat) / (MAP.lat1 - MAP.lat0) * MAP.h).toFixed(1) }
function pts(a) { return a.map(function (p) { return mx(p[0]) + ',' + my(p[1]) }).join(' ') }
/* rough coastline of the north-east corner of Puerto Rico (hand-traced from public maps; not survey grade) */
var COAST = [[-66.30, 18.475], [-66.20, 18.468], [-66.14, 18.462], [-66.128, 18.468], [-66.122, 18.474], [-66.105, 18.468], [-66.08, 18.462], [-66.06, 18.457], [-66.035, 18.452], [-66.00, 18.448], [-65.96, 18.444], [-65.90, 18.442],
  [-65.84, 18.425], [-65.78, 18.402], [-65.72, 18.390], [-65.665, 18.380], [-65.625, 18.385], [-65.615, 18.36], [-65.632, 18.33], [-65.638, 18.29], [-65.62, 18.25], [-65.64, 18.22], [-65.70, 18.205], [-65.74, 18.19], [-65.77, 18.15], [-65.79, 18.10], [-65.81, 18.05], [-65.83, 18.00], [-66.30, 18.00]];
var BAY = [[-66.13, 18.455], [-66.125, 18.437], [-66.10, 18.428], [-66.09, 18.445], [-66.11, 18.456]];
var VIEQUES = [[-65.58, 18.13], [-65.45, 18.155], [-65.30, 18.15], [-65.26, 18.12], [-65.40, 18.095], [-65.55, 18.105]];
var CULEBRA = [[-65.33, 18.33], [-65.27, 18.335], [-65.24, 18.31], [-65.29, 18.29], [-65.33, 18.30]];
function mapSVG(here) {
  var s = '<svg viewBox="0 0 ' + MAP.w + ' ' + MAP.h + '" class="ka-map" role="img" aria-label="North-east Puerto Rico with the trip\'s places">';
  s += '<rect width="' + MAP.w + '" height="' + MAP.h + '" class="ka-sea"/>';
  s += '<polygon points="' + pts(COAST) + '" class="ka-land"/><polygon points="' + pts(BAY) + '" class="ka-bay"/><polygon points="' + pts(VIEQUES) + '" class="ka-land"/><polygon points="' + pts(CULEBRA) + '" class="ka-land"/>';
  s += '<polygon points="' + pts([[-65.86, 18.30], [-65.82, 18.335], [-65.785, 18.322], [-65.76, 18.335], [-65.72, 18.30], [-65.80, 18.27]]) + '" class="ka-forest"/>';
  /* the trip's routes: van to the ranch, van to Puerto del Rey then the boat to Icacos */
  s += '<polyline points="' + pts([[-66.05, 18.452], [-65.95, 18.43], [-65.85, 18.38], [-65.805, 18.352]]) + '" class="ka-rt"/>';
  s += '<polyline points="' + pts([[-66.05, 18.452], [-65.90, 18.42], [-65.70, 18.36], [-65.645, 18.29]]) + '" class="ka-rt"/>';
  s += '<polyline points="' + pts([[-65.635, 18.29], [-65.60, 18.33], [-65.588, 18.385]]) + '" class="ka-rt boat"/>';
  [['El Yunque', -65.80, 18.285], ['Fajardo', -65.665, 18.345], ['Vieques', -65.42, 18.185], ['Culebra', -65.29, 18.36], ['Atlantic', -65.95, 18.51]].forEach(function (l) { s += '<text x="' + mx(l[1]) + '" y="' + my(l[2]) + '" class="ka-ml">' + l[0] + '</text>' });
  s += '<text x="' + mx(-66.08) + '" y="' + my(18.405) + '" class="ka-ml sj">San Juan</text>';
  PLACES.forEach(function (p, i) { if (p.sj && p.k !== 'morro' && p.k !== 'home') return; s += '<circle cx="' + mx(p.lon) + '" cy="' + my(p.lat) + '" r="' + (p.k === 'home' ? 4.5 : 5.5) + '" class="ka-dot' + (p.k === here ? ' here' : '') + (p.k === 'home' ? ' home' : '') + '" data-ka="' + p.k + '"/>' });
  s += '<text x="' + MAP.w + '" y="' + (MAP.h - 4) + '" class="ka-ml sm" text-anchor="end">Rough outline, not to survey</text>';
  return s + '</svg>';
}
function whereNow() {
  var h = hereId(); if (h) return h;
  try { if (W0.inPlacita && W0.inPlacita()) return 'placita'; if (W0.inParkour && W0.inParkour()) return 'roofs' } catch (e) { }
  var r = rec(); if (r && r.walk && r.walk.beach) return 'beach';
  return 'home';
}
function sheetEl() { var st = document.querySelector('#sjHouse3d .h3-stage'); return st && st.querySelector('.ka-isl') }
function openSheet() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st || going) return;
  var el = sheetEl(); if (!el) { el = document.createElement('div'); el.className = 'ka-isl'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Island: every place on the trip'); st.appendChild(el);
    el.addEventListener('pointerdown', function (e) { e.stopPropagation() });
    el.addEventListener('wheel', function (e) { e.stopPropagation() }, { passive: true });
    el.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest('[data-ka]'); if (!b) return; if (b.dataset.ka === 'x') { closeSheet(); return } pick(b.dataset.ka) });
    el.addEventListener('pointerover', function (e) { var b = e.target.closest('button[data-ka]'); el.querySelectorAll('.ka-dot').forEach(function (c) { c.classList.toggle('hi', !!b && c.dataset.ka === b.dataset.ka) }) });
  }
  var here = whereNow(), dd = day(), sn = seen();
  el.innerHTML = '<div class="ka-ih"><div><b>Island</b><span>Every place the trip goes, by day. Pick one to go there.</span></div><button type="button" class="ka-x tap" data-ka="x" aria-label="Close">✕</button></div>' +
    '<div class="ka-body">' + mapSVG(here) + '<ol class="ka-list">' + PLACES.map(function (p) {
      var tags = (p.k === here ? '<em class="ka-t here">Here</em>' : '') + (p.d === dd || p.d2 === dd ? '<em class="ka-t today">Today</em>' : '') + (DEFS[p.k] && sn[p.k] && p.k !== here ? '<em class="ka-t been">Been</em>' : '');
      return '<li><button type="button" class="ka-row tap' + (p.k === here ? ' on' : '') + '" data-ka="' + p.k + '"><span class="ka-day">' + SJ.esc(p.day) + '</span><span class="ka-nm"><b>' + SJ.esc(p.name) + '</b><small>' + SJ.esc(p.sub) + '</small></span>' + tags + '</button></li>';
    }).join('') + '</ol></div>';
  el.hidden = false; st.classList.add('ka-open');
  try { SJHouse3D.ui(true) } catch (e) { }
  var f = el.querySelector('.ka-row.on') || el.querySelector('.ka-row'); try { f && f.focus({ preventScroll: true }) } catch (e) { }
}
function closeSheet() { var el = sheetEl(); if (!el || el.hidden) return; el.hidden = true; el.parentNode.classList.remove('ka-open'); try { SJHouse3D.ui(false) } catch (e) { } try { el.parentNode.focus({ preventScroll: true }) } catch (e) { } }
function pick(k) {
  closeSheet(); var here = whereNow(); if (k === here) { I.say('Already here.', 1400); return }
  if (DEFS[k]) { go(k); return }
  var r = rec(); if (!r) return;
  function leaveAll(then) { if (cur) { back(true); setTimeout(then, 420) } else if (leaveOthers()) setTimeout(then, 360); else then() }
  if (k === 'home') { if (cur) { back(false) } else if (leaveOthers()) { } else { SJHouse3D.walk(0) } return }
  if (k === 'placita' && W0.placita) { leaveAll(function () { W0.placita() }); return }
  if (k === 'roofs' && W0.parkour) { leaveAll(function () { W0.parkour() }); return }
  if (k === 'beach') { leaveAll(function () { SJHouse3D.beach(0).catch(function (e) { console.warn('beach', e) }) }); return }
}
window.addEventListener('keydown', function (e) { var el = sheetEl(); if (!el || el.hidden) return; if (e.key === 'Escape') { closeSheet(); e.preventDefault(); e.stopImmediatePropagation() } else if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopPropagation() }, true);

/* the button on the stage (shown once the 3D is up, in or out of the walk) */
function paintBtn() {
  var w = wrapEl(), st = w && w.querySelector('.h3-stage'); if (!st) return;
  var b = st.querySelector('.ka-btn');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'ka-btn tap'; b.setAttribute('aria-label', 'Island: every place on the trip, by day'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14c2-1 3-4 6-4s3 2 6 2 4-3 6-3" /><path d="M2 18c3 1 6 1 10 0s7-1 10 0" /></svg><span>Island</span>'; b.addEventListener('click', function (e) { e.stopPropagation(); var el = sheetEl(); if (el && !el.hidden) closeSheet(); else openSheet() }); b.addEventListener('pointerdown', function (e) { e.stopPropagation() }); st.appendChild(b) }
  var lab = hereId() ? (DEFS[cur.id].short || 'Island') : 'Island'; var sp = b.querySelector('span'); if (sp.textContent !== lab) sp.textContent = lab;
}
var tries = 0, iv = setInterval(function () { if (wrapEl() && wrapEl().querySelector('.h3-stage')) { paintBtn(); clearInterval(iv) } else if (++tries > 120) clearInterval(iv) }, 500);

/* the sidewalk out front: "Where to?" beats the rooftops' "Call an Uber" (d 2.4) and La Placita's own pill (2.5) */
SJHouse3D.act(function (r, W) {
  if (!W || W.beach || W.over || W.seat || W.lvl !== 'f1' || I.panel.id) return null;
  if (W.v > -12.6 || W.u < -5.5 || W.u > 7.5) return null;
  return { id: 'ka-where', label: 'Where to? · Island', d: 2.3, run: openSheet };
});

/* ---------- quests ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var Q = window.SJQuest; if (!Q) return;
  Q.define('k_island', { t: 'Get to 3 places on the Island', n: 3, reward: 'water', hint: 'The Island button on the 3D view, or "Where to?" on the sidewalk out front.', when: function () { var s = seen(); return Object.keys(DEFS).some(function (k) { return s[k] }) } });
  /* progress is the count of areas seen on this device (catches visits from before the quest existed) */
  setTimeout(function () { var s = seen(), n = Object.keys(DEFS).filter(function (k) { return s[k] }).length; if (n) try { Q.set('k_island', n) } catch (e) { } }, 0);
});

var H = { palm: palm, tint: tint, rnd: rnd, Kit: Kit, offset: offset, inPoly: inPoly, area2: area2, Route: Route, grid: grid, canvasTex: canvasTex, signTex: signTex, sky: sky, crowd: crowd, sparkleTex: sparkleTex, scene: scene, hitAny: hitAny, PH: PH, REDUCE: REDUCE };
window.SJArea = {
  add: function (d) { DEFS[d.id] = d; ORDER.push(d.id) },
  go: go, home: function (silent) { if (cur) back(silent) }, back: back, here: hereId, open: openSheet, close: closeSheet, seen: seen, day: day, quest: quest, emit: emit,
  places: PLACES, defs: DEFS, H: H, get going() { return going }
};
