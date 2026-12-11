/* 97j-npcs: everyone else from the trip is at the house, doing something, in the 3D walk.
   - The other people (SJ.T.people minus you; Patty keeps her own patio NPC from 97h-sys-quests) are SJGames.figure
     figures with their name tags (+ the lead's drunk bar). Roles, in priority order: grill (flipping), two on the
     downstairs couch watching TV, kitchen counter, floating in the pool in the donut, napping in their own bed
     (house.json room → FURN bed), hammock, lounger, a beer runner (fridge ↔ patio ↔ cooler) and roamers who walk
     between spots on a slow schedule. Each role prefers certain people; anyone missing falls through to the next.
   - Walking uses a 0.2 m grid of SJHouse3D.free() spots on the ground floor (built once per record, BFS + string-pull),
     so paths go through real doorways and never through furniture. NPCs add NO solids: the player walks through them,
     and standing / walking ones step aside (≤0.5 m) when you get close. Seated / lying ones hide if your eye is in them.
   - People in a running pong / pool pong / dominoes lineup are hidden here (the game draws them at the table).
   - Walk up + E / tap (kitchen only): hands you a water if you're Drunk (6+); the
     griller nudges the burger quest; grabs at the fridge / cooler call SJGames.sip(slug, 0.05).
   - Shared geometry (SJGames.figure + one can/spatula geometry), no per-frame allocation, meshes don't take raycasts.
     Phones: 7 NPCs, no shadows, ~30 fps animation. Reduced motion: nobody walks, no idle motion.
   API window.SJNpcs { list(), where(slug), assign(), grid() }. House frame: u across (x), v front→back (z = -v). */
var SJ = window.SJ; if (!SJ || !window.SJHouse3D) return;
var H = window.SJHouse3D, DEG = Math.PI / 180;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var COARSE = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || window.innerWidth < 760;

/* ---------- where things are (house frame, metres; from 71h / 97g / 97h constants) ---------- */
var WP = {
  fridge: { u: -0.94, v: 1.45, fu: -0.94, fv: 2.4, grab: 1, in: 1 },
  cooler: { u: -2.95, v: 12.35, fu: -3.7, fv: 12.35, grab: 1 },
  patio: { u: 2.1, v: 9.0, fu: -1.8, fv: 11.6 },
  gazebo: { u: 1.7, v: 11.3, fu: -1.8, fv: 11.6 },
  pooldeck: { u: 2.25, v: 16.9, fu: 0, fv: 19.2 },
  front: { u: 1.0, v: -9.4, fu: 2.0, fv: -10.3 },
  living: { u: -2.0, v: -1.95, fu: -4.2, fv: -3.35, in: 1 },
  cornhole: { u: 5.3, v: 10.9, fu: 6.15, fv: 9.2 }
};
var ROLES = [
  { id: 'grill', pose: 'stand', act: 'flip', u: -3.1, v: 8.62, fu: -3.75, fv: 9.35, pref: ['tony', 'ben', 'noah'] },
  { id: 'tv1', pose: 'sit', act: 'watch', u: -0.93, v: -3.9, fu: -4.2, fv: -3.9, in: 1, can: 1, pref: ['maddie', 'reyna', 'anna-b'] },
  { id: 'tv2', pose: 'sit', act: 'watch', u: -0.93, v: -3.0, fu: -4.2, fv: -3.0, in: 1, pref: ['reyna', 'maddie', 'pablo'] },
  { id: 'kitchen', pose: 'stand', act: 'chop', u: -2.75, v: 1.66, fu: -2.75, fv: 2.4, in: 1, pref: ['anna-b', 'reyna', 'maddie'] },
  { id: 'pool', pose: 'float', act: 'float', u: 0.55, v: 21.6, pref: ['anna-n', 'maddie', 'marco'] },
  { id: 'nap', pose: 'lie', act: 'nap', bed: 1, pref: ['andrew', 'noah', 'reyna', 'anna-b'] },
  { id: 'fridge', pose: 'walk', act: 'beer', route: ['fridge', 'patio', 'cooler', 'gazebo'], pref: ['ben', 'tony', 'marco'] },
  { id: 'hammock', pose: 'lie', act: 'hammock', u: 5.62, v: 22.9, hu: 1, hv: 0, y: 0.66, pref: ['pablo', 'marco', 'andrew'] },
  { id: 'lounger', pose: 'lie', act: 'lounge', u: 3.0, v: 18.3, hu: 1, hv: 0, y: 0.29, tilt: 0.3, can: 1, pref: ['marco', 'anna-n', 'pablo'] },
  { id: 'roam', pose: 'walk', act: 'roam', route: ['patio', 'pooldeck', 'gazebo', 'front', 'living', 'cornhole'], pref: ['noah', 'griffin', 'andrew'] },
  { id: 'roam2', pose: 'walk', act: 'roam', route: ['living', 'cornhole', 'patio', 'pooldeck', 'front', 'gazebo'], pref: ['griffin', 'noah', 'anna-b'] }
];
var PHONE_ROLES = 7;   /* grill, couch ×2, kitchen, pool, nap, beer runner */

