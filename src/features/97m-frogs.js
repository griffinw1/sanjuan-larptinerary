/* 97m-frogs (frog-build): catch the coquís. 24 tiny tree frogs hidden across the 3D walk: in the house, the yard and pool,
   the beach walk (Calle Loíza, Parque Barbosa, the beach access), La Placita, the Old San Juan rooftops, and the Island
   areas (El Morro, El Yunque, Icacos). Separate from the site's coquí eggs (50-coqui / 65-secretchip / 67-diamond) and from
   97f-frog's yard coquí: own storage, own meshes.
   - Frogs: one crafted low-poly coquí (~4 cm, drawn ×2.8 so you can find it), merged vertex-coloured geometry, ONE
     InstancedMesh for all 24 + one instanced additive glow disc (night only). Only the frogs of the place you're in are
     shown (others are zero-scaled). Nothing is solid, nothing blocks a path.
   - Hunting: when the site's sound is on (SJCoqui.playing()), the nearest uncaught frog within 16 m calls "co-QUÍ" every
     ~4 s at night, ~8 s by day, panned + attenuated by where you stand. Silent phones: the frog chip in the HUD pulses when
     one is within 6 m. They glow faintly at night (dark mode, or the house clock after 7:30 PM).
   - Catching: walk up (≤1.6 m, facing it) → "Catch the coquí" pill (E / tap), or tap the frog itself (≤2.4 m), or put the
     crosshair on it. It hops into your hand (SJHand.show('coqui') for ~1.6 s), then it's counted.
   - Why: SJQuest chain (5 → a coquí sticker, 12 → the Coquí call, 24 → the Coquí charm). The call makes the nearest frog you
     haven't caught answer, with a distance + direction line (works with sound off). The charm: rub it for a notch off the
     drunk meter (every 10 min) and a chorus; with all 24, they come back every night as a chorus you can see.
   - Minimap: calls SJMinimap.mark({...}) if 97l ever exposes it (requested in _loop/R3_REQUESTS.md).
   Storage: localStorage sjH3Frogs = { person: { frogId: ts } }. Event: document 'sj:frog' {id, n, total}.
   API window.SJFrogs { list, total, n(), caught(id), place(), call(), _catch(id), _reset(who) }. */
var SJ = window.SJ, H = window.SJHouse3D; if (!SJ || !H) return;
var LS = SJ.LS, esc = SJ.esc, W0 = window.SJWorld = window.SJWorld || {};
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var KEY = 'sjH3Frogs', SCALE = 2.8, NEAR = 6, HEAR = 16;
function me() { return (SJ.who && SJ.who()) || 'guest' }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function night() { if (dark()) return true; var h = 16; try { h = window.SJClock ? SJClock.get() : 16 } catch (e) { } return h >= 19.5 || h < 6 }
function soundOn() { try { return !!(window.SJSound && SJSound.on()) } catch (e) { return false } }
function say(m, ms) { if (window.SJIn && SJIn.say) SJIn.say(m, ms); else if (SJ.toast) SJ.toast(m) }

/* ---------- where they are (house frame metres: u across, v front → back, y absolute; far places carry their offsets) ----------
   at = the scene they live in (house = house + yard walk), g = the group shown in the chip sheet. Heights were raycast
   onto the real surfaces (_loop/frog/probe.js). Hard ones: on top of the upstairs fridge, behind the back building,
   the bell tower, the rope-swing rock. */
