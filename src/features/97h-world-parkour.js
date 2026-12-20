/* 97h-world-parkour (r3-world, stages by parkour-build): the Old San Juan rooftops course, a third place you can go (trip day:
   Sun, "Old San Juan" in data/trip.json). Pastel walls, blue cobblestone alleys below, water tanks, satellite dishes,
   clotheslines, El Morro and its kites in the haze. Layout is ILLUSTRATIVE, not surveyed: no real addresses, no business names.
   SEVEN STAGES, each ends at a flag (checkpoint; a fall puts you back on the last one):
     1 Warm-up (short gaps, a step up) · 2 Running jumps (3.8 / 4.4 / 5.0 m: a walking jump can't make them) · 3 Beams
     (40 cm and 30 cm wide, a turn, a gap on a plank) · 4 Moving (a sliding pallet, a lift, two crossing pallets) · 5 Against
     the clock (step on the brass plate: four shutters open for TIMED_MS) · 6 The climb (six chimney stacks up to the bell
     tower) · 7 La Meta (5.8 m out and 2 m down onto a girder, then four 4 m hops at a full run, one stack sliding).
   Everything you're meant to stand on has a turquoise (ACC) edge or top; nothing else does.
   Movement: the house walker's momentum (71h momentum(), our profile in B.move: walk 4, run 7, Shift or the pad at the rim
   to run), our own jump + gravity (physics 'own': ground(u, v) integrates and sets W.y; coyote 110 ms, buffer 140 ms).
   Timer: mm:ss.cs, starts on leaving the start pad (white line), splits per flag. PBs per stage + full run + the PB run's
   splits, per person (localStorage sjParkour_v2; v1's adoquines carry over), a ghost of the PB run (sjParkourGhost_v1).
   Stage select (HUD ≡) once a stage is unlocked: practise one stage, it times only that stage. Finish sheet: splits vs PB,
   Again / Back to the house. Quests 'rooftops' + 'rooftopsfast'. API SJWorld.parkour() / parkourHome() / inParkour() / _pk. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !window.SJHouse3D || !I) return;
var W0 = window.SJWorld = window.SJWorld || {};
var REDUCE = I.REDUCE, OU = -3000, OV = 400;   /* far west of the house in the house frame (La Placita is at +3000) */
var PHONE = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
var GRAV = 15, JV = 5.6, STEP = 0.45, R_ = 0.22, COYOTE = 110, BUFFER = 140, FALL_Y = 6, DROP = 3.5, TIMED_MS = 8000, FAST_MS = 150000;
var ACC = '#1B9AA0', MOVEP = { walk: 4.0, run: 7.0, acc: 32, accHi: 16, dec: 34, air: 7, joyRun: true };   /* Griffin: accel/decel was too much (was 18 / 6 / 14 / 4.5); now ~0.2 s to full run, stops in ~0.2 s */
var STAGES = ['Warm-up', 'Running jumps', 'Beams', 'Moving', 'Against the clock', 'The climb', 'La Meta'];
var P = null, realBeach = null, going = false, save = null;
var PS = { y: 10, vy: 0, t: 0, air: false, lastGround: 0, buf: 0, cp: 0, run: null, done: false, hud: null, on: null, onS: null, tim: 0, prac: 0, gh: null, ghT: 0 };

/* ---------- the course (local metres: x east, y north, heights above the alley floor) ---------- */
/* [x0, x1, y0, y1, top, kind, colour, base, opts]  kinds: b building (walls to the street), hut, crate, tank, bench, ac, pot,
   plank, beam, stk (a chimney stack from the street), cup (cupola), mov (a moving pallet), lift, tim (a timed shutter).
   opts.r = on the route (accent); opts.m = { dx, dy, dz, per, ph } motion; everything is solid and its top walkable. */
var RT = { r: 1 };
function mv(dx, dy, dz, per, ph) { return { r: 1, m: { dx: dx, dy: dy, dz: dz, per: per, ph: ph || 0 } } }
var PL = [
  /* stage 1 · warm-up (10 m) */
  [-4, 4, -8, 8, 10, 'b', '#F2C6B4', 0, RT],                  /* A: the start roof */
  [-3.6, -1.6, -7.8, -6.2, 12.4, 'hut', '#E9B7A2', 10],       /* stair hut: the way down */
  [2.2, 3.4, -6.8, -5.6, 10.7, 'crate', '#A77B4F', 10],
  [-3.5, 3.5, 9.6, 18, 10, 'b', '#9FD0C8', 0, RT],            /* B: 1.6 m gap */
  [-1.0, 0.4, 15.8, 17.2, 10.8, 'crate', '#A77B4F', 10, RT],
  [-4, 4, 19.6, 30, 11.2, 'b', '#F4DE8E', 0, RT],             /* C: 1.6 m and 1.2 m up · flag 1 */
  [1.2, 3.6, 23, 23.9, 11.6, 'bench', '#D8CFC0', 11.2], [-3.6, -1.2, 26.2, 27.1, 11.6, 'bench', '#D8CFC0', 11.2],
  [-3.65, -2.95, 20.65, 21.35, 11.75, 'pot', '#B5643C', 11.2], [2.95, 3.65, 27.15, 27.85, 11.75, 'pot', '#B5643C', 11.2],
  /* stage 2 · running jumps (11.2 m) */
  [-3.5, 3.5, 33.8, 44, 11.2, 'b', '#C9B6E4', 0, RT],         /* D: 3.8 m */
  [-3.2, -2, 41.6, 42.6, 11.9, 'ac', '#D9D9D6', 11.2],
  [-4, 3.5, 48.4, 58, 11.2, 'b', '#8FB8DE', 0, RT],           /* E: 4.4 m */
  [-3.6, -2.4, 50, 51.2, 11.75, 'crate', '#A77B4F', 11.2],    /* crate → tank: adoquín 1 */
  [-3.6, -2.2, 52.2, 53.6, 12.9, 'tank', '#2B2E33', 11.2],
  [-3.5, 4, 63, 74, 10, 'b', '#F0E2C8', 0, RT],               /* F: 5.0 m and 1.2 m down · flag 2 */
  [2.6, 3.8, 66.4, 67.6, 11.4, 'tank', '#E9E7E2', 10],
  /* stage 3 · beams (10 m) */
  [-0.2, 0.2, 74, 84, 10, 'beam', '#6F757C', 9.75, RT],       /* 40 cm, 10 m */
  [-1.5, 1.5, 84, 87.4, 10, 'b', '#E7A07A', 0, RT],           /* G: a chimney pad, turn east */
  [1.5, 11.5, 85.5, 85.9, 10, 'beam', '#6F757C', 9.75, RT],
  [-9, -1.5, 85.6, 85.9, 10, 'plank', '#9B7A55', 9.9],        /* off-route stub west: adoquín 2 */
  [-9.6, -8.4, 85.1, 86.4, 10.4, 'stk', '#B9A48C', 0],
  [11.5, 16.5, 82.5, 90, 10, 'b', '#B6D7A8', 0, RT],          /* H */
  [13.85, 14.15, 90, 95.6, 10, 'plank', '#9B7A55', 9.9, RT],  /* 30 cm, then a 1.4 m gap on it */
  [13.85, 14.15, 97, 103, 10, 'plank', '#9B7A55', 9.9, RT],
  [10, 18, 103, 112, 10, 'b', '#F7B9A1', 0, RT],              /* I · flag 3 */
  /* stage 4 · moving (10 → 13.6 m) */
  [12.9, 15.1, 112.5, 114.7, 10, 'mov', '#8A6A48', 9.6, mv(0, 8.3, 0, 6, 0)],     /* slides north 8.3 m and back */
  [8, 20, 124, 133, 10, 'b', '#A9C7E8', 0, RT],               /* J */
  [13, 15.4, 133.1, 135.5, 10, 'lift', '#8A6A48', 9.6, mv(0, 0, 3.6, 7, 0)],      /* the lift up to K */
  [8, 20, 135.9, 146, 13.6, 'b', '#F6E3A1', 0, RT],           /* K */
  [8.8, 11.2, 148, 150.4, 13.6, 'mov', '#8A6A48', 13.2, mv(8, 0, 0, 7, 0)],       /* two pallets, the second trails the first: they line up near the west end, moving together */
  [8.8, 11.2, 152.8, 155.2, 13.6, 'mov', '#8A6A48', 13.2, mv(8, 0, 0, 7, -0.12)],
  [6, 20, 157.6, 170, 13.6, 'b', '#C6E2D4', 0, RT],           /* L · flag 4, the brass plate */
  /* stage 5 · against the clock (13.6 m): shutters, only while the plate's clock runs */
  [11.5, 14.5, 172.4, 174.4, 13.6, 'tim', '#E8705A', 13.2, RT], [13, 16, 176.8, 178.8, 13.6, 'tim', '#E8705A', 13.2, RT],
  [11.5, 14.5, 181.2, 183.2, 13.6, 'tim', '#E8705A', 13.2, RT], [13, 16, 185.6, 187.6, 13.6, 'tim', '#E8705A', 13.2, RT],
  [6, 20, 190, 200, 13.6, 'b', '#E9C3A8', 0, RT],             /* M · flag 5 */
  /* stage 6 · the climb: six stacks, +1.2 m each, then the bell tower */
  [8.1, 9.9, 201.7, 203.5, 14.8, 'stk', '#D9B8A0', 0, RT], [11.1, 12.9, 204.3, 206.1, 16.0, 'stk', '#D9B8A0', 0, RT],
  [14.3, 16.1, 202.7, 204.5, 17.2, 'stk', '#D9B8A0', 0, RT], [16.7, 18.5, 205.5, 207.3, 18.4, 'stk', '#D9B8A0', 0, RT],
  [14.1, 15.9, 208.3, 210.1, 19.6, 'stk', '#D9B8A0', 0, RT], [10.9, 12.7, 209.7, 211.5, 20.8, 'stk', '#D9B8A0', 0, RT],
  [6, 14, 213, 221, 22, 'b', '#EDE6DA', 0, RT],               /* N: the bell tower · flag 6 */
  [6.4, 7.8, 219.2, 220.6, 23.2, 'cup', '#C9B89A', 22],       /* cupola: adoquín 3 */
  /* stage 7 · la meta (20 m) */
  [9.5, 10.5, 226.8, 236, 20, 'beam', '#6F757C', 19.7, RT],   /* 5.8 m out, 2 m down: a girder */
  [9.2, 10.8, 240, 241.6, 20, 'stk', '#D9B8A0', 0, RT],       /* then 4 m hops at a run */
  [8.2, 9.8, 245.6, 247.2, 20, 'mov', '#8A6A48', 19.6, mv(2, 0, 0, 4, 0.25)],
  [9.2, 10.8, 251.2, 252.8, 20, 'stk', '#D9B8A0', 0, RT],
  [4, 16, 256.8, 266, 20, 'b', '#E58F8F', 0, RT]              /* the coral roof: the finish */
].map(function (a) {
  var o = a[8] || {}, p = { x0: a[0], x1: a[1], y0: a[2], y1: a[3], top: a[4], k: a[5], col: a[6], z0: a[7] == null ? 0 : a[7], r: !!o.r, m: o.m || null };
  if (p.m || p.k === 'lift' || p.k === 'tim') p.r = true;
  if (p.m) p.b = { x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, top: p.top };
  if (p.k === 'tim') p.off = true;
  return p;
});
var MOVERS = PL.filter(function (p) { return p.m }), TIMS = PL.filter(function (p) { return p.k === 'tim' });
var BOUND = [-14, 24, -12, 270];
/* checkpoints: [x, y, yaw]; 0 = the start pad, i = the end of stage i (flags 1–6) */
var CPS = [[0, -4.6, 0], [0, 21.6, 0], [0, 66.4, 0], [14, 106, 0], [13, 160.4, 0], [12, 193.4, 0], [10, 214.6, 0]];
var START_Y = -2.2, FIN = { x0: 4, x1: 16, y0: 256.8, y1: 266, top: 20 }, PLATE = { x: 13, y: 165.6, r: 0.95 };
var GEMS = [{ id: 'g1', x: -2.9, y: 52.9, z: 12.9, hint: 'on the black tank, roof E' }, { id: 'g2', x: -9, y: 85.75, z: 10.4, hint: 'the chimney west of the beams' }, { id: 'g3', x: 7.1, y: 219.9, z: 23.2, hint: 'on the bell tower\'s cupola' }];
var HUT = { x: -2.6, y: -6.0 };
var ROUTE = [[0, -5.2], [0, -3.2]];
var STOPS = [
  { id: 'start', i: 0, yaw: 0, pitch: -8, t: 'Old San Juan · rooftops', x: 'Seven stages to the coral roof. Turquoise is the route. Shift runs (on a phone, push the pad to the edge); long gaps need a run-up. Space or Jump jumps. Fall and you go back to the last flag. The clock starts at the white line.' },
  { id: 'view', i: 1, yaw: -36, pitch: 2, t: 'El Morro from the roofs', x: 'El Morro is the fort on the point, with the lawn and the kites in front of it. The group is there Sunday at 9, when it opens.' }
];
var CUM = [0, Math.hypot(ROUTE[1][0] - ROUTE[0][0], ROUTE[1][1] - ROUTE[0][1])];
STOPS.forEach(function (s) { s.s = CUM[s.i] });