/* ---------- lines: blunt, dry, one at a time ---------- */
var LINES = {
  flip: ['"These are medium. Don\'t ask."', '"Buns are on the shelf."', '"Four more and then someone else is on grill."'],
  watch: ['"Dude sit down, you\'re in the way."', '"Don\'t touch the remote."', '"Who even put this on."'],
  chop: ['"There\'s water on the counter. Take one."', '"Don\'t put food on the bar."', '"Who left the cranberry out."'],
  float: ['"I\'m not getting out."', '"I\'m not playing, leave me alone."', '"I\'m so burnt."'],
  nap: ['"Not now."', '"Wake me up for dinner."', '"Close the door."'],
  hammock: ['"Give me ten minutes."', '"There\'s no room, bro."', '"Go away."'],
  lounge: ['"Thirty more minutes."', '"Cooler\'s by the pong table."', '"You\'re in my sun."'],
  beer: ['"Fridge has Medallas. Cooler has more."', '"Get your own, dude."', '"Who\'s drinking all the Medallas."'],
  roam: ['"Pong\'s on the patio if you want in."', '"Someone lock the gate tonight."', '"What are we doing later."']
};
var PERSON = {
  noah: '"Don\'t break anything. The house is under my name."',
  'anna-n': '"If you paid for something put it in Splitwise."',
  maddie: '"Still haven\'t heard back on the group flight thing."',
  reyna: '"Still haven\'t heard back on the group flight thing."',
  griffin: '"If the site\'s broken just text me, not the group chat."'
};

/* ---------- small helpers ---------- */
function first(n) { n = String(n || ''); return /^Anna /.test(n) ? n : n.split(' ')[0] }
function rec() { var r = H._R; return r && r.root && r.groups && r.groups.yard && window.SJGames && SJGames.figure ? r : null }
function inHouse(u, v) { var M = H.M, b = M.body, s = M.stone; return (u > b.u0 && u < b.u1 && v > b.v0 && v < b.v1) || (u > s.u0 && u < s.u1 && v > s.v0 && v < s.v1) }
function face(du, dv) { return Math.atan2(du, -dv) }   /* pivot rotation.y so the figure's front (+z) points along (du, dv) */
function angD(a, b) { var d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d }
function rnd(a, b) { return a + Math.random() * (b - a) }
function noRay() { }
function say(t, ms) { if (window.SJOut && SJOut.say) SJOut.say(t, ms || 3000); else if (window.SJIn && SJIn.say) SJIn.say(t, ms || 3000); else if (SJ.toast) SJ.toast(t) }

var N = null;   /* per-record state */

/* ---------- walk grid (ground floor + yard): 0.2 m cells, free = SJHouse3D.free ---------- */
var GC = 0.2, GU0 = -5.2, GV0 = -15.4, GU1 = 7.2, GV1 = 23.9;
function buildGrid() {
  var nu = Math.round((GU1 - GU0) / GC) + 1, nv = Math.round((GV1 - GV0) / GC) + 1, f = new Uint8Array(nu * nv);
  for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) f[j * nu + i] = H.free(GU0 + i * GC, GV0 + j * GC, 'f1') ? 1 : 0;
  return { nu: nu, nv: nv, f: f, prev: new Int32Array(nu * nv), q: new Int32Array(nu * nv), paths: {} };
}
function cellOf(G, u, v) { var i = Math.max(0, Math.min(G.nu - 1, Math.round((u - GU0) / GC))), j = Math.max(0, Math.min(G.nv - 1, Math.round((v - GV0) / GC))); return j * G.nu + i }
function nearFreeCell(G, u, v) {
  var c = cellOf(G, u, v); if (G.f[c]) return c; var ci = c % G.nu, cj = (c / G.nu) | 0;
  for (var r = 1; r < 8; r++) for (var dj = -r; dj <= r; dj++) for (var di = -r; di <= r; di++) { var i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < G.nu && j < G.nv && G.f[j * G.nu + i]) return j * G.nu + i }
  return -1;
}
function losGrid(G, u0, v0, u1, v1) { var d = Math.hypot(u1 - u0, v1 - v0), n = Math.ceil(d / 0.08); for (var k = 1; k < n; k++) { var t = k / n; if (!G.f[cellOf(G, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t)]) return false } return true }
/* BFS (8-neighbour, no corner cutting) from a → b, then string-pull; returns [u0, v0, u1, v1, …] or null */
function route(G, au, av, bu, bv) {
  var a = nearFreeCell(G, au, av), b = nearFreeCell(G, bu, bv); if (a < 0 || b < 0) return null;
  var key = a + '>' + b; if (G.paths[key] !== undefined) return G.paths[key];
  var nu = G.nu, prev = G.prev, q = G.q; prev.fill(-1); prev[a] = a; var h = 0, t = 0; q[t++] = a;
  while (h < t) {
    var c = q[h++]; if (c === b) break; var ci = c % nu, cj = (c / nu) | 0;
    for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
      if (!di && !dj) continue; var i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nu || j >= G.nv) continue;
      var n = j * nu + i; if (prev[n] >= 0 || !G.f[n]) continue;
      if (di && dj && (!G.f[cj * nu + i] || !G.f[j * nu + ci])) continue;
      prev[n] = c; q[t++] = n;
    }
  }
  if (prev[b] < 0) { G.paths[key] = null; return null }
  var cells = []; for (var x = b; x !== a; x = prev[x]) cells.push(x); cells.push(a); cells.reverse();
  var pts = cells.map(function (c) { return [GU0 + (c % nu) * GC, GV0 + ((c / nu) | 0) * GC] });
  pts[0] = [au, av]; pts[pts.length - 1] = [bu, bv];
  var out = [pts[0][0], pts[0][1]], k = 0;
  while (k < pts.length - 1) { var far = k + 1; for (var m = pts.length - 1; m > k + 1; m--) if (losGrid(G, pts[k][0], pts[k][1], pts[m][0], pts[m][1])) { far = m; break } out.push(pts[far][0], pts[far][1]); k = far }
  G.paths[key] = out; return out;
}