var GROUPS = [['house', 'The house'], ['yard', 'Yard + pool'], ['beach', 'Beach walk'], ['placita', 'La Placita'], ['roofs', 'Rooftops'], ['morro', 'El Morro'], ['yunque', 'El Yunque'], ['icacos', 'Icacos']];
var GN = {}; GROUPS.forEach(function (g) { GN[g[0]] = g[1] });
var FROGS = [
  ['h1', 'house', 'house', -0.94, 1.95, 1.93, 0.1],      /* downstairs fridge, on top */
  ['h2', 'house', 'house', -3.78, 3.15, 0.2, 2.2],       /* downstairs shower floor */
  ['h3', 'house', 'house', 2.6, -1.9, 1.0, -1.2],        /* on the washer */
  ['h4', 'house', 'house', 3.97, 3.98, 3.9, 1.9],        /* bunk room dresser */
  ['h5', 'house', 'house', -3.6, 0.4, 4.88, -1.5],       /* upstairs fridge, on top */
  ['h6', 'house', 'house', -4.02, -1.12, 0.175, 0.9],    /* behind the living room plant */
  ['y1', 'house', 'yard', 2.08, -10.22, 0.38, 2.6],      /* on the spikeball net */
  ['y2', 'house', 'yard', -2.25, 22.6, 0.11, -0.4],      /* far edge of the pool */
  ['y3', 'house', 'yard', 2.9, 19.3, 0.38, 3.0],         /* on a lounger */
  ['y4', 'house', 'yard', 5.6, 22.0, -0.02, 0.2],        /* behind the back building */
  ['y5', 'house', 'yard', -2.02, 7.7, 0.887, -2.0],      /* the patio bar cart */
  ['b1', 'beach', 'beach', -57.5, -12.6, 0.536, 1.0],    /* the domino table by the colmado */
  ['b2', 'beach', 'beach', -71.6, 98, -0.735, 2.4],      /* Parque Barbosa, in the grass */
  ['b3', 'beach', 'beach', -50.8, 330.5, 1.244, -0.8],   /* the piragua cart at the beach access */
  ['l1', 'placita', 'placita', 3011.8, -1.2, 1.1, 0.3],  /* La Placita's piragua cart */
  ['l2', 'placita', 'placita', 3006, -8, 0.74, 2.8],     /* on a plastic table in the square */
  ['p1', 'roofs', 'roofs', -3002.6, 442.1, 11.9, 1.2],   /* the AC unit, roof D */
  ['p2', 'roofs', 'roofs', -2996.8, 467, 11.4, -2.2],    /* the white tank, roof F */
  ['p3', 'roofs', 'roofs', -2987.2, 620.4, 22.0, 3.6],   /* the bell tower */
  ['m1', 'morro', 'morro', 98, 3151, 1.863, 0.5],        /* the kite cart */
  ['m2', 'morro', 'morro', 146, 3036, 0.53, 0],          /* the bottom of Calle del Cristo */
  ['k1', 'yunque', 'yunque', 4, -3184.6, 0.02, 2.0],     /* by the helmet shed */
  ['k2', 'yunque', 'yunque', 54.4, -3270.8, 1.168, 2.6], /* the rope-swing rock */
  ['i1', 'icacos', 'icacos', 2996.6, -3258.2, 2.15, -1.4] /* stowaway on the catamaran bar */
].map(function (a, i) { return { id: a[0], at: a[1], g: a[2], u: a[3], v: a[4], y: a[5], yaw: a[6], i: i } });
var TOTAL = FROGS.length, BYID = {}; FROGS.forEach(function (f) { BYID[f.id] = f });

/* ---------- state ---------- */
var ST = LS.get(KEY, {}) || {};
function rec_() { return ST[me()] || {} }
function caught(id) { return !!rec_()[id] }
function count() { var m = rec_(), n = 0; FROGS.forEach(function (f) { if (m[f.id]) n++ }); return n }
function left(g) { var m = rec_(); return FROGS.filter(function (f) { return f.g === g && !m[f.id] }).length }
function inGroup(g) { return FROGS.filter(function (f) { return f.g === g }).length }

