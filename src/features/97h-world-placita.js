/* 97h-world-placita (r3-world): a second place you can go. La Placita de Santurce at night, the trip's Sat Mar 6 and
   Wed Mar 10 night out (data/trip.json: "placita"), ~2.5 km west of the house.
   How it plugs in: the beach walk machinery in 71h takes any object with the SJBeach3D interface on rec.beach. Going to
   La Placita swaps rec.beach for this scene (the real beach is kept and put back when you leave), so walking, the joystick,
   Back/Next stops, full screen and the shared action pill (SJHouse3D.act(fn, {beach:true})) all just work.
   Layout is ILLUSTRATIVE, not surveyed: the 1914 market building in the middle (shut at night), bars on every side (generic,
   no real names), string lights, plastic tables, a crowd, a salsa corner, a piragua cart, and Los Aguacates (the two giant
   avocado sculptures by Annex Burgos, verified). Everything merged or instanced; the crowd sways at ≤30 fps, still with
   reduced motion. Get there: the "Uber to La Placita" pill at the front gate / street, or SJWorld.placita(). Back: "Uber home". */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !window.SJHouse3D || !I) return;
var W0 = window.SJWorld = window.SJWorld || {};
var REDUCE = I.REDUCE, OU = 3000, OV = 0;   /* the square sits far east of the house in the house frame; the house hides itself past 55 m */
var PH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
var P = null, realBeach, going = false, sunSave = null;