/* ---------- moving + timed pieces ---------- */
function ease(s) { return 0.5 - 0.5 * Math.cos(s * Math.PI * 2) }   /* 0 → 1 → 0, slow at both ends so you can board */
function movTick(now) {
  var t = now / 1000;
  for (var i = 0; i < MOVERS.length; i++) {
    var p = MOVERS[i], m = p.m, b = p.b, s = ease(t / m.per + m.ph);
    p.s = s; p.x0 = b.x0 + m.dx * s; p.x1 = b.x1 + m.dx * s; p.y0 = b.y0 + m.dy * s; p.y1 = b.y1 + m.dy * s; p.top = b.top + m.dz * s; p.z0 = p.top - 0.4;
  }
  var on = PS.tim && now - PS.tim < TIMED_MS;
  if (PS.tim && !on) { PS.tim = 0; if (here(rec(), rec() && rec().walk)) I.say('Shutters closed. Step on the plate again.', 1600) }
  for (var j = 0; j < TIMS.length; j++) TIMS[j].off = !on;
}

/* ---------- physics helpers (local coords) ---------- */
function surfP(x, y, maxTop) {
  var best = null, bt = 0;
  for (var i = 0; i < PL.length; i++) { var p = PL[i]; if (!p.off && p.top > bt && p.top <= maxTop && x > p.x0 - 0.1 && x < p.x1 + 0.1 && y > p.y0 - 0.1 && y < p.y1 + 0.1) { bt = p.top; best = p } }
  return best;
}
function surf(x, y, maxTop) { var p = surfP(x, y, maxTop); return p ? p.top : 0 }
function blocked(x, y, r, feet) {
  if (x < BOUND[0] || x > BOUND[1] || y < BOUND[2] || y > BOUND[3]) return true;
  for (var i = 0; i < PL.length; i++) { var p = PL[i]; if (!p.off && p.top > feet + STEP && p.z0 < feet + 1.7 && x > p.x0 - r && x < p.x1 + r && y > p.y0 - r && y < p.y1 + r) return true }
  return false;
}
function cpTop(i) { var c = CPS[i]; return surf(c[0], c[1], 99) }
function rec() { return SJHouse3D._R }
function here(r, W) { return !!(P && r && r.beach === P && W && W.beach && !W.over) }
function loc(W) { return [W.u - OU, W.v - OV] }
function me() { try { return (window.SJInv && SJInv.me && SJInv.me()) || (SJ.who && SJ.who()) || 'guest' } catch (e) { return 'guest' } }
var LSK = 'sjParkour_v2', GSK = 'sjParkourGhost_v1';
function store(k) { try { return JSON.parse(localStorage.getItem(k || LSK) || '{}') || {} } catch (e) { return {} } }
function mine() {
  var s = store(), m = s[me()];
  if (!m) { var o = store('sjParkour_v1')[me()] || {}; m = { got: o.got || {}, visited: o.visited || 0 } }   /* v1's adoquines carry over; its times were a different course */
  m.got = m.got || {}; m.sb = m.sb || []; m.unl = m.unl || 0; return m;
}
function saveMine(m) { var s = store(); s[me()] = m; try { localStorage.setItem(LSK, JSON.stringify(s)) } catch (e) { } }
function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n }
function fmt(ms) { if (ms == null) return '–'; var cs = Math.floor(ms / 10), m = Math.floor(cs / 6000); cs -= m * 6000; return pad(m, 2) + ':' + pad(Math.floor(cs / 100), 2) + '.' + pad(cs % 100, 2) }
function vs(d) { return (Math.abs(d) / 1000).toFixed(2) + (d > 0 ? ' slower' : ' faster') }
function fmtD(ms) { if (ms == null) return ''; var a = Math.abs(ms) / 1000; return (ms < 0 ? '−' : '+') + (a >= 60 ? fmt(Math.abs(ms)) : a.toFixed(2)) }