/* ---------- the model: merged, vertex-coloured, forward = -z, real size ~4 cm ---------- */
var COL = { body: '#8A6A40', dark: '#6E5130', belly: '#CDB58C', eye: '#17120C', pad: '#D9BC8A', shine: '#F4F1EC' };
function frogGeo(T) {
  var P = [], N = [], C = [], col = new T.Color();
  function add(g, c, x, y, z, sx, sy, sz, ry) {
    g.scale(sx || 1, sy || sx || 1, sz || sx || 1); if (ry) g.rotateY(ry); g.translate(x, y, z);
    var gg = g.index ? g.toNonIndexed() : g, p = gg.attributes.position.array, n = gg.attributes.normal.array; col.set(c);
    for (var i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]) }
    for (var k = 0; k < p.length / 3; k++) C.push(col.r, col.g, col.b);
    if (gg !== g) gg.dispose(); g.dispose();
  }
  function ico(r, d) { return new T.IcosahedronGeometry(r, d || 0) }
  add(ico(0.016, 1), COL.body, 0, 0.0118, 0.003, 1, 0.66, 1.28);                 /* body */
  add(ico(0.0145, 1), COL.belly, 0, 0.0068, 0.002, 0.92, 0.36, 1.12);            /* pale underside */
  add(ico(0.0124, 1), COL.body, 0, 0.0158, -0.0165, 1.14, 0.76, 1);              /* head */
  [-1, 1].forEach(function (k) {
    add(new T.SphereGeometry(0.0054, 8, 6), COL.eye, k * 0.0088, 0.0214, -0.0198);               /* big eyes */
    add(new T.SphereGeometry(0.0016, 5, 4), COL.shine, k * 0.0092, 0.0248, -0.0236);             /* eye shine */
    add(ico(0.0068), COL.dark, k * 0.0148, 0.0052, 0.0115, 0.8, 0.55, 1.9, k * 0.42);            /* folded hind legs */
    add(ico(0.0042), COL.dark, k * 0.0112, 0.0048, -0.0178, 0.7, 1.3, 0.7);                       /* front legs */
    add(new T.SphereGeometry(0.0029, 6, 4), COL.pad, k * 0.0136, 0.0016, -0.0262, 1, 0.6, 1);    /* toe pads, front */
    add(new T.SphereGeometry(0.0031, 6, 4), COL.pad, k * 0.0228, 0.0016, 0.0038, 1, 0.6, 1);     /* toe pads, back */
  });
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere(); return g;
}
var GEO = null;   /* shared by the world frogs and the one in your hand */
function geo(T) { return GEO && GEO.T === T ? GEO.g : (GEO = { T: T, g: frogGeo(T) }).g }
function glowTex(T) {
  var cv = document.createElement('canvas'); cv.width = cv.height = 64; var c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(200,255,170,.6)'); gr.addColorStop(0.35, 'rgba(160,240,140,.22)'); gr.addColorStop(1, 'rgba(160,240,140,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(cv);
}

/* ---------- per-record scene bits ---------- */
var S = null;   /* { r, body, glow, mat, place, night, all, hop } */
function build(r) {
  if (S && S.r === r) return S;
  var T = r.T;
  var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, emissive: new T.Color('#4E9A3A'), emissiveIntensity: 0 });
  var body = new T.InstancedMesh(geo(T), mat, TOTAL); body.name = 'sjFrogs'; body.frustumCulled = false; body.castShadow = false; body.receiveShadow = false;
  var gm = new T.MeshBasicMaterial({ map: glowTex(T), color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
  var pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  var glow = new T.InstancedMesh(pg, gm, TOTAL); glow.name = 'sjFrogsGlow'; glow.frustumCulled = false; glow.renderOrder = 2; glow.visible = false;
  body.userData.frogs = 1; glow.userData.frogs = 1;
  r.root.add(body); r.root.add(glow);
  if (S && S.r && S.r !== r) { try { S.body.parent && S.body.parent.remove(S.body); S.glow.parent && S.glow.parent.remove(S.glow) } catch (e) { } }
  S = { r: r, T: T, body: body, glow: glow, mat: mat, place: null, night: null, all: null, hop: null, m4: new T.Matrix4(), q: new T.Quaternion(), p: new T.Vector3(), s: new T.Vector3(), up: new T.Vector3(0, 1, 0) };
  paint(); wire(r); return S;
}
function shown(f) { if (!S || f.at !== S.place) return false; if (S.hop && S.hop.f === f) return true; return !caught(f.id) || (S.all && S.night) }
function setInst(f, u, y, v, k) {
  S.p.set(u, y, -v); S.q.setFromAxisAngle(S.up, f.yaw); S.s.setScalar(SCALE * k); S.m4.compose(S.p, S.q, S.s); S.body.setMatrixAt(f.i, S.m4);
  S.q.identity(); S.p.y += 0.008; S.s.setScalar(k ? 0.44 : 0); S.m4.compose(S.p, S.q, S.s); S.glow.setMatrixAt(f.i, S.m4);
}
function paint() {
  if (!S) return;
  S.all = count() === TOTAL;
  FROGS.forEach(function (f) { if (!(S.hop && S.hop.f === f)) setInst(f, f.u, f.y, f.v, shown(f) ? 1 : 0) });
  S.body.instanceMatrix.needsUpdate = true; S.glow.instanceMatrix.needsUpdate = true;
  if (S.body.computeBoundingSphere) { S.body.computeBoundingSphere() }
  S.mat.emissiveIntensity = S.night ? 0.55 : 0; S.glow.visible = !!S.night && !!S.place;
  H.req();
}
/* 71h hides the house's own root children while you're on the beach / away, so the frogs ride in the current place's group
   (the house root, or rec.beach.group), with a fixed transform back to the root frame: positions stay in house metres */
function adopt(r, k) {
  var tgt = k && k !== 'house' && r.beach && r.beach.group ? r.beach.group : r.root;
  [S.body, S.glow].forEach(function (o) {
    if (o.parent !== tgt) { if (o.parent) o.parent.remove(o); tgt.add(o) }
    o.matrixAutoUpdate = false;
    if (tgt === r.root) o.matrix.identity();
    else { r.root.updateMatrixWorld(true); o.matrix.copy(tgt.matrixWorld).invert().multiply(r.root.matrixWorld) }
    o.matrixWorldNeedsUpdate = true;
  });
}
function placeOf(r) {
  var W = r && r.walk; if (!W || W.over) return '';
  if (!W.beach) return 'house';
  try { if (W0.inPlacita && W0.inPlacita()) return 'placita' } catch (e) { }
  try { if (W0.inParkour && W0.inParkour()) return 'roofs' } catch (e) { }
  var a = null; try { a = window.SJArea && SJArea.here && SJArea.here() } catch (e) { }
  if (a) return a;
  return r.beach && r.beach.town ? 'beach' : '';
}
H.hook(function (r, now) {
  if (!r.root) return false;
  if (!S || S.r !== r) build(r);
  var k = placeOf(r), n = k ? night() : false;
  if (k !== S.place || n !== S.night) { S.place = k; S.night = n; adopt(r, k); paint() }
  if (S.body.visible !== !!k) { S.body.visible = !!k; delete S.body.userData.bh; delete S.glow.userData.bh }   /* 71h's houseShow() flips root children */
  if (S.glow.visible !== (!!k && !!S.night)) S.glow.visible = !!k && !!S.night;
  if (S.hop) return hopStep(r, now);
  return false;
});

/* ---------- catching ---------- */
function catchable(f) { return f.at === (S && S.place) && !caught(f.id) && !(S.hop && S.hop.f === f) }
function reachable(f, W) {
  var d = Math.hypot(f.u - W.u, f.v - W.v), dy = f.y - (W.y || 0);
  return d <= 1.6 && dy > -0.9 && dy < 2.2 && (d < 0.5 || H.facing(W, f.u, f.v) <= 55) && clear(f, W, d) ? d : -1;
}
/* no catching through a wall: in the house, every point between you and it is floor, or furniture no taller than what it
   sits on (walls and tall things block). SJHouse3D._tops = the walk's own boxes [u0, u1, v0, v1, top], walls top 99. */
var TOPS = {};
function tops(lvl) { var c = TOPS[lvl], now = performance.now(); if (!c || now - c.t > 4000) c = TOPS[lvl] = { t: now, L: H._tops ? H._tops(lvl) : [] }; return c.L }
function clear(f, W, d) {
  if (f.at !== 'house' || W.beach) return true;
  var L = tops(W.lvl), n = Math.floor((d - 0.06) / 0.1);
  for (var i = 1; i <= n; i++) {
    var k = i * 0.1 / d, u = W.u + (f.u - W.u) * k, v = W.v + (f.v - W.v) * k;
    if (H.free(u, v, W.lvl)) continue;
    for (var j = 0; j < L.length; j++) { var b = L[j]; if (u > b[0] && u < b[1] && v > b[2] && v < b[3] && b[4] > f.y + 0.06) return false }
  }
  return true;
}
H.act(function (r, W, ctx) {
  if (!S || !S.place || (window.SJIn && SJIn.panel && SJIn.panel.id) || W.seat) return null;
  var best = null, bd = 9;
  if (ctx.aim) { var h = ctx.hit(); if (h && h.object === S.body && h.instanceId != null && h.distance < 2.8) { var hf = FROGS[h.instanceId]; if (hf && catchable(hf)) { best = hf; bd = 0.1 } } }
  if (!best) for (var i = 0; i < TOTAL; i++) { var f = FROGS[i]; if (!catchable(f)) continue; var d = reachable(f, W); if (d < 0 || d >= bd) continue; best = f; bd = d }
  if (!best) return null;
  var b = best; return { id: 'frog:' + b.id, label: 'Catch the coquí', d: bd === 0.1 ? -0.6 : bd * 0.6 + 0.2,   /* aimed right at it: it wins; otherwise a station you're at keeps its pill */
    run: function () { grab(b) } };
}, { beach: true });
var LINES = ['Got one.', 'Caught. It did not love that.', 'Got it. Tiny.', 'Caught one. Loud for its size.', 'Got it. It\'s judging you.', 'Caught. Weighs nothing.'];
function grab(f) {
  if (!S || !catchable(f)) return;
  var who = me(), m = ST[who] = ST[who] || {}; m[f.id] = Date.now(); LS.set(KEY, ST);
  var n = count(), r = S.r, W = r.walk;
  if (!REDUCE && W) { S.hop = { f: f, t0: performance.now(), u: W.u, v: W.v, y: W.y || 0, yaw: W.yaw }; H.req() } else paint();
  chirp(f, true);
  hand();
  say(n === TOTAL ? 'That\'s all ' + TOTAL + '. Check your bag.' : LINES[n % LINES.length] + ' ' + n + ' of ' + TOTAL + '.', 2400);
  SJ.buzz && SJ.buzz([8, 30, 8]);
  quests(); chip();
  try { if (window.SJMinimap && SJMinimap.mark) SJMinimap.mark({ id: 'frog', u: f.u, v: f.v, lvl: f.y > 3 ? 'f2' : 'f1', color: '#7FC26B', label: 'Coquí', ttl: 12000 }) } catch (e) { }
  try { document.dispatchEvent(new CustomEvent('sj:frog', { detail: { id: f.id, n: n, total: TOTAL } })) } catch (e) { }
}
/* it hops up toward you and shrinks into your hand (~0.42 s) */
function hopStep(r, now) {
  var h = S.hop, f = h.f, k = Math.min(1, (now - h.t0) / 420), yw = h.yaw * Math.PI / 180;
  var tu = h.u + Math.sin(yw) * 0.45 + Math.cos(yw) * 0.18, tv = h.v + Math.cos(yw) * 0.45 - Math.sin(yw) * 0.18, ty = h.y + 1.15;
  var e = k * (2 - k), u = f.u + (tu - f.u) * e, v = f.v + (tv - f.v) * e, y = f.y + (ty - f.y) * e + Math.sin(k * Math.PI) * 0.35;
  setInst(f, u, y, v, Math.max(0.001, 1 - k * k));
  S.body.instanceMatrix.needsUpdate = true; S.glow.instanceMatrix.needsUpdate = true;
  if (k >= 1) { S.hop = null; paint(); return false }
  return true;
}
var handT = 0;
function hand() {
  if (!window.SJHand || !SJHand.show || !window.SJInv || !SJInv.get('coqui')) return;
  try { SJHand.show('coqui') } catch (e) { return }
  clearTimeout(handT); handT = setTimeout(function () { try { SJHand.show(undefined) } catch (e) { } }, 1650);
}
/* tap the frog itself (not in crosshair mode: the crosshair click already runs the pill) */
function wire(r) {
  var st = r.canvas && r.canvas.parentNode; if (!st || st._frogWired) return; st._frogWired = 1; var down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === r.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    var d0 = down; down = null; var R = H._R; if (!d0 || !S || S.r !== R || !S.place || e.target !== R.canvas || H.aim()) return;
    if (Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 10 || Date.now() - d0.t > 600 || R.noTap) return;
    var W = R.walk; if (!W || W.over || W.seat) return;
    var rc = H.ray(e); if (!rc) return; var h = rc.intersectObject(S.body, false)[0];
    if (!h || h.instanceId == null) return; var f = FROGS[h.instanceId]; if (!f || !catchable(f)) return;
    var hd = Math.hypot(f.u - W.u, f.v - W.v); if (h.distance > 3.2 || hd > 2.4 || !clear(f, W, hd)) { say('Closer.', 1200); return }
    R.noTap = 1; setTimeout(function () { R.noTap = 0 }, 400);
    grab(f);
  }, true);
}

