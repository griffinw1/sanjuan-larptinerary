/* 97h-sys-items: the real things you can pick up in the house and what they do. Defined on SJInv (97h-sys-0core).
   Placed where they'd actually be: sunscreen + Advil by the upstairs sink, sunglasses on the bunk-room dresser, your
   boarding pass on your own nightstand, a beach towel + flashlight on the laundry shelves, waters on the kitchen counter
   (they come back), café con leche at the upstairs coffee maker, plantain chips on the upstairs counter, flip-flops by the
   pool. Use: tap a selected hotbar slot again (or its number key, or X). Meshes are tiny, shared geometry + materials. */
var SJ = window.SJ, I = window.SJInv; if (!SJ || !I) return;
var F1 = 0.175, F2 = 3.125, YARD = 0.08;
function G(r, k, make) { return I.geo(r, k, make) }
function M(r, c, o) { return I.mat(r, c, o) }
function grp(r) { return new r.T.Group() }
function mesh(r, g, m, x, y, z, rx, ry, rz) { var o = new r.T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); return o }

/* ---------- meshes ---------- */
function tube(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'tube', function () { return new T.CylinderGeometry(0.022, 0.026, 0.15, 14) }), M(r, '#F2B33D'), 0, 0.075)); g.add(mesh(r, G(r, 'tubecap', function () { return new T.CylinderGeometry(0.018, 0.018, 0.03, 12) }), M(r, '#F4F1EC'), 0, 0.165)); g.add(mesh(r, G(r, 'tubelbl', function () { return new T.CylinderGeometry(0.0262, 0.0262, 0.05, 14, 1, true, -0.8, 1.6) }), M(r, '#FFFFFF'), 0, 0.07)); return g }
function shades(r) {
  var T = r.T, g = grp(r), lm = M(r, '#1d2328', { r: 0.15, m: 0.4 }), fm = M(r, '#2a2a2a', { r: 0.4 });
  var lens = G(r, 'lens', function () { var s = new T.CylinderGeometry(0.026, 0.026, 0.004, 16); s.scale(1, 1, 0.8); return s });
  g.add(mesh(r, lens, lm, -0.032, 0.006, 0, 0, 0, 0)); g.add(mesh(r, lens, lm, 0.032, 0.006, 0));
  g.add(mesh(r, G(r, 'bridge', function () { return new T.BoxGeometry(0.13, 0.006, 0.006) }), fm, 0, 0.008, -0.02));
  [-1, 1].forEach(function (k) { g.add(mesh(r, G(r, 'arm', function () { return new T.BoxGeometry(0.005, 0.005, 0.13) }), fm, k * 0.062, 0.006, 0.045)) });
  return g;
}
function towel(r) { var T = r.T, g = grp(r), a = M(r, '#2BB3A8'), b = M(r, '#F4F1EC'), geo = G(r, 'towelstripe', function () { return new T.BoxGeometry(0.3, 0.025, 0.09) }); for (var i = 0; i < 4; i++) g.add(mesh(r, geo, i % 2 ? b : a, 0, 0.0125 + 0, -0.135 + i * 0.09)); g.children.forEach(function (c, i) { c.position.y = 0.0125 + (i % 2) * 0.001 }); var top = mesh(r, G(r, 'towelfold', function () { return new T.BoxGeometry(0.3, 0.025, 0.36) }), a, 0, 0.037); g.add(top); return g }
function torch(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'torchb', function () { return new T.CylinderGeometry(0.017, 0.017, 0.16, 12) }), M(r, '#2a2d31', { m: 0.5, r: 0.4 }), 0, 0.019, 0, 0, 0, Math.PI / 2)); g.add(mesh(r, G(r, 'torchh', function () { return new T.CylinderGeometry(0.026, 0.018, 0.04, 12) }), M(r, '#C9CDD3', { m: 0.7, r: 0.3 }), 0.09, 0.026, 0, 0, 0, Math.PI / 2)); return g }
function water(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'wb', function () { return new T.CylinderGeometry(0.032, 0.032, 0.2, 14) }), M(r, '#BFE3F2', { r: 0.1, m: 0.1 }), 0, 0.1)); g.add(mesh(r, G(r, 'wbl', function () { return new T.CylinderGeometry(0.0325, 0.0325, 0.06, 14, 1, true) }), M(r, '#1B6FB0'), 0, 0.1)); g.add(mesh(r, G(r, 'wbc', function () { return new T.CylinderGeometry(0.014, 0.014, 0.02, 10) }), M(r, '#1B6FB0'), 0, 0.21)); return g }
function chips(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'chipbag', function () { var s = new T.BoxGeometry(0.16, 0.22, 0.05); return s }), M(r, '#E9B949', { r: 0.3, m: 0.3 }), 0, 0.11, 0, -0.15)); g.add(mesh(r, G(r, 'chiplbl', function () { return new T.BoxGeometry(0.1, 0.06, 0.052) }), M(r, '#2E8B4E'), 0, 0.12, 0, -0.15)); return g }
function mug(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'mug', function () { return new T.CylinderGeometry(0.04, 0.036, 0.095, 16) }), M(r, '#F4F1EC'), 0, 0.0475)); g.add(mesh(r, G(r, 'mugtop', function () { return new T.CircleGeometry(0.036, 16) }), M(r, '#8A5A2B'), 0, 0.088, 0, -Math.PI / 2)); g.add(mesh(r, G(r, 'mugh', function () { return new T.TorusGeometry(0.024, 0.007, 6, 12, Math.PI) }), M(r, '#F4F1EC'), 0.04, 0.05, 0, 0, 0, -Math.PI / 2)); return g }
function pill(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'pillb', function () { return new T.CylinderGeometry(0.022, 0.022, 0.07, 12) }), M(r, '#F4F1EC'), 0, 0.035)); g.add(mesh(r, G(r, 'pillc', function () { return new T.CylinderGeometry(0.023, 0.023, 0.018, 12) }), M(r, '#C8202A'), 0, 0.078)); return g }
function pass(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'pass', function () { return new T.BoxGeometry(0.2, 0.003, 0.08) }), M(r, '#F7F7F2'), 0, 0.002)); g.add(mesh(r, G(r, 'passs', function () { return new T.BoxGeometry(0.2, 0.0035, 0.018) }), M(r, '#1E7A4C'), 0, 0.002, -0.028)); return g }
function flops(r) { var T = r.T, g = grp(r), sole = G(r, 'sole', function () { var s = new T.CylinderGeometry(0.05, 0.045, 0.015, 14); s.scale(1, 1, 2.4); return s }), m = M(r, '#E8705A'), st = M(r, '#1d2328'); [-0.07, 0.07].forEach(function (x) { g.add(mesh(r, sole, m, x, 0.0075, 0)); g.add(mesh(r, G(r, 'strap', function () { return new T.TorusGeometry(0.04, 0.005, 5, 12, Math.PI) }), st, x, 0.015, -0.02, 0, 0, 0)) }); return g }
function can(r, kind) { return window.SJIn ? SJIn.can(r, kind) : grp(r) }

