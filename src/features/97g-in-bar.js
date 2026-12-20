/* 97g-in-bar: the downstairs fridge opens and it's stocked; red Solo cups on the bar; mix a drink; carry it; sip it.
   - Fridge (f1kit, FURN 0.76 x 0.72 x 1.78 m, bottom freezer): FURN's solid box is swapped for a cabinet you can see into
     (steel shell, white liner lit from inside, two glass shelves) with a door hinged on the east side that swings 100°.
     Inside: 6 Medalla Light, 4 Surfside (lemonade + iced tea), 2 Sprite, 2 ginger ale, 2 club soda, a 750 ml Tito's,
     a cranberry jug, an OJ carton, 4 limes. Labels are plain text on flat colour (no logos). Cans are instanced per kind.
     97f-screens' sticky note moves onto the new door.
   - Grab a Medalla / Surfside → it's in your hand (crack + fizz if Night sounds are on). The fridge counts down; empty says so.
   - Bar top (marble, 1.06 m): a stack of 20 red 16 oz Solo cups (12 cm tall, 9.5 cm rim) by the fridge end, and an empty
     cup waiting at the mixing spot. Mix: pour Tito's (1.5 oz), mixers (4 oz), ice, lime; the cup fills in 3D (level,
     colour, cubes, a wedge on the rim). Done → it names the drink, plainly ("Tito's soda, lime.") and you carry it.
   - Carrying something and nothing else to do → the pill says Sip. Four sips a cup, five a can.
   Nothing here runs per frame except the 250 ms door swing and short pour/sip moves. API window.SJBar. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D || !SJHouse3D.act) return;
var FR = { u: -0.94, v: 2.23, w: 0.76, d: 0.72, h: 1.78 }, FRONT = FR.v - FR.d / 2;   /* door faces −v (the bar) */
var BAR = 1.06, STACK = { u: -0.72, v: 0.62 }, MIX = { u: -1.25, v: 0.62 };
var S = null;   /* per-record scene bits */
var stock = { beer: 6, surf: 4 }, cupsLeft = 19;
var mix = null;  /* { parts:{titos,soda,cran,oj,sprite,ginger}, ice, lime } */
var held = { kind: null, sips: 0, name: '' };

var LIQ = { titos: { c: [0.93, 0.95, 0.95], w: 0.25, oz: 1.5, label: 'Tito\'s', sw: '#E9E2CF' }, soda: { c: [0.867, 0.933, 0.941], w: 0.2, oz: 4, label: 'Club soda', sw: '#DCEFF3' },
  cran: { c: [0.62, 0.106, 0.196], w: 1.2, oz: 4, label: 'Cranberry', sw: '#A3122A' }, oj: { c: [0.949, 0.627, 0.227], w: 1, oz: 4, label: 'OJ', sw: '#F59E1B' },
  sprite: { c: [0.89, 0.95, 0.88], w: 0.2, oz: 4, label: 'Sprite', sw: '#2E8B4E' }, ginger: { c: [0.85, 0.66, 0.36], w: 0.6, oz: 4, label: 'Ginger ale', sw: '#1F6B4F' } };
var CAP = 14;   /* oz to just under the top line */