/* ---------- sound: "co" ~1.1 kHz, then "QUÍ" sweeping up to ~2.3 kHz, panned to where it is ---------- */
var ac = null;
function rel(f, W) {   /* distance + where it is relative to your view: p = -1 left … 1 right, ahead = cos */
  var du = f.u - W.u, dv = f.v - W.v, d = Math.hypot(du, dv, (f.y - (W.y || 0) - 1.2) * 0.6), yaw = W.yaw * Math.PI / 180;
  var rx = Math.cos(yaw) * du - Math.sin(yaw) * dv, fw = Math.sin(yaw) * du + Math.cos(yaw) * dv;
  return { d: d, p: Math.max(-1, Math.min(1, rx / Math.max(1, Math.hypot(du, dv)))), rx: rx, fw: fw };
}
function chirp(f, loud, delay) {
  if (!soundOn()) return;
  var r = H._R, W = r && r.walk; if (!W) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = ac || new AC(); if (ac.state === 'suspended') ac.resume();
    var w = rel(f, W), vol = loud ? 0.22 : Math.min(0.14, 0.14 * 2.5 / Math.max(2.5, w.d)), t = ac.currentTime + 0.02 + (delay || 0);
    var out = ac.createGain(); out.gain.value = vol; var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = w.p * 0.85; out.connect(pan); pan.connect(ac.destination) } else out.connect(ac.destination);
    var pitch = 1 + ((f.i * 37) % 11 - 5) * 0.012;   /* each frog a hair different */
    [[1080, 1140, 0, 0.09], [1950, 2320, 0.15, 0.15]].forEach(function (n) {
      var o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(n[0] * pitch, t + n[2]); o.frequency.linearRampToValueAtTime(n[1] * pitch, t + n[2] + n[3]);
      g.gain.setValueAtTime(0.0001, t + n[2]); g.gain.linearRampToValueAtTime(1, t + n[2] + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + n[2] + n[3]);
      o.connect(g); g.connect(out); o.start(t + n[2]); o.stop(t + n[2] + n[3] + 0.02);
    });
  } catch (e) { }
}
function nearest(W, any) {   /* nearest uncaught frog in this place (any = ignore the hearing range) */
  var b = null, bd = 1e9; if (!S || !S.place) return null;
  FROGS.forEach(function (f) { if (!catchable(f)) return; var d = rel(f, W).d; if (d < bd) { bd = d; b = f } });
  return b && (any || bd <= HEAR) ? { f: b, d: bd } : null;
}
var nextChirp = 0;
setInterval(function () {
  if (document.hidden || !S || !S.place) return;
  var r = S.r, W = r.walk; if (!W || W.over) return;
  /* the chip's "something's close" pulse (also for silent phones) */
  var nb = nearest(W, true); chipNear(!!(nb && nb.d <= NEAR));
  if (!soundOn() || performance.now() < nextChirp) return;
  if (nb && nb.d <= NEAR) chirp(nb.f, false);   /* only a close one calls, and rarely: it's a hint, not a soundtrack */
  nextChirp = performance.now() + 14000 + Math.random() * 6000;
}, 500);