function rnd(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

/* ---------- layout (local metres: x east, y north) ---------- */
var MKT = [-14, 14, 6, 24];                                  /* the market building */
var RING = [                                                  /* bar buildings round the square: [x0, x1, y0, y1, h, wall, sign, side] side = which face is the bar front */
  [-40, -31, 33, 41, 8.5, '#E58F6C', 'BAR', 's'], [-31, -21, 33, 41, 6.5, '#6FB7B0', 'CERVEZA FRÍA', 's'], [-21, -11, 33, 41, 10, '#F2D47A', 'PINCHOS', 's'],
  [-11, 0, 33, 41, 7, '#B9A6D6', 'BAR', 's'], [0, 9, 33, 41, 9, '#EFE6D6', 'TACOS', 's'], [9, 19, 33, 41, 6.5, '#E7735E', 'BAR', 's'], [19, 30, 33, 41, 8, '#8CC0DE', 'MOJITOS', 's'], [30, 40, 33, 41, 7, '#F0B36A', 'BAR', 's'],
  [-41, -32, 20, 33, 7.5, '#9FD3A8', 'BAR', 'e'], [-41, -32, 6, 20, 9.5, '#F4C6B8', 'KIOSKO', 'e'], [-41, -32, -8, 6, 6.5, '#7DB3D9', 'BAR', 'e'], [-41, -32, -22, -8, 8, '#E9D9A6', 'MOFONGO', 'e'],
  [32, 41, 20, 33, 8, '#D98A8A', 'BAR', 'w'], [32, 41, 6, 20, 6.5, '#A9CFC1', 'EMPANADILLAS', 'w'], [32, 41, -8, 6, 9, '#F1E0B0', 'BAR', 'w'], [32, 41, -22, -8, 7, '#C3B1D9', 'CERVEZA FRÍA', 'w'],
  [-41, -6, -31, -22, 6.5, '#E6CFB2', 'FARMACIA', 'n'], [6, 41, -31, -22, 7.5, '#BFD9C4', 'BAR', 'n']
];
var ROUTE = [[0, -27], [0, -12], [-3, -1], [-22, 2], [-24, 26], [-6, 28.5], [18, 28.5], [24, 8], [9, -2.5]];
var STOPS = [
  { id: 'drop', i: 0, yaw: 0, pitch: -3, t: 'La Placita · drop-off', x: 'Uber XL drop-off, ~2.5 km west of the house. La Placita de Santurce: the old market square, bars on every side. The trip is here Sat Mar 6 (after the house) and Wed Mar 10 till 1.' },
  { id: 'tables', i: 1, yaw: -10, pitch: -4, t: 'The square', x: 'Plastic tables and one loud speaker. Most people stand in the street with a cup.' },
  { id: 'aguacates', i: 2, yaw: -64, pitch: 2, t: 'Los Aguacates', x: 'The two giant avocados: "La Fruta Favorita" by Annex Burgos, public art in front of the 1914 market building. The market sells produce by day and is shut at night.' },
  { id: 'bars', i: 3, yaw: -90, pitch: 0, t: 'Bar windows', x: 'Walk up to any lit window: Medalla, Magna, a chichaíto.' },
  { id: 'salsa', i: 6, yaw: 60, pitch: 0, t: 'The salsa corner', x: 'Speakers on the corner. Salsa, then reggaetón, then salsa again. Walk into the middle to dance.' },
  { id: 'piragua', i: 8, yaw: 70, pitch: -6, t: 'Piragua cart', x: 'Shaved ice, syrup poured over the top.' }
];
var DANCE = [21, 24], CART = [11.2, -1.2], AGU = [[-8, 2.6], [-4.6, 1.6]];
var CUM = [0]; for (var ci = 1; ci < ROUTE.length; ci++) CUM.push(CUM[ci - 1] + Math.hypot(ROUTE[ci][0] - ROUTE[ci - 1][0], ROUTE[ci][1] - ROUTE[ci - 1][1]));
STOPS.forEach(function (s) { s.s = CUM[s.i] });

/* ---------- the scene (built once, on the first trip) ---------- */
function build(rec) {
  var T = rec.T, G = new T.Group(); G.name = 'placita'; G.position.set(OU, 0, -OV); G.visible = false; rec.root.add(G);
  var R1 = rnd(7), solids = [], mats = [];
  function lam(c, o) { var m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); mats.push(m); return m }
  function solid(x0, x1, y0, y1) { solids.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]) }

  /* merged vertex-coloured boxes: one draw call for all the masonry */
  var mp = [], mn = [], mc = [], tmpC = new T.Color();
  function box(x0, x1, y0, y1, z0, z1, col) {
    var g = new T.BoxGeometry(x1 - x0, z1 - z0, y1 - y0).toNonIndexed(); g.translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
    var p = g.attributes.position.array, n = g.attributes.normal.array; tmpC.set(col);
    for (var i = 0; i < p.length; i++) { mp.push(p[i]); mn.push(n[i]) }
    for (var k = 0; k < p.length / 3; k++) { var sh = n[k * 3 + 1] > 0.5 ? 1.0 : n[k * 3 + 1] < -0.5 ? 0.6 : 0.86; mc.push(tmpC.r * sh, tmpC.g * sh, tmpC.b * sh) }
    g.dispose();
  }
  /* ground: warm paving in the square, darker asphalt beyond */
  var gc = document.createElement('canvas'); gc.width = gc.height = 256; var gx = gc.getContext('2d');
  gx.fillStyle = '#8C8379'; gx.fillRect(0, 0, 256, 256); gx.strokeStyle = 'rgba(40,30,25,.35)'; gx.lineWidth = 2;
  for (var t = 0; t <= 256; t += 32) { gx.beginPath(); gx.moveTo(t, 0); gx.lineTo(t, 256); gx.stroke(); gx.beginPath(); gx.moveTo(0, t); gx.lineTo(256, t); gx.stroke() }
  for (var sp = 0; sp < 400; sp++) { gx.fillStyle = 'rgba(' + (R1() < 0.5 ? '255,240,220' : '30,20,15') + ',' + (0.03 + R1() * 0.05) + ')'; gx.fillRect(R1() * 256, R1() * 256, 3 + R1() * 8, 3 + R1() * 8) }
  var gt = new T.CanvasTexture(gc); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(30, 30); gt.colorSpace = T.SRGBColorSpace; gt.anisotropy = 4;
  var gnd = new T.Mesh(new T.PlaneGeometry(120, 120), lam('#ffffff', { map: gt })); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, 0.02, -5); gnd.receiveShadow = true; G.add(gnd);
  var far = new T.Mesh(new T.PlaneGeometry(900, 900), lam('#1B1A1E')); far.rotation.x = -Math.PI / 2; far.position.y = -0.02; G.add(far);
  /* curbs along the arrival street */
  box(-6.4, -6, -40, -22, 0, 0.14, '#BDB6AA'); box(6, 6.4, -40, -22, 0, 0.14, '#BDB6AA');

  /* the market: cream walls, terracotta cornice, arched openings (shut) */
  var mx0 = MKT[0], mx1 = MKT[1], my0 = MKT[2], my1 = MKT[3];
  box(mx0, mx1, my0, my1, 0, 7.2, '#EADFC6'); box(mx0 - 0.4, mx1 + 0.4, my0 - 0.4, my1 + 0.4, 7.2, 7.8, '#B4583C'); box(mx0 + 1, mx1 - 1, my0 + 1, my1 - 1, 7.8, 9.2, '#E2D5BA');
  box(mx0 + 0.6, mx1 - 0.6, my0 + 0.6, my1 - 0.6, 9.2, 9.6, '#B4583C'); box(mx0 - 0.25, mx1 + 0.25, my0 - 0.25, my1 + 0.25, 0, 0.7, '#CDBFA2');
  solid(mx0 - 0.3, mx1 + 0.3, my0 - 0.3, my1 + 0.3);
  /* arched doors: one canvas, mapped onto 4 facade planes */
  var ac = document.createElement('canvas'); ac.width = 512; ac.height = 128; var ax = ac.getContext('2d');
  ax.clearRect(0, 0, 512, 128);
  for (var a = 0; a < 6; a++) {
    var cx = 42 + a * 85; ax.fillStyle = '#3C3E3A'; ax.beginPath(); ax.moveTo(cx - 26, 124); ax.lineTo(cx - 26, 54); ax.arc(cx, 54, 26, Math.PI, 0); ax.lineTo(cx + 26, 124); ax.closePath(); ax.fill();
    ax.strokeStyle = '#6E5A48'; ax.lineWidth = 3; for (var sl = 0; sl < 6; sl++) { ax.beginPath(); ax.moveTo(cx - 24, 62 + sl * 10); ax.lineTo(cx + 24, 62 + sl * 10); ax.stroke() }
    ax.fillStyle = '#F2C66E'; ax.globalAlpha = 0.35; ax.beginPath(); ax.arc(cx, 54, 22, Math.PI, 0); ax.fill(); ax.globalAlpha = 1;
  }
  var at = new T.CanvasTexture(ac); at.colorSpace = T.SRGBColorSpace;
  var archM = new T.MeshLambertMaterial({ map: at, transparent: true, emissive: 0x000000 }); mats.push(archM);
  [[0, my0 - 0.01, 0, mx1 - mx0], [0, my1 + 0.01, Math.PI, mx1 - mx0], [mx0 - 0.01, (my0 + my1) / 2, -Math.PI / 2, my1 - my0], [mx1 + 0.01, (my0 + my1) / 2, Math.PI / 2, my1 - my0]].forEach(function (f) {
    var pl = new T.Mesh(new T.PlaneGeometry(f[3] * 0.92, 5.2), archM); pl.position.set(f[0], 3.1, -f[1]); pl.rotation.y = f[2]; G.add(pl);
  });
  /* a plain name band over the south door */
  var nm = signTex(T, 'PLAZA DEL MERCADO', '#EADFC6', '#5A3A28', 512);
  var nmP = new T.Mesh(new T.PlaneGeometry(9, 1.1), lam('#ffffff', { map: nm })); nmP.position.set(0, 6.4, -(my0 - 0.02)); G.add(nmP);   /* a plane faces +z = south by default */

  /* bar buildings: walls + a lit bar front (canvas: awning stripe, sign, warm interior, bottles) */
  var fronts = [];
  RING.forEach(function (b, bi) {
    var x0 = b[0], x1 = b[1], y0 = b[2], y1 = b[3], h = b[4];
    box(x0, x1, y0, y1, 0, h, b[5]); box(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, h, h + 0.35, '#F4F0E8'); solid(x0, x1, y0, y1);
    /* the face toward the square */
    var s = b[7], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = s === 'n' || s === 's' ? x1 - x0 : y1 - y0, fx, fy, ry;
    if (s === 's') { fx = cx; fy = y0 - 0.03; ry = 0 } else if (s === 'n') { fx = cx; fy = y1 + 0.03; ry = Math.PI } else if (s === 'e') { fx = x1 + 0.03; fy = cy; ry = Math.PI / 2 } else { fx = x0 - 0.03; fy = cy; ry = -Math.PI / 2 }
    var tex = barTex(T, b[6], bi);
    var fm = new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: true }); mats.push(fm);
    var fp = new T.Mesh(new T.PlaneGeometry(Math.min(w - 1.2, 8), 3.6), fm); fp.position.set(fx, 1.9, -fy); fp.rotation.y = ry; G.add(fp);
    var nx = s === 's' ? 0 : s === 'n' ? 0 : s === 'e' ? 1 : -1, ny = s === 's' ? -1 : s === 'n' ? 1 : 0;
    fronts.push({ x: fx + nx * 1.4, y: fy + ny * 1.4, fx: fx, fy: fy, sign: b[6] });
    /* upper windows: dim warm squares on the face */
    for (var f = 1; f < Math.floor(h / 3); f++) for (var k = 0; k < Math.max(1, Math.floor(w / 3.4)); k++) {
      var off = -w / 2 + 1.7 + k * 3.4, wx = s === 'n' || s === 's' ? cx + off : fx, wy = s === 'e' || s === 'w' ? cy + off : fy;
      if (Math.abs(off) > w / 2 - 1) continue;
      var lit = R1() < 0.45; box(wx - (s === 'e' || s === 'w' ? 0.06 : 0.6), wx + (s === 'e' || s === 'w' ? 0.06 : 0.6), wy - (s === 'n' || s === 's' ? 0.06 : 0.6), wy + (s === 'n' || s === 's' ? 0.06 : 0.6), f * 3 + 0.9, f * 3 + 2.3, lit ? '#F4CF86' : '#3B4148');
    }
  });

  /* Los Aguacates: two halves, pit up, on low plinths */
  var avG = new T.SphereGeometry(1, 20, 14), pitG = new T.SphereGeometry(1, 14, 10);
  var skin = lam('#3E5A22'), flesh = lam('#C9D77A'), pit = lam('#6B4226');
  AGU.forEach(function (p, i) {
    var g = new T.Group(); g.position.set(p[0], 0, -p[1]); g.rotation.set(0, i ? 0.6 : -0.4, i ? 0.25 : -0.2); G.add(g);
    var body = new T.Mesh(avG, skin); body.scale.set(1.25, 0.8, 1.6); body.position.y = 1.05; g.add(body);
    var face = new T.Mesh(new T.CircleGeometry(1, 24), flesh); face.scale.set(1.17, 1.5, 1); face.rotation.x = -Math.PI / 2; face.position.y = 1.06; g.add(face);
    var pt = new T.Mesh(pitG, pit); pt.scale.set(0.5, 0.42, 0.55); pt.position.set(0, 1.12, -0.3); g.add(pt);
    box(p[0] - 1.6, p[0] + 1.6, p[1] - 1.9, p[1] + 1.9, 0, 0.3, '#B9B0A2'); solid(p[0] - 1.5, p[0] + 1.5, p[1] - 1.7, p[1] + 1.7);
  });

  /* piragua cart: white box, umbrella, syrup bottles */
  box(CART[0] - 0.75, CART[0] + 0.75, CART[1] - 0.45, CART[1] + 0.45, 0.25, 1.05, '#F3F1EA'); box(CART[0] - 0.8, CART[0] + 0.8, CART[1] - 0.5, CART[1] + 0.5, 1.05, 1.1, '#9CA3A8');
  ['#C8202A', '#F2A93B', '#7A3C1A', '#E9E2D0', '#3D7A3A'].forEach(function (c, i) { box(CART[0] - 0.55 + i * 0.26, CART[0] - 0.47 + i * 0.26, CART[1] - 0.05, CART[1] + 0.05, 1.1, 1.38, c) });
  box(CART[0] - 0.03, CART[0] + 0.03, CART[1] + 0.35, CART[1] + 0.41, 1.1, 2.3, '#9CA3A8');
  var um = new T.Mesh(new T.ConeGeometry(1.2, 0.5, 8, 1, true), lam('#F0D9A0', { side: T.DoubleSide })); um.position.set(CART[0], 2.45, -(CART[1] + 0.38)); G.add(um);
  var cs = new T.Mesh(new T.PlaneGeometry(1.3, 0.42), lam('#ffffff', { map: signTex(T, 'PIRAGUAS', '#2E6F9E', '#FFFFFF', 256) })); cs.position.set(CART[0], 0.68, -(CART[1] - 0.47)); G.add(cs);
  solid(CART[0] - 0.85, CART[0] + 0.85, CART[1] - 0.55, CART[1] + 0.55);

  /* salsa corner: two speaker stacks + a folding table */
  [[DANCE[0] + 5.5, DANCE[1] + 5.5], [DANCE[0] - 4.5, DANCE[1] + 6.5]].forEach(function (p) { box(p[0] - 0.4, p[0] + 0.4, p[1] - 0.35, p[1] + 0.35, 0, 1.7, '#1D1E22'); solid(p[0] - 0.45, p[0] + 0.45, p[1] - 0.4, p[1] + 0.4) });
  box(DANCE[0] + 1, DANCE[0] + 2.8, DANCE[1] + 6, DANCE[1] + 6.7, 0.72, 0.76, '#E9E7E2'); solid(DANCE[0] + 0.9, DANCE[0] + 2.9, DANCE[1] + 5.9, DANCE[1] + 6.8);

  /* poles for the light strings */
  var poles = [];
  [[-8, -20], [8, -20], [-26, -18], [26, -18], [-26, 30], [26, 30], [-16, 30], [16, 30], [-28, 10], [28, 10]].forEach(function (p) { box(p[0] - 0.07, p[0] + 0.07, p[1] - 0.07, p[1] + 0.07, 0, 5.6, '#3A3D42'); solid(p[0] - 0.12, p[0] + 0.12, p[1] - 0.12, p[1] + 0.12); poles.push(p) });

  var mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(mp, 3)); mg.setAttribute('normal', new T.Float32BufferAttribute(mn, 3)); mg.setAttribute('color', new T.Float32BufferAttribute(mc, 3));
  var masonM = lam('#ffffff', { vertexColors: true }); var mason = new T.Mesh(mg, masonM); mason.receiveShadow = true; G.add(mason);

  /* string lights: catenaries between poles / walls, instanced bulbs */
  var spans = [[[-8, -20, 5.4], [8, -20, 5.4]], [[-26, -18, 5.4], [-8, -20, 5.4]], [[8, -20, 5.4], [26, -18, 5.4]], [[-26, -18, 5.4], [-14, 6, 6.5]], [[26, -18, 5.4], [14, 6, 6.5]],
    [[-26, 30, 5.4], [-16, 30, 5.4]], [[-16, 30, 5.4], [16, 30, 5.4]], [[16, 30, 5.4], [26, 30, 5.4]], [[-28, 10, 5.4], [-14, 16, 6.5]], [[28, 10, 5.4], [14, 16, 6.5]],
    [[-32, 0, 6], [-14, 8, 6.5]], [[32, 0, 6], [14, 8, 6.5]], [[-6, 33, 6.2], [-6, 24, 6.5]], [[6, 33, 6.2], [6, 24, 6.5]], [[-32, 26, 6], [-26, 30, 5.4]], [[32, 26, 6], [26, 30, 5.4]],
    [[-6, -22, 6], [-8, -20, 5.4]], [[6, -22, 6], [8, -20, 5.4]], [[-8, -20, 5.4], [-10, 6, 6.5]], [[8, -20, 5.4], [10, 6, 6.5]]];
  var bp = [], seg = [];
  spans.forEach(function (s) { var a = s[0], b = s[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(4, Math.round(L / 1.1)), sag = Math.min(1.4, L * 0.05), px, pz, py;
    for (var i = 0; i <= n; i++) { var f = i / n, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f - Math.sin(Math.PI * f) * sag; if (i) seg.push(px, pz, -py, x, z, -y); if (i && i < n) bp.push([x, z - 0.06, y]); px = x; py = y; pz = z } });
  var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(seg, 3)); G.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#2A2724' })));
  var bulbM = new T.MeshBasicMaterial({ color: '#FFD58A', toneMapped: false }); mats.push(bulbM);
  var bulbs = new T.InstancedMesh(new T.SphereGeometry(0.075, 6, 5), bulbM, bp.length), dm = new T.Object3D();
  bp.forEach(function (p, i) { dm.position.set(p[0], p[1], -p[2]); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix); bulbs.setColorAt(i, new T.Color(i % 7 === 3 ? '#FF9F7A' : i % 5 === 1 ? '#FFE9B8' : '#FFD58A')) });
  G.add(bulbs);

  /* plastic tables + chairs (white), instanced */
  var tables = [], R2 = rnd(21);
  for (var tx = -22; tx <= 22; tx += 5.5) for (var ty = -18; ty <= -5; ty += 5) { var x = tx + (R2() - 0.5) * 1.4, y = ty + (R2() - 0.5) * 1.4; if (Math.abs(x) < 2.6 || Math.abs(x - CART[0]) < 2.4 && Math.abs(y - CART[1]) < 3) continue; tables.push([x, y]) }
  var tg = new T.CylinderGeometry(0.42, 0.42, 0.04, 14); tg.translate(0, 0.72, 0); var lg = new T.CylinderGeometry(0.05, 0.12, 0.72, 6); lg.translate(0, 0.36, 0);
  var cg = new T.BoxGeometry(0.42, 0.05, 0.42); cg.translate(0, 0.44, 0); var cbk = new T.BoxGeometry(0.42, 0.42, 0.05); cbk.translate(0, 0.66, 0.2);
  var white = lam('#EEEDE8'), tI = new T.InstancedMesh(tg, white, tables.length), lI = new T.InstancedMesh(lg, white, tables.length), chI = new T.InstancedMesh(cg, white, tables.length * 3), cbI = new T.InstancedMesh(cbk, white, tables.length * 3);
  tables.forEach(function (p, i) {
    dm.position.set(p[0], 0, -p[1]); dm.rotation.set(0, 0, 0); dm.updateMatrix(); tI.setMatrixAt(i, dm.matrix); lI.setMatrixAt(i, dm.matrix); solid(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5);
    for (var c = 0; c < 3; c++) { var ang = c * 2.1 + R2() * 0.5; dm.position.set(p[0] + Math.sin(ang) * 0.75, 0, -(p[1] + Math.cos(ang) * 0.75)); dm.rotation.set(0, ang, 0); dm.updateMatrix(); chI.setMatrixAt(i * 3 + c, dm.matrix); cbI.setMatrixAt(i * 3 + c, dm.matrix) }
  });
  [tI, lI, chI, cbI].forEach(function (m) { G.add(m) });

  /* the crowd: one merged figure (legs, body, head), instanced, coloured; some dance in the salsa corner */
  var fig = mergeGeo(T, [[new T.CylinderGeometry(0.13, 0.11, 0.85, 6), 0, 0.43, 0, '#3A3D46'], [new T.CylinderGeometry(0.2, 0.15, 0.62, 7), 0, 1.16, 0, '#ffffff']]), headG = new T.SphereGeometry(0.12, 8, 6); headG.translate(0, 1.6, 0);
  var people = [], R3 = rnd(5), tries = 0, N = PH ? 72 : 150;
  function free(x, y) {
    if (x < -30.5 || x > 30.5 || y < -21 || y > 31.5) return false;
    if (x > MKT[0] - 1 && x < MKT[1] + 1 && y > MKT[2] - 1 && y < MKT[3] + 1) return false;
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (x > s[0] - 0.5 && x < s[1] + 0.5 && y > s[2] - 0.5 && y < s[3] + 0.5) return false }
    if (projectL(x, y).d < 1.6) return false;
    for (var k = 0; k < people.length; k++) if (Math.abs(people[k][0] - x) < 0.42 && Math.abs(people[k][1] - y) < 0.42) return false;
    return true;
  }
  /* people stand in groups of 3-6 facing in (round a table, at a bar window, out in the square); dancers in pairs.
     height 1.55-1.90 m, build varies */
  function add(x, y, yaw, dance) { if (people.length < N && free(x, y)) { people.push([x, y, yaw, dance, R3() * 6.28, 0.89 + R3() * 0.2, 0.88 + R3() * 0.3]); return 1 } return 0 }
  /* two groups just past the drop-off so the first view (and the phone's) isn't bare paving */
  [[-2.7, -16.8, 5], [2.9, -15.6, 4]].forEach(function (g) { for (var m = 0; m < g[2]; m++) { var ang = m * 6.28 / g[2] + 0.4; add(g[0] + Math.sin(ang) * 0.85, g[1] + Math.cos(ang) * 0.85, ang + Math.PI, 0) } });
  while (people.length < N && tries++ < 1400) {
    var zone = R3(), cx, cy, n;
    if (zone < 0.22) {                                                              /* salsa pair */
      cx = DANCE[0] + (R3() - 0.5) * 9; cy = DANCE[1] + (R3() - 0.5) * 6; var a0 = R3() * 6.28, dx = Math.sin(a0) * 0.33, dy = Math.cos(a0) * 0.33;
      if (free(cx + dx, cy + dy) && free(cx - dx, cy - dy)) { add(cx + dx, cy + dy, a0 + Math.PI, 1); add(cx - dx, cy - dy, a0, 1) }
      continue;
    }
    if (zone < 0.55) { var fr = fronts[Math.floor(R3() * fronts.length)]; var off = 0.9 + R3() * 1.4; cx = fr.x + (fr.x - fr.fx) / 1.4 * off + (R3() - 0.5) * 3; cy = fr.y + (fr.y - fr.fy) / 1.4 * off + (R3() - 0.5) * 3 }
    else if (zone < 0.75 && tables.length) { var tb = tables[Math.floor(R3() * tables.length)]; cx = tb[0]; cy = tb[1] }
    else if (zone < 0.9) { cx = (R3() - 0.5) * 26; cy = -4 + R3() * 8.5 }                    /* in front of the market */
    else { cx = (R3() - 0.5) * 54; cy = -19 + R3() * 48 }
    n = 3 + Math.floor(R3() * 4); var rad = 0.55 + n * 0.09 + (zone >= 0.55 && zone < 0.75 ? 0.45 : 0), a1 = R3() * 6.28;
    for (var m = 0; m < n; m++) {
      var ang = a1 + m * 6.28 / n + (R3() - 0.5) * 0.5, rr = rad * (0.85 + R3() * 0.3), px = cx + Math.sin(ang) * rr, py = cy + Math.cos(ang) * rr;
      add(px, py, ang + Math.PI + (R3() - 0.5) * 0.6, 0);
    }
  }
  var shirts = ['#E8E4DA', '#1F2937', '#C8463A', '#2F6F9E', '#F2C14E', '#6BA368', '#E58FA8', '#ffffff', '#8C5BB0', '#F08A4B'], skins = ['#8A5A3C', '#C99A73', '#6B4430', '#E0B48F', '#A9714D'];
  var crowd = new T.InstancedMesh(fig, lam('#ffffff', { vertexColors: true }), people.length);
  var heads = new T.InstancedMesh(headG, lam('#ffffff'), people.length);
  var pc = new T.Color();
  people.forEach(function (p, i) { pc.set(shirts[i % shirts.length]); crowd.setColorAt(i, pc); pc.set(skins[(i * 7) % skins.length]); heads.setColorAt(i, pc); solid(p[0] - 0.22, p[0] + 0.22, p[1] - 0.22, p[1] + 0.22) });
  crowd.instanceMatrix.setUsage(T.DynamicDrawUsage); heads.instanceMatrix.setUsage(T.DynamicDrawUsage); G.add(crowd); G.add(heads);
  function pose(t) {
    for (var i = 0; i < people.length; i++) {
      var p = people[i], d = p[3] && !REDUCE, ph = p[4];
      dm.position.set(p[0], d ? Math.abs(Math.sin(t * 4.2 + ph)) * 0.06 : 0, -p[1]); dm.rotation.set(d ? Math.sin(t * 2.1 + ph) * 0.06 : 0, p[2] + (d ? Math.sin(t * 2.1 + ph) * 0.5 : Math.sin(t * 0.3 + ph) * 0.08), d ? Math.cos(t * 2.1 + ph) * 0.05 : 0); dm.scale.set(p[6], p[5], p[6]); dm.updateMatrix();
      crowd.setMatrixAt(i, dm.matrix); heads.setMatrixAt(i, dm.matrix);
    }
    crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  }
  pose(0);

  /* sky: night dome, warm city glow low down */
  var sky = new T.Mesh(new T.SphereGeometry(800, 20, 10), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
  var sp2 = sky.geometry.attributes.position, sc = [], zen = new T.Color('#070D18'), hor = new T.Color('#3A2E36');
  for (var si = 0; si < sp2.count; si++) { var yy = Math.max(0, sp2.getY(si) / 800), c3 = hor.clone().lerp(zen, Math.pow(yy, 0.45)); sc.push(c3.r, c3.g, c3.b) }
  sky.geometry.setAttribute('color', new T.Float32BufferAttribute(sc, 3)); sky.renderOrder = -1; sky.frustumCulled = false; mats.push(sky.material); G.add(sky);
  /* a warm fill so the square reads at night without real lights */
  var hemi = new T.HemisphereLight('#FFC98A', '#2A2230', 1.25); hemi.position.set(0, 20, 0); G.add(hemi);

  var pin = new T.Group(); pin.userData.ribbon = new T.Group(); pin.visible = false;
  var proxy = new T.Group();
  var fog = new T.Fog('#2A2430', 40, 190), bg = new T.Color('#141019');

  function L(u, v) { return [u - OU, v - OV] }
  function okL(x, y, r) {
    if (x < -31 || x > 31 || y < -38 || y > 32.2) return false;
    if (y < -22 && Math.abs(x) > 5.8) return false;
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (x > s[0] - r && x < s[1] + r && y > s[2] - r && y < s[3] + r) return false }
    return true;
  }
  function areaL(x, y) {
    if (y < -22) return 'Drop-off street';
    if (Math.hypot(x - DANCE[0], y - DANCE[1]) < 6) return 'Salsa corner';
    if (Math.hypot(x - CART[0], y - CART[1]) < 3) return 'Piragua cart';
    if (Math.hypot(x - (AGU[0][0] + AGU[1][0]) / 2, y - (AGU[0][1] + AGU[1][1]) / 2) < 4.5) return 'Los Aguacates';
    if (x < -24 || x > 24 || y > 27) return 'Bar windows';
    if (y > MKT[2] - 2 && x > MKT[0] - 3 && x < MKT[1] + 3) return 'The market';
    return 'La Placita';
  }
  var B = {
    group: G, proxy: proxy, pin: pin, total: CUM[CUM.length - 1], stops: STOPS, sea: -99, stats: { place: 'La Placita' }, placita: true,
    ground: function () { return 0.04 },
    ok: function (u, v, r) { var l = L(u, v); return okL(l[0], l[1], r || 0.25) },
    area: function (u, v) { var l = L(u, v); return areaL(l[0], l[1]) },
    at: function (s) { var p = atL(s); return [p[0] + OU, p[1] + OV, p[2]] },
    project: function (u, v) { var l = L(u, v); return projectL(l[0], l[1]) },
    shoreV: function () { return 1e6 },
    tick: function (t) { if (!REDUCE && rec.walk && rec.walk.beach && (t - (B._pt || 0)) > 0.033) { B._pt = t; pose(t) } },
    night: function () { },
    dispose: function () { G.traverse(function (o) { if (o.geometry) o.geometry.dispose() }); mats.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose() }); rec.root.remove(G) },
    fog: fog, bg: bg, fronts: fronts, local: L
  };
  return B;
}
function atL(s) {
  s = Math.max(0, Math.min(CUM[CUM.length - 1], s));
  for (var i = 1; i < ROUTE.length; i++) if (s <= CUM[i] || i === ROUTE.length - 1) {
    var a = ROUTE[i - 1], b = ROUTE[i], L = CUM[i] - CUM[i - 1] || 1, f = Math.max(0, Math.min(1, (s - CUM[i - 1]) / L));
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI];
  }
}
function projectL(x, y) {
  var best = 1e9, bs = 0;
  for (var i = 1; i < ROUTE.length; i++) { var a = ROUTE[i - 1], b = ROUTE[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) { best = d; bs = CUM[i - 1] + t * (CUM[i] - CUM[i - 1]) } }
  return { s: bs, d: best };
}
function mergeGeo(T, list) {
  var p = [], n = [], c = [], col = new T.Color();
  list.forEach(function (it) { var g = it[0].toNonIndexed(); g.translate(it[1], it[2], it[3]); col.set(it[4]); var a = g.attributes.position.array, b = g.attributes.normal.array; for (var i = 0; i < a.length; i++) { p.push(a[i]); n.push(b[i]) } for (var k = 0; k < a.length / 3; k++) c.push(col.r, col.g, col.b); g.dispose(); it[0].dispose() });
  var m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(p, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); m.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return m;
}
function signTex(T, text, bg, fg, w) {
  var c = document.createElement('canvas'); c.width = w; c.height = 64; var x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, 64); x.fillStyle = fg; x.font = '700 34px ' + I.SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 34);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