function build(r, T) {
  var G = r.groups.f1, steel = r.mats.steel, M = I.mat;
  /* hide FURN's fridge (body + 2 handles) */
  var body = null; G.traverse(function (o) {
    if (!o.isMesh || o.userData.fp !== 'f1kit' || o.material !== steel) return;
    if (Math.abs(o.position.x - FR.u) < 0.5 && Math.abs(-o.position.z - FR.v) < 0.5) { o.visible = false; if (o.geometry.parameters && Math.abs(o.geometry.parameters.height - FR.h) < 0.01) body = o }
  });
  var g = new T.Group(); g.name = 'giFridge'; G.add(g);
  var u0 = FR.u - FR.w / 2, u1 = FR.u + FR.w / 2, v0 = FRONT, v1 = FR.v + FR.d / 2, t = 0.035;
  function bx(w, h, d, m, u, y, v, p) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(u, y, -v); (p || g).add(b); b.userData.fp = 'f1kit'; return b }
  var liner = M(r, 'frLiner', '#F7F8F8', { r: 0.4, e: 0xffffff, ei: 0 }), glassM = M(r, 'frGlass', '#CFE6EA', { r: 0.1, t: 0.45 });
  bx(t, FR.h, FR.d, steel, u0 + t / 2, FR.h / 2, FR.v); bx(t, FR.h, FR.d, steel, u1 - t / 2, FR.h / 2, FR.v);
  bx(FR.w, t, FR.d, steel, FR.u, FR.h - t / 2, FR.v); bx(FR.w, 0.78, FR.d, steel, FR.u, 0.39, FR.v);   /* top + the freezer block */
  bx(FR.w - 2 * t, FR.h - 0.78 - t, 0.02, liner, FR.u, 0.78 + (FR.h - 0.78 - t) / 2, v1 - 0.03);   /* back liner (glows when open) */
  bx(0.012, FR.h - 0.78 - t, FR.d - 0.06, liner, u0 + t + 0.006, 0.78 + (FR.h - 0.78 - t) / 2, FR.v + 0.01); bx(0.012, FR.h - 0.78 - t, FR.d - 0.06, liner, u1 - t - 0.006, 0.78 + (FR.h - 0.78 - t) / 2, FR.v + 0.01);
  bx(FR.w - 2 * t, 0.012, FR.d - 0.06, liner, FR.u, 0.786, FR.v + 0.01);
  [1.07, 1.35].forEach(function (y) { bx(FR.w - 2 * t - 0.01, 0.008, FR.d - 0.08, glassM, FR.u, y, FR.v + 0.01) });
  /* freezer drawer face + handle */
  bx(FR.w - 0.01, 0.74, 0.03, steel, FR.u, 0.39, v0 - 0.015); bx(0.42, 0.025, 0.03, M(r, 'frHandle', '#B9BEC4', { r: 0.25, m: 0.8 }), FR.u, 0.68, v0 - 0.05);
  /* the door: pivot on the east edge of the front */
  var pv = new T.Group(); pv.position.set(u1, 0, -v0); g.add(pv);
  var door = new T.Mesh(new T.BoxGeometry(FR.w - 0.005, FR.h - 0.79, 0.05), steel); door.position.set(-FR.w / 2, 0.79 + (FR.h - 0.79) / 2, 0.025); pv.add(door);
  var din = new T.Mesh(new T.BoxGeometry(FR.w - 0.1, FR.h - 0.9, 0.03), liner); din.position.set(-FR.w / 2, 0.79 + (FR.h - 0.79) / 2, -0.012); pv.add(din);
  var hd = new T.Mesh(new T.BoxGeometry(0.025, 0.6, 0.03), M(r, 'frHandle', '#B9BEC4')); hd.position.set(-FR.w + 0.05, 1.3, 0.07); pv.add(hd);
  [door, din, hd].forEach(function (m) { m.userData.fp = 'f1kit' });
  /* stock */
  var inner = new T.Group(); g.add(inner);
  function row(kind, n, y, uA, uB, vv) {
    var proto = I.can(r, kind).children[0], im = new T.InstancedMesh(proto.geometry, proto.material, n), dm = new T.Object3D();
    for (var i = 0; i < n; i++) { dm.position.set(uA + (uB - uA) * (n === 1 ? 0 : i / (n - 1)), y + proto.geometry.parameters.height / 2, -vv); dm.rotation.y = -Math.PI / 2 + ((i * 7) % 5 - 2) * 0.085; dm.updateMatrix();   /* label (drawn at u 0.25) toward the door, ±10° */ im.setMatrixAt(i, dm.matrix) }
    im.userData.fp = 'f1kit'; im.frustumCulled = false; inner.add(im); return im;
  }
  var lo = 0.792, sh1 = 1.074, sh2 = 1.354, iu0 = u0 + t + 0.06, iu1 = u1 - t - 0.06;
  var beer = row('beer', 6, lo, iu0, iu1 - 0.24, FR.v + 0.05), beerB = null;
  var surf = row('surf', 2, sh1, iu0, iu0 + 0.065, FR.v - 0.12), surf2 = row('surf2', 2, sh1, iu0 + 0.13, iu0 + 0.195, FR.v - 0.12);
  row('sprite', 2, sh1, iu0 + 0.29, iu0 + 0.36, FR.v + 0.12); row('ginger', 2, sh1, iu0 + 0.43, iu0 + 0.5, FR.v + 0.12); row('soda', 2, sh1, iu1 - 0.07, iu1, FR.v - 0.1);
  /* limes in a bowl on the bottom shelf */
  var bowl = new T.Mesh(new T.CylinderGeometry(0.075, 0.05, 0.045, 16, 1, true), M(r, 'frBowl', '#F2EFE8', { ds: 1 })); bowl.position.set(iu1 - 0.09, lo + 0.023, -(FR.v - 0.1)); bowl.material.side = T.DoubleSide; inner.add(bowl);
  var limeG = new T.SphereGeometry(0.027, 10, 8), limeM = M(r, 'lime', '#5E9E2E', { r: 0.55 });
  [[-0.025, 0], [0.025, 0.01], [0, -0.028], [0.004, 0.026]].forEach(function (q, k) { var l = new T.Mesh(limeG, limeM); l.scale.set(1, 0.9, 1.15); l.position.set(iu1 - 0.09 + q[0], lo + 0.04 + (k === 3 ? 0.03 : 0), -(FR.v - 0.1 + q[1])); inner.add(l) });
  /* Tito's (square shoulders, clear glass, tan paper label), cranberry jug, OJ carton on the top shelf */
  var titos = bottle(r, T); titos.position.set(Math.min(iu1 - 0.045, iu0 + 0.53), sh2 + 0.004, -(FR.v + 0.02));   /* right of the OJ: the left of the top shelf hides behind the cabinet edge from the fridge spot */ inner.add(titos);
  var cranL = I.tex(r, 'cranL', 256, 128, function (c, w, h) { c.fillStyle = '#8E1022'; c.fillRect(0, 0, w, h); c.fillStyle = '#FBEFEF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 30px ' + I.SANS; c.fillText('CRANBERRY', w / 2, h * 0.42); c.font = '600 16px ' + I.SANS; c.fillText('JUICE COCKTAIL · 64 OZ', w / 2, h * 0.7) });
  var jug = new T.Mesh(new T.BoxGeometry(0.11, 0.26, 0.11), [M(r, 'jugS', '#8E1022', { r: 0.35 }), M(r, 'jugS', '#8E1022'), M(r, 'jugT', '#E8E2E2'), M(r, 'jugS', '#8E1022'), M(r, 'jugL', '#ffffff', { map: cranL, r: 0.35 }), M(r, 'jugS', '#8E1022')]);
  jug.position.set(iu0 + 0.24, sh2 + 0.134, -(FR.v + 0.02)); inner.add(jug);
  var ojL = I.tex(r, 'ojL', 256, 128, function (c, w, h) { c.fillStyle = '#F7A21B'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFFFFF'; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = '#5A2D00'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 30px ' + I.SANS; c.fillText('ORANGE JUICE', w / 2, h * 0.36); c.font = '600 16px ' + I.SANS; c.fillText('NO PULP · 52 OZ', w / 2, h * 0.8) });
  var oj = new T.Mesh(new T.BoxGeometry(0.095, 0.22, 0.095), [M(r, 'ojS', '#F7A21B'), M(r, 'ojS', '#F7A21B'), M(r, 'ojS', '#F7A21B'), M(r, 'ojS', '#F7A21B'), M(r, 'ojL', '#ffffff', { map: ojL }), M(r, 'ojS', '#F7A21B')]);
  oj.position.set(iu0 + 0.39, sh2 + 0.114, -(FR.v + 0.02)); inner.add(oj);
  var gab = new T.Mesh(new T.CylinderGeometry(0.001, 0.068, 0.05, 4, 1), M(r, 'ojT', '#F4F1EA')); gab.rotation.y = Math.PI / 4; gab.position.set(iu0 + 0.39, sh2 + 0.25, -(FR.v + 0.02)); inner.add(gab);
  inner.traverse(function (o) { o.userData.fp = 'f1kit' });
  inner.visible = false;   /* nothing inside is drawn while the door is shut */

  /* the bar: Solo cup stack + the empty cup at the mixing spot */
  var bar = new T.Group(); bar.name = 'giBar'; G.add(bar);
  var stackH = 0.12 + 19 * 0.011;
  var so = new T.Mesh(new T.CylinderGeometry(I.CUP.r0, I.CUP.r1 + 0.001, stackH, 20), I.mat(r, 'solo', '#C8202A', { r: 0.45 })); so.position.set(STACK.u, BAR + stackH / 2, -STACK.v); bar.add(so);
  var rims = new T.InstancedMesh(new T.TorusGeometry(I.CUP.r0 + 0.0015, 0.0022, 4, 20), I.mat(r, 'soloRim', '#A9141E', { r: 0.5 }), 20), dm2 = new T.Object3D();
  for (var k2 = 0; k2 < 20; k2++) { dm2.position.set(STACK.u, BAR + 0.12 + k2 * 0.011 - 0.003, -STACK.v); dm2.rotation.x = Math.PI / 2; dm2.updateMatrix(); rims.setMatrixAt(k2, dm2.matrix) } bar.add(rims);
  var topIn = new T.Mesh(new T.CircleGeometry(I.CUP.r0 - 0.003, 18), I.mat(r, 'soloIn', '#F4F1EC')); topIn.rotation.x = -Math.PI / 2; topIn.position.set(STACK.u, BAR + stackH - 0.03, -STACK.v); bar.add(topIn);
  var ice = new T.InstancedMesh(new T.BoxGeometry(0.017, 0.015, 0.017), I.mat(r, 'ice', '#EAF6FA', { r: 0.05, t: 0.6 }), 4); ice.count = 0; ice.frustumCulled = false;
  var wedge = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.008, 12, 1, false, 0, Math.PI), [I.mat(r, 'limeRind', '#4E8F25'), I.mat(r, 'limeFlesh', '#C9E37A'), I.mat(r, 'limeFlesh', '#C9E37A')]); wedge.visible = false;
  rims.frustumCulled = false; bar.traverse(function (o) { o.userData.fp = 'f1kit' });
  S = { r: r, g: g, pv: pv, inner: inner, liner: liner, beer: beer, surf: surf, surf2: surf2, bar: bar, so: so, rims: rims, topIn: topIn, stackH: stackH, cup: null, ice: ice, wedge: wedge, body: body, door: door, ang: 0, want: 0 };
  paintStock(); newCup();
}
function bottle(r, T) {
  var g = new T.Group(), M = I.mat;
  var glass = M(r, 'titosGlass', '#E8F0F0', { r: 0.05, t: 0.4 }), lab = I.tex(r, 'titosL', 256, 256, function (c, w, h) {
    c.fillStyle = '#E7D6B0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6B4A2A'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#4A2E17'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 46px ' + I.SERIF; c.fillText('TITO\'S', w / 2, h * 0.36);
    c.font = '700 20px ' + I.SANS; c.fillText('HANDMADE', w / 2, h * 0.55); c.fillText('VODKA', w / 2, h * 0.66); c.font = '600 15px ' + I.SANS; c.fillText('750 ML · 40% ALC', w / 2, h * 0.82);
  });
  var b = new T.Mesh(new T.BoxGeometry(0.078, 0.2, 0.078), glass); b.position.y = 0.1; g.add(b);
  var liq = new T.Mesh(new T.BoxGeometry(0.07, 0.17, 0.07), M(r, 'vodka', '#F4FAFA', { r: 0.05, t: 0.35 })); liq.position.y = 0.09; g.add(liq);
  var l = new T.Mesh(new T.PlaneGeometry(0.068, 0.08), M(r, 'titosLab', '#ffffff', { map: lab, r: 0.7 })); l.position.set(0, 0.1, -0.0395); l.rotation.y = Math.PI; g.add(l);
  var l2 = l.clone(); l2.position.z = 0.0395; l2.rotation.set(0, 0, 0); g.add(l2);   /* set all 3: the clone's Euler is (-π, 0, -π), so y = 0 alone still faces backwards */
  var sh = new T.Mesh(new T.CylinderGeometry(0.016, 0.039, 0.035, 4), glass); sh.rotation.y = Math.PI / 4; sh.position.y = 0.2175; g.add(sh);
  var nk = new T.Mesh(new T.CylinderGeometry(0.014, 0.015, 0.035, 10), glass); nk.position.y = 0.252; g.add(nk);
  var cap = new T.Mesh(new T.CylinderGeometry(0.0165, 0.0165, 0.022, 12), M(r, 'titosCap', '#1E1E1E', { r: 0.4 })); cap.position.y = 0.28; g.add(cap);
  return g;
}
function paintStock() {
  if (!S) return;
  S.beer.count = stock.beer; var s = stock.surf; S.surf.count = Math.min(2, Math.max(0, s - 2)); S.surf2.count = Math.min(2, s);
  var used = 19 - cupsLeft, h = Math.max(0.12, S.stackH - used * 0.011);
  S.so.scale.y = h / S.stackH; S.so.position.y = BAR + h / 2; S.rims.count = cupsLeft > 0 ? 20 - used : 0; S.topIn.position.y = BAR + h - 0.03; S.so.visible = S.topIn.visible = cupsLeft > 0;
  SJHouse3D.req();
}
function newCup() {
  if (!S) return; if (S.cup) S.bar.remove(S.cup);
  if (cupsLeft <= 0) { S.cup = null; return }
  var c = I.cup(S.r); c.position.set(MIX.u, BAR, -MIX.v); c.userData.fp = 'f1kit'; c.traverse(function (o) { o.userData.fp = 'f1kit' });
  S.bar.add(c); S.cup = c; c.add(S.ice); c.add(S.wedge); S.ice.count = 0; S.wedge.visible = false; mix = null;
}

