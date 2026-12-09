/* 97h-world-house (r3-world): more inside and outside the house. Every piece is a guess at how a party house for 12 is
   dressed (none of it is in the listing photos) and sits on a free spot: against walls, out of doorways and walk lines.
   Inside: ceiling fans (spin only while you're under one, ~30 fps, still with reduced motion; tap to switch off), art in the
   two living rooms, monstera pots, beach bags by the downstairs door, a board-games shelf upstairs, a speaker you can
   play/stop (a quiet dembow loop only if the site's sound is on), a bar cart on the patio.
   Outside: a hammock behind the blue back building, an outdoor shower on its pool-side wall (rinse off = a notch off the
   meter), a flamingo float on the mural wall and a pizza-slice float in the pool, a spikeball net on the front pad, two
   tall palms over the back wall that sway, and the two placeholder blob plants are re-done as a palm + shrubs.
   House frame: u across, v front → back, z = -v; group frames: floor = 0 (f1, f2), yard ground ≈ 0.08. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D) return;
var W0 = window.SJWorld = window.SJWorld || {};
var REDUCE = I.REDUCE;
var S = null;   /* per-record bits */
var FANS = [['f1', -2.4, -2.6], ['f1', 1.8, -5.0], ['f1', 2.3, 3.45], ['f1', 2.3, 6.0], ['f1', -2.4, 5.8], ['f2', 1.9, -4.5], ['f2', -2.4, -4.0], ['f2', -1.85, 5.8], ['f2', 2.4, 5.1]];
var BAG = { u: -4.02, v: 0.62 }, SPK = { u: -4.02, v: -2.1 }, SHELF = { u: -0.37, v0: -4.9, v1: -4.0 }, CART = { u: -2.2, v: 7.52 };
var HAM = { u0: 4.25, u1: 7.0, v: 22.9 }, SHW = { u: 3.72, v: 20.95 }, SPIKE = { u: 2.0, v: -10.3 };
var PALMS = [[6.4, 25.4, 8.5], [-3.4, 25.2, 7.2]];