var AWN = [['#C8463A', '#F4EFE6'], ['#2F6F9E', '#F4EFE6'], ['#3D7A3A', '#F4EFE6'], ['#E0A030', '#3A2A1A']];
function barTex(T, sign, k) {
  var c = document.createElement('canvas'); c.width = 512; c.height = 256; var x = c.getContext('2d'), aw = AWN[k % AWN.length]; x.scale(2, 2);
  x.fillStyle = '#F6C77E'; x.fillRect(0, 0, 256, 128);                          /* warm interior */
  var gr = x.createLinearGradient(0, 30, 0, 128); gr.addColorStop(0, 'rgba(255,214,150,0)'); gr.addColorStop(1, 'rgba(120,60,20,.55)'); x.fillStyle = gr; x.fillRect(0, 30, 256, 98);
  x.fillStyle = '#5A3A22'; x.fillRect(0, 54, 256, 4); x.fillRect(0, 76, 256, 4);  /* back shelves */
  for (var i = 0; i < 26; i++) { x.fillStyle = ['#2E6B3A', '#7A2E1E', '#E8E0C8', '#A9741E', '#1F3F8C'][i % 5]; x.fillRect(10 + i * 9.4, 40 + (i % 3), 5, 14); x.fillRect(14 + i * 9.1, 62, 5, 14) }
  x.fillStyle = '#3A2A1E'; x.fillRect(0, 98, 256, 30);                          /* bar counter */
  x.fillStyle = '#C9A46A'; x.fillRect(0, 96, 256, 5);
  for (var s = 0; s < 8; s++) { x.fillStyle = s % 2 ? aw[1] : aw[0]; x.fillRect(s * 32, 0, 32, 26) }   /* awning */
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 26, 256, 3);
  x.fillStyle = '#1A1512'; x.fillRect(48, 4, 160, 20); x.fillStyle = '#FFE7B0'; x.font = '700 15px ' + I.SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sign, 128, 15);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- going there and back ---------- */