/* ---------- fridge door ---------- */
var swing = null;
function door(open) {
  if (!S) return; S.want = open ? 1 : 0;
  if (open) { S.inner.visible = true; S.liner.emissiveIntensity = I.dark() ? 0.55 : 0.25 }
  swing = { t0: performance.now(), a0: S.ang }; I.snd('fridge'); SJHouse3D.req();
}
I.tick(function (r, now) {
  if (!S || S.r !== r) return false;
  var more = false;
  if (swing) {
    var t = I.REDUCE ? 1 : Math.min(1, (now - swing.t0) / 260), e = 1 - Math.pow(1 - t, 3);
    S.ang = swing.a0 + (S.want - swing.a0) * e; S.pv.rotation.y = S.ang * 100 * Math.PI / 180;
    if (t >= 1) { swing = null; if (!S.want) { S.inner.visible = false; S.liner.emissiveIntensity = 0 } } else more = true;
  }
  /* 97f-screens hangs its sticky note on FURN's fridge body: move it onto the new door once it exists */
  if (S.body && !S.noteMoved && S.body.children.length) { var n = S.body.children.filter(function (c) { return c.userData.scr === 'note' })[0]; if (n) { S.noteMoved = 1; S.door.add(n); n.position.set(0.12, 0.05, 0.026); n.rotation.set(0, 0, 0) } }
  if (pourA) more = pourStep(now) || more;
  if (sipA) more = sipStep(now) || more;
  return more;
});