/* ---------- the scene (built once, on the first trip) ---------- */
function build(r) {
  var T = r.T, G = new T.Group(); G.name = 'parkour'; G.position.set(OU, 0, -OV); G.visible = false; r.root.add(G);
  var mats = [], geos = [], rand = (function (a) { return function () { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646 } })(91);
  function lam(c, o) { var m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); mats.push(m); return m }
  function canvasTex(w, h, draw, rep) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping } return t }
  function geo(pos, nor, col, uv) {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geos.push(g); return g;
  }
  /* quads straight into flat arrays: a, b, c, d counter-clockwise from outside (3D: X = x, Y = height, Z = -y) */
  function Q(A, a, b, c, d, n, col, sh, uvs) {
    var o = [a, b, c, a, c, d], ui = [0, 1, 2, 0, 2, 3];
    for (var i = 0; i < 6; i++) { A.p.push(o[i][0], o[i][1], o[i][2]); A.n.push(n[0], n[1], n[2]); A.c.push(col.r * sh, col.g * sh, col.b * sh); if (A.u) A.u.push(uvs[ui[i]][0], uvs[ui[i]][1]) }
  }
  var tc = new T.Color();
  function boxQ(A, x0, x1, y0, y1, z0, z1, c, opt) {
    opt = opt || {}; tc.set(c); var bw = opt.bw || 3, bh = opt.bh || 3.4, U = function (a, b, h0, h1) { return [[a / bw, h0 / bh], [b / bw, h0 / bh], [b / bw, h1 / bh], [a / bw, h1 / bh]] };
    var Z0 = -y0, Z1 = -y1, dx = x1 - x0, dy = y1 - y0;
    Q(A, [x0, z0, Z0], [x1, z0, Z0], [x1, z1, Z0], [x0, z1, Z0], [0, 0, 1], tc, 0.92, U(x0, x1, z0, z1));
    Q(A, [x1, z0, Z1], [x0, z0, Z1], [x0, z1, Z1], [x1, z1, Z1], [0, 0, -1], tc, 0.8, U(-x1, -x0, z0, z1));
    Q(A, [x1, z0, Z0], [x1, z0, Z1], [x1, z1, Z1], [x1, z1, Z0], [1, 0, 0], tc, 0.86, U(y0, y1, z0, z1));
    Q(A, [x0, z0, Z1], [x0, z0, Z0], [x0, z1, Z0], [x0, z1, Z1], [-1, 0, 0], tc, 1.0, U(-y1, -y0, z0, z1));
    if (!opt.noTop) { var tcol = opt.topCol ? new T.Color(opt.topCol) : tc, B = opt.topA || A; Q(B, [x0, z1, Z0], [x1, z1, Z0], [x1, z1, Z1], [x0, z1, Z1], [0, 1, 0], tcol, 1.0, [[0, 0], [dx / 4, 0], [dx / 4, dy / 4], [0, dy / 4]]) }
    if (!opt.noBottom && z0 > 0.01) Q(A, [x0, z0, Z1], [x1, z0, Z1], [x1, z0, Z0], [x0, z0, Z0], [0, -1, 0], tc, 0.55, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  function arr(uv) { return { p: [], n: [], c: [], u: uv ? [] : null } }

  var facT = canvasTex(256, 256, function (x, w, h) {
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.05)'; for (var i = 0; i < 120; i++) x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 3);
    x.fillStyle = 'rgba(60,40,30,.14)'; x.fillRect(0, h - 10, w, 6);
    x.fillStyle = '#F7F3EA'; x.fillRect(76, 34, 104, 168);
    x.fillStyle = '#3B4651'; x.fillRect(86, 44, 84, 150);
    x.fillStyle = 'rgba(255,220,170,.16)'; x.fillRect(86, 44, 84, 60);
    x.fillStyle = '#4E7F6B'; x.fillRect(50, 40, 28, 158); x.fillRect(178, 40, 28, 158);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (var s = 0; s < 14; s++) { x.fillRect(50, 46 + s * 11, 28, 2); x.fillRect(178, 46 + s * 11, 28, 2) }
    x.fillStyle = '#EDE6D8'; x.fillRect(68, 200, 120, 10);
  }, true);
  var roofT = canvasTex(128, 128, function (x, w, h) { x.fillStyle = '#E3DCD0'; x.fillRect(0, 0, w, h); for (var i = 0; i < 260; i++) { x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '90,80,70') + ',' + (0.04 + Math.random() * 0.06) + ')'; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 2 + Math.random() * 10) } x.strokeStyle = 'rgba(80,70,60,.12)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h) }, true);

  /* course: one wall mesh (facade tile), one roof mesh, one props mesh; route = turquoise lip / top */
  var WA = arr(true), RA = arr(true), PA = arr(false);
  PL.forEach(function (p) {
    if (p.m || p.k === 'tim' || p.k === 'tank') return;
    var top = p.r ? ACC : null;
    if (p.k === 'b' || p.k === 'hut') {
      boxQ(WA, p.x0, p.x1, p.y0, p.y1, p.z0, p.top, p.col, { noTop: true, noBottom: true, bh: p.k === 'hut' ? 2.4 : 3.4 });
      boxQ(RA, p.x0, p.x1, p.y0, p.y1, p.top - 0.001, p.top, '#ffffff', { noBottom: true });
      var lip = p.k === 'hut' ? 0 : 0.18;
      if (lip) {
        var lc = p.r ? ACC : new T.Color(p.col).lerp(new T.Color('#FFFFFF'), 0.35).getStyle();
        boxQ(PA, p.x0, p.x1, p.y0, p.y0 + 0.16, p.top, p.top + lip, lc, { noBottom: true }); boxQ(PA, p.x0, p.x1, p.y1 - 0.16, p.y1, p.top, p.top + lip, lc, { noBottom: true });
        boxQ(PA, p.x0, p.x0 + 0.16, p.y0 + 0.16, p.y1 - 0.16, p.top, p.top + lip, lc, { noBottom: true }); boxQ(PA, p.x1 - 0.16, p.x1, p.y0 + 0.16, p.y1 - 0.16, p.top, p.top + lip, lc, { noBottom: true });
        boxQ(PA, p.x0 - 0.12, p.x1 + 0.12, p.y0 - 0.12, p.y1 + 0.12, p.top - 0.42, p.top - 0.12, new T.Color(p.col).lerp(new T.Color('#FFFFFF'), 0.35).getStyle(), {});
      } else { boxQ(PA, p.x0 + 0.6, p.x0 + 1.4, p.y1 + 0.001, p.y1 + 0.05, p.z0, p.z0 + 2.0, '#5A3E2B', {}) }
    } else if (p.k === 'stk') {
      boxQ(WA, p.x0, p.x1, p.y0, p.y1, 0, p.top - 0.3, p.col, { noTop: true, noBottom: true, bw: 1.8, bh: 6 });
      boxQ(PA, p.x0 - 0.08, p.x1 + 0.08, p.y0 - 0.08, p.y1 + 0.08, p.top - 0.3, p.top, '#9A8670', { topCol: top || '#B9A48C' });
    } else if (p.k === 'crate') {
      boxQ(PA, p.x0, p.x1, p.y0, p.y1, p.z0, p.top, p.col, { noBottom: true, topCol: top });
      boxQ(PA, p.x0 - 0.02, p.x1 + 0.02, p.y0 - 0.02, p.y1 + 0.02, p.top - 0.12, p.top - 0.06, '#7C5A38', { noBottom: true });
    } else {
      boxQ(PA, p.x0, p.x1, p.y0, p.y1, p.z0, p.top, p.col, { noBottom: p.k === 'bench' || p.k === 'ac' || p.k === 'pot', topCol: top });
      if (p.k === 'ac') boxQ(PA, p.x0 + 0.15, p.x1 - 0.15, p.y0 - 0.02, p.y0, p.z0 + 0.12, p.top - 0.12, '#8D9196', {});
      if (p.k === 'cup') { boxQ(PA, p.x0 + 0.3, p.x1 - 0.3, p.y0 + 0.3, p.y1 - 0.3, p.top, p.top + 1.6, '#E9E2D2', {}); boxQ(PA, p.x0 + 0.1, p.x1 - 0.1, p.y0 + 0.1, p.y1 - 0.1, p.top + 1.6, p.top + 1.75, '#9A8670', {}) }
      if (p.k === 'beam') boxQ(PA, p.x0, p.x1, (p.y0 + p.y1) / 2 - 0.04, (p.y0 + p.y1) / 2 + 0.04, p.z0 - 0.3, p.z0, '#5C6268', {});
      if (p.k === 'beam' && p.top > 15) { [p.y0 + 0.4, p.y1 - 0.4].forEach(function (yy) { boxQ(WA, p.x0 + 0.1, p.x1 - 0.1, yy - 0.3, yy + 0.3, 0, p.z0 - 0.3, '#B9A48C', { noTop: true, noBottom: true, bw: 0.6, bh: 4 }) }) }   /* the girder's two piers */
    }
  });
  /* the lift's rails (decor) */
  PL.forEach(function (p) { if (p.k === 'lift') [p.x0 - 0.12, p.x1 + 0.04].forEach(function (xx) { boxQ(PA, xx, xx + 0.08, p.y0 + 0.2, p.y0 + 0.28, 0, p.b.top + p.m.dz + 2.2, '#3A3D42', {}); boxQ(PA, xx, xx + 0.08, p.y1 - 0.28, p.y1 - 0.2, 0, p.b.top + p.m.dz + 2.2, '#3A3D42', {}) }) });
  /* the lower town around the course: low boxes in the alleys (visual only: a fall puts you on a flag before you reach them) */
  var sweep = PL.map(function (p) { return p.m ? [Math.min(p.b.x0, p.b.x0 + p.m.dx), Math.max(p.b.x1, p.b.x1 + p.m.dx), Math.min(p.b.y0, p.b.y0 + p.m.dy), Math.max(p.b.y1, p.b.y1 + p.m.dy)] : [p.x0, p.x1, p.y0, p.y1] });
  var low = ['#F6E3A1', '#D9B8D9', '#C6E2D4', '#F4B6A6', '#E8D5A8', '#9CCFC4', '#A9C7E8', '#F7B9A1'];
  for (var fx = BOUND[0] - 6; fx < BOUND[1] + 6; fx += 8.5) for (var fy = BOUND[2] - 6; fy < BOUND[3] + 6; fy += 8.5) {
    var w0 = 5 + rand() * 2.5, d0 = 5 + rand() * 2.5, h0 = 3.5 + rand() * 2.6, x0 = fx + rand() * 1.5, y0 = fy + rand() * 1.5, hit = false;
    for (var si = 0; si < sweep.length && !hit; si++) { var q = sweep[si]; if (x0 < q[1] + 2.2 && x0 + w0 > q[0] - 2.2 && y0 < q[3] + 2.2 && y0 + d0 > q[2] - 2.2) hit = true }
    if (hit || rand() < 0.15) continue;
    var col = low[Math.floor(rand() * low.length)];
    boxQ(WA, x0, x0 + w0, y0, y0 + d0, 0, h0, col, { noTop: true, noBottom: true }); boxQ(RA, x0, x0 + w0, y0, y0 + d0, h0 - 0.001, h0, '#ffffff', { noBottom: true });
  }
  var wallM = new T.Mesh(geo(WA.p, WA.n, WA.c, WA.u), lam('#ffffff', { map: facT, vertexColors: true })); G.add(wallM);
  var roofM = new T.Mesh(geo(RA.p, RA.n, RA.c, RA.u), lam('#ffffff', { map: roofT, vertexColors: true })); G.add(roofM);
  var propM = new T.Mesh(geo(PA.p, PA.n, PA.c), lam('#ffffff', { vertexColors: true })); G.add(propM);

  /* movers: a pallet each (turquoise top, hazard-striped ends), placed every frame from p.x0 - p.b.x0 etc. */
  var movM = lam('#ffffff', { vertexColors: true });
  MOVERS.forEach(function (p) {
    var A = arr(false), b = p.b; boxQ(A, b.x0, b.x1, b.y0, b.y1, b.top - 0.4, b.top, p.col, { topCol: ACC });
    boxQ(A, b.x0 + 0.1, b.x1 - 0.1, b.y0 + 0.1, b.y1 - 0.1, b.top - 0.55, b.top - 0.4, '#3A3D42', {});
    for (var e = 0; e < 4; e++) { var ex = b.x0 + (b.x1 - b.x0) * (e + 0.5) / 4; boxQ(A, ex - 0.12, ex + 0.12, b.y0 - 0.02, b.y0 + 0.02, b.top - 0.36, b.top - 0.04, '#F2C14E', {}); boxQ(A, ex - 0.12, ex + 0.12, b.y1 - 0.02, b.y1 + 0.02, b.top - 0.36, b.top - 0.04, '#F2C14E', {}) }
    var m = new T.Mesh(geo(A.p, A.n, A.c), movM); G.add(m); p.mesh = m;
  });
  /* timed shutters: solid coral with a turquoise top while open, a faint ghost while shut */
  var timOn = lam('#ffffff', { vertexColors: true }), timOff = lam('#E8705A', { transparent: true, opacity: 0.16, depthWrite: false });
  TIMS.forEach(function (p) { var A = arr(false); boxQ(A, p.x0, p.x1, p.y0, p.y1, p.z0, p.top, p.col, { topCol: ACC }); var m = new T.Mesh(geo(A.p, A.n, A.c), timOff); G.add(m); p.mesh = m });
  /* water tanks */
  var tankG = new T.CylinderGeometry(0.5, 0.5, 1, 16); tankG.translate(0, 0.5, 0); geos.push(tankG);
  var ribG = new T.CylinderGeometry(0.515, 0.515, 0.05, 16); geos.push(ribG);
  PL.forEach(function (p) {
    if (p.k !== 'tank') return; var rr = Math.min(p.x1 - p.x0, p.y1 - p.y0) / 2, h = p.top - p.z0, m = lam(p.col);
    var t = new T.Mesh(tankG, m); t.position.set((p.x0 + p.x1) / 2, p.z0, -(p.y0 + p.y1) / 2); t.scale.set(rr * 2, h, rr * 2); G.add(t);
    for (var k = 1; k < 3; k++) { var rb = new T.Mesh(ribG, m); rb.position.set(t.position.x, p.z0 + h * k / 3, t.position.z); rb.scale.set(rr * 2, 1, rr * 2); G.add(rb) }
  });

  /* the alleys: blue adoquines, and the cliff + sea + El Morro beyond */
  var cobT = canvasTex(256, 256, function (x, w, h) {
    x.fillStyle = '#2C3A48'; x.fillRect(0, 0, w, h);
    var cols = ['#4E6A86', '#5B7894', '#476078', '#55718C', '#61809A'];
    for (var row = 0; row < 8; row++) for (var c = -1; c < 5; c++) { x.fillStyle = cols[(row * 3 + c + 5) % cols.length]; var ox = (row % 2) * 32; x.beginPath(); x.roundRect ? x.roundRect(c * 64 + ox + 3, row * 32 + 3, 58, 26, 5) : x.rect(c * 64 + ox + 3, row * 32 + 3, 58, 26); x.fill() }
  }, true);
  cobT.repeat.set(90, 120);
  var gnd = new T.Mesh(new T.PlaneGeometry(360, 480), lam('#ffffff', { map: cobT })); gnd.rotation.x = -Math.PI / 2; gnd.position.set(-10, 0, -90); G.add(gnd); geos.push(gnd.geometry);
  var CA = arr(false);
  boxQ(CA, -190, 170, -150, 330, -30, -0.02, '#A89377', { noTop: true });
  boxQ(CA, -380, -150, 334, 490, -30, 4, '#A89377', { topCol: '#7FA35E' });
  var MX = -262, MY = 360;
  boxQ(CA, MX - 70, MX + 60, MY + 20, MY + 95, -30.0, 14.0, '#CDB892', {}); boxQ(CA, MX - 56, MX + 46, MY + 30, MY + 85, 14.0, 21.0, '#C6B08A', {});
  boxQ(CA, MX - 42, MX + 32, MY + 40, MY + 75, 21.0, 27.0, '#BFA984', {}); boxQ(CA, MX - 6, MX + 2, MY + 52, MY + 60, 27.0, 42.0, '#EAE0C8', {});
  boxQ(CA, MX - 7, MX + 3, MY + 51, MY + 61, 42.0, 43.0, '#5A4A3A', {}); boxQ(CA, MX - 5, MX + 1, MY + 53, MY + 59, 43.0, 46.5, '#F2EAD2', {});
  var gp = [[MX - 70, MY + 20], [MX + 60, MY + 20], [MX - 70, MY + 95], [MX + 60, MY + 95], [MX - 5, MY + 20]];
  var CM = new T.Mesh(geo(CA.p, CA.n, CA.c), lam('#ffffff', { vertexColors: true })); G.add(CM);
  var gB = new T.CylinderGeometry(1.3, 1.5, 4.5, 10), gD = new T.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); geos.push(gB, gD);
  var gm = lam('#D9C9A2');
  gp.forEach(function (q) { var b = new T.Mesh(gB, gm); b.position.set(q[0], 16.2, -q[1]); G.add(b); var d = new T.Mesh(gD, gm); d.position.set(q[0], 18.45, -q[1]); G.add(d) });
  var sea = new T.Mesh(new T.PlaneGeometry(9000, 9000), lam('#2E6E8E')); sea.rotation.x = -Math.PI / 2; sea.position.y = -26; G.add(sea); geos.push(sea.geometry);

  /* the rest of the old town: side-only boxes, instanced, plus flat roofs */
  var bS = (function () { var A = arr(true); boxQ(A, -0.5, 0.5, -0.5, 0.5, 0, 1, '#ffffff', { noTop: true, noBottom: true, bw: 0.25, bh: 0.28 }); return geo(A.p, A.n, A.c, A.u) })();
  var bR = new T.PlaneGeometry(1, 1); bR.rotateX(-Math.PI / 2); geos.push(bR);
  var town = [], pastel = ['#F2C6B4', '#9FD0C8', '#F4DE8E', '#C9B6E4', '#8FB8DE', '#F0E2C8', '#E58F8F', '#B6D7A8', '#F7B9A1', '#A9C7E8', '#F6E3A1'];
  for (var gx = -180; gx <= 160; gx += 17) for (var gy = -140; gy <= 316; gy += 17) {
    if (gx > BOUND[0] - 12 && gx < BOUND[1] + 12 && gy > BOUND[2] - 12 && gy < BOUND[3] + 12) continue;
    if (gx < -110 && gy > 260) continue;
    if (rand() < 0.12) continue;
    var w = 9 + rand() * 6, d = 9 + rand() * 6, h = 7 + rand() * 7 - Math.max(0, (gy - 230) / 30);
    town.push([gx + (rand() - 0.5) * 2, gy + (rand() - 0.5) * 2, w, d, Math.max(5, h), pastel[Math.floor(rand() * pastel.length)]]);
  }
  var tW = new T.InstancedMesh(bS, lam('#ffffff', { map: facT, vertexColors: true }), town.length), tR = new T.InstancedMesh(bR, lam('#E3DCD0'), town.length), dm = new T.Object3D(), ic = new T.Color();
  town.forEach(function (b, i) {
    dm.position.set(b[0], 0, -b[1]); dm.rotation.set(0, 0, 0); dm.scale.set(b[2], b[4], b[3]); dm.updateMatrix(); tW.setMatrixAt(i, dm.matrix); tW.setColorAt(i, ic.set(b[5]));
    dm.position.set(b[0], b[4], -b[1]); dm.scale.set(b[2], 1, b[3]); dm.updateMatrix(); tR.setMatrixAt(i, dm.matrix); tR.setColorAt(i, ic.set('#E3DCD0').multiplyScalar(0.9 + rand() * 0.12));
  });
  G.add(tW); G.add(tR);

  /* roof clutter: satellite dishes, clotheslines with laundry (above head height), palms in the pots on C */
  var dishG = new T.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, 0, 0.62); dishG.rotateX(-Math.PI / 2 - 0.5); geos.push(dishG);
  var dishM = lam('#ECECEA', { side: T.DoubleSide }), armM = lam('#77797C'), armG = new T.CylinderGeometry(0.025, 0.025, 0.7, 5); geos.push(armG);
  [[3.6, -7.6, 10], [-3.6, 5.6, 10], [3.6, 29.4, 11.2], [3.1, 43.4, 11.2], [19.4, 132.4, 10], [19.4, 169.4, 13.6], [6.5, 199.4, 13.6], [15.4, 265.4, 20]].forEach(function (q) {
    var d = new T.Mesh(dishG, dishM); d.position.set(q[0], q[2] + 0.75, -q[1]); d.rotation.y = Math.PI + (rand() - 0.5) * 0.6; G.add(d);
    var a = new T.Mesh(armG, armM); a.position.set(q[0], q[2] + 0.35, -q[1]); G.add(a);
  });
  var LA = [], cloth = [], clr = ['#F4F1EA', '#C8463A', '#2F6F9E', '#F2C14E', '#ffffff', '#6BA368', '#E58FA8'];
  [[-3.2, 3.2, 13, 10], [-3.7, 3.2, 56.5, 11.2], [8.5, 19.5, 128, 10]].forEach(function (ln) {
    var z = ln[3] + 2.9, y = ln[2];
    LA.push(ln[0], z, -y, ln[1], z, -y);
    [ln[0], ln[1]].forEach(function (px) { var A = arr(false); boxQ(A, px - 0.04, px + 0.04, y - 0.04, y + 0.04, ln[3], z + 0.05, '#7A7C80', {}); G.add(new T.Mesh(geo(A.p, A.n, A.c), lam('#ffffff', { vertexColors: true }))) });
    for (var cx = ln[0] + 0.6; cx < ln[1] - 0.4; cx += 0.75 + rand() * 0.3) cloth.push([cx, y, z, 0.45 + rand() * 0.25, 0.5 + rand() * 0.3, clr[Math.floor(rand() * clr.length)]]);
  });
  var lineG = new T.BufferGeometry(); lineG.setAttribute('position', new T.Float32BufferAttribute(LA, 3)); geos.push(lineG);
  G.add(new T.LineSegments(lineG, new T.LineBasicMaterial({ color: '#5A5A5A' })));
  var clG = new T.PlaneGeometry(1, 1); clG.translate(0, -0.5, 0); geos.push(clG);
  var clM = new T.InstancedMesh(clG, lam('#ffffff', { side: T.DoubleSide }), cloth.length);
  cloth.forEach(function (c, i) { dm.position.set(c[0], c[2], -c[1]); dm.rotation.set(0, 0, 0); dm.scale.set(c[3], c[4], 1); dm.updateMatrix(); clM.setMatrixAt(i, dm.matrix); clM.setColorAt(i, ic.set(c[5])) });
  G.add(clM);
  var bouG = new T.CircleGeometry(0.5, 7); geos.push(bouG);
  var bou = [], bm = lam('#ffffff', { side: T.DoubleSide });
  [[3.52, 40, 2, 'e'], [-3.52, 13, 4, 'w'], [7.98, 128, 5, 'w'], [20.02, 162, 8, 'e']].forEach(function (b) {
    for (var k = 0; k < 26; k++) bou.push([b[0], b[1] + (rand() - 0.5) * 5, 3 + rand() * (b[2] + 4), b[3], rand() < 0.62 ? '#C2307A' : '#4E7D3A', 0.6 + rand() * 0.6]);
  });
  var bI = new T.InstancedMesh(bouG, bm, bou.length);
  bou.forEach(function (b, i) { dm.position.set(b[0] + (b[3] === 'e' ? 0.02 : -0.02) * (1 + i % 3), b[2], -b[1]); dm.rotation.set(0, b[3] === 'e' ? Math.PI / 2 : -Math.PI / 2, rand()); dm.scale.set(b[5], b[5], 1); dm.updateMatrix(); bI.setMatrixAt(i, dm.matrix); bI.setColorAt(i, ic.set(b[4])) });
  G.add(bI);
  var trG = new T.CylinderGeometry(0.06, 0.09, 1.6, 6); trG.translate(0, 0.8, 0); geos.push(trG);
  var frG = new T.ConeGeometry(0.9, 0.5, 7, 1, true); frG.rotateX(Math.PI); frG.translate(0, 1.75, 0); geos.push(frG);
  var trM = lam('#7A5A3A'), frM = lam('#3F7A3A', { side: T.DoubleSide });
  [[-3.3, 21.0], [3.3, 27.5]].forEach(function (q) { [[trG, trM], [frG, frM]].forEach(function (g) { var m = new T.Mesh(g[0], g[1]); m.position.set(q[0], 11.75, -q[1]); G.add(m) }) });

  /* kites over El Morro's lawn */
  var kG = new T.PlaneGeometry(1.4, 1.4); kG.rotateZ(Math.PI / 4); geos.push(kG);
  var kites = [], kc = ['#E8483A', '#F2C14E', '#2F8FCE', '#E58FA8', '#6BA368', '#F08A4B', '#8C5BB0', '#ffffff'];
  for (var k = 0; k < 9; k++) kites.push([-330 + rand() * 160, 338 + rand() * 40, 22 + rand() * 24, rand() * 6.28]);
  var kI = new T.InstancedMesh(kG, lam('#ffffff', { side: T.DoubleSide }), kites.length); kI.instanceMatrix.setUsage(T.DynamicDrawUsage);
  kites.forEach(function (q, i) { kI.setColorAt(i, ic.set(kc[i % kc.length])) });
  G.add(kI);
  var KS = []; kites.forEach(function (q) { KS.push(q[0], 4.1, -(q[1] - 18), q[0], q[2] + 8, -q[1]) });
  var ksG = new T.BufferGeometry(); ksG.setAttribute('position', new T.Float32BufferAttribute(KS, 3)); geos.push(ksG);
  G.add(new T.LineSegments(ksG, new T.LineBasicMaterial({ color: '#E8E2D6', transparent: true, opacity: 0.45 })));
  function kitePose(t) { kites.forEach(function (q, i) { dm.position.set(q[0] + Math.sin(t * 0.5 + q[3]) * 1.2, q[2] + 8 + Math.sin(t * 0.8 + q[3] * 2) * 0.8, -q[1]); dm.rotation.set(0.2, Math.sin(t * 0.4 + q[3]) * 0.4, Math.sin(t * 0.9 + q[3]) * 0.25); dm.scale.set(1, 1, 1); dm.updateMatrix(); kI.setMatrixAt(i, dm.matrix) }); kI.instanceMatrix.needsUpdate = true }
  kitePose(0);

  /* start line, flags, the plate, the finish ring, the adoquines, the ghost */
  var startT = canvasTex(512, 128, function (x, w, h) { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(0, 0, w, 14); x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '800 60px ' + I.SANS; x.textAlign = 'center'; x.fillText('SALIDA', w / 2, 96) });
  var decal = function (o) { var m = new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o)); mats.push(m); return m };
  var stP = new T.Mesh(new T.PlaneGeometry(7.2, 1.8), decal({ map: startT })); stP.rotation.x = -Math.PI / 2; stP.position.set(0, 10.003, -(START_Y - 0.55)); G.add(stP); geos.push(stP.geometry);
  var ringG = new T.RingGeometry(1.7, 2.1, 40); ringG.rotateX(-Math.PI / 2); geos.push(ringG);
  var ring = new T.Mesh(ringG, decal({ color: '#F2C14E', opacity: 0.85 })); ring.position.set((FIN.x0 + FIN.x1) / 2, FIN.top + 0.003, -(FIN.y0 + FIN.y1) / 2); G.add(ring);
  var plG = new T.CircleGeometry(PLATE.r, 32); plG.rotateX(-Math.PI / 2); geos.push(plG);
  var plateM = decal({ color: '#C9A24A', opacity: 0.95 }), plate = new T.Mesh(plG, plateM); plate.position.set(PLATE.x, 13.604, -PLATE.y); G.add(plate);
  var plR = new T.Mesh(new T.RingGeometry(PLATE.r, PLATE.r + 0.14, 32), decal({ color: ACC, opacity: 0.95 })); plR.geometry.rotateX(-Math.PI / 2); geos.push(plR.geometry); plR.position.copy(plate.position); G.add(plR);
  var poleG = new T.CylinderGeometry(0.04, 0.04, 2.6, 6); poleG.translate(0, 1.3, 0); geos.push(poleG);
  var penG = new T.BufferGeometry(); penG.setAttribute('position', new T.Float32BufferAttribute([0, 2.55, 0, 0, 2.05, 0, 0.75, 2.3, 0], 3)); penG.computeVertexNormals(); geos.push(penG);
  var poleM = lam('#3A3D42'), penOff = lam('#C9C3B8', { side: T.DoubleSide }), penOn = lam('#F2C14E', { side: T.DoubleSide, emissive: '#6A4A10' });
  var flags = CPS.map(function (c, i) { var top = surf(c[0], c[1], 99), g2 = new T.Group(); g2.position.set(c[0] + 0.9, top, -(c[1] - 0.6)); var pm = new T.Mesh(poleG, poleM), pn = new T.Mesh(penG, i ? penOff : penOn); g2.add(pm); g2.add(pn); if (i) G.add(g2); return pn });
  var metaT = canvasTex(256, 96, function (x, w, h) { x.fillStyle = '#1F2937'; x.fillRect(0, 0, w, h); x.fillStyle = '#F2C14E'; x.font = '800 52px ' + I.SANS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('META', w / 2, h / 2 + 3) });
  var fp = new T.Mesh(poleG, poleM); fp.position.set(FIN.x0 + 0.6, FIN.top, -(FIN.y1 - 0.6)); fp.scale.set(1, 1.25, 1); G.add(fp);
  var fb = new T.Mesh(new T.PlaneGeometry(1.5, 0.56), lam('#ffffff', { map: metaT, side: T.DoubleSide })); fb.position.set(FIN.x0 + 1.38, FIN.top + 2.95, -(FIN.y1 - 0.6)); G.add(fb); geos.push(fb.geometry);
  var gemG = new T.BoxGeometry(0.34, 0.16, 0.24); geos.push(gemG);
  var gemM = lam('#3E78B8', { emissive: '#1C3E6A' }), haloG = new T.RingGeometry(0.32, 0.4, 24); haloG.rotateX(-Math.PI / 2); geos.push(haloG);
  var haloM = decal({ color: '#9CC8F0', opacity: 0.7 });
  var gems = GEMS.map(function (g) { var m = new T.Mesh(gemG, gemM); m.position.set(g.x, g.z + 0.75, -g.y); G.add(m); var h = new T.Mesh(haloG, haloM); h.position.set(g.x, g.z + 0.004, -g.y); G.add(h); return { m: m, h: h, g: g } });
  var ghost = new T.Group(), ghM = new T.MeshBasicMaterial({ color: '#F2B544', transparent: true, opacity: 0.42, depthWrite: false }); mats.push(ghM);
  var ghB = new T.CylinderGeometry(0.22, 0.26, 1.15, 10); ghB.translate(0, 0.6, 0); var ghH = new T.SphereGeometry(0.2, 10, 8); ghH.translate(0, 1.45, 0); geos.push(ghB, ghH);
  ghost.add(new T.Mesh(ghB, ghM)); ghost.add(new T.Mesh(ghH, ghM)); ghost.visible = false; G.add(ghost);
  /* a friend's best run: their colour, their name over it */
  var fghost = new T.Group(), fgM = new T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.55, depthWrite: false }); mats.push(fgM);
  fghost.add(new T.Mesh(ghB, fgM)); fghost.add(new T.Mesh(ghH, fgM));
  var fgC = document.createElement('canvas'); fgC.width = 256; fgC.height = 64; var fgT = new T.CanvasTexture(fgC); fgT.colorSpace = T.SRGBColorSpace;
  var fgS = new T.Sprite(new T.SpriteMaterial({ map: fgT, transparent: true, depthWrite: false, fog: false })); fgS.scale.set(1.2, 0.3, 1); fgS.position.y = 2.05; fgS.renderOrder = 4; fghost.add(fgS); mats.push(fgS.material);
  fghost.visible = false; G.add(fghost);

  /* sky dome + sun disc; colours set per palette */
  var sky = new T.Mesh(new T.SphereGeometry(1500, 24, 12), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); geos.push(sky.geometry); mats.push(sky.material);
  sky.geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(sky.geometry.attributes.position.count * 3), 3)); sky.renderOrder = -1; sky.frustumCulled = false; G.add(sky);
  var sunD = new T.Mesh(new T.CircleGeometry(38, 32), new T.MeshBasicMaterial({ color: '#FFE2A8', fog: false, transparent: true, opacity: 0.95 })); geos.push(sunD.geometry); mats.push(sunD.material);
  sunD.position.set(-1350, 120, -180); sunD.lookAt(0, 0, 0); G.add(sunD);
  var hemi = new T.HemisphereLight('#FFD7A8', '#6A5A6E', 0.9); G.add(hemi);
  var fog = new T.Fog('#F2B98A', 160, 1500), bg = new T.Color('#F6C28E');
  function palette(k) {
    var S = { gold: ['#FFC68A', '#6E8FC4', '#F2B98A', '#FFD7A8', '#6A5A6E', 0.95, '#FFE2A8', 120], day: ['#CFE6F2', '#4D8FD1', '#CFE3EE', '#FFFFFF', '#9C8C7A', 1.0, '#FFF8E6', 520], night: ['#33405E', '#0A1020', '#27324A', '#7D8FB8', '#1A1A26', 0.55, '#E8ECF4', 260] }[k];
    var hor = new T.Color(S[0]), zen = new T.Color(S[1]), ca = sky.geometry.attributes.color, pa = sky.geometry.attributes.position, c3 = new T.Color();
    for (var i = 0; i < pa.count; i++) { var yy = Math.max(0, pa.getY(i) / 1500); c3.copy(hor).lerp(zen, Math.pow(yy, 0.5)); ca.setXYZ(i, c3.r, c3.g, c3.b) } ca.needsUpdate = true;
    fog.color.set(S[2]); bg.set(S[2]); hemi.color.set(S[3]); hemi.groundColor.set(S[4]); hemi.intensity = S[5];
    sunD.material.color.set(S[6]); sunD.position.y = S[7]; sunD.material.opacity = k === 'night' ? 0.8 : 0.95; sunD.scale.setScalar(k === 'night' ? 0.35 : 1);
  }
  palette('gold');

  var pin = new T.Group(); pin.userData.ribbon = new T.Group(); pin.visible = false;
  var proxy = new T.Group();
  function L(u, v) { return [u - OU, v - OV] }
  var B = {
    group: G, proxy: proxy, pin: pin, total: CUM[CUM.length - 1], stops: STOPS, sea: -99, stats: { place: 'Old San Juan rooftops' }, parkour: true, physics: 'own',
    move: MOVEP, air: function () { return PS.air },   /* 71h momentum(): our speeds, and our air state for air control */
    ground: function (u, v) { return ground(u, v) },
    ok: function (u, v, r) { var l = L(u, v); return !blocked(l[0], l[1], r || R_, PS.y) },
    area: function (u, v) { var l = L(u, v); return areaL(l[0], l[1]) },
    at: function (s) { var f = Math.max(0, Math.min(1, s / (CUM[1] || 1))); return [ROUTE[0][0] + (ROUTE[1][0] - ROUTE[0][0]) * f + OU, ROUTE[0][1] + (ROUTE[1][1] - ROUTE[0][1]) * f + OV, 0] },
    project: function (u, v) { var l = L(u, v), dx = ROUTE[1][0] - ROUTE[0][0], dy = ROUTE[1][1] - ROUTE[0][1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((l[0] - ROUTE[0][0]) * dx + (l[1] - ROUTE[0][1]) * dy) / L2)); return { s: t * CUM[1], d: Math.hypot(l[0] - ROUTE[0][0] - dx * t, l[1] - ROUTE[0][1] - dy * t) } },
    shoreV: function () { return 1e6 },
    tick: function (t) {
      if (!r.walk || !r.walk.beach || r.beach !== B) return;
      var now = performance.now(); movTick(now);
      MOVERS.forEach(function (p) { p.mesh.position.set(p.x0 - p.b.x0, p.top - p.b.top, -(p.y0 - p.b.y0)) });
      var left = PS.tim ? TIMED_MS - (now - PS.tim) : 0, blink = left > 0 && left < 2000 && Math.floor(left / 160) % 2 === 0;
      TIMS.forEach(function (p) { p.mesh.material = p.off || blink ? timOff : timOn });
      plateM.color.set(PS.tim ? '#F2C14E' : '#C9A24A');
      if (!REDUCE && (t - (B._pt || 0)) > 0.033) { B._pt = t; kitePose(t); gems.forEach(function (g, i) { if (g.m.visible) { g.m.rotation.y = t * 1.6 + i; g.m.position.y = g.g.z + 0.75 + Math.sin(t * 2 + i) * 0.06 } }) }
      ghostPose(now);
    },
    night: function () { },
    dispose: function () { geos.forEach(function (g) { g.dispose() }); mats.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose() }); r.root.remove(G) },
    fog: fog, bg: bg, palette: palette, flags: flags, penOn: penOn, penOff: penOff, gems: gems, ghost: ghost, fghost: fghost, fgM: fgM, fgC: fgC, fgT: fgT, local: L
  };
  return B;
}
function stageAt(x, y) { var c = [21.6, 66.4, 106, 160.4, 193.4, 214.6]; for (var i = 0; i < c.length; i++) if (y < c[i]) return i + 1; return 7 }
function areaL(x, y) {
  if (y < 8.2 && x > -4.5 && x < 4.5) return 'Start roof';
  if (x > FIN.x0 && x < FIN.x1 && y > FIN.y0 && y < FIN.y1) return 'The coral roof · finish';
  if (PS.y < FALL_Y) return 'The alley';
  var s = stageAt(x, y); return 'Stage ' + s + ' · ' + STAGES[s - 1];
}