function canvasTex(r, k, w, h, draw) { return I.tex(r, 'wh_' + k, w, h, draw) }
I.ready(function (r, T) {
  var M = I.mat, f1 = r.groups.f1, f2 = r.groups.f2 || r.groups.f1, yard = r.groups.yard || r.root;
  var G1 = new T.Group(), G2 = new T.Group(), GY = new T.Group(); G1.name = G2.name = GY.name = 'whHouse'; f1.add(G1); f2.add(G2); yard.add(GY);
  S = { r: r, fans: [], spin: 0, play: false, floats: [], palms: [] };
  function bx(w, h, d, m, u, y, v, p, ry) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(u, y, -v); if (ry) b.rotation.y = ry; (p || G1).add(b); return b }
  function cyl(rt, rb, h, m, u, y, v, p, seg) { var c = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 12), m); c.position.set(u, y, -v); (p || G1).add(c); return c }

  /* ---- ceiling fans: white hub + 4 wood blades, merged into one spinning mesh each ---- */
  var bladeM = M(r, 'whBlade', '#C9B79C', { r: 0.6 }), hubM = M(r, 'whHub', '#F2F2EE', { r: 0.4, m: 0.2 });
  var bladeG = new T.BoxGeometry(0.62, 0.012, 0.12); bladeG.translate(0.42, 0, 0);
  FANS.forEach(function (f) {
    var p = f[0] === 'f2' ? G2 : G1, g = new T.Group(); g.position.set(f[1], 2.6, -f[2]); p.add(g);
    cyl(0.018, 0.018, 0.16, hubM, 0, 0.1, 0, g, 6); cyl(0.09, 0.07, 0.08, hubM, 0, 0, 0, g);
    var rot = new T.Group(); g.add(rot);
    for (var i = 0; i < 4; i++) { var b = new T.Mesh(bladeG, bladeM); b.rotation.y = i * Math.PI / 2; b.rotation.x = 0.12; b.position.y = -0.02; rot.add(b) }
    S.fans.push({ lvl: f[0], u: f[1], v: f[2], rot: rot, on: true, a: f[1] * 3 });
  });

  /* ---- art: two framed prints, our own (a horizon in stripes; a palm-frond line drawing) ---- */
  var art1 = canvasTex(r, 'art1', 384, 256, function (g, w, h) {
    var bands = ['#F4E7D0', '#F2C9A0', '#E89A7A', '#7FC4C4', '#3E8FA3', '#1F5E73', '#D9C3A0'], hs = [0.22, 0.1, 0.08, 0.14, 0.12, 0.14, 0.2], y = 0;
    bands.forEach(function (c, i) { g.fillStyle = c; g.fillRect(0, y, w, h * hs[i] + 1); y += h * hs[i] });
    g.fillStyle = '#F7D58A'; g.beginPath(); g.arc(w * 0.68, h * 0.3, 26, 0, Math.PI * 2); g.fill();
  });
  var art2 = canvasTex(r, 'art2', 256, 320, function (g, w, h) {
    g.fillStyle = '#F3EFE6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2F5D4A'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * 0.46, h * 0.5, w * 0.58, h * 0.12); g.stroke();
    for (var i = 0; i < 16; i++) { var t = 0.15 + i * 0.045, x = w * (0.5 + 0.08 * t * 1.6), y = h * (0.92 - t * 0.85), s = i % 2 ? 1 : -1, L = 70 - i * 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * L * 0.6, y - 18, x + s * L, y + 14); g.stroke() }
  });
  var frameM = M(r, 'whFrame', '#2B2622', { r: 0.5 });
  function art(t, w, h, u, y, v, ry, p) { var g = new T.Group(); g.position.set(u, y, -v); g.rotation.y = ry; (p || G1).add(g); bx(w + 0.06, h + 0.06, 0.03, frameM, 0, 0, 0, g); var pl = new T.Mesh(new T.PlaneGeometry(w, h), M(r, 'whArt_' + t.uuid, '#ffffff', { map: t, r: 0.85 })); pl.position.z = 0.017; g.add(pl) }
  art(art1, 1.2, 0.8, -0.63, 1.65, -3.35, -Math.PI / 2);                 /* downstairs, over the sofa */
  art(art2, 0.6, 0.75, -0.47, 1.6, -3.4, Math.PI / 2, G2);               /* upstairs living, west wall */

  /* ---- monstera pots: terracotta pot, 7 split leaves ---- */
  var potM = M(r, 'whPot', '#B5653F', { r: 0.8 }), leafM = M(r, 'whLeaf', '#2F6B3A', { r: 0.7, ds: 1 });
  var leafG = new T.CircleGeometry(0.16, 10); leafG.scale(1, 1.25, 1);
  function monstera(u, v, p) {
    var g = new T.Group(); g.position.set(u, 0, -v); (p || G1).add(g);
    cyl(0.17, 0.13, 0.32, potM, 0, 0.16, 0, g);
    for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2, l = new T.Mesh(leafG, leafM); l.position.set(Math.cos(a) * 0.2, 0.55 + (i % 3) * 0.14, Math.sin(a) * 0.2); l.rotation.set(-0.9 - (i % 2) * 0.3, -a + Math.PI / 2, 0); g.add(l) }
    return g;
  }
  monstera(-3.95, -0.55); SJHouse3D.solid(-4.15, -3.75, -0.75, -0.35);
  monstera(3.95, -5.75, G2); SJHouse3D.solid(3.75, 4.15, -5.95, -5.55, 'f2');

  /* ---- beach bags by the downstairs door (against the wall, not solid) ---- */
  var stripe = canvasTex(r, 'tote', 64, 64, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#F4EFE6' : '#2F6F9E'; g.fillRect(0, i * 8, 64, 8) } });
  var tote = bx(0.42, 0.36, 0.16, M(r, 'whTote', '#ffffff', { map: stripe }), BAG.u, 0.2, BAG.v, G1, Math.PI / 2 + 0.1);
  var mesh = bx(0.36, 0.3, 0.18, M(r, 'whMesh', '#E8705A', { r: 0.9 }), BAG.u + 0.02, 0.15, BAG.v + 0.42, G1, Math.PI / 2 - 0.15);
  var ball = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), M(r, 'whBall', '#F2C14E')); ball.position.set(BAG.u + 0.04, 0.34, -(BAG.v + 0.42)); G1.add(ball);

  /* ---- speaker (cylinder, fabric grille, light ring) ---- */
  var spk = new T.Group(); spk.position.set(SPK.u, 0, -SPK.v); G1.add(spk);
  cyl(0.085, 0.085, 0.3, M(r, 'whSpk', '#2A2D31', { r: 0.9 }), 0, 0.15, 0, spk, 16);
  var ringM = new T.MeshBasicMaterial({ color: '#3A3F44', toneMapped: false }); S.ringM = ringM;
  var ring = new T.Mesh(new T.TorusGeometry(0.075, 0.008, 6, 20), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.302; spk.add(ring); S.spk = spk;

  /* ---- board games shelf, upstairs living (west wall) ---- */
  var sh = new T.Group(); sh.position.set(SHELF.u, 0, -(SHELF.v0 + SHELF.v1) / 2); G2.add(sh);
  var wood = M(r, 'whWood', '#8A6A4A', { r: 0.7 }), L = SHELF.v1 - SHELF.v0;
  [0, 0.42, 0.84, 1.26].forEach(function (y) { bx(0.3, 0.025, L, wood, 0, y + 0.0125, 0, sh) });
  bx(0.3, 1.28, 0.025, wood, 0, 0.64, -L / 2, sh); bx(0.3, 1.28, 0.025, wood, 0, 0.64, L / 2, sh);
  var GAMES = [['#C8202A', 0.06, 0.26, 'UNO'], ['#E9D2A8', 0.1, 0.22, 'JENGA'], ['#1F2937', 0.05, 0.28, 'CARDS'], ['#2F6F9E', 0.07, 0.3, 'CODENAMES'], ['#F2C14E', 0.06, 0.24, ''], ['#3D7A3A', 0.08, 0.3, ''], ['#E8705A', 0.05, 0.26, ''], ['#8C5BB0', 0.06, 0.22, '']];
  var z = -L / 2 + 0.05;
  GAMES.forEach(function (g0, i) { var lv = i < 4 ? 0.025 : 0.445; if (i === 4) z = -L / 2 + 0.05; bx(0.24, g0[2], g0[1], M(r, 'whGame' + i, g0[0], { r: 0.6 }), 0, lv + g0[2] / 2, -(z + g0[1] / 2), sh); z += g0[1] + 0.02 });
  bx(0.2, 0.06, 0.28, M(r, 'whDom', '#F4F1EA'), 0, 0.87 + 0.03, 0.1, sh);   /* dominoes box */
  SJHouse3D.solid(SHELF.u - 0.17, SHELF.u + 0.17, SHELF.v0, SHELF.v1, 'f2');

  /* ---- patio bar cart: brass frame, 2 glass shelves, bottles + a bucket ---- */
  var cart = new T.Group(); cart.position.set(CART.u, 0.08, -CART.v); GY.add(cart);
  var brass = M(r, 'whBrass', '#B8914A', { r: 0.35, m: 0.7 }), glassM = M(r, 'whGlass', '#DCEFF3', { r: 0.1, t: 0.5 });
  [[-0.36, -0.18], [0.36, -0.18], [-0.36, 0.18], [0.36, 0.18]].forEach(function (q) { bx(0.025, 0.86, 0.025, brass, q[0], 0.43, q[1], cart) });
  bx(0.76, 0.015, 0.4, glassM, 0, 0.3, 0, cart); bx(0.76, 0.015, 0.4, glassM, 0, 0.8, 0, cart);
  ['#E8F0F0', '#6B3A1E', '#2E6B3A', '#C9A33A'].forEach(function (c, i) { cyl(0.035, 0.035, 0.26, M(r, 'whBot' + i, c, { r: 0.15, t: 0.85 }), -0.27 + i * 0.16, 0.95, 0.03, cart, 10) });
  cyl(0.1, 0.08, 0.16, M(r, 'whBucket', '#C9CDD2', { r: 0.25, m: 0.8 }), 0.2, 0.39, 0, cart);
  [-0.3, 0.3].forEach(function (x) { var w = new T.Mesh(new T.TorusGeometry(0.05, 0.012, 6, 12), M(r, 'whTire', '#2A2D31')); w.position.set(x, 0.05, 0.2); cart.add(w) });
  SJHouse3D.solid(CART.u - 0.42, CART.u + 0.42, CART.v - 0.24, CART.v + 0.24);

  /* ---- hammock behind the back building: steel stand + rope bed ---- */
  var hm = new T.Group(); hm.position.set((HAM.u0 + HAM.u1) / 2, 0.08, -HAM.v); GY.add(hm);
  var steel = M(r, 'whSteel', '#3A3D42', { r: 0.5, m: 0.4 }), hw = HAM.u1 - HAM.u0;
  bx(hw - 0.4, 0.06, 0.08, steel, 0, 0.04, 0, hm);
  [-1, 1].forEach(function (s) { var a = bx(0.06, 1.35, 0.06, steel, s * (hw / 2 - 0.25), 0.62, 0, hm); a.rotation.z = s * 0.42 });
  var bedPts = []; for (var i = 0; i <= 12; i++) { var f = i / 12, x = (f - 0.5) * (hw - 0.6); bedPts.push(new T.Vector3(x, 1.1 - Math.sin(Math.PI * f) * 0.55, 0)) }
  var bedC = new T.CatmullRomCurve3(bedPts), bed = new T.Mesh(new T.TubeGeometry(bedC, 24, 0.33, 6, false), M(r, 'whHam', '#E9D9B8', { r: 0.95, ds: 1 })); bed.scale.z = 0.12 / 0.33 * 2.4; bed.scale.y = 0.35; bed.position.y = 0.38; hm.add(bed);
  S.ham = hm;
  SJHouse3D.solid(HAM.u0, HAM.u1, HAM.v - 0.5, HAM.v + 0.5);

  /* ---- outdoor shower on the back building's pool-side wall: pipe, rain head, teak mat ---- */
  var swG = new T.Group(); swG.position.set(SHW.u, 0.08, -SHW.v); GY.add(swG);
  var chrome = M(r, 'whChrome', '#D7DADD', { r: 0.2, m: 0.9 });
  bx(0.035, 2.2, 0.035, chrome, 0.12, 1.1, 0, swG); bx(0.35, 0.03, 0.03, chrome, -0.04, 2.2, 0, swG);
  cyl(0.11, 0.11, 0.02, chrome, -0.2, 2.17, 0, swG, 16); bx(0.06, 0.06, 0.04, chrome, 0.12, 1.1, 0, swG);
  for (var k = 0; k < 6; k++) bx(0.09, 0.025, 0.7, M(r, 'whTeak', '#9C6B3F', { r: 0.8 }), -0.42 + k * 0.11, 0.015, 0, swG);
  var dropG = new T.CylinderGeometry(0.004, 0.004, 0.14, 3), dropM = new T.MeshBasicMaterial({ color: '#BFE3F0', transparent: true, opacity: 0.7 });
  var drops = new T.InstancedMesh(dropG, dropM, 24); drops.count = 0; drops.frustumCulled = false; swG.add(drops); S.drops = drops; S.swG = swG;

  /* ---- floats: flamingo on the mural wall, pizza slice in the pool ---- */
  var pink = M(r, 'whPink', '#F28DB2', { r: 0.4 });
  var fl = new T.Group(); fl.position.set(-4.08, 0.08, -21.4); fl.rotation.y = Math.PI / 2; GY.add(fl);
  var torus = new T.Mesh(new T.TorusGeometry(0.42, 0.16, 8, 18), pink); torus.position.y = 0.6; fl.add(torus);
  var neck = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0.35, 0.75, 0), new T.Vector3(0.5, 1.2, 0), new T.Vector3(0.35, 1.5, 0), new T.Vector3(0.18, 1.45, 0)]), 12, 0.07, 6, false), pink); fl.add(neck);
  var beak = new T.Mesh(new T.ConeGeometry(0.05, 0.14, 6), M(r, 'whBeak', '#1F1F22')); beak.rotation.z = Math.PI / 2 + 0.3; beak.position.set(0.1, 1.42, 0); fl.add(beak);
  var pz = new T.Group(); pz.position.set(0.85, 0.02, -21.9); GY.add(pz);
  var sliceG = new T.CylinderGeometry(0.9, 0.9, 0.16, 3, 1, false, 0, 0.75); var slice = new T.Mesh(sliceG, M(r, 'whCheese', '#F2C14E', { r: 0.6 })); pz.add(slice);
  var crust = new T.Mesh(new T.TorusGeometry(0.9, 0.09, 6, 10, 0.75), M(r, 'whCrust', '#C98A4A', { r: 0.7 })); crust.rotation.set(Math.PI / 2, 0, -Math.PI / 2 + 0.04); crust.position.y = 0.04; pz.add(crust);
  [[0.4, 0.15], [0.6, 0.05], [0.55, 0.3]].forEach(function (q) { var pep = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.02, 10), M(r, 'whPep', '#B3242F')); pep.position.set(Math.sin(q[1] + 0.2) * q[0], 0.09, Math.cos(q[1] + 0.2) * q[0]); pz.add(pep) });
  S.floats.push({ g: pz, y: 0.02, ph: 0.7 });

  /* ---- spikeball on the front pad ---- */
  var sp = new T.Group(); sp.position.set(SPIKE.u, 0.08, -SPIKE.v); GY.add(sp);
  var net = new T.Mesh(new T.CircleGeometry(0.45, 20), M(r, 'whNet', '#2A2D31', { r: 0.9 })); net.rotation.x = -Math.PI / 2; net.position.y = 0.3; sp.add(net);
  var rim = new T.Mesh(new T.TorusGeometry(0.45, 0.025, 6, 24), M(r, 'whRim', '#F2C14E', { r: 0.4 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.31; sp.add(rim);
  for (var lg = 0; lg < 5; lg++) { var a = lg / 5 * Math.PI * 2, leg = bx(0.025, 0.3, 0.025, M(r, 'whRim', '#F2C14E'), Math.cos(a) * 0.43, 0.15, Math.sin(a) * 0.43, sp); leg.rotation.z = 0.1 }
  var sball = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), M(r, 'whSball', '#F2E14E')); sball.position.set(0.6, 0.05, 0.2); sp.add(sball); S.sball = sball; S.sp = sp;
  SJHouse3D.solid(SPIKE.u - 0.5, SPIKE.u + 0.5, SPIKE.v - 0.5, SPIKE.v + 0.5);

  /* ---- palms over the back wall (sway in the vertex shader) + the potted placeholders re-done ---- */
  var trunkM = M(r, 'whTrunk', '#7A6650', { r: 0.9 }), frondM = new T.MeshStandardMaterial({ color: '#3E7A3A', roughness: 0.8, side: T.DoubleSide });
  var sway = { value: 0 }; S.sway = sway;
  frondM.onBeforeCompile = function (s2) { s2.uniforms.uSway = sway; s2.vertexShader = 'uniform float uSway;\n' + s2.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float bnd = (position.x * position.x + position.z * position.z) * 0.03;\n transformed.x += sin(uSway * 1.2 + position.z) * bnd; transformed.z += cos(uSway * 0.9) * bnd * 0.6; transformed.y += sin(uSway * 1.7) * bnd * 0.25;') };
  var frondG = (function () {
    var p = [], ix = [];
    for (var f = 0; f < 9; f++) {
      var ang = f / 9 * Math.PI * 2, o = p.length / 3, segs = [[0, 0], [0.8, 0.25], [1.6, 0.15], [2.3, -0.4], [2.7, -1.0]];
      segs.forEach(function (sg, si) { var w = si === 0 || si === 4 ? 0.04 : 0.36 - si * 0.05; for (var sd = -1; sd <= 1; sd += 2) p.push(Math.cos(ang) * sg[0] - Math.sin(ang) * sd * w, sg[1], Math.sin(ang) * sg[0] + Math.cos(ang) * sd * w) });
      for (var q = 0; q < 4; q++) ix.push(o + q * 2, o + q * 2 + 1, o + q * 2 + 2, o + q * 2 + 1, o + q * 2 + 3, o + q * 2 + 2);
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  })();
  function palm(u, v, h, p, s) {
    var g = new T.Group(); g.position.set(u, 0, -v); (p || GY).add(g); s = s || 1;
    var tr = new T.Mesh(new T.CylinderGeometry(0.13 * s, 0.2 * s, h, 7), trunkM); tr.position.y = h / 2; tr.rotation.z = 0.05; g.add(tr);
    var cr = new T.Mesh(frondG, frondM); cr.position.set(-h * 0.025, h, 0); cr.scale.setScalar(s); g.add(cr);
    return g;
  }
  PALMS.forEach(function (q) { palm(q[0], q[1], q[2]) });
  var shrubM = M(r, 'whShrub', '#4F7A3C', { r: 0.85 }), shrubM2 = M(r, 'whShrub2', '#5F8C46', { r: 0.85 });
  yard.traverse(function (o) {
    if (!o.isMesh || !o.geometry || o.geometry.type !== 'IcosahedronGeometry' || o.userData.whDone) return;
    var rad = o.geometry.parameters.radius; if (rad < 0.55) return;
    o.visible = false; o.userData.whDone = 1;
    var u = o.position.x, v = -o.position.z;
    if (rad > 0.7) { palm(u, v, 1.35, o.parent, 0.42).position.y = 0.72 }   /* potted palm: short trunk, small crown, on the pot */
    else [[0, 0, 0.36, shrubM], [0.16, 0.1, 0.28, shrubM2], [-0.14, -0.08, 0.3, shrubM2], [0.02, 0.2, 0.24, shrubM]].forEach(function (c) { var b = new T.Mesh(new T.IcosahedronGeometry(c[2], 1), c[3]); b.position.set(u + c[0], 0.9 + c[2] * 0.6, -(v + c[1])); b.scale.y = 0.85; o.parent.add(b) });
  });
  [G1, G2, GY].forEach(function (g) { g.traverse(function (o) { if (o.isMesh) { o.castShadow = o !== net; o.receiveShadow = true; if (!o.userData.fp) o.userData.fp = 'whHouse' } }) });
  SJHouse3D.req();
});

/* ---------- motion: fans + floats + palms + shower, only near you, ~30 fps via a timer (never a 60 fps loop) ---------- */
var tmr = 0, dm = null;
function nearFan(W) { if (!S) return null; for (var i = 0; i < S.fans.length; i++) { var f = S.fans[i]; if (f.lvl === (W.lvl || 'f1') && Math.abs(W.u - f.u) < 2.2 && Math.abs(W.v - f.v) < 2.2) return f } return null }
SJHouse3D.hook(function (r, now) {
  if (!S || S.r !== r) return false;
  var W = r.walk, inHouse = !!(W && !W.beach && !W.over), t = now / 1000, dt = Math.min(0.1, (now - (S.t || now)) / 1000); S.t = now;
  var moving = false;
  if (inHouse && !REDUCE) {
    S.fans.forEach(function (f) { if (f.on && f.lvl === W.lvl && Math.hypot(W.u - f.u, W.v - f.v) < 5) { f.a += dt * 4.2; f.rot.rotation.y = f.a; moving = true } });
    if (W.v > 13 || W.v < -8) { S.sway.value = t; S.floats.forEach(function (fl) { fl.g.position.y = fl.y + Math.sin(t * 1.3 + fl.ph) * 0.025; fl.g.rotation.y = Math.sin(t * 0.21 + fl.ph) * 0.4 }); moving = true }
    if (S.ringM && S.play) { var k = 0.5 + 0.5 * Math.sin(t * 9.8); S.ringM.color.setRGB(0.2 + 0.7 * k, 0.6 + 0.3 * k, 0.9); moving = true }
  }
  if (S.rinse) {
    var e = (now - S.rinse) / 1000, n = e < 2.4 ? 24 : 0; S.drops.count = n;
    if (n) { dm = dm || new r.T.Object3D(); for (var i = 0; i < n; i++) { var a = i * 2.39996, rr = 0.03 + (i % 5) * 0.018, yy = 2.1 - ((t * 3.2 + i * 0.137) % 1) * 2.0; dm.position.set(-0.2 + Math.cos(a) * rr, yy, Math.sin(a) * rr); dm.updateMatrix(); S.drops.setMatrixAt(i, dm.matrix) } S.drops.instanceMatrix.needsUpdate = true; moving = true }
    else S.rinse = 0;
  }
  if (moving && !tmr) tmr = setTimeout(function () { tmr = 0; SJHouse3D.req() }, 33);
  return false;
});

/* ---------- things to do ---------- */
var ac = null, beat = 0;
function soundOn() { try { return !!(window.SJSound && SJSound.on()) } catch (e) { return false } }
function loop(on) {
  clearInterval(beat); beat = 0; if (!on || !soundOn()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    var step = 0, spb = 60 / 96 / 4;   /* 96 BPM, 16ths: kick on 1 + 3, the dembow snare on the 'a' of 1 and the 'and' of 2 */
    beat = setInterval(function () {
      if (!soundOn()) return;
      var t0 = ac.currentTime + 0.05;
      for (var k = 0; k < 4; k++, step++) {
        var s = step % 16, t = t0 + k * spb;
        if (s === 0 || s === 8) hit(t, 'kick'); if (s === 3 || s === 6 || s === 11 || s === 14) hit(t, 'snare'); if (s % 2 === 0) hit(t, 'hat');
      }
    }, spb * 4 * 1000);
  } catch (e) { }
}
function hit(t, k) {
  var g = ac.createGain(); g.connect(ac.destination);
  if (k === 'kick') { var o = ac.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); o.start(t); o.stop(t + 0.2); return }
  var n = Math.floor(ac.sampleRate * (k === 'hat' ? 0.03 : 0.09)), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  var s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; f.type = k === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = k === 'hat' ? 7000 : 1800; g.gain.value = k === 'hat' ? 0.025 : 0.07; s.connect(f); f.connect(g); s.start(t);
}
function toggleSpeaker() {
  S.play = !S.play; loop(S.play);
  if (!S.play) S.ringM.color.set('#3A3F44');
  I.say(S.play ? (soundOn() ? 'Playing.' : 'Playing, but sound is off.') : 'Off.', 2800);
  SJHouse3D.req();
}
var GAMEL = { uno: 'Uno.', jenga: 'Jenga.', cards: 'A deck of cards. Solo cups are downstairs if you play kings cup.',
  codenames: 'Codenames. Two teams of six.', dom: 'Dominoes.' };