function fade(on, text) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.wh-fade'); if (!el) { el = document.createElement('div'); el.className = 'wh-fade'; el.innerHTML = '<b></b><small></small>'; st.appendChild(el) }
  if (text) { el.querySelector('b').textContent = text[0]; el.querySelector('small').textContent = text[1] || '' }
  el.classList.toggle('on', !!on);
}
function wrapEl() { return document.getElementById('sjHouse3d') }
function rec() { return SJHouse3D._R }
function isFs() { return !!document.querySelector('#sjHouse3d .h3-stage.fs') }
function keepFs(was) { if (was && !isFs()) { var b = document.querySelector('#sjHouse3d [data-h3t=fs]'); if (b) b.click() } }
function go() {
  var r = rec(); if (!r || going) return; going = true; var fs0 = isFs();
  fade(true, ['Uber XL · about 8 min', 'Calle Loíza west, then into Santurce. La Placita de Santurce.']);
  setTimeout(function () {
    try {
      if (!P) P = build(r);
      if (r.beach !== P) realBeach = r.beach;
      if (r.walk) SJHouse3D.walkExit();
      r.beach = P;
      SJHouse3D.beach(0).then(function () {
        var w = wrapEl(); if (w) w.classList.add('wplac'); keepFs(fs0);
        night(r, true); SJHouse3D.req();
        setTimeout(function () { fade(false); going = false; var dd = 0; try { dd = window.SJClock && SJClock.day ? SJClock.day() : 0 } catch (e) { } I.say(dd === 0 ? 'La Placita. Saturday night.' : 'La Placita.', 3200) }, 250);
        try { window.SJQuest && SJQuest.progress('area2') } catch (e) { }
        try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'placita', ev: 'arrive' } })) } catch (e) { }
      }).catch(function (e) { console.warn('placita', e); back(true) });
    } catch (e) { console.warn('placita', e); going = false; fade(false) }
  }, REDUCE ? 50 : 650);
}
function back(silent) {
  var r = rec(); if (!r) return;
  if (!silent) fade(true, ['Uber XL home · about 8 min', 'Back to 2157 Calle Loíza.']); var fs0 = isFs();
  setTimeout(function () {
    if (r.walk && r.beach === P) SJHouse3D.walkExit();
    restore(r);
    SJHouse3D.walk(0); keepFs(fs0);
    setTimeout(function () { fade(false); going = false; if (!silent) I.say('Home.', 2400) }, 250);
  }, silent || REDUCE ? 30 : 600);
}
function restore(r) {
  if (r.beach === P) { r.beach = realBeach; if (P) P.group.visible = false }
  var w = wrapEl(); if (w) w.classList.remove('wplac');
  night(r, false);
}
function night(r, on) {
  if (on) {
    if (!sunSave) sunSave = { s: r.sun.intensity, a: r.amb.intensity, h: r.hemi ? r.hemi.intensity : 0 };
    r.sun.intensity = 0.15; r.amb.intensity = 0.35; if (r.hemi) r.hemi.intensity = 0.15;
    r.scene.fog = P.fog; r.scene.background = P.bg;
  } else if (sunSave) { r.sun.intensity = sunSave.s; r.amb.intensity = sunSave.a; if (r.hemi) r.hemi.intensity = sunSave.h; sunSave = null }
}
/* keep the night on (71h re-applies its beach fog on theme change) and clean up if the walk ends some other way */
SJHouse3D.hook(function (r) {
  if (!P) return false;
  var here = r.beach === P && r.walk && r.walk.beach;
  if (here) { if (r.scene.fog !== P.fog) { r.scene.fog = P.fog; r.scene.background = P.bg } if (sunSave && r.sun.intensity !== 0.15) r.sun.intensity = 0.15 }
  else if (r.beach === P && !going) restore(r);
  return false;
});
W0.placita = go; W0.placitaHome = back; W0.inPlacita = function () { var r = rec(); return !!(r && P && r.beach === P && r.walk) };