/* ---------- where you are ---------- */
function atFridge(W) { return W.lvl === 'f1' && !W.seat && W.v > 0.95 && W.v < FRONT && W.u > -2.3 && W.u < 0.2 && Math.hypot(W.u - FR.u, W.v - FRONT) < 1.6 }
function onStool(W) { var s = W.seat && window.SJSit && SJSit.seat; return !!(s && s.kind === 'stool') }
function atMix(W) { return W.lvl === 'f1' && W.u > -2.2 && W.u < 0.0 && (onStool(W) || (!W.seat && ((W.v > 0.78 && W.v < 2.0) || (W.v > -0.8 && W.v < 0.3)))) }   /* kitchen side, or across the bar / from a stool */
function aimOn(ctx, fn) { if (!ctx.aim) return true; var h = ctx.hit(); if (!h || h.distance > 3) return false; var o = h.object; while (o && o !== S.r.root) { if (fn(o)) return true; o = o.parent } return false }

function offer(r, W, ctx) {
  if (!S || S.r !== r || !I.inHouseWalk(W)) return null;
  var pid = I.panel.id; if (pid) return null;
  if (atFridge(W) && pid !== 'fridge' && SJHouse3D.facing(W, FR.u, FRONT) < 55 && aimOn(ctx, function (o) { return o === S.g })) {
    return { id: 'fridge', label: S.want ? 'Look in the fridge' : 'Open the fridge', d: 0.3 * Math.hypot(W.u - FR.u, W.v - FRONT) + SJHouse3D.facing(W, FR.u, FRONT) / 60, run: openFridge };
  }
  if (atMix(W) && pid !== 'mix' && cupsLeft > 0 && SJHouse3D.facing(W, MIX.u, MIX.v) < (onStool(W) ? 70 : 50) && aimOn(ctx, function (o) { return o === S.bar })) {
    return { id: 'mix', label: mix ? 'Keep mixing' : 'Mix a drink', d: onStool(W) ? 0.5 : 0.3 * Math.hypot(W.u - MIX.u, W.v - MIX.v) + SJHouse3D.facing(W, MIX.u, MIX.v) / 60 + 0.02, run: openMix };
  }
  if (W.lvl === 'f2' && !W.seat && W.u > -3.5 && W.u < -2.4 && Math.abs(W.v - 0.33) < 1.3 && SJHouse3D.facing(W, -3.88, 0.33) < 45)   /* upstairs fridge: not stocked, on purpose */
    return { id: 'fridge2', label: 'Open the fridge', d: Math.hypot(W.u + 3.88, W.v - 0.33), run: function () { I.snd('fridge'); I.say('Water and leftovers. The bar is downstairs.', 2800) } };
  if (held.kind && !pid) return { id: 'sip', label: held.kind === 'cup' ? 'Sip · ' + held.name.replace(/\.$/, '') : 'Sip', d: 6, run: sip };
  return null;
}
SJHouse3D.act(offer);