/* ---------- beds (house.json room → FURN bed) ---------- */
function bedFor(slug) {
  if (!window.SJBed || !SJBed.rooms || !window.SJFloorplan) return null;
  var p = SJ.PBY && SJ.PBY[slug], nm = p && String(p.name).toLowerCase(); if (!nm) return null;
  var R = SJBed.rooms();
  for (var id in R) {
    var names = (SJBed.names(R[id].r) || []).map(function (x) { return x.toLowerCase() }), k = names.indexOf(nm); if (k < 0) continue;
    var beds = (SJFloorplan.FURN[id] || []).filter(function (b) { return b.t === 'bed' || b.t === 'bunk' }); if (!beds.length) return null;
    var b = beds[Math.min(k, beds.length - 1)], lvl = R[id].f, hu = 0, hv = 0, side = 0, top;
    if (b.t === 'bunk') { if (b.ax === 'u') hu = 1; else hv = 1; top = 0.42 }
    else { var hb = b.hb || 'N'; hu = hb === 'E' ? 1 : hb === 'W' ? -1 : 0; hv = hb === 'S' ? 1 : hb === 'N' ? -1 : 0; top = 0.55; if (names.length > 1 && beds.length === 1) side = k ? 0.38 : -0.38 }
    return { room: id, lvl: lvl, u: b.u + (hv ? side : 0), v: b.v + (hu ? side : 0), hu: hu, hv: hv, top: top, bunk: b.t === 'bunk' };
  }
  return null;
}

/* ---------- per-record build ---------- */
function ensure(r) {
  if (N && N.r === r) return N;
  if (N && N.grp && N.grp.parent) N.grp.parent.remove(N.grp);
  var T = r.T, grp = new T.Group(); grp.name = 'npcs'; grp.visible = false; r.root.add(grp);
  N = { r: r, T: T, grp: grp, ppl: {}, list: [], G: null, busy: '', last: performance.now(), tq: 0,
    canG: new T.CylinderGeometry(0.032, 0.032, 0.12, 10), canM: new T.MeshStandardMaterial({ color: '#DCE3EA', roughness: 0.35, metalness: 0.6 }),
    spG: new T.BoxGeometry(0.085, 0.006, 0.11), spM: new T.MeshStandardMaterial({ color: '#2B2E33', roughness: 0.4, metalness: 0.6 }) };
  setTimeout(function () { if (N && N.r === r) assign() }, 0);
  return N;
}
function makeNpc(p) {
  var r = N.r, T = N.T, f = SJGames.figure(r).set(p), P = new T.Group(); P.add(f.g); f.g.visible = true;
  var shoes = [], body = null, sg = r.gmFigG && r.gmFigG.shoe, tg = r.gmFigG && r.gmFigG.torso;
  f.g.traverse(function (o) { if (!o.isMesh) return; o.raycast = noRay; o.userData.npc = p.slug; o.castShadow = !COARSE && (o.geometry === tg); if (o.geometry === sg) shoes.push(o); if (o.geometry === tg) body = o });
  var can = new T.Mesh(N.canG, N.canM); can.position.set(0, -0.5, 0.03); can.visible = false; can.raycast = noRay; f.armR.add(can);
  var sp = new T.Mesh(N.spG, N.spM); sp.position.set(0, -0.52, 0.07); sp.visible = false; sp.raycast = noRay; f.armR.add(sp);
  P.visible = false; N.grp.add(P);
  return { slug: p.slug, name: p.name, p: p, f: f, P: P, shoes: shoes, body: body, can: can, sp: sp, role: null,
    u: 0, v: 0, y: 0, lvl: 'f1', yaw: 0, tyaw: 0, ax: 0, av: 0, path: null, pi: 0, st: 'dwell', tEnd: 0, wp: null, ri: 0,
    ph: 0, hy: 0, thy: 0, lookT: 0, act: 0, actT: 0, talkT: 0, talkN: 0, seed: Math.random() * 100, hide: true, pose: '' };
}