/* ---------- things to do (shared pill; {beach:true} so it's polled out here) ---------- */
function here(r, W) { return P && r.beach === P && W && W.beach && !W.over }
function loc(W) { return [W.u - OU, W.v - OV] }
var BARDRINKS = [['beer', 'Medalla'], ['magna', 'Magna'], ['chichaito', 'Chichaíto'], ['water', 'Water']];
function barPanel() {
  I.panel.open('pbar', {
    beach: true, title: 'Bar window',
    line: 'Loud. Point at what you want.',
    chips: BARDRINKS.map(function (d) { return { k: d[0], label: d[1], sw: d[0] === 'water' ? '#BFE3F0' : d[0] === 'chichaito' ? '#E9D9A6' : (W0.BEERS && W0.BEERS[d[0]] ? W0.BEERS[d[0]].sw : '#ccc') } }).concat([{ k: 'x', label: 'Never mind' }]),
    near: function (r, W) { return here(r, W) && nearFront(W) },
    pick: function (k) {
      if (k === 'x') { I.panel.close(); return }
      if (k === 'water') { try { window.SJDrunk && SJDrunk.sober(1.5) } catch (e) { } I.say('Water.', 2200); return }
      if (k === 'chichaito') { try { window.SJDrunk && SJDrunk.add(1.3, 'chichaíto') } catch (e) { } try { window.SJInv && SJInv.has && 0 } catch (e) { } I.snd('sip'); I.say('Chichaíto: anise and rum, one shot. Gone.', 2400); try { document.dispatchEvent(new CustomEvent('sj:drink', { detail: { kind: 'chichaito', name: 'Chichaíto', abv: 30, from: 'placita' } })) } catch (e) { } return }
      if (W0.give) { W0.give.src = 'placita'; W0.give(k) } I.snd('can'); I.say((k === 'beer' ? 'Medalla. Cold.' : 'Magna. 5.5%.'), 2200); I.panel.close();
    }
  });
}
function nearFront(W) { if (!P) return null; var l = loc(W), best = null, bd = 2.6; P.fronts.forEach(function (f) { var d = Math.hypot(l[0] - f.x, l[1] - f.y); if (d < bd) { bd = d; best = f } }); return best }
var dance = null;
SJHouse3D.act(function (r, W) {
  if (!here(r, W) || I.panel.id) return null;
  var l = loc(W);
  if (l[1] < -22) return { id: 'pl-home', label: 'Uber home', d: 1.5, run: function () { back() } };
  var f = nearFront(W);
  if (f && SJHouse3D.facing(W, f.fx + OU, f.fy + OV) < 60) return { id: 'pl-bar', label: 'Order at the bar', d: 0.6, run: barPanel };
  var dc = Math.hypot(l[0] - CART[0], l[1] - CART[1]);
  if (dc < 2.3) return { id: 'pl-pir', label: 'Get a piragua', d: dc, run: piragua };
  if (Math.hypot(l[0] - DANCE[0], l[1] - DANCE[1]) < 4.5) return { id: 'pl-dance', label: dance ? 'Stop dancing' : 'Dance', d: 1, run: toggleDance };
  var da = Math.min(Math.hypot(l[0] - AGU[0][0], l[1] - AGU[0][1]), Math.hypot(l[0] - AGU[1][0], l[1] - AGU[1][1]));
  if (da < 4 && !W0._aguPic) return { id: 'pl-agu', label: 'Photo with the avocados', d: da, run: function () { W0._aguPic = 1; I.snd('click'); I.say('Photo taken.', 2600); flash(); try { window.SJInv && SJInv.get && SJInv.get('pl_photo') && SJInv.add('pl_photo') } catch (e) { } } };
  return null;
}, { beach: true });
function flash() { var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st || REDUCE) return; var f = document.createElement('div'); f.className = 'wh-flash'; st.appendChild(f); setTimeout(function () { f.remove() }, 450) }
function piragua() {
  var r = rec(); I.snd('ice');
  var flv = ['tamarindo', 'coco', 'frambuesa', 'parcha'][Math.floor(Math.random() * 4)];
  var kept = false; try { if (window.SJInv && SJInv.get && SJInv.get('piragua')) { kept = SJInv.add('piragua') > 0 } } catch (e) { }
  if (!kept) { try { window.SJDrunk && SJDrunk.sober(1) } catch (e) { } }
  try { window.SJQuest && SJQuest.progress('piragua') } catch (e) { }
  I.say('Piragua, ' + flv + '. ' + (kept ? 'In your bag. It will melt.' : 'Gone.'), 2600);
}
function toggleDance() {
  var r = rec(); if (!r || !r.walk) return;
  if (dance) { dance = null; I.say('Done.', 2000); return }
  dance = { t0: performance.now(), yaw: r.walk.yaw, u: r.walk.u, v: r.walk.v };
  I.say(['Salsa. Count to eight, start over.', 'Right foot back on 2.', 'Reggaetón now. Same move.'][Math.floor(Math.random() * 3)], 2600);
  try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'placita', ev: 'dance' } })) } catch (e) { }
  SJHouse3D.req();
}
SJHouse3D.hook(function (r, now) {
  if (!dance) return false; var W = r.walk;
  if (!W || r.beach !== P || Math.hypot(W.u - dance.u, W.v - dance.v) > 0.6) { dance = null; return false }
  if (REDUCE) return false;
  var t = (now - dance.t0) / 1000; W.yaw = dance.yaw + Math.sin(t * 2.2) * 9; W.pitch = Math.sin(t * 4.4) * 2.5 - 2;
  if (t > 14) { dance = null; I.say('Done.', 2000) }
  return true;
});

/* ---------- the way there: at the front gate / street in the house walk ---------- */
SJHouse3D.act(function (r, W) {
  if (!W || W.beach || W.over || W.seat || W.lvl !== 'f1' || I.panel.id) return null;
  if (W.v > -12.6 || W.u < -5.5 || W.u > 7.5) return null;   /* the sidewalk in front of the house */
  return { id: 'pl-go', label: 'Uber to La Placita', d: 2.5, run: go };
});