/* ---------- fridge panel ---------- */
function openFridge() {
  if (!S.want) door(true);
  I.look(S.r, { tu: FR.u, tv: FR.v, ty: I.f1y(S.r) + 1.34, su: FR.u, sv: FRONT - 0.85 });   /* high enough that the top shelf (Tito's) is in frame */
  I.panel.open('fridge', {
    title: 'Fridge',
    line: function () { return 'Medalla Light ×' + stock.beer + ' · Surfside ×' + stock.surf + ' · Tito\'s, cranberry, OJ, Sprite, ginger ale, club soda, limes.' },
    chips: function () {
      return [{ k: 'beer', label: stock.beer ? 'Grab a Medalla' : 'Medalla · gone', off: !stock.beer, sw: '#1D4E9E' }, { k: 'surf', label: stock.surf ? 'Grab a Surfside' : 'Surfside · gone', off: !stock.surf, sw: '#F6E7A8' },
        { k: 'mix', label: 'Mix a drink', pri: 1, off: cupsLeft <= 0 }, { k: 'notes', label: 'Notes on the door' }, { k: 'shut', label: 'Close it' }];
    },
    near: function (r, W) { return atFridge(W) && SJHouse3D.facing(W, FR.u, FRONT) < 110 },   /* turned your back on it = walked off */
    pick: function (k) {
      if (k === 'shut') { I.panel.close(); return }
      if (k === 'mix') { I.panel.close(); openMix(); return }
      if (k === 'notes') { if (window.SJNotes) SJNotes.open(); return }
      grabCan(k);
    },
    close: function () { door(false) }
  });
}
function grabCan(k) {
  if (!stock[k]) return;
  stock[k]--; paintStock();
  var kind = k === 'beer' ? 'beer' : (stock.surf % 2 ? 'surf2' : 'surf'), swap = !!held.kind;
  I.hand.set(S.r, I.can(S.r, kind), 'can'); held = { kind: 'can', sips: 0, name: k === 'beer' ? 'Medalla Light' : 'Surfside' };
  I.snd('can'); SJ.buzz && SJ.buzz(8);
  var left = stock[k];
  I.say((k === 'beer' ? 'Medalla Light. Cold.' : 'Surfside. Lemonade.') + (swap ? ' The other one\'s on the counter now.' : '') + (left === 0 ? ' That was the last one.' : ''), 2800);
  I.panel.paint();
}