/* ---------- who does what ---------- */
function gameSlugs() {
  var out = {}; function walk(o, d) {
    if (!o || typeof o !== 'object' || d > 3 || o.isObject3D || o.nodeType) return; if (typeof o.slug === 'string') out[o.slug] = 1;
    var ks = Array.isArray(o) ? o : Object.keys(o).map(function (k) { return o[k] }); for (var i = 0; i < ks.length && i < 40; i++) walk(ks[i], d + 1);
  }
  try { if (window.SJPong && SJPong.game) walk(SJPong.game(), 0) } catch (e) { }
  try { if (window.SJPoolPong && SJPoolPong.state) walk(SJPoolPong.state(), 0) } catch (e) { }
  try { if (window.SJDom && SJDom.state) walk(SJDom.state(), 0) } catch (e) { }
  return out;
}
/* the napper: the room layout is live (SJBed / the inbox), so pick by bed: a real bed beats a bunk, downstairs beats upstairs */
function napper(avail, taken, pref) {
  var best = null, bs = -1;
  avail.forEach(function (s) { if (taken[s]) return; var b = bedFor(s); if (!b) return; var sc = (b.bunk ? 0 : 4) + (b.lvl === 'f1' ? 2 : 0) + (pref.indexOf(s) >= 0 ? 1 : 0); if (sc > bs) { bs = sc; best = s } });
  return best;
}
function assign() {
  if (!N) return; var me = SJ.who && SJ.who(), busy = gameSlugs(); N.busy = Object.keys(busy).sort().join(',') + '|' + me;
  var avail = SJGames.people().filter(function (p) { return p.slug !== me && p.slug !== 'patty' && !busy[p.slug] }).map(function (p) { return p.slug });
  var bySlug = {}; SJGames.people().forEach(function (p) { bySlug[p.slug] = p });
  var roles = (COARSE ? ROLES.slice(0, PHONE_ROLES) : ROLES).slice(), got = {}, taken = {};
  roles.forEach(function (ro) {
    var c = ro.bed ? napper(avail, taken, ro.pref) : ro.pref.filter(function (s) { return avail.indexOf(s) >= 0 && !taken[s] })[0];
    if (c) { got[ro.id] = c; taken[c] = 1 }
  });
  roles.forEach(function (ro) { if (got[ro.id] || ro.bed) return; var c = avail.filter(function (s) { return !taken[s] })[0]; if (c) { got[ro.id] = c; taken[c] = 1 } });
  var want = {}; roles.forEach(function (ro) { if (got[ro.id]) want[got[ro.id]] = ro });
  Object.keys(N.ppl).forEach(function (s) { if (!want[s]) { var n = N.ppl[s]; n.role = null; n.P.visible = false; n.hide = true } });
  N.list = [];
  Object.keys(want).forEach(function (s) {
    var n = N.ppl[s] || (N.ppl[s] = makeNpc(bySlug[s])); N.list.push(n);
    if (n.role !== want[s]) { n.role = want[s]; place(n) }
  });
  H.req();
}

/* ---------- placing a person in their role ---------- */
function setPose(n, pose) {
  if (n.pose === pose) return; n.pose = pose; var f = n.f, g = f.g, lie = pose === 'lie';
  f.sit(pose === 'sit' || pose === 'float'); g.rotation.set(0, 0, 0); g.position.set(0, 0, 0);
  f.armL.rotation.set(0, 0, -0.12); f.armR.rotation.set(0, 0, 0.12); f.head.rotation.set(0, 0, 0); f.hair.rotation.set(-0.25, 0, 0);
  if (pose === 'stand' || pose === 'walk') legsStand(n, 0);
  for (var i = 0; i < n.shoes.length; i++) n.shoes[i].visible = !(pose === 'sit' || pose === 'float');
  if (lie) { g.rotation.x = -Math.PI / 2 + (n.role.tilt || 0); g.position.set(0, 0.16, 0.95); f.tag.position.set(0, 1.35, 0.64) }
  else if (pose === 'sit') { g.position.y = 0.58 + 0.07 - 0.8; f.tag.position.set(0, 1.95, 0) }
  else if (pose === 'float') { g.position.y = 0.17 - 0.8; f.tag.position.set(0, 1.95, 0); f.armL.rotation.z = -1.25; f.armR.rotation.z = 1.25 }
  else f.tag.position.set(0, 1.95, 0);
}
function legsStand(n, th) {   /* legs swing from the hip (0.81 m), shoes follow the feet */
  var L = n.f.legs, S = n.shoes;
  for (var i = 0; i < 2; i++) {
    var a = i ? -th : th, c = Math.cos(a), s = Math.sin(a);
    L[i].rotation.x = a; L[i].position.y = 0.81 - 0.39 * c; L[i].position.z = -0.39 * s;
    if (S[i]) { S[i].position.y = 0.81 - 0.78 * c + 0.03 * c; S[i].position.z = -0.78 * s + 0.03 }
  }
}
function groundY(u, v, lvl) { var g = N.r.groups; if (lvl === 'f2') return g.f2.position.y; return inHouse(u, v) ? g.f1.position.y : 0.08 }
/* one person per spot */
function taken(n, k) { var w = WP[k]; return N.list.some(function (o) { return o !== n && o.wp === w && o.role && o.role.route }) }
function place(n) {
  var ro = n.role; n.ko = 0; n.koK = 0; n.path = null; n.st = 'dwell'; n.ax = n.av = 0; n.can.visible = !!ro.can; n.sp.visible = ro.act === 'flip';
  n.ri = Math.floor(Math.random() * (ro.route ? ro.route.length : 1));
  if (ro.bed) {
    var b = bedFor(n.slug); if (!b) { n.P.visible = false; n.hide = true; return }
    n.lvl = b.lvl; n.u = b.u + b.hu * 0.1; n.v = b.v + b.hv * 0.1; n.y = groundY(n.u, n.v, b.lvl) + b.top + (b.lvl === 'f1' ? 0.025 : 0.025);
    n.yaw = n.tyaw = Math.atan2(-b.hu, b.hv); setPose(n, 'lie'); n.bed = b;
  } else if (ro.pose === 'walk') {
    n.wp = null; for (var z = 0; z < ro.route.length && taken(n, ro.route[n.ri]); z++) n.ri = (n.ri + 1) % ro.route.length;
    var w = WP[ro.route[n.ri]]; n.wp = w; n.lvl = 'f1'; n.u = w.u; n.v = w.v; n.yaw = n.tyaw = face(w.fu - w.u, w.fv - w.v);
    setPose(n, 'stand'); n.can.visible = Math.random() < 0.6; n.tEnd = performance.now() + rnd(8000, 20000) + n.seed * 60;
  } else {
    n.lvl = 'f1'; n.u = ro.u; n.v = ro.v;
    if (ro.pose === 'lie') { n.yaw = n.tyaw = Math.atan2(-ro.hu, ro.hv); n.y = ro.y }
    else { n.yaw = n.tyaw = ro.fu != null ? face(ro.fu - ro.u, ro.fv - ro.v) : 0; n.y = groundY(ro.u, ro.v, 'f1') }
    setPose(n, ro.pose === 'float' ? 'float' : ro.pose);
    if (ro.pose === 'float') n.y = 0.0;
    if (ro.pose === 'sit') n.y = N.r.groups.f1.position.y - 0.15;   /* sit offsets are measured from the f1 floor (+0.15) */
  }
  n.P.rotation.y = n.yaw; n.P.position.set(n.u, n.y, -n.v);
}