/* ---------- the items ---------- */
var FROG_IC = '<ellipse cx="12" cy="14.5" rx="7.5" ry="5.5" fill="var(--f)"/><circle cx="8.3" cy="9" r="2.9" fill="var(--f)"/><circle cx="15.7" cy="9" r="2.9" fill="var(--f)"/><circle cx="8.3" cy="8.7" r="1.25" fill="currentColor"/><circle cx="15.7" cy="8.7" r="1.25" fill="currentColor"/><path d="M5.2 18.6l-2.2 2M18.8 18.6l2.2 2" stroke="var(--f)" stroke-width="2" stroke-linecap="round"/>';
function handFrog(r, T) {   /* the one in your hand / on the hotbar model: same geometry, its own material, a bit bigger */
  var g = new T.Group(), m = new T.Mesh(geo(T), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })); m.scale.setScalar(2.2); m.rotation.y = Math.PI; g.add(m); return g;
}
function charmMesh(r, T) {
  var g = new T.Group(), gold = new T.MeshStandardMaterial({ color: '#D9A93A', roughness: 0.3, metalness: 0.75 });
  var m = new T.Mesh(geo(T), gold); m.scale.setScalar(1.6); g.add(m);
  var ring = new T.Mesh(new T.TorusGeometry(0.012, 0.0022, 6, 16), gold); ring.position.set(0, 0.045, 0.006); g.add(ring); return g;
}
var charmT = 0;
function callUse() {
  var r = H._R, W = r && r.walk; if (!W || !S || !S.place) return 'Use it in the walk.';
  var nb = nearest(W, true);
  if (!nb) {
    var out = GROUPS.filter(function (g) { return left(g[0]) }).map(function (g) { return g[1] });
    return out.length ? 'Nothing answers here. Still out there: ' + out.join(', ') + '.' : 'Nothing answers. You got them all.';
  }
  var w = rel(nb.f, W), side = Math.abs(w.rx) < Math.abs(w.fw) * 0.6 ? (w.fw > 0 ? 'ahead' : 'behind you') : (w.rx > 0 ? 'to your right' : 'to your left');
  var up = nb.f.y - (W.y || 0) > 1.4 ? ', up high' : '';
  chirp(nb.f, true);
  return 'Something answers. About ' + Math.max(1, Math.round(nb.d)) + ' m, ' + side + up + '.';
}
function charmUse() {
  var now = Date.now();
  if (now - charmT < 10 * 60000) return 'Still warm. Give it a few minutes.';
  charmT = now;
  if (window.SJDrunk) SJDrunk.sober(1.5, 'charm');
  if (soundOn() && S) { var r = H._R, W = r && r.walk; if (W) { var list = FROGS.filter(function (f) { return f.at === S.place }); if (!list.length) list = FROGS; for (var i = 0; i < 6; i++) chirp(list[(i * 7) % list.length], false, i * 0.32) } }
  return 'The coquís start up. Head\'s a bit clearer.';
}
function items() {
  var I = window.SJInv; if (!I || !I.def) return false;
  if (I.IC && !I.IC.frog) I.IC.frog = FROG_IC;
  I.def('coqui', { name: 'Coquí', a: 'a coquí', icon: 'frog', color: '#8A6A40', mesh: handFrog, desc: 'Puerto Rico\'s tree frog. About the size of a quarter.', verb: 'Look at it', use: function () { return 'It looks back.' } });
  I.def('frogcall', { name: 'Coquí call', a: 'the coquí call', icon: 'frog', color: '#6FA85A', mesh: handFrog, desc: 'A clicker that sounds like a coquí. Use it and the nearest one you haven\'t caught answers: how far, which way. Works with the sound off.', verb: 'Call', use: callUse });
  I.def('coquicharm', { name: 'Coquí charm', a: 'the coquí charm', icon: 'frog', color: '#D9A93A', mesh: charmMesh, nodrop: true, desc: 'For catching all 24. Rub it: the coquís start up and the drunk meter drops a notch, every 10 minutes. They also come back every night now.', verb: 'Rub it', use: charmUse });
  return true;
}