/* ---------- state for the toggles ---------- */
var LS = SJ.LS, wear = LS.get('sjH3Wear', {}) || {};
function worn(k) { return !!((wear[I.me()] || {})[k]) }
function setWorn(k, v) { var m = wear[I.me()] = wear[I.me()] || {}; m[k] = v ? 1 : 0; LS.set('sjH3Wear', wear); paintWear() }
function stage() { var w = document.getElementById('sjHouse3d'); return w && w.querySelector('.h3-stage') }
function paintWear() {
  var st = stage(); if (!st) return; var t = st.querySelector('.hx-tint');
  if (!t) { t = document.createElement('div'); t.className = 'hx-tint'; t.setAttribute('aria-hidden', 'true'); var cv = st.querySelector(':scope > canvas'); if (cv && cv.nextSibling) st.insertBefore(t, cv.nextSibling); else st.appendChild(t) }
  var r = I.rec(), on = worn('shades') && I.count('shades') && r && I.inWalk(r); t.classList.toggle('shades', !!on);
}
var spot = null;
function torchOn(on) {
  var r = I.rec(); if (!r) return; var T = r.T;
  if (!spot) { spot = new T.SpotLight(0xfff2d8, 0, 14, 0.42, 0.55, 1.4); spot.position.set(0.1, -0.1, 0); spot.target.position.set(0, -0.6, -4); spot.castShadow = false; }
  if (spot.parent !== r.cam) { if (!r.cam.parent) r.scene.add(r.cam); r.cam.add(spot); r.cam.add(spot.target) }
  var dk = document.documentElement.getAttribute('data-theme') === 'dark';
  spot.intensity = on ? (dk ? 9 : 4) : 0; spot.visible = !!on; SJHouse3D.req();
}