/* ---------- physics: runs inside ground(), right before the camera is placed ---------- */
function ground(u, v) {
  var r = rec(), W = r && r.walk, l = [u - OU, v - OV];
  if (!W || !W.beach || r.beach !== P) return surf(l[0], l[1], 99);
  var now = performance.now();
  if (W.glide || W.mode !== 'free') { movTick(now); PS.y = surf(l[0], l[1], Math.max(PS.y, 10) + STEP); PS.vy = 0; PS.t = now; PS.air = false; PS.on = null; W.y = PS.y; return PS.y }
  if (now - PS.t < 2) { W.y = PS.y; return PS.y }
  var rdt = (now - PS.t) / 1000, dt = Math.min(0.06, rdt); PS.t = now;
  movTick(now);
  if (PS.on && !PS.air && PS.onS) {   /* riding a pallet / the lift: move with it */
    var p = PS.on, ddx = p.x0 - PS.onS[0], ddy = p.y0 - PS.onS[1], ddz = p.top - PS.onS[2];
    if (ddx || ddy) { W.u += ddx; W.v += ddy; l = loc(W) }
    PS.y += ddz; PS.pv = rdt > 0 ? [ddx / rdt, ddy / rdt] : [0, 0]; PS.pvOn = p;
  }
  var tp = surfP(l[0], l[1], PS.y + STEP), top = tp ? tp.top : 0;
  if (PS.vy > 0 || PS.y > top + 0.005) {
    var y0 = PS.y; PS.y += PS.vy * dt - 0.5 * GRAV * dt * dt; PS.vy -= GRAV * dt; PS.air = true; PS.on = null;   /* exact under constant gravity: the same arc at any frame rate */
    if (PS.vy <= 0) { tp = surfP(l[0], l[1], y0 + 0.02); top = tp ? tp.top : 0; if (PS.y <= top) land(tp, top, now) }
  } else { if (Math.abs(top - PS.y) > 0.001) PS.y = top; PS.vy = 0; PS.air = false; PS.lastGround = now; PS.on = tp && tp.m ? tp : null; if (PS.buf && now - PS.buf < BUFFER) { PS.buf = 0; jump() } }
  PS.onS = PS.on ? [PS.on.x0, PS.on.y0, PS.on.top] : null;
  W.y = PS.y; return PS.y;
}
function land(tp, top, now) {
  var hit = -PS.vy, W = rec() && rec().walk; PS.y = top; PS.vy = 0; PS.air = false; PS.lastGround = now; PS.on = tp && tp.m ? tp : null;
  if (W && !REDUCE) W.dip = { t0: now, a: Math.min(0.06, 0.02 + hit * 0.004) };   /* a small landing dip (max 6 cm, same scale as the house's 7 cm); no head bob anywhere */
  if (hit > 9.5 && top > FALL_Y) { I.snd && I.snd('plop'); SJ.buzz && SJ.buzz(8) }
  if (PS.buf && now - PS.buf < BUFFER) { PS.buf = 0; jump() }
}
function jump() {
  var r = rec(), W = r && r.walk; if (!here(r, W) || I.panel.id) return false;
  var now = performance.now();
  if (W.mode !== 'free') { W.mode = 'free'; W.glide = null; PS.t = now }
  if (!PS.air || now - PS.lastGround < COYOTE && PS.vy <= 0) { if (PS.on && PS.pv && PS.pvOn === PS.on) { W.vu = (W.vu || 0) + PS.pv[0]; W.vv = (W.vv || 0) + PS.pv[1] } PS.vy = JV; PS.air = true; PS.on = null; PS.lastGround = 0; PS.buf = 0; PS.t = now; SJHouse3D.req(); return true }
  PS.buf = now; return false;
}