/* ---------- quests: 5 → 12 → all, one at a time, only once you've caught your first ---------- */
function quests() {
  var Q = window.SJQuest; if (!Q || !Q.get('frogs5')) return; var n = count();
  try { if (n) Q.set('frogs5', Math.min(5, n)); if (Q.isDone('frogs5')) Q.set('frogs12', Math.min(12, n)); if (Q.isDone('frogs12')) Q.set('frogsall', n) } catch (e) { }
}
function defineQuests() {
  var Q = window.SJQuest; if (!Q || !Q.define) return;
  Q.define('frogsall', { t: 'Catch all ' + TOTAL + ' coquís', n: TOTAL, reward: 'coquicharm', first: true, hint: 'The last ones are hard: high up, off the route, out on the Island. Tap the frog chip for what\'s left where.', when: function () { return Q.isDone('frogs12') } });
  Q.define('frogs12', { t: 'Catch 12 coquís', n: 12, reward: 'frogcall', first: true, hint: 'Not all of them are at the house. The beach walk, La Placita, the rooftops, the Island.', when: function () { return Q.isDone('frogs5') } });
  Q.define('frogs5', { t: 'Catch 5 coquís', n: 5, reward: 'sticker', first: true, hint: 'Sound on and listen for co-QUÍ. Louder at night. Walk up, E or tap.', when: function () { return count() > 0 } });
  quests();
}
(window.SJSysQ = window.SJSysQ || []).push(function () { items(); defineQuests() });
if (window.SJInv && window.SJQuest) { items(); defineQuests() }