/* ---------- hand: a can from the bag goes in your hand (97g-in-bar does the sipping) ---------- */
function toHand(kind, nm) {
  var held = window.SJBar && SJBar.held;
  if (held && held.kind && window.SJIn && SJIn.hand.kind) return { line: 'Hands full. Finish the ' + String(held.name).replace(/\.$/, '') + ' first.' };
  if (!window.SJBar || !SJBar.give(kind, nm)) return { line: 'Not here.' };
  if (window.SJWorld && SJWorld.BEERS) { /* r3-world's beers carry ABV; the drunk hook reads SJBar.held.name */ }
  return { consume: true, line: 'Cracked. ' + nm + '.' };
}
function sober(n, line) { return function () { if (window.SJDrunk) SJDrunk.sober(n, 'food'); I.snd('gulp'); return { consume: true, line: line } } }

/* ---------- definitions ---------- */
I.def('sunscreen', { name: 'Reef-safe sunscreen', a: 'the sunscreen', icon: 'tube', color: '#F2B33D', mesh: tube, desc: 'SPF 50, reef-safe. Wednesday is the beach day and the jet skis.', verb: 'Put it on',
  use: function () { var m = wear[I.me()] = wear[I.me()] || {}; m.spf = Date.now(); LS.set('sjH3Wear', wear); return 'Applied. Back of the neck too.' } });
I.def('shades', { name: 'Sunglasses', a: 'the sunglasses', icon: 'shades', color: '#1d2328', mesh: shades, desc: 'Somebody left them.', verb: 'Wear / take off',
  use: function () { var v = !worn('shades'); setWorn('shades', v); return v ? 'On.' : 'Off.' } });
I.def('pass', { name: 'Boarding pass', a: 'your boarding pass', icon: 'phone', color: '#1E7A4C', mesh: pass, nodrop: true, desc: 'Frontier, SJU → BOS, Fri Mar 12, 6:54 AM. Personal item and a carry-on. You\'ll need it.', verb: 'Read it',
  use: function () { return 'Fri Mar 12 · SJU 6:54 AM → BOS. Alarm at 4.' } });
I.def('towel', { name: 'Beach towel', a: 'a beach towel', icon: 'towel', color: '#2BB3A8', mesh: towel, desc: 'For the beach. Not the bathroom one.', verb: 'Use it',
  use: function (c) { var W = c.W; if (W && W.beach) { if (window.SJQuest) SJQuest.progress('towel'); return 'Towel down. Spot claimed.' } return 'Over your shoulder. The beach is 440 m north.' } });
I.def('torch', { name: 'Flashlight', a: 'the flashlight', icon: 'torch', color: '#2a2d31', mesh: torch, desc: 'For the walk home from Calle Loíza, or the breaker box.', verb: 'On / off',
  use: function () { var v = !worn('torch'); setWorn('torch', v); torchOn(v); return v ? 'On.' : 'Off.' } });
I.def('water', { name: 'Water', a: 'a water', icon: 'water', color: '#5BB6E0', max: 6, mesh: water, desc: '16.9 oz, bottled. The tap is fine too.', verb: 'Drink it',
  use: function () { if (window.SJDrunk) SJDrunk.sober(1.5, 'water'); I.snd('gulp'); if (window.SJQuest) SJQuest.progress('water'); return { consume: true, line: 'Water.' } } });