/* ---------- mixing ---------- */
function oz() { if (!mix) return 0; var s = 0; for (var k in mix.parts) s += mix.parts[k] * LIQ[k].oz; return s }
function colour() {
  var c = [0, 0, 0], w = 0; for (var k in mix.parts) { var n = mix.parts[k] * LIQ[k].oz * LIQ[k].w; c[0] += LIQ[k].c[0] * n; c[1] += LIQ[k].c[1] * n; c[2] += LIQ[k].c[2] * n; w += n }
  return w ? [c[0] / w, c[1] / w, c[2] / w] : [1, 1, 1];
}
function openMix() {
  if (!S.cup) { I.say('Out of cups.'); return }
  if (!mix) mix = { parts: {}, ice: false, lime: false };
  if (S.want) door(false);
  I.look(S.r, { tu: MIX.u, tv: MIX.v, ty: I.f1y(S.r) + BAR + 0.07, su: MIX.u, sv: MIX.v + 0.22, drop: 0 });   /* close + steep: you see into the cup */
  I.panel.open('mix', {
    title: function () { return oz() ? 'Mixing · ' + Math.round(oz() / CAP * 100) + '% full' : 'Mix a drink' },
    line: function () { var n = oz() || mix.ice || mix.lime ? name() : ''; return n ? 'So far: ' + n : 'Red Solo cup, 16 oz. Pour what you want, in any order.' },
    chips: function () {
      var full = oz() > CAP - 1.4;
      return [{ k: 'titos', label: 'Tito\'s', sw: LIQ.titos.sw, off: oz() + 1.5 > CAP }, { k: 'ice', label: mix.ice ? 'Ice ✓' : 'Ice', sw: '#EAF6FA', off: mix.ice }]
        .concat(['soda', 'cran', 'oj', 'sprite', 'ginger'].map(function (k) { return { k: k, label: LIQ[k].label, sw: LIQ[k].sw, off: full } }))
        .concat([{ k: 'lime', label: mix.lime ? 'Lime ✓' : 'Lime', sw: '#5E9E2E', off: mix.lime }, { k: 'done', label: 'Done', pri: 1, off: !oz() && !mix.ice }, { k: 'dump', label: 'Dump it', off: !oz() && !mix.ice && !mix.lime }]);
    },
    near: function (r, W) { return atMix(W) },
    pick: pickMix
  });
}
function pickMix(k) {
  if (k === 'done') { serve(); return }
  if (k === 'dump') { newCup(); mix = { parts: {}, ice: false, lime: false }; I.say('Down the sink.'); I.panel.paint(); SJHouse3D.req(); return }
  if (k === 'ice') { mix.ice = true; S.ice.count = 4; placeIce(); I.snd('ice'); I.panel.paint(); SJHouse3D.req(); return }
  if (k === 'lime') { mix.lime = true; S.wedge.visible = true; S.wedge.position.set(I.CUP.r0 - 0.008, I.CUP.h + 0.004, 0); S.wedge.rotation.set(Math.PI / 2, 0, Math.PI / 2); I.snd('plop'); I.panel.paint(); SJHouse3D.req(); return }
  var add = LIQ[k].oz; if (oz() + add > CAP + 0.01) { I.say('Cup\'s full.'); return }
  mix.parts[k] = (mix.parts[k] || 0) + 1;
  var c = colour(); pourA = { t0: performance.now(), f0: (oz() - add) / CAP * 0.92, f1: oz() / CAP * 0.92, col: c };   /* sRGB triple; cupFill converts */
  I.snd('pour'); SJ.buzz && SJ.buzz(4); I.panel.paint(); SJHouse3D.req();
}
var pourA = null;
function pourStep(now) {
  var a = pourA, t = I.REDUCE ? 1 : Math.min(1, (now - a.t0) / 380), f = a.f0 + (a.f1 - a.f0) * t;
  if (S.cup) { I.cupFill(S.cup, f, a.col); placeIce(f) }
  if (t >= 1) { pourA = null; return false } return true;
}
function colourDepth() { var w = 0, s = 0; for (var k in mix.parts) { s += mix.parts[k] * LIQ[k].oz * LIQ[k].w; w += mix.parts[k] * LIQ[k].oz } return w ? s / w : 0 }
function placeIce(f) {
  if (!S || !mix || !mix.ice) return; var dm = S.dm || (S.dm = new S.r.T.Object3D()), y = Math.max(0.03, (f != null ? f : oz() / CAP * 0.92) * (I.CUP.h - 0.016));
  [[0.012, 0.01, 0.3], [-0.014, 0.006, 1.1], [0.002, -0.015, 2.0], [-0.004, 0.016, 0.7]].forEach(function (q, i) { dm.position.set(q[0], Math.min(I.CUP.h - 0.012, y + (i === 3 ? 0.012 : 0.002)), q[1]); dm.rotation.set(0.3, q[2], 0.2); dm.updateMatrix(); S.ice.setMatrixAt(i, dm.matrix) });
  S.ice.instanceMatrix.needsUpdate = true;
}
/* plain names, no garnish talk */
function name() {
  var p = mix.parts, t = p.titos || 0, ms = ['soda', 'cran', 'oj', 'sprite', 'ginger'].filter(function (k) { return p[k] }), has = function (k) { return ms.indexOf(k) >= 0 }, only = function () { var a = [].slice.call(arguments); return ms.length === a.length && a.every(has) };
  var lime = mix.lime, s;
  if (!t && !ms.length) return mix.ice ? 'Cup of ice.' : lime ? 'A lime in a cup.' : 'An empty cup.';
  if (!t) {
    if (only('soda')) s = 'Club soda' + (lime ? ', lime' : '') + '.';
    else if (only('cran')) s = 'Cranberry juice.'; else if (only('oj')) s = 'Orange juice.'; else if (only('sprite')) s = 'Sprite.'; else if (only('ginger')) s = 'Ginger ale.';
    else if (only('cran', 'soda')) s = 'Cranberry soda' + (lime ? ', lime' : '') + '.';
    else s = 'Mocktail: ' + ms.map(function (k) { return LIQ[k].label.toLowerCase() }).join(', ') + '.';
    return s;
  }
  var dbl = t === 2 ? 'Double ' : '', l = lime ? ', lime' : '';
  if (!ms.length) s = mix.ice ? 'Tito\'s on the rocks' + l + '.' : 'Straight Tito\'s.';
  else if (only('soda')) s = dbl + 'Tito\'s soda' + l + '.';
  else if (only('cran')) s = dbl + 'Tito\'s cran' + l + '. Cape Codder.';
  else if (only('cran', 'soda')) s = dbl + 'Tito\'s cran soda' + l + '.';
  else if (only('oj')) s = dbl + 'Screwdriver.';
  else if (only('cran', 'oj')) s = dbl + 'Madras.';
  else if (only('sprite')) s = dbl + 'Tito\'s Sprite' + l + '.';
  else if (only('ginger')) s = dbl + 'Tito\'s ginger ale' + l + '.';
  else s = dbl + 'Tito\'s, ' + ms.map(function (k) { return LIQ[k].label.toLowerCase() }).join(' and ') + l + '.';
  if (t >= 3) s += ' That\'s basically all Tito\'s.';
  return s;
}
function serve() {
  if (!S.cup || (!oz() && !mix.ice)) return;
  var nm = name() + (!mix.ice && mix.parts.titos && oz() > 1.5 ? ' No ice.' : ''), c = S.cup; S.bar.remove(c); S.cup = null; cupsLeft--;
  if (S.ice.parent === c) { /* the ice + wedge stay with the served cup: give the station fresh ones */
    var T = S.r.T; S.ice = new T.InstancedMesh(S.ice.geometry, S.ice.material, 4); S.ice.count = 0; S.ice.frustumCulled = false;
    S.wedge = S.wedge.clone(); S.wedge.visible = false;
  }
  I.hand.set(S.r, c, 'cup'); held = { kind: 'cup', sips: 0, name: nm.split('. ')[0].replace(/\.$/, '') + '.', fill: oz() / CAP * 0.92, col: colour() };
  I.panel.close(true); paintStock(); newCup();
  I.say(nm, 3200); SJ.buzz && SJ.buzz(10); SJHouse3D.req();
}