/* ---------- the run: timer, splits, checkpoints, finish, adoquines, falls ---------- */
function respawn(i, quiet) {
  var r = rec(), W = r && r.walk; if (!W || !P) return;
  if (i != null) PS.cp = i;   /* respawning to an earlier flag makes it the current one (else the fall check sends you straight back) */
  var c = CPS[PS.cp]; W.u = c[0] + OU; W.v = c[1] + OV; W.yaw = c[2]; W.pitch = -6; W.glide = null; W.target = null; W.mode = 'free'; W.vu = W.vv = 0;
  PS.y = cpTop(PS.cp); PS.vy = 0; PS.air = false; PS.on = null; PS.onS = null; PS.buf = 0; PS.t = performance.now(); W.y = PS.y; PS.tim = 0;
  if (!quiet) { flashFall(); I.say(PS.run ? 'You fell. Clock\'s still going.' : 'You fell.', 1400) }
  SJHouse3D.req();
}
function flashFall() { var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st || REDUCE) return; var f = document.createElement('div'); f.className = 'pk-fallfx'; st.appendChild(f); setTimeout(function () { f.remove() }, 420) }
function flagsTo(n) { P && P.flags.forEach(function (f, i) { if (i) f.material = i <= n ? P.penOn : P.penOff }) }
function resetRun() { PS.run = null; PS.done = false; PS.cp = 0; PS.prac = 0; PS.tim = 0; PS.gh = null; flagsTo(0); paintHud(true) }
function startRun(mode, k, now) {
  PS.run = { mode: mode, stage: k, t0: now, seg: now, splits: [] }; PS.done = false;
  if (mode === 'full') { PS.gh = []; PS.ghT = 0; var g = store(GSK)[me()]; PS.ghost = g && g.s ? g.s.split(',').map(Number) : null; PS.fghost = FG ? FG.s : null; if (FG) I.say('Racing ' + FG.name + '\'s ghost · ' + fmt(FG.ms), 1800) } else { PS.gh = null; PS.ghost = null; PS.fghost = null }
  paintHud(true);
}
function split(i, now) {
  var R0 = PS.run, ms = now - R0.seg, m = mine(), k = R0.stage, prevSB = m.sb[k];
  R0.splits.push(Math.round(ms)); R0.seg = now; R0.stage = k + 1;
  if (prevSB == null || ms < prevSB) m.sb[k] = Math.round(ms);
  if (i > m.unl) m.unl = Math.min(6, i);
  saveMine(m);
  return { ms: ms, pb: prevSB, k: k };
}
function hitFlag(i, now) {
  PS.cp = i; flagsTo(i); I.snd && I.snd('click');
  if (!PS.run) { I.say('Flag ' + i + '.', 1200); var m = mine(); if (i > m.unl) { m.unl = i; saveMine(m) } return }
  var R0 = PS.run, ref = R0.mode === 'full' ? (mine().bsplits || [])[R0.stage - 1] : mine().sb[R0.stage], s = split(i, now), d = ref != null ? s.ms - ref : null;
  R0.last = d;
  if (R0.mode === 'stage') { finishStage(s); return }
  I.say('Stage ' + s.k + ' · ' + fmt(s.ms) + (d != null ? ' · ' + vs(d) : ''), 1600);
  paintHud(true);
}
/* the best rooftop run of anyone else (synced): what you're chasing */
var OTH = null, FG = null;   /* FG: the friend ghost you race, {slug, name, color, ms, s: [x,y,z… at 10 Hz, 0.1 m]} */
/* ghosts in the shared store (97n-notes SJShare, chunked): "2|ms|step|x0,y0,z0|" then one char per axis per sample, each the
   change since the last sample (0.1 m units, −32…31), sampled every `step` × 100 ms. */