I.def('coffee', { name: 'Café con leche', a: 'a café con leche', icon: 'coffee', color: '#8A5A2B', max: 3, mesh: mug, desc: 'From the upstairs coffee maker. Strong.', verb: 'Drink it', use: sober(1, 'Café con leche. Better.') });
I.def('chips', { name: 'Plantain chips', a: 'the plantain chips', icon: 'chips', color: '#E9B949', max: 3, mesh: chips, desc: 'Salted.', verb: 'Eat some', use: sober(0.8, 'Eaten.') });
I.def('advil', { name: 'Advil', a: 'the Advil', icon: 'dot', color: '#C8202A', max: 3, mesh: pill, desc: 'Two with water.', verb: 'Take two', use: sober(1, 'Two Advil.') });
I.def('burger', { name: 'Burger', a: 'a burger', icon: 'burger', color: '#B5651D', max: 4, desc: 'Off the grill.', verb: 'Eat it', use: sober(1.2, 'Gone.') });
I.def('hotdog', { name: 'Hot dog', a: 'a hot dog', icon: 'burger', color: '#C0562F', max: 4, desc: 'Off the grill.', verb: 'Eat it', use: sober(0.8, 'Gone.') });
I.def('flops', { name: 'Flip-flops', a: 'the flip-flops', icon: 'flop', color: '#E8705A', mesh: flops, desc: 'For the sand, the pool deck and the bathroom floors.', verb: 'Wear / take off',
  use: function () { var v = !worn('flops'); setWorn('flops', v); return v ? 'On.' : 'Off.' } });
I.def('medalla', { name: 'Medalla Light', a: 'a Medalla', icon: 'can', color: '#1D4E9E', max: 6, desc: 'Puerto Rico\'s beer. 4.2%. Cold.', verb: 'Crack it', use: function () { return toHand('beer', 'Medalla Light') } });
I.def('surfside', { name: 'Surfside', a: 'a Surfside', icon: 'slim', color: '#F6E7A8', max: 6, desc: 'Vodka lemonade, 4.5%.', verb: 'Crack it', use: function () { return toHand('surf', 'Surfside') } });
I.def('trophy', { name: 'Pong trophy', a: 'the pong trophy', icon: 'trophy', color: '#E9B949', desc: 'For winning pong.', verb: 'Hold it up', use: function () { return 'You hold it up.' } });
I.def('sticker', { name: 'Coquí sticker', a: 'a coquí sticker', icon: 'sticker', color: '#3E8E41', desc: 'Puerto Rico\'s tree frog. Put it on your water bottle.', verb: 'Stick it', use: function () { return I.count('water') ? 'Stuck on the water bottle.' : 'Nothing to stick it on. Get a water.' } });
function charger(r) { var T = r.T, g = grp(r); g.add(mesh(r, G(r, 'chg', function () { return new T.BoxGeometry(0.07, 0.025, 0.07) }), M(r, '#F4F1EC'), 0, 0.0125)); g.add(mesh(r, G(r, 'chgc', function () { return new T.TorusGeometry(0.06, 0.004, 4, 16) }), M(r, '#F4F1EC'), 0.08, 0.004, 0, Math.PI / 2)); return g }
I.def('charger', { name: 'Phone charger', a: 'a phone charger', icon: 'phone', color: '#9AA0A6', mesh: charger, desc: 'The long cable. Twelve phones, four outlets near the beds.', verb: 'Check your phone', use: function () { return 'Phone at 9%. Plug it in at your bed.' } });
I.def('ring', { name: 'Toss ring', a: 'a toss ring', icon: 'ring', color: '#E8705A', max: 3, desc: 'From the pool float.', verb: 'Spin it', use: function () { return 'It spins.' } });