/* ---------- the HUD chip (in the top-right stack, next to the finds chip) + its sheet ---------- */
var chipEl = null, chipIsNear = false;
function chip() {
  var top = document.querySelector('#sjHouse3d .hx-hud .hx-top'); if (!top) return;
  if (!chipEl || !top.contains(chipEl)) {
    chipEl = chipEl || document.createElement('button'); chipEl.type = 'button'; chipEl.className = 'mf-chip tap';
    chipEl.onclick = function (e) { e.stopPropagation(); sheet() };
    chipEl.addEventListener('pointerdown', function (e) { e.stopPropagation() });
    var ff = top.querySelector('.ff-chip'); top.insertBefore(chipEl, ff ? ff.nextSibling : top.firstChild); chipEl._h = '';
  }
  var n = count(), h = '<svg viewBox="0 0 24 24" class="mf-ic" style="--f:currentColor" aria-hidden="true">' + FROG_IC.replace(/fill="currentColor"/g, 'fill="var(--card)"') + '</svg><b>' + n + '</b><span class="mf-of">/' + TOTAL + '</span>';
  if (chipEl._h !== h) { chipEl._h = h; chipEl.innerHTML = h }
  chipEl.classList.toggle('done', n === TOTAL); chipEl.classList.toggle('near', chipIsNear);
  chipEl.setAttribute('aria-label', 'Coquís: ' + n + ' of ' + TOTAL + ' caught' + (chipIsNear ? ', one is close' : '') + '. Tap for where.');
  chipEl.title = 'Coquís · ' + n + ' of ' + TOTAL;
}
function chipNear(on) { if (on === chipIsNear) return; chipIsNear = on; chip() }
function sheet() {
  if (!window.SJIn || !SJIn.panel) return;
  SJIn.panel.open('frogs', {
    title: function () { return 'Coquís · ' + count() + ' of ' + TOTAL },
    line: function () {
      var n = count();
      if (!n) return TOTAL + ' of them: house, beach walk, La Placita, rooftops, the Island. Sound on, listen for co-QUÍ.';
      if (n === TOTAL) return 'All ' + TOTAL + '. They come back every night now. You can\'t catch them twice.';
      return (TOTAL - n) + ' to go. Louder at night. The chip pulses when one is close.';
    },
    chips: function () {
      var I = window.SJInv, out = GROUPS.map(function (g) { var t = inGroup(g[0]), l = left(g[0]); return { k: 'g:' + g[0], label: g[1] + ' ' + (t - l) + '/' + t, on: !l, off: true } });
      if (I && I.count && I.count('frogcall')) out.unshift({ k: 'call', label: 'Use the coquí call', pri: 1 });
      return out.concat([{ k: 'x', label: 'Close' }]);
    },
    pick: function (k) { if (k === 'call') { SJIn.panel.close(true); say(callUse(), 3200); return } SJIn.panel.close() }
  });
}
setInterval(function () { var r = H._R; if (!r || !r.walk || r.walk.over || document.hidden) return; chip() }, 500);
document.addEventListener('sj:who', function () { ST = LS.get(KEY, {}) || ST; paint(); chip(); quests() });
new MutationObserver(function () { if (S) { S.night = null; H.req() } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('sj:clock', function () { if (S) { S.night = null; H.req() } });

window.SJFrogs = {
  list: FROGS.map(function (f) { return { id: f.id, at: f.at, group: GN[f.g] } }), total: TOTAL,
  n: count, caught: caught, place: function () { return S ? S.place : null }, call: callUse,
  _pos: function (id) { var f = BYID[id]; return f ? { u: f.u, v: f.v, y: f.y, at: f.at } : null },
  _can: function (id) { var f = BYID[id], W = H._R && H._R.walk; return f && W && S && catchable(f) ? reachable(f, W) : -2 },
  _catch: function (id) { var f = BYID[id]; if (f && S && catchable(f)) { grab(f); return true } return false },
  _reset: function (who) { delete ST[who || me()]; LS.set(KEY, ST); paint(); chip() }
};