var GA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function ghostEnc(ms, a) {
  for (var step = 2; step <= 8; step *= 2) {
    var n = Math.floor(a.length / 3), cur = [a[0], a[1], a[2]], out = '';
    for (var i = step; i < n; i += step) for (var k = 0; k < 3; k++) { var d = Math.max(-32, Math.min(31, a[i * 3 + k] - cur[k])); cur[k] += d; out += GA[d + 32] }
    var s = '2|' + ms + '|' + step + '|' + a[0] + ',' + a[1] + ',' + a[2] + '|' + out;
    if (s.length <= 190 * 14) return s;
  }
  return null;
}
function ghostDec(s) {
  var m = /^2\|(\d+)\|(\d+)\|(-?\d+),(-?\d+),(-?\d+)\|([A-Za-z0-9_-]*)$/.exec(s || ''); if (!m) return null;
  var step = +m[2], cur = [+m[3], +m[4], +m[5]], pts = [cur.slice()], d = m[6];
  for (var i = 0; i + 2 < d.length; i += 3) { for (var k = 0; k < 3; k++) cur[k] += GA.indexOf(d[i + k]) - 32; pts.push(cur.slice()) }
  var out = []; for (var j = 0; j < pts.length - 1; j++) for (var t = 0; t < step; t++) for (var q = 0; q < 3; q++) out.push(Math.round(pts[j][q] + (pts[j + 1][q] - pts[j][q]) * t / step));
  out.push.apply(out, pts[pts.length - 1]); return { ms: +m[1], s: out };
}
function ghostUp() {   /* your best run → the shared store, once per PB */
  var who = SJ.who && SJ.who(), g = store(GSK)[me()], X = window.SJShare; if (!who || !g || !g.s || !X) return;
  if ((store('sjParkourGhostUp')[who] || 0) === g.ms) return;
  var e = ghostEnc(g.ms, g.s.split(',').map(Number)); if (!e) return;
  X.putBig('lpk_' + who, e).then(function (ok) { if (!ok) return; var u = store('sjParkourGhostUp'); u[who] = g.ms; try { localStorage.setItem('sjParkourGhostUp', JSON.stringify(u)) } catch (x) { } });
}
function ghostDown(list) {   /* the fastest friend who has a ghost saved */
  var X = window.SJShare; if (!X || !list.length) return; var x = list[0];
  X.getBig('lpk_' + x.slug).then(function (s) { var d = s && ghostDec(s); if (!d) return ghostDown(list.slice(1)); setFG({ slug: x.slug, name: x.name, color: x.color || '#E8705A', ms: d.ms, s: d.s }) }).catch(function () { ghostDown(list.slice(1)) });
}
function setFG(f) {
  FG = f; if (!P) return; P.fgM.color.set(f.color);
  var x = P.fgC.getContext('2d'); x.clearRect(0, 0, 256, 64); x.font = '700 30px "Outfit", system-ui, sans-serif'; var lab = f.name + ' · ' + fmt(f.ms), w = Math.min(250, x.measureText(lab).width + 30);
  x.fillStyle = 'rgba(18,22,26,.75)'; x.beginPath(); x.roundRect ? x.roundRect(128 - w / 2, 8, w, 48, 24) : x.rect(128 - w / 2, 8, w, 48); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lab, 128, 33, 236); P.fgT.needsUpdate = true;
}
function roofLoad() { ghostUp(); try { var G = window.SJGames, asked = 0; G && G.stats && G.stats.board(function (rs) { var L = rs.filter(function (x) { return !x.me && x.s && x.s.x && x.s.x.roof }).sort(function (a, b) { return a.s.x.roof - b.s.x.roof }); OTH = L[0] || null; if (L.length && !asked && !(FG && FG.slug === L[0].slug)) { asked = 1; ghostDown(L) } }) } catch (e) { } }
function roofRec(ms) { if (!OTH) return ''; var t = OTH.s.x.roof; return ms < t ? ' Fastest in the house.' : ' ' + OTH.name + ' has the record: ' + fmt(t) + '.' }
function finish(now) {
  var R0 = PS.run, s = split(7, now), m = mine(), ms = Math.round(now - R0.t0), old = m.best, oldSplits = (m.bsplits || []).slice(), pb = old == null || ms < old;
  m.runs = (m.runs || 0) + 1; if (pb) { m.best = ms; m.bsplits = R0.splits.slice() } saveMine(m);
  if (pb && PS.gh && PS.gh.length) { var gs = store(GSK); gs[me()] = { ms: ms, s: PS.gh.join(',') }; try { localStorage.setItem(GSK, JSON.stringify(gs)) } catch (e) { } ghostUp() }
  PS.run = null; PS.done = true; PS.gh = null; if (P) { P.ghost.visible = false; P.fghost.visible = false }
  var n = Object.keys(m.got).length;
  try { window.SJQuest && SJQuest.progress('rooftops'); if (ms < FAST_MS) SJQuest.progress('rooftopsfast'); if (ms < 135000 && window.SJMaster) SJMaster.hit('m_roof', 1) } catch (e) { }
  try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'parkour', ev: 'finish', ms: ms, best: m.best, splits: R0.splits.slice() } })) } catch (e) { }
  I.snd && I.snd('ice'); SJ.buzz && SJ.buzz(12);
  var rows = R0.splits.map(function (t, i) { var ref = oldSplits[i]; return [String(i + 1), STAGES[i], fmt(t), ref != null ? fmt(ref) : '–', ref != null ? fmtD(t - ref) : '', ref != null && t < ref] });
  rows.push(['', 'Total', fmt(ms), old != null ? fmt(old) : '–', old != null ? fmtD(ms - old) : '', pb && old != null]);
  finSheet('Rooftop run · ' + fmt(ms), (pb ? (old == null ? 'First full run.' : 'New PB. ' + vs(ms - old) + '.') : vs(ms - old) + ' than your PB.') + ' ' + n + '/3 adoquines.' + roofRec(ms), rows, 'full', 0);
  paintHud(true);
}
function finishStage(s) {
  var k = s.k; PS.run = null; PS.done = true; I.snd && I.snd('ice'); SJ.buzz && SJ.buzz(10);
  var better = s.pb == null || s.ms < s.pb;
  finSheet('Stage ' + k + ' · ' + STAGES[k - 1] + ' · ' + fmt(s.ms), s.pb == null ? 'First time through.' : better ? 'New PB. ' + vs(s.ms - s.pb) + '.' : vs(s.ms - s.pb) + ' than your PB.',
    [[String(k), STAGES[k - 1], fmt(s.ms), s.pb != null ? fmt(s.pb) : '–', s.pb != null ? fmtD(s.ms - s.pb) : '', s.pb != null && s.ms < s.pb]], 'stage', k);
  paintHud(true);
}
function esc(t) { return SJ.esc ? SJ.esc(t) : String(t) }
function finSheet(title, line, rows, mode, k) {
  var html = '<table class="lb-t pk-splits"><thead><tr><th>#</th><th>Stage</th><th>Time</th><th>PB</th><th>±</th></tr></thead><tbody>' +
    rows.map(function (r) { return '<tr class="' + (r[5] ? 'me' : '') + (r[1] === 'Total' ? ' pk-tot' : '') + '"><td class="lb-n">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td class="' + (r[4].charAt(0) === '+' ? 'pk-up' : r[4] ? 'pk-dn' : '') + '">' + esc(r[4]) + '</td></tr>' }).join('') + '</tbody></table>';
  var chips = [{ k: 'again', label: 'Again', pri: true }];
  if (mode === 'stage' && k < 7) chips.push({ k: 'next', label: 'Stage ' + (k + 1) + ': ' + STAGES[k] });
  chips.push({ k: 'stages', label: 'Stages' }, { k: 'home', label: 'Back to the house' });
  I.panel.open('pk-fin', {
    beach: true, title: title, line: line, html: html, chips: chips,
    pick: function (c) {
      I.panel.close(true);
      if (c === 'again') { if (mode === 'stage') practice(k); else { respawn(0, true); resetRun(); I.say('Clock starts at the line.', 1400) } }
      else if (c === 'next') practice(k + 1);
      else if (c === 'stages') stageSheet();
      else if (c === 'home') back();
    }
  });
}
function practice(k) {
  resetRun(); PS.prac = k; PS.cp = k - 1; flagsTo(k - 1); respawn(k - 1, true);
  I.say('Stage ' + k + '. Clock starts when you move.', 1600);
}
function stageSheet() {
  var m = mine();
  I.panel.open('pk-stages', {
    beach: true, title: 'Stages', line: 'Full run, or one stage. Stages open as you reach their flags.',
    html: '<table class="lb-t pk-splits"><thead><tr><th>#</th><th>Stage</th><th>Best</th><th>PB run</th></tr></thead><tbody>' + STAGES.map(function (n, i) { var open = i <= m.unl; return '<tr class="' + (open ? '' : 'none') + '"><td class="lb-n">' + (i + 1) + '</td><td>' + esc(open ? n : 'Locked') + '</td><td>' + (m.sb[i + 1] != null ? fmt(m.sb[i + 1]) : '–') + '</td><td>' + ((m.bsplits || [])[i] != null ? fmt(m.bsplits[i]) : '–') + '</td></tr>' }).join('') +
      '<tr class="pk-tot"><td></td><td>Full run</td><td>' + fmt(m.best) + '</td><td></td></tr></tbody></table>',
    chips: [{ k: 'full', label: 'Full run', pri: true }].concat(STAGES.map(function (n, i) { return { k: 's' + (i + 1), label: (i + 1) + ' ' + n, off: i > m.unl } })),
    pick: function (c) { I.panel.close(true); if (c === 'full') { respawn(0, true); resetRun(); I.say('Clock starts at the line.', 1400) } else practice(+c.slice(1)) }
  });
}
function grab(g) {
  var m = mine(); if (m.got[g.g.id]) return; m.got[g.g.id] = Date.now(); saveMine(m); g.m.visible = false; g.h.visible = false;
  var kept = false; try { if (window.SJInv && SJInv.get && SJInv.get('adoquin')) kept = SJInv.add('adoquin') > 0 } catch (e) { }
  var n = Object.keys(m.got).length; I.snd && I.snd('ice');
  I.say('Adoquín ' + n + '/3.' + (kept ? ' In your bag.' : ''), 1600);
  paintHud(true);
}
function paintGems() { if (!P) return; var m = mine(); P.gems.forEach(function (g) { var got = !!m.got[g.g.id]; g.m.visible = !got; g.h.visible = !got }) }
function ghostPose(now) { if (!P) return; pose1(P.ghost, PS.ghost, now); pose1(P.fghost, PS.fghost, now) }
function pose1(g, s, now) {
  var R0 = PS.run; if (!g) return; if (!s || !R0 || R0.mode !== 'full') { g.visible = false; return }
  var f = (now - R0.t0) / 100, i = Math.floor(f), n = s.length / 3; if (i >= n - 1) { g.visible = false; return }
  var a = f - i, x = (s[i * 3] + (s[i * 3 + 3] - s[i * 3]) * a) / 10, y = (s[i * 3 + 1] + (s[i * 3 + 4] - s[i * 3 + 1]) * a) / 10, z = (s[i * 3 + 2] + (s[i * 3 + 5] - s[i * 3 + 2]) * a) / 10;
  g.position.set(x, z, -y); g.visible = true;
}
SJHouse3D.hook(function (r, now) {
  if (!P) return false;
  var W = r.walk, on = here(r, W);
  if (r.beach === P && !(W && W.beach) && !going) { restore(r); return false }
  if (!on) return false;
  if (r.scene.fog !== P.fog) { r.scene.fog = P.fog; r.scene.background = P.bg }
  var l = loc(W), t = performance.now();
  if (!going && (PS.y < FALL_Y || PS.y < cpTop(PS.cp) - DROP)) { respawn(); return true }
  /* full run: starts when you cross the white line leaving the start pad; stepping back behind it resets everything */
  var onStart = PS.y > 9.5 && PS.y < 10.5 && l[1] < START_Y && l[0] > -4 && l[0] < 4;
  var p1 = PS.prac === 1 && !PS.done;   /* practising stage 1 starts on this pad too */
  if (onStart && !p1 && (PS.run || PS.cp || PS.done || PS.prac)) { var was = PS.run && PS.run.mode === 'full'; resetRun(); if (was) I.say('Clock reset.', 1200) }
  if (!PS.run && !PS.done && !PS.prac && PS.cp === 0 && !onStart && l[1] >= START_Y && PS.y > 9.5 && l[1] < 9) startRun('full', 1, t);
  if (!PS.run && !PS.done && PS.prac) { var c = CPS[PS.prac - 1]; if (PS.air || Math.hypot(l[0] - c[0], l[1] - c[1]) > 1.6) startRun('stage', PS.prac, t) }
  /* flags, in order */
  var nx = PS.cp + 1;
  if (nx < CPS.length && !PS.air && Math.hypot(l[0] - CPS[nx][0], l[1] - CPS[nx][1]) < 2.4 && Math.abs(PS.y - cpTop(nx)) < 0.3) hitFlag(nx, t);
  if (PS.run && PS.cp === 6 && !PS.air && l[0] > FIN.x0 && l[0] < FIN.x1 && l[1] > FIN.y0 && l[1] < FIN.y1 && Math.abs(PS.y - FIN.top) < 0.3) { if (PS.run.mode === 'full') finish(t); else finishStage(split(7, t)) }
  /* the brass plate */
  if (!PS.tim && !PS.air && PS.cp >= 4 && Math.hypot(l[0] - PLATE.x, l[1] - PLATE.y) < PLATE.r && Math.abs(PS.y - 13.6) < 0.2) { PS.tim = t; movTick(t); I.say((TIMED_MS / 1000) + ' seconds.', 1200); I.snd && I.snd('click'); SJ.buzz && SJ.buzz(6) }
  P.gems.forEach(function (g) { if (g.m.visible && Math.hypot(l[0] - g.g.x, l[1] - g.g.y) < 0.75 && PS.y > g.g.z - 0.3 && PS.y < g.g.z + 1.3) grab(g) });
  if (PS.gh && PS.run && t - PS.ghT >= 100) { PS.ghT = t; PS.gh.push(Math.round(l[0] * 10), Math.round(l[1] * 10), Math.round(PS.y * 10)) }   /* ghost samples at 10 Hz */
  paintHud();
  return true;   /* pallets, the lift and the clock move every frame */
});
SJHouse3D.key(function (e, down) {
  var r = rec(); if (!here(r, r && r.walk)) return false;
  if (e.key === ' ' || e.code === 'Space') { if (down && !e.repeat) jump(); return true }
  return false;
});