/* ---------- placements ---------- */
function myNightstand() {
  var A = window.SJBed && SJBed.anchors ? SJBed.anchors() : [], F = window.SJFloorplan && SJFloorplan.FURN, me = I.me(), nm = ((SJ.PBY || {})[me] || {}).name;
  if (!F || !nm) return null; var low = nm.toLowerCase();
  for (var i = 0; i < A.length; i++) {
    var ppl = SJBed.names ? SJBed.names(SJBed.rooms()[A[i].id].r) : []; if (!ppl.some(function (n) { return n.toLowerCase() === low })) continue;
    var furn = F[A[i].id] || [], sh = furn.filter(function (p) { return p.t === 'shelf' || p.t === 'dresser' })[0], fl = A[i].f === 'f2' ? F2 : F1;
    if (sh) return { u: sh.u, v: sh.v, y: fl + (sh.t === 'dresser' ? 0.86 : 0.56), lvl: A[i].f };
    return { u: A[i].u + 0.6, v: A[i].v, y: fl, lvl: A[i].f };
  }
  return null;
}
var passPk = null;
function placePass() {
  var p = myNightstand(); if (!p) return;
  if (passPk && passPk.obj && passPk.obj.parent) passPk.obj.parent.remove(passPk.obj);
  if (passPk) I.pickups().splice(I.pickups().indexOf(passPk), 1);
  passPk = I.spawn('pass', { key: 'pass', u: p.u, v: p.v, y: p.y, lvl: p.lvl, ry: 0.3, unless: function () { return I.count('pass') > 0 } });
}
I.spawn('sunscreen', { key: 'sunscreen', u: -1.72, v: -0.08, y: F2 + 0.86, lvl: 'f2', ry: 0.4 });
I.spawn('advil', { key: 'advil', u: -1.6, v: 0.2, y: F2 + 0.86, lvl: 'f2', respawn: 90000 });
I.spawn('shades', { key: 'shades', u: 3.9, v: 3.3, y: F2 + 0.86, lvl: 'f2', ry: 1.4 });
I.spawn('towel', { key: 'towel', u: 2.72, v: 0.1, y: F1 + 0.92, lvl: 'f1', ry: Math.PI / 2 });
I.spawn('torch', { key: 'torch', u: 2.72, v: 1.0, y: F1 + 0.92, lvl: 'f1', ry: 0.6 });
I.spawn('water', { key: 'water1', u: -3.25, v: 2.3, y: F1 + 0.91, lvl: 'f1', respawn: 20000 });
I.spawn('water', { key: 'water2', u: -3.1, v: 2.42, y: F1 + 0.91, lvl: 'f1', respawn: 20000 });
I.spawn('water', { key: 'water3', u: -2.2, v: 2.5, y: F2 + 0.91, lvl: 'f2', respawn: 20000 });
I.spawn('coffee', { key: 'coffee', u: -2.25, v: 1.32, y: F2 + 0.91, lvl: 'f2', respawn: 45000, label: 'Pour a café con leche' });
I.spawn('chips', { key: 'chips', u: -2.2, v: 2.3, y: F2 + 0.91, lvl: 'f2', respawn: 60000, ry: 0.3 });
I.spawn('flops', { key: 'flops', u: 2.2, v: 14.9, y: YARD, lvl: 'f1', ry: 0.2 });
I.spawn('charger', { key: 'charger', u: -0.45, v: -2.6, y: F1, lvl: 'f1', ry: 0.8, label: 'Pick up the charger behind the couch' });
placePass();
document.addEventListener('sj:who', function () { setTimeout(function () { placePass(); paintWear(); torchOn(worn('torch') && I.count('torch')) }, 50) });
I.on('drop', function (d) { if (d.id === 'shades' || d.id === 'torch' || d.id === 'flops') { if (!I.count(d.id)) { setWorn(d.id, 0); if (d.id === 'torch') torchOn(false) } } });
I.on('give', function (d) { if (!I.count(d.id) && (d.id === 'shades' || d.id === 'torch')) { setWorn(d.id, 0); if (d.id === 'torch') torchOn(false) } });

/* the walk on/off toggles wear visuals */
SJHouse3D.hook(function (r) { var on = I.inWalk(r); if (on !== paintWear._on) { paintWear._on = on; paintWear(); torchOn(on && worn('torch') && I.count('torch')) } return false });