/* ---------- walking between spots ---------- */
function nextLeg(n, now) {
  var ro = n.role; if (!ro.route || REDUCE) { n.tEnd = now + 1e9; return }
  if (!N.G) N.G = buildGrid();
  var k = ro.act === 'beer' ? (n.ri + 1) % ro.route.length : (function () { var j; do { j = Math.floor(Math.random() * ro.route.length) } while (j === n.ri && ro.route.length > 1); return j })();
  for (var z = 0; z < ro.route.length && (taken(n, ro.route[k]) || k === n.ri); z++) k = (k + 1) % ro.route.length;
  if (k === n.ri) { n.tEnd = now + 8000; return }
  var w = WP[ro.route[k]], p = route(N.G, n.u, n.v, w.u, w.v);
  if (!p) { n.tEnd = now + 15000; return }
  n.ri = k; n.wp = w; n.path = p; n.pi = 2; n.st = 'walk'; setPose(n, 'walk');
}
function stepWalk(n, dt, now) {
  var p = n.path, lv = SJGames.level ? SJGames.level(n.slug) : 0, sp = 1.05 * (1 - 0.3 * lv), left = sp * dt;
  while (left > 0 && n.pi < p.length) {
    var tu = p[n.pi], tv = p[n.pi + 1], du = tu - n.u, dv = tv - n.v, d = Math.hypot(du, dv);
    if (d < 1e-4) { n.pi += 2; continue }
    n.tyaw = face(du, dv);
    if (d <= left) { n.u = tu; n.v = tv; left -= d; n.pi += 2; n.ph += d * 5.4 } else { n.u += du / d * left; n.v += dv / d * left; n.ph += left * 5.4; left = 0 }
  }
  if (n.pi >= p.length) {   /* arrived */
    var w = n.wp; n.path = null; n.st = 'dwell'; setPose(n, 'stand'); n.tyaw = face(w.fu - w.u, w.fv - w.v);
    n.tEnd = now + rnd(18000, 40000); n.lookT = now + 1500;
    if (w.grab) { n.act = 1; n.actT = now; n.can.visible = false } else n.act = 0;
  }
}