/* ---------- HUD: timer (mm:ss.cs) + stage + split, Stages, back-to-flag, Jump ---------- */
function hudEl() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  var h = st.querySelector('.pk-hud'); if (h) return h;
  h = document.createElement('div'); h.className = 'pk-hud';
  var top = st.querySelector('.pk-top') || document.createElement('div'); top.className = 'pk-top';   /* timer card: top centre, clear of the quest list (right) and the area chip (left) */
  top.innerHTML = '<div class="pk-time" aria-live="off"><b>Ready</b><span class="pk-stg"></span><small></small></div><div class="pk-tim" hidden></div>'; st.appendChild(top);
  h.innerHTML = '<button type="button" class="pk-btn pk-sel" aria-label="Stages" hidden>≡</button>' +
    '<button type="button" class="pk-btn pk-flag" aria-label="Back to the last flag">↺</button>' +
    '<button type="button" class="pk-btn pk-jump" aria-label="Jump (Space)">Jump</button>';
  h.addEventListener('pointerdown', function (e) { e.stopPropagation() });
  var jb = h.querySelector('.pk-jump');
  jb.addEventListener('pointerdown', function (e) { e.preventDefault(); jb.classList.add('on'); jump() });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { jb.addEventListener(t, function () { jb.classList.remove('on') }) });
  jb.addEventListener('click', function (e) { e.preventDefault(); if (e.detail === 0) jump() });   /* keyboard activation */
  h.querySelector('.pk-flag').addEventListener('click', function () { respawn(null, true); I.say(PS.cp ? 'Back to flag ' + PS.cp + '.' : 'Back to the start.', 1200) });
  h.querySelector('.pk-sel').addEventListener('click', function () { stageSheet() });
  st.appendChild(h); return h;
}
function setT(el, s) { if (el && el._t !== s) { el._t = s; el.textContent = s } }
function paintHud(full) {
  var h = PS.hud; if (!h) return;
  var R0 = PS.run, now = performance.now(), tp = h._top || (h._top = document.querySelector('#sjHouse3d .pk-top')); if (!tp) return;
  setT(tp.querySelector('b'), R0 ? fmt(now - R0.t0) : PS.done ? 'Done' : PS.prac ? 'Stage ' + PS.prac : 'Ready');
  var stg = R0 ? 'Stage ' + R0.stage + '/7 · ' + STAGES[Math.min(6, R0.stage - 1)] + (R0.mode === 'full' && R0.stage > 1 ? ' · ' + fmt(now - R0.seg) : '') : '';
  var sEl = tp.querySelector('.pk-stg'); setT(sEl, stg); sEl.hidden = !stg;
  var d = R0 && R0.last; sEl.dataset.d = d == null ? '' : d < 0 ? 'dn' : 'up';
  var left = PS.tim ? Math.max(0, TIMED_MS - (now - PS.tim)) : 0, tim = tp.querySelector('.pk-tim'); tim.hidden = !left; if (left) setT(tim, 'Shutters ' + (left / 1000).toFixed(1) + ' s');
  if (!full && h._f && now - h._f < 500) return; h._f = now;
  var m = mine(), n = Object.keys(m.got).length;
  setT(tp.querySelector('small'), (R0 && R0.last != null ? 'Split ' + fmtD(R0.last) + ' · ' : '') + 'Best ' + fmt(m.best) + ' · ' + n + '/3 adoquines');
  h.querySelector('.pk-sel').hidden = !(m.unl >= 1);
}
function hudOn(on) {
  var w = document.getElementById('sjHouse3d');
  if (w) { w.classList.toggle('wplac', on); w.classList.toggle('wpk', on) }
  if (on) { PS.hud = hudEl(); paintHud(true) }
  else { var h = document.querySelector('#sjHouse3d .pk-hud'), tp = document.querySelector('#sjHouse3d .pk-top'); if (h) h.remove(); if (tp) tp.remove(); PS.hud = null }
}