function gamePanel() {
  I.panel.open('whgames', {
    title: 'Games shelf', line: 'Pick one for tonight.',
    chips: [{ k: 'uno', label: 'Uno', sw: '#C8202A' }, { k: 'jenga', label: 'Jenga', sw: '#E9D2A8' }, { k: 'cards', label: 'Cards', sw: '#1F2937' }, { k: 'codenames', label: 'Codenames', sw: '#2F6F9E' }, { k: 'dom', label: 'Dominoes', sw: '#F4F1EA' }, { k: 'x', label: 'Close' }],
    near: function (r, W) { return W && W.lvl === 'f2' && Math.abs(W.u - SHELF.u) < 1.8 && W.v > SHELF.v0 - 1.4 && W.v < SHELF.v1 + 1.4 },
    pick: function (k) { if (k === 'x') { I.panel.close(); return } I.say(GAMEL[k], 3400); I.snd('click'); try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'game', ev: k } })) } catch (e) { } }
  });
}
var SPK_L = ['Pocket shot. Replay.', 'Off the rim. Your point.', 'Clean. 1–0.', 'Too hard. It\'s in the hedge.', 'Hit the net, they can\'t return it. Point.'];
function spike() {
  var b = S.sball; if (!b) return; var t0 = performance.now();
  (function anim() { var e = (performance.now() - t0) / 700; if (e > 1 || REDUCE) { b.position.set(0.6, 0.05, 0.2); SJHouse3D.req(); return } var x = 0.6 - e * 0.6, y = 0.05 + Math.sin(e * Math.PI) * 0.9 + (e > 0.5 ? 0 : 0); b.position.set(x, Math.max(0.05, y - (e > 0.48 && e < 0.52 ? 0.6 : 0)), 0.2 - e * 0.2); SJHouse3D.req(); requestAnimationFrame(anim) })();
  I.snd('plop'); I.say(SPK_L[Math.floor(Math.random() * SPK_L.length)], 2200);
}
function rinse() {
  S.rinse = performance.now(); I.snd('pour'); SJHouse3D.req();
  try { window.SJDrunk && SJDrunk.sober(0.8) } catch (e) { }
  I.say(['Cold.', 'Sand off.', 'Rinsed off.'][Math.floor(Math.random() * 3)], 2400);
  try { window.SJQuest && SJQuest.progress('rinse') } catch (e) { }
}
SJHouse3D.act(function (r, W) {
  if (!S || S.r !== r || !W || W.beach || W.over || W.seat || I.panel.id) return null;
  var lvl = W.lvl || 'f1', best = null;
  function offer(o) { if (!best || o.d < best.d) best = o }
  function face(u, v, lim) { return SJHouse3D.facing(W, u, v) < (lim || 50) }
  if (lvl === 'f1') {
    var ds = Math.hypot(W.u - SPK.u, W.v - SPK.v); if (ds < 1.7 && face(SPK.u, SPK.v)) offer({ id: 'wh-spk', label: S.play ? 'Stop the music' : 'Play music', d: ds, run: toggleSpeaker });
    var db = Math.hypot(W.u - BAG.u, W.v - BAG.v - 0.2); if (db < 1.3 && face(BAG.u, BAG.v + 0.2)) offer({ id: 'wh-bag', label: 'Check the beach bags', d: db + 0.1, run: function () { I.say('Two towels, someone\'s speaker charger, a volleyball, sand. Not your sunscreen.', 3000) } });
    var dsh = Math.hypot(W.u - SHW.u + 0.3, W.v - SHW.v); if (W.v > 15 && dsh < 1.4) offer({ id: 'wh-shw', label: 'Rinse off', d: dsh, run: rinse });
    var dh = Math.hypot(W.u - Math.max(HAM.u0, Math.min(HAM.u1, W.u)), W.v - HAM.v); if (W.v > 20.5 && dh < 1.8) offer({ id: 'wh-ham', label: 'Lie in the hammock', d: dh, run: function () { SJHouse3D.lookAt(HAM.u1, 4, HAM.v, 400); I.say('You lie in the hammock. Ten minutes pass.', 3400); try { window.SJDrunk && SJDrunk.sober(0.5) } catch (e) { } } });
    var dk = Math.hypot(W.u - SPIKE.u, W.v - SPIKE.v); if (dk < 1.6) offer({ id: 'wh-spike', label: 'Spike it', d: dk, run: spike });
    var dc = Math.hypot(W.u - CART.u, W.v - CART.v); if (dc < 1.3 && face(CART.u, CART.v)) offer({ id: 'wh-cart', label: 'Look at the bar cart', d: dc + 0.2, run: function () { I.say('Tito\'s, a dark rum, an unlabeled green bottle, and an ice bucket of water.', 3400) } });
  }
  if (lvl === 'f2') { var dg = Math.hypot(W.u - SHELF.u, W.v - (SHELF.v0 + SHELF.v1) / 2); if (dg < 1.6 && face(SHELF.u, (SHELF.v0 + SHELF.v1) / 2)) offer({ id: 'wh-games', label: 'Pick a game', d: dg, run: gamePanel }) }
  var f = nearFan(W); if (f && !best && W.pitch > 25) offer({ id: 'wh-fan', label: f.on ? 'Fan off' : 'Fan on', d: 2, run: function () { f.on = !f.on; I.snd('click'); I.say(f.on ? 'Fan on.' : 'Fan off.', 1800); SJHouse3D.req() } });
  return best;
});
/* leaving the walk stops the music */
SJHouse3D.hook(function (r) { if (S && S.play && !(r.walk && !r.walk.beach)) { S.play = false; loop(false); if (S.ringM) S.ringM.color.set('#3A3F44') } return false });