/* ---------- per frame ---------- */
function tick(r, now) {
  var W = r.walk, on = !!(W && !W.over && !W.beach && N && N.r === r && N.list.length);
  if (N && N.grp.visible !== on) N.grp.visible = on;
  if (!on) return false;
  var dt = Math.min(0.1, (now - N.last) / 1000); N.last = now;
  var me = SJ.who && SJ.who(), pf = me === 'patty' && window.SJNpcPatty && SJNpcPatty(); if (pf && pf.g.visible) pf.g.visible = false;   /* you are Patty: no second Patty on the patio */
  var eye = W.seat ? W.seat.eye : (W.y || 0) + 1.6;
  for (var i = 0; i < N.list.length; i++) animate(N.list[i], W, now, dt, eye);
  if (REDUCE) return false;
  if (COARSE) { if (!N.tq) N.tq = setTimeout(function () { N.tq = 0; H.req() }, 33); return false }
  return true;
}
function animate(n, W, now, dt, eye) {
  var ro = n.role; if (!ro) return; var f = n.f, g = f.g, P = n.P, t = now / 1000 + n.seed;
  /* level culling: indoor people on the other floor aren't drawn */
  var indoor = n.lvl === 'f2' || inHouse(n.u, n.v), vis = !(indoor && n.lvl !== W.lvl) && !(n.lvl === 'f2' && !N.r.groups.f2.visible);
  /* walking: move along the path; dwell over → next leg */
  if (!REDUCE && ro.pose === 'walk' && !n.ko) { if (n.st === 'walk') stepWalk(n, dt, now); else if (now > n.tEnd) nextLeg(n, now) }
  /* the player: step aside (standing / walking), or hide if your eye is inside a seated / lying one */
  var px = W.u - n.u, pv = W.v - n.v, pd = Math.hypot(px, pv), same = W.lvl === n.lvl, tu = 0, tv = 0;
  if (same && (n.pose === 'stand' || n.pose === 'walk') && pd < 0.8 && pd > 1e-3) {
    var push = Math.min(0.5, 0.8 - pd), su = n.u - px / pd * push, sv = n.v - pv / pd * push;
    if (H.free(su, sv, n.lvl)) { tu = -px / pd * push; tv = -pv / pd * push }
  }
  var k = Math.min(1, dt * 6); n.ax += (tu - n.ax) * k; n.av += (tv - n.av) * k;
  if (same && n.pose !== 'stand' && n.pose !== 'walk' && pd < (n.pose === 'lie' ? 0.75 : 0.4) && Math.abs(eye - n.y - 1) < 1.2) vis = false;
  if (n.hide !== !vis) { n.hide = !vis; P.visible = vis } if (!vis) return;
  if (n.pose === 'walk' || n.pose === 'stand') { var gy = groundY(n.u, n.v, n.lvl); n.y += (gy - n.y) * Math.min(1, dt * 10) }
  /* punched: staggers back fast (0.12 s), then settles back to their spot over ~2 s */
  var ka = n.kbT ? (now - n.kbT) / 1000 : 9, ke = ka < 0.12 ? ka / 0.12 : ka < 2.2 ? 1 - (ka - 0.12) / 2.08 : 0; ke = ke > 0 ? ke * ke * (3 - 2 * ke) : 0;
  P.position.set(n.u + n.ax + (n.kbU || 0) * ke, n.y, -(n.v + n.av + (n.kbV || 0) * ke));
  if (!REDUCE) n.f.g.rotation.x = ka < 0.7 ? Math.sin(ka / 0.7 * Math.PI) * 0.3 : 0;
  /* knocked out: over backwards in 0.4 s, down for KO_MS, then back up (or sooner if you help) */
  if (n.ko) {
    var kt = now - n.ko, up = kt - KO_MS, kk = REDUCE ? (up > 0 ? 0 : 1) : up > 0 ? Math.max(0, 1 - up / 700) : Math.min(1, kt / 420); kk = up > 0 ? kk * kk * (3 - 2 * kk) : kk * kk;
    if (kt < 0 || up > 700) { n.ko = 0; n.koK = 0; n.kbT = 0; n.hits = 0; g.rotation.set(0, 0, 0); g.position.set(0, 0, 0); f.tag.position.set(0, 1.95, 0); n.tEnd = now + 4000; if (n.role.can) n.can.visible = true }
    else {
      n.koK = kk; g.rotation.set(n.koD * Math.PI / 2 * kk, 0, 0); g.position.set(0, 0.16 * kk, 0); f.tag.position.set(0, 1.95 - 0.95 * kk, (n.koD < 0 ? 0.7 : -0.7) * kk);
      legsStand(n, 0); f.armL.rotation.set(0, 0, -0.12 - 0.9 * kk); f.armR.rotation.set(0, 0, 0.12 + 0.9 * kk); f.head.rotation.set(0, 0, 0); P.rotation.y = n.yaw; return;
    }
  }
  /* talking: turn to you for ~4 s */
  var talking = now < n.talkT, lv = SJGames.level ? SJGames.level(n.slug) : 0;
  if (talking && (n.pose === 'stand')) n.tyaw = face(px, pv);
  n.yaw += angD(n.yaw, n.tyaw) * Math.min(1, dt * (n.pose === 'walk' ? 7 : 4)); P.rotation.y = n.yaw;
  if (REDUCE) return;
  /* head: look around (or at you while talking) */
  if (talking && n.pose !== 'stand') { var rel = angD(n.yaw, face(px, pv)); n.thy = Math.max(-1.1, Math.min(1.1, rel)) }
  else if (now > n.lookT) { n.lookT = now + rnd(2500, 6500); n.thy = Math.random() < 0.45 ? 0 : rnd(-0.7, 0.7) }
  n.hy += (n.thy - n.hy) * Math.min(1, dt * 3); f.head.rotation.y = f.hair.rotation.y = n.hy;
  var sway = Math.sin(t * 0.9) * (0.015 + lv * 0.05);
  if (n.pose === 'walk') {
    var s = Math.sin(n.ph); legsStand(n, s * 0.42); f.armL.rotation.x = s * 0.45; f.armR.rotation.x = n.can.visible ? -0.35 : -s * 0.45;
    g.position.y = Math.abs(Math.cos(n.ph)) * 0.035; g.rotation.z = sway * 1.5; return;
  }
  if (n.pose === 'stand') {
    g.rotation.z = sway; f.armR.rotation.x = 0; f.armL.rotation.x = 0; f.head.rotation.x = 0;
    var a = ro.act;
    if (a === 'flip') { var c = (t % 3.4) / 3.4; f.armR.rotation.x = -1.05 - (c > 0.75 ? Math.sin((c - 0.75) / 0.25 * Math.PI) * 0.6 : 0); f.armL.rotation.x = -0.35; f.head.rotation.x = 0.35 }
    else if (a === 'chop') { var burst = Math.sin(t * 0.7) > -0.2; f.armR.rotation.x = -0.95 + (burst ? Math.abs(Math.sin(t * 11)) * 0.22 : 0); f.armL.rotation.x = -0.75; f.head.rotation.x = 0.4 }
    else if (n.act === 1) {   /* grabbing a beer at the fridge / cooler */
      var e = (now - n.actT) / 1000; f.armR.rotation.x = e < 1.4 ? -Math.sin(Math.min(1, e / 0.5) * Math.PI / 2) * 1.25 : -0.35; f.head.rotation.x = 0.2;
      if (e > 1.4) { n.act = 0; n.can.visible = true; if (SJGames.sip) SJGames.sip(n.slug, 0.05) }
    } else if (n.can.visible) { var sc = (t % 9) / 9; f.armR.rotation.x = sc > 0.85 ? -1.9 * Math.sin((sc - 0.85) / 0.15 * Math.PI) - 0.35 : -0.35; if (talking || Math.sin(t * 0.37) > 0.6) f.armL.rotation.x = -0.6 - Math.sin(t * 3) * 0.25 }
    else if (Math.sin(t * 0.31) > 0.55) { f.armL.rotation.x = -0.7 - Math.sin(t * 2.6) * 0.3 }   /* talking with their hands */
    f.hair.rotation.x = -0.25 + f.head.rotation.x; return;
  }
  if (n.pose === 'sit') {
    g.rotation.z = sway * 0.6;
    if (n.can.visible) { var cs = ((t + 3) % 12) / 12; f.armR.rotation.x = cs > 0.88 ? -1.9 * Math.sin((cs - 0.88) / 0.12 * Math.PI) - 0.9 : -0.9 } else f.armR.rotation.x = -0.9;
    f.armL.rotation.x = -0.9; if ((t % 30) < 0.02 && n.can.visible && SJGames.sip && Math.random() < 0.3) SJGames.sip(n.slug, 0.05); return;
  }
  if (n.pose === 'float') { P.position.y = n.y + Math.sin(t * 1.5 + 2) * 0.014; P.rotation.y = n.yaw + Math.sin(t * 0.13) * 0.6; g.rotation.z = Math.sin(t * 1.1) * 0.03; return }
  if (n.pose === 'lie') {
    var br = 1 + Math.sin(t * (ro.act === 'nap' ? 1.3 : 1.7)) * 0.025; if (n.body) n.body.scale.set(br, 1, br);
    if (ro.act === 'hammock') { g.rotation.y = Math.sin(t * 0.8) * 0.06; f.armR.rotation.x = -2.9; f.armL.rotation.x = -2.9 }
    else if (ro.act === 'lounge') { var ls = ((t + 5) % 14) / 14; f.armR.rotation.x = ls > 0.9 ? -1.2 * Math.sin((ls - 0.9) / 0.1 * Math.PI) - 0.3 : -0.3 }
  }
}