/* ---------- sip ---------- */
var sipA = null;
function sip() {
  if (!held.kind || sipA) return;
  held.sips++; sipA = { t0: performance.now() }; I.snd('sip');
  var max = held.kind === 'cup' ? 4 : 5, left = max - held.sips;
  if (held.kind === 'cup' && I.hand.obj && held.fill) I.cupFill(I.hand.obj, held.fill * Math.max(0, left) / max);
  if (left <= 0) { I.say(held.kind === 'cup' ? 'Empty.' : 'Empty.'); setTimeout(function () { var r = I.rec(); if (r) I.hand.set(r, null); held = { kind: null } }, I.REDUCE ? 0 : 500) }
  else if (held.sips === 1) I.say(held.kind === 'cup' ? held.name : held.name + '.', 1600);
  SJHouse3D.req();
}
function sipStep(now) {
  var o = I.hand.obj, t = I.REDUCE ? 1 : Math.min(1, (now - sipA.t0) / 520); if (!o) { sipA = null; return false }
  var k = Math.sin(t * Math.PI); o.position.set(-0.06 * k, 0.13 * k, 0.03 * k); o.rotation.set(0.55 * k, 0, 0.5 * k);
  if (t >= 1) { sipA = null; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); return false } return true;
}

/* fresh fridge each time the walk starts; leaving the walk drops what you're holding */
var was = false;
I.tick(function (r) {
  var on = !!(r.walk && !r.walk.beach);
  if (on !== was) { was = on; if (!on) { I.hand.set(r, null); held = { kind: null }; if (S && S.want) door(false); I.panel.close(true) } else { stock = { beer: 6, surf: 4 }; paintStock() } }
  return false;
});
I.ready(build);
window.SJBar = { sip: function () { sip() }, open: function () { openFridge() }, mix: function () { openMix() }, pick: pickMix, grab: grabCan,
  /* hand someone a drink from elsewhere (the yard cooler): sets the hand + sips, leaves the fridge stock alone */
  give: function (kind, nm) { var r = I.rec(); if (!r || !r.walk) return false; var k = kind === 'surf' || kind === 'surf2' ? kind : 'beer'; I.hand.set(r, I.can(r, k), 'can'); held = { kind: 'can', sips: 0, name: nm || (k === 'beer' ? 'Medalla Light' : 'Surfside') }; I.snd('can'); SJHouse3D.req(); return true }, name: function () { return mix ? name() : '' }, get held() { return held }, get stock() { return stock } };