/* ---------- light: golden hour by default; follows the house clock (day before 5 PM, night after 7:20) ---------- */
function palKey() { var h = 17.8; try { if (window.SJClock && SJClock.get) h = +SJClock.get() } catch (e) { } if (!isFinite(h)) h = 17.8; return h >= 17 && h < 19.35 ? 'gold' : h >= 6.5 && h < 17 ? 'day' : 'night' }
function light(r, on) {
  if (on) {
    if (!save) save = { s: r.sun.intensity, sc: r.sun.color.getHex(), sp: r.sun.position.clone(), a: r.amb.intensity, h: r.hemi ? r.hemi.intensity : 0 };
    var k = palKey(); P.palette(k); P._pal = k;
    if (k === 'gold') { r.sun.position.set(-55, 11, -14); r.sun.color.set('#FFB070'); r.sun.intensity = 2.3; r.amb.intensity = 0.3 }
    else if (k === 'day') { r.sun.position.set(-18, 50, 16); r.sun.color.set('#FFF3E0'); r.sun.intensity = 2.4; r.amb.intensity = 0.35 }
    else { r.sun.position.set(-30, 40, -10); r.sun.color.set('#9FB2D8'); r.sun.intensity = 0.35; r.amb.intensity = 0.4 }
    if (r.hemi) r.hemi.intensity = 0.15;
    r.scene.fog = P.fog; r.scene.background = P.bg;
  } else if (save) { r.sun.intensity = save.s; r.sun.color.setHex(save.sc); r.sun.position.copy(save.sp); r.amb.intensity = save.a; if (r.hemi) r.hemi.intensity = save.h; save = null; try { SJHouse3D.sun(SJClock.get()) } catch (e) { } }
}
document.addEventListener('sj:clock', function () { var r = rec(); if (P && r && r.beach === P && palKey() !== P._pal) { light(r, true); SJHouse3D.req() } });

/* ---------- going there and back ---------- */
function fade(on, text) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.wh-fade'); if (!el) { el = document.createElement('div'); el.className = 'wh-fade'; el.innerHTML = '<b></b><small></small>'; st.appendChild(el) }
  if (text) { el.querySelector('b').textContent = text[0]; el.querySelector('small').textContent = text[1] || '' }
  el.classList.toggle('on', !!on);
}
function isFs() { return !!document.querySelector('#sjHouse3d .h3-stage.fs') }
function keepFs(was) { if (was && !isFs()) { var b = document.querySelector('#sjHouse3d [data-h3t=fs]'); if (b) b.click() } }
function go() {
  var r = rec(); if (!r || going) return; going = true; var fs0 = isFs();
  try { if (W0.inPlacita && W0.inPlacita() && W0.placitaHome) { W0.placitaHome(true) } } catch (e) { }
  fade(true, ['Uber XL · about 15 min', 'West on Calle Loíza, over the bridge, up into Old San Juan. Then the stairs to the roof.']);
  setTimeout(function () {
    try {
      if (!P) P = build(r);
      if (r.beach !== P) realBeach = r.beach;
      if (r.walk) SJHouse3D.walkExit();
      r.beach = P; PS.y = 10; PS.vy = 0; PS.on = null; PS.onS = null; resetRun(); paintGems();
      SJHouse3D.beach(0).then(function () {
        hudOn(true); keepFs(fs0); light(r, true); SJHouse3D.req(); roofLoad();
        setTimeout(function () { fade(false); going = false; var m = mine(); I.say(m.best != null ? 'PB ' + fmt(m.best) + '.' : 'Seven stages. Turquoise is the route. Shift runs.', 2600) }, 250);
        try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'parkour', ev: 'arrive' } })) } catch (e) { }
        var m2 = mine(); m2.visited = 1; saveMine(m2);
      }).catch(function (e) { console.warn('parkour', e); back(true) });
    } catch (e) { console.warn('parkour', e); going = false; fade(false) }
  }, REDUCE ? 50 : 650);
}
function back(silent) {
  var r = rec(); if (!r) return; going = true;
  if (I.panel.id && /^pk-/.test(I.panel.id)) I.panel.close(true);
  if (!silent) fade(true, ['Down the stairs · Uber XL home', 'About 15 min back to Calle Loíza.']); var fs0 = isFs();
  setTimeout(function () {
    if (r.walk && r.beach === P) SJHouse3D.walkExit();
    restore(r);
    SJHouse3D.walk(0); keepFs(fs0);
    setTimeout(function () { fade(false); going = false; if (!silent) I.say('Home.', 1200) }, 250);
  }, silent || REDUCE ? 30 : 600);
}
function restore(r) {
  if (r.beach === P) { r.beach = realBeach; if (P) { P.group.visible = false; P.ghost.visible = false } }
  hudOn(false); light(r, false); PS.run = null; PS.prac = 0; PS.air = false; PS.vy = 0; PS.on = null; PS.tim = 0;
}

/* ---------- pills ---------- */
SJHouse3D.act(function (r, W) {
  if (!here(r, W) || I.panel.id) return null;
  var l = loc(W);
  if (PS.y > 9.5 && PS.y < 10.5 && Math.hypot(l[0] - HUT.x, l[1] - HUT.y) < 1.9) return { id: 'pk-home', label: 'Stairs down · Uber home', d: 1, run: function () { back() } };
  if (PS.done && l[0] > FIN.x0 && l[0] < FIN.x1 && l[1] > FIN.y0 && l[1] < FIN.y1) return { id: 'pk-again', label: 'Run it again', d: 1, run: function () { respawn(0, true); resetRun(); I.say('Clock starts at the line.', 1400) } };
  return null;
}, { beach: true });

/* out front: one Uber pill, two places. Beats La Placita's own pill on the same sidewalk (d 2.4 < 2.5) */
SJHouse3D.act(function (r, W) {
  if (!W || W.beach || W.over || W.seat || W.lvl !== 'f1' || I.panel.id) return null;
  if (W.v > -12.6 || W.u < -5.5 || W.u > 7.5) return null;
  return { id: 'pk-uber', label: 'Call an Uber', d: 2.4, run: uberSheet };
});
function uberSheet() {
  I.panel.open('uber', {
    title: 'Uber XL', line: 'Where to? La Placita is the Saturday night spot. The Old San Juan rooftops are a run.',
    chips: [{ k: 'placita', label: 'La Placita', sw: '#E58F6C', pri: true }, { k: 'roofs', label: 'Old San Juan rooftops', sw: '#F2C6B4' }, { k: 'x', label: 'Never mind' }],
    near: function (r, W) { return !!(W && !W.beach && W.v <= -12 && W.u > -6 && W.u < 8) },
    pick: function (k) { I.panel.close(); if (k === 'placita' && W0.placita) W0.placita(); else if (k === 'roofs') go() }
  });
}

/* ---------- quests + the souvenir ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var V = window.SJInv, Qd = window.SJQuest; if (!V || !Qd) return;
  V.def('adoquin', { name: 'Blue adoquín', a: 'a blue adoquín', icon: 'dot', color: '#3E78B8', max: 6, kind: 'thing', desc: 'A blue cobblestone, the kind Old San Juan\'s streets are paved with. From the rooftops course.', verb: 'Look at it', use: function () { return 'Blue, smooth, heavier than it looks.' } });
  function seen() { try { return !!mine().visited } catch (e) { return false } }
  Qd.define('rooftops', { t: 'Run the Old San Juan rooftops', reward: 'adoquin', hint: '"Call an Uber" on the sidewalk out front → Old San Juan rooftops. Seven stages, white line to the coral roof.', when: seen });
  Qd.define('rooftopsfast', { t: 'Finish the rooftop run under ' + fmt(FAST_MS).replace(/^0/, '').replace(/\.00$/, ''), reward: 'water', hint: 'Run every runway. Don\'t stop on the last four hops.', when: function () { try { return !!mine().runs } catch (e) { return false } } });
});

W0.parkour = go; W0.parkourHome = back;
W0.inParkour = function () { var r = rec(); return !!(r && P && r.beach === P && r.walk) };
W0._pk = { PS: PS, PL: PL, CPS: CPS, GEMS: GEMS, FIN: FIN, PLATE: PLATE, STAGES: STAGES, MOVERS: MOVERS, TIMS: TIMS, OU: OU, OV: OV, MOVEP: MOVEP, TIMED_MS: TIMED_MS,
  surf: surf, jump: jump, respawn: respawn, practice: practice, stageSheet: stageSheet, mine: mine, fmt: fmt, cpTop: cpTop, set: function (k, v) { if (k === 'TIMED_MS') TIMED_MS = v; if (k === 'FAST_MS') FAST_MS = v } };