/* ---------- talk ---------- */
function talk(n) { n.talkT = performance.now() + 4000; try { SJInv.add('water', 1) } catch (e) { } H.req() }
H.act(function (r, W, ctx) {
  if (!N || N.r !== r || W.beach || W.seat && W.seat.kind === 'pool') return null;
  var best = null, bd = 9, lim = ctx && ctx.aim ? 14 : 34;
  for (var i = 0; i < N.list.length; i++) {
    var n = N.list[i]; if (!n.role || n.hide || n.lvl !== W.lvl) continue;
    if (n.ko) { if (n.ko + KO_MS - performance.now() > 300 && Math.hypot(W.u - n.u, W.v - n.v) < 2.2 && H.facing(W, n.u, n.v) < 60) { var down = n; return { id: 'npcup-' + n.slug, label: 'Help ' + first(n.name) + ' up', d: 0.3, run: function () { helpUp(down) } } } continue }
    var u = n.u + n.ax, v = n.v + n.av, d = Math.hypot(W.u - u, W.v - v), reach = n.pose === 'lie' || n.pose === 'float' ? 2.6 : 2.1;
    if (d > reach || d < 0.15 || H.facing(W, u, v) > (d < 0.8 ? lim * 1.8 : lim)) continue;
    if (d < bd) { bd = d; best = n }
  }
  if (!best) return null; var b = best;
  var dk = 0; try { dk = window.SJDrunk && SJDrunk.get ? SJDrunk.get() : 0 } catch (e) { } if (b.role.act !== 'chop' || dk < 6) return null;   /* no small talk: people are there to play with, not to read */
  return { id: 'npc-' + b.slug, label: 'Get a water from ' + first(b.name), d: bd + 0.25, run: function () { talk(b, W) } };
});

/* ---------- punching: X (or the Punch button) on whoever you're facing within arm's reach. They stagger, drop their
   can, and get annoyed; keep going and they hit back (your health). Drunk you misses sometimes. ---------- */
var PUNCH = { t: 0, btn: null, tgt: null };
/* knockouts: five clean hits without letting up 20 s. They go down for 9 s, the count goes on the leaderboard */
var KO_N = 5, KO_MS = 9000;
function ko(n, W, now) {
  var du = n.u - W.u, dv = n.v - W.v, d = Math.hypot(du, dv) || 1;
  n.yaw = n.tyaw = face(-du, -dv); n.koD = H.free(n.u + du / d * 1.3, n.v + dv / d * 1.3, n.lvl) ? -1 : 1;   /* backwards, unless there's a wall there */
  n.ko = now; n.path = null; n.st = 'dwell'; n.act = 0; n.talkT = 0; n.can.visible = false; n.ax = n.av = 0; if (n.pose === 'walk') setPose(n, 'stand'); n.tEnd = now + KO_MS + 5000;
  snd(70, 260, 'sine', 0.16, 38); SJ.buzz && SJ.buzz([30, 40, 60]); try { SJGames.stats.x('ko', 1); window.SJMaster && SJMaster.hit('m_ko', 1) } catch (e) { }
  H.req();
  setTimeout(function () { if (n.ko === now) H.req(); }, KO_MS + 50);
}
function helpUp(n) { if (!n.ko) return; n.ko = performance.now() - KO_MS; H.req() }
function punchTarget(W) {
  if (!N || W.beach || W.seat || W.over) return null; var best = null, bd = 9;
  for (var i = 0; i < N.list.length; i++) {
    var n = N.list[i]; if (!n.role || n.hide || n.ko || n.lvl !== W.lvl) continue;
    var u = n.u + n.ax, v = n.v + n.av, d = Math.hypot(W.u - u, W.v - v), reach = n.pose === 'lie' || n.pose === 'float' ? 1.9 : 1.35;
    if (d > reach || d < 0.1 || H.facing(W, u, v) > (d < 0.7 ? 50 : 28)) continue;
    if (d < bd) { bd = d; best = n }
  }
  return best;
}
function snd(f, ms, type, vol, f2) { try { window.SJOut && SJOut.blip && SJOut.blip(f, ms, type, vol, f2) } catch (e) { } }
function punch() {
  var r = rec(), W = r && r.walk, now = performance.now(); if (!W || now - PUNCH.t < 550) return false; PUNCH.t = now;
  SJ.buzz && SJ.buzz(12);
  var n = punchTarget(W); if (!n) { snd(180, 60, 'sine', 0.04); return true }
  var D = window.SJDrunk, lv = D && D.level ? D.level() : 0;
  if (lv > 0.6 && Math.random() < (lv - 0.5) * 0.9) { snd(160, 80, 'sine', 0.05); return true }
  var nm = first(n.name); if (now - (n.hitAt || 0) > 20000) n.hits = n.hitN = 0; n.hitAt = now; n.hitN = (n.hitN || 0) + 1; n.hits = (n.hits || 0) + 1; n.talkT = now + 5000; snd(110, 90, 'square', 0.09, 60);
  try { window.SJOut && SJOut.noise && SJOut.noise(60, 500, 0.08, 1) } catch (e) { }
  if (n.hitN >= KO_N && (n.pose === 'stand' || n.pose === 'walk')) { n.hitN = 0; ko(n, W, now); return true }
  if (n.pose === 'stand' || n.pose === 'walk') {
    var du = n.u - W.u, dv = n.v - W.v, d = Math.hypot(du, dv) || 1, push = H.free(n.u + du / d * 0.4, n.v + dv / d * 0.4, n.lvl) ? 0.4 : 0.12;
    n.kbU = du / d * push; n.kbV = dv / d * push; n.kbT = now;
    if (n.can && n.can.visible) { n.can.visible = false; }
    if (n.st === 'walk' && n.path) { n.st = 'dwell'; n.path = null; setPose(n, 'stand'); n.tEnd = now + 6000 }
  }
  if (n.hits >= 3 && (n.pose === 'stand' || n.pose === 'walk')) {   /* they hit back */
    n.hits = 0;
    setTimeout(function () {
      try { window.SJHealth && SJHealth.hurt && SJHealth.hurt(8, 'punched by ' + nm) } catch (e) { }
      snd(90, 120, 'square', 0.1, 50); SJ.buzz && SJ.buzz([20, 40, 20]);
      var st = document.querySelector('#sjHouse3d .h3-stage'); if (st && !REDUCE) { st.classList.remove('np-hit'); void st.offsetWidth; st.classList.add('np-hit') }
    }, 380);
  }
  H.req(); return true;
}
H.key(function (e, down) {
  var k = (e.key || '').toLowerCase(); if (k !== 'x' || e.ctrlKey || e.metaKey || e.altKey) return false;
  var r = rec(); if (!r || r.ginPanel) return false; if (down && !e.repeat) punch(); return true;
});
/* the Punch button: shows only while someone is in reach (touch and mouse) */
setInterval(function () {
  var r = rec(), W = r && r.walk, st = document.querySelector('#sjHouse3d .h3-stage');
  var n = W && !r.ginPanel && W.mode === 'free' ? punchTarget(W) : null;
  if (!st) return;
  if (!PUNCH.btn || !st.contains(PUNCH.btn)) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'np-punch tap'; b.hidden = true;
    b.addEventListener('pointerdown', function (e) { e.stopPropagation() });
    b.addEventListener('click', function (e) { e.stopPropagation(); punch(); try { st.focus({ preventScroll: true }) } catch (x) { } });
    st.appendChild(b); PUNCH.btn = b;
  }
  var lbl = n ? 'Punch ' + first(n.name) + (COARSE ? '' : ' · X') : '';
  if (PUNCH.btn.textContent !== lbl) PUNCH.btn.textContent = lbl; var hid = !n || !COARSE; if (PUNCH.btn.hidden !== hid) PUNCH.btn.hidden = hid;
}, 250);

/* ---------- wiring ---------- */
H.hook(function (r, now) { if (!rec() || r !== H._R) return false; ensure(r); return tick(r, now) });
setInterval(function () {
  var r = rec(); if (!r) return; ensure(r); if (!r.walk) return;
  var b = Object.keys(gameSlugs()).sort().join(',') + '|' + (SJ.who && SJ.who()); if (b !== N.busy) assign();
  if (!N.G && !REDUCE && r.walk && !r.walk.beach) { N.G = buildGrid() }
}, 700);
document.addEventListener('sj:who', function () { if (N) setTimeout(assign, 50) });
window.SJNpcs = {
  inReach: function () { var r = rec(), W = r && r.walk; return !!(W && !r.ginPanel && W.mode === 'free' && punchTarget(W)) }, punch: function () { return punch() },
  list: function () { return N ? N.list.map(function (n) { return { slug: n.slug, role: n.role && n.role.id, u: +(n.u + n.ax).toFixed(2), v: +(n.v + n.av).toFixed(2), lvl: n.lvl, pose: n.pose, st: n.st, vis: !n.hide } }) : [] },
  where: function (slug) { var n = N && N.ppl[slug]; return n && n.role ? { role: n.role.id, u: n.u, v: n.v } : null },
  _n: function (slug) { return N && N.ppl[slug] }, assign: function () { assign() }, grid: function () { return N && N.G ? { nu: N.G.nu, nv: N.G.nv, free: N.G.f.reduce(function (a, x) { return a + x }, 0) } : null },
  route: function (a, b) { if (!N) return null; if (!N.G) N.G = buildGrid(); var A = WP[a], B = WP[b]; return A && B ? route(N.G, A.u, A.v, B.u, B.v) : null }, WP: WP, ROLES: ROLES
};
