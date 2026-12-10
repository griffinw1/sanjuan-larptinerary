/* 97g-out-pong: an 8 ft beer pong table on the patio, west of the gazebo, long axis toward the pool. Real sizes: table
   2.44 × 0.61 × 0.76 m, 16 oz cup 12 cm tall, 9.5 cm rim. 43 cup slots (21 a side + the wash cup) on 5 InstancedMeshes.
   Two games, picked at the table (SJIn.panel):
   - Team 21 · 3 v 3: you + 2 teammates vs 3, 21 cups a side (6-5-4-3-2-1) + a water wash cup in the middle. One ball each
     per turn, in order. Re-racks must be CALLED when the target cups make 15 / 10 / 6 / 3 / 1, any time during
     the shooting team's turn, mid-round too (R / button; the AI calls its own, sometimes forgets). Balls back (all hit → shoot again), wash cup =
     water, redemption (the team that got cleared shoots once each, a hit gets that ball back; clear the rest → overtime, 3 cups). No island.
   - 2 v 2 · 10 cups and Solo 10 · 1 v 1: 4-3-2-1 a side, 2 balls a turn (one each in 2 v 2), ONE re-rack per side per game, called any time (R), gents at 2 cups is automatic (front-back line, centred),
     island once per player (I: call a lone cup; sink it = 2 cups), redemption = shoot until you miss.
   - Every mode: bounce = the made cup + the shooting side pulls one more (Shift / Bounce button throws one on purpose), but
     the defenders can swat a bounced ball (Space / Swat!; the AI swats by skill). Electricity: rim one cup, drop into
     another → both go; the defenders can swat a rimmed ball too, but the window is tiny (~a quarter second). Trash talk from the real people (decks rotate). Drunk: aim lags, power drifts, hiccups,
     overshoots, double vision + sway (no sway/ghost under reduced motion).
   People are the real 12 (SJGames.figure, name tags in their colours), with fixed per-person skill. Scoreboard + turn
   banner (SJGames.board). Throw: hold → power meter + landing ring; turn while holding = spin (the ball curves, and a
   spinning ball can drop off the rim); after your first throw a dotted arc previews the shot. The drunk meter (r3-sys)
   wobbles your aim; your team drinks the cups you lose. Only asks for frames while something moves. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var TB = { u: -1.8, v0: 10.4, v1: 12.84, w: 0.61, h: 0.76 }, VC = (TB.v0 + TB.v1) / 2;
var CUP = { h: 0.12, rt: 0.0475, rb: 0.03, row: 0.0823, gap: 0.095 }, RIM_Y = TB.h + CUP.h;
var ENDS = [{ id: 'A', u: TB.u, v: TB.v0 - 0.48, yaw: 0, at: 'B', sg: 1 }, { id: 'B', u: TB.u, v: TB.v1 + 0.48, yaw: 180, at: 'A', sg: -1 }];
var MODES = {   /* racks: a side may CALL a re-rack when its cups exactly make one of these (once per count) */
  team: { name: 'Team 21', tag: '3 v 3', rows: [6, 5, 4, 3, 2, 1], per: 3, size: 3, wash: true, island: false, elec: false, untilMiss: false, racks: { 15: [5, 4, 3, 2, 1], 10: [4, 3, 2, 1], 6: [3, 2, 1], 3: [2, 1], 1: [1] } },
  duo: { name: '2 v 2', tag: '10 cups', rows: [4, 3, 2, 1], per: 2, size: 2, wash: false, island: true, untilMiss: true, once: true, racks: null },
  king: { name: 'King of the table', tag: '1 v 1', rows: [3, 2, 1], per: 2, size: 1, wash: false, island: true, untilMiss: true, once: true, racks: null },   /* 6 cups; win and the next one steps up (better every time), lose and it's over */
  solo: { name: 'Solo 10', tag: '1 v 1', rows: [4, 3, 2, 1], per: 2, size: 1, wash: false, island: true, untilMiss: true, once: true, racks: null }
};
/* normal pong (2 v 2, Solo): ONE re-rack per side per game, called any time, into the tightest shape for what's left
   (rows alternate so they stagger); at 2 cups everyone gets gents: an automatic front-back line, centred, free */
var SHAPES = { 9: [4, 3, 2], 8: [3, 2, 3], 7: [2, 3, 2], 6: [3, 2, 1], 5: [3, 2], 4: [1, 2, 1], 3: [2, 1] };
var GENTS = [1, 1]; GENTS.line = 1;
MODES.duo.racks = MODES.solo.racks = MODES.king.racks = SHAPES;
var NS = 21, WASH = 42;   /* slots: A 0..20, B 21..41, wash 42 */
var cups = [], P = null, ball = null, ring = null, aim = null, hold = null, fly = null, sideOf = null, GM = null, arcV = null;
/* pong talks through its scoreboard only: no pop-ups over the table */
function hush() { }
var G = 9.8, BR = 0.02, Gm = function () { return window.SJGames };

for (var i0 = 0; i0 < 43; i0++) cups.push({ s: i0 < NS ? 'A' : i0 < 2 * NS ? 'B' : 'W', u: TB.u, v: VC, on: i0 === WASH, out: 0, fu: 0, fv: 0, tu: 0, tv: 0 });
function rackPos(s, rows, out) {   /* positions for a formation, back row at the table end, apex toward the middle */
  var sg = s === 'A' ? 1 : -1, vb = (s === 'A' ? TB.v0 : TB.v1) + sg * (0.05 + CUP.rt); out.length = 0;
  var step = rows.line ? CUP.gap : CUP.row; for (var k = 0; k < rows.length; k++) { var n = rows[k]; for (var i = 0; i < n; i++) out.push([TB.u + (i - (n - 1) / 2) * CUP.gap, vb + sg * k * step]) }
  return out;
}
var POS = [];
function rackSide(s, rows, slide) {
  var base = s === 'A' ? 0 : NS, live = [], now = performance.now(); rackPos(s, rows, POS);
  for (var i = 0; i < NS; i++) { var c = cups[base + i]; if (c.on) live.push(c); else if (!slide) c.out = 0 }
  if (!slide) { for (var j = 0; j < NS; j++) { var c2 = cups[base + j]; c2.on = j < POS.length; c2.out = 0; if (c2.on) { c2.u = POS[j][0]; c2.v = POS[j][1] } c2.sl = 0 } return }
  live.forEach(function (c, k) { var p = POS[k] || POS[POS.length - 1]; c.fu = c.u; c.fv = c.v; c.tu = p[0]; c.tv = p[1]; c.sl = now });
}
function fullRack(mode) { var M = MODES[mode]; rackSide('A', M.rows); rackSide('B', M.rows); cups[WASH].on = M.wash; cups[WASH].u = TB.u; cups[WASH].v = VC; cups[WASH].out = 0; paintCups() }
fullRackQuiet();
function fullRackQuiet() { var M = MODES.team; rackSide('A', M.rows); rackSide('B', M.rows); cups[WASH].on = true }

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-pong'; yard.add(g); P = { g: g, T: T, r: r };
  var top = O.mat(r, 'pongTop', '#F4F2EC', { r: 0.45 }), trim = O.mat(r, 'pongTrim', '#1F3550', { r: 0.5 }), leg = O.mat(r, 'pongLeg', '#B9BDC2', { r: 0.35, m: 0.6 });
  function bx(w, h, d, m, x, y, z) { var me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me }
  var L = TB.v1 - TB.v0, zc = -VC;
  bx(TB.w, 0.03, L, top, TB.u, TB.h - 0.015, zc);
  bx(TB.w + 0.012, 0.035, 0.012, trim, TB.u, TB.h - 0.02, -TB.v0); bx(TB.w + 0.012, 0.035, 0.012, trim, TB.u, TB.h - 0.02, -TB.v1);
  bx(0.012, 0.035, L, trim, TB.u - TB.w / 2, TB.h - 0.02, zc); bx(0.012, 0.035, L, trim, TB.u + TB.w / 2, TB.h - 0.02, zc);
  bx(0.008, 0.002, L - 0.04, trim, TB.u, TB.h + 0.001, zc).castShadow = false;
  bx(TB.w - 0.04, 0.002, 0.008, trim, TB.u, TB.h + 0.001, zc).castShadow = false;
  [[-1, 0.3], [1, 0.3], [-1, L - 0.3], [1, L - 0.3]].forEach(function (q) { bx(0.03, TB.h - 0.03, 0.03, leg, TB.u + q[0] * (TB.w / 2 - 0.06), (TB.h - 0.03) / 2, -(TB.v0 + q[1])) });
  bx(TB.w - 0.12, 0.025, 0.025, leg, TB.u, 0.12, -(TB.v0 + 0.3)); bx(TB.w - 0.12, 0.025, 0.025, leg, TB.u, 0.12, -(TB.v1 - 0.3));
  g.children.forEach(function (c) { c.userData.fp = 'oyard' });
  P.table = g.children.slice();
  var cg = new T.CylinderGeometry(CUP.rt, CUP.rb, CUP.h, 18, 1, true); cg.translate(0, CUP.h / 2, 0);
  var red = O.mat(r, 'cupRed', '#FFFFFF', { r: 0.42 }), white = O.mat(r, 'cupIn', '#F6F3EE', { r: 0.6, side: T.BackSide }), rimM = O.mat(r, 'cupRim', '#FBFAF7', { r: 0.5 });
  var rg = new T.TorusGeometry(CUP.rt, 0.0035, 5, 18); rg.rotateX(Math.PI / 2); rg.translate(0, CUP.h, 0);
  var lg = new T.CircleGeometry(CUP.rb + (CUP.rt - CUP.rb) * 0.62, 16); lg.rotateX(-Math.PI / 2); lg.translate(0, CUP.h * 0.62, 0);
  var liq = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15 });
  var bg = new T.CircleGeometry(CUP.rb, 12); bg.rotateX(-Math.PI / 2); bg.translate(0, 0.002, 0);
  var n = cups.length;
  P.im = [new T.InstancedMesh(cg, red, n), new T.InstancedMesh(cg, white, n), new T.InstancedMesh(rg, rimM, n), new T.InstancedMesh(lg, liq, n), new T.InstancedMesh(bg, white, n)];
  var beer = new T.Color('#D9A441'), water = new T.Color('#BFE3F2'), cRed = new T.Color('#C8202B'), cBlue = new T.Color('#2F7FD0');
  for (var i = 0; i < n; i++) { P.im[3].setColorAt(i, i === WASH ? water : beer); P.im[0].setColorAt(i, i === WASH ? cBlue : cRed) }
  P.im.forEach(function (m) { m.castShadow = m === P.im[0]; m.receiveShadow = true; g.add(m) });
  P.dm = new T.Object3D(); P.zero = new T.Matrix4().makeScale(0, 0, 0);
  paintCups();
  ball = new T.Mesh(new T.SphereGeometry(BR, 12, 8), O.mat(r, 'ball', '#FFFFFF', { r: 0.35 })); ball.visible = false; ball.castShadow = true; g.add(ball);
  ring = new T.Mesh(new T.RingGeometry(0.035, 0.05, 24), new T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 3; g.add(ring);
  var ag = new T.PlaneGeometry(0.006, 1); ag.rotateX(-Math.PI / 2); ag.translate(0, 0, -0.5);
  P.mark = new T.Mesh(new T.RingGeometry(0.056, 0.082, 28), new T.MeshBasicMaterial({ color: '#F2C14E', transparent: true, opacity: 0.95, depthWrite: false })); P.mark.rotation.x = -Math.PI / 2; P.mark.visible = false; P.mark.renderOrder = 3; g.add(P.mark);
  /* double vision: a faint copy of the red cups that shares their instance buffers (no copies, no per-frame work) */
  P.ghost = new T.InstancedMesh(cg, new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.2, depthWrite: false }), n); P.ghost.instanceMatrix = P.im[0].instanceMatrix; P.ghost.instanceColor = P.im[0].instanceColor; P.ghost.frustumCulled = false; P.ghost.visible = false; P.ghost.renderOrder = 2; g.add(P.ghost);
  aim = new T.Mesh(ag, new T.MeshBasicMaterial({ color: '#E8705A', transparent: true, opacity: 0.45, depthWrite: false })); aim.visible = false; aim.renderOrder = 2; g.add(aim);
  O.solid(r, TB.u - TB.w / 2 - 0.03, TB.u + TB.w / 2 + 0.03, TB.v0 - 0.03, TB.v1 + 0.03);
  var S = Gm(); P.figs = [];
  if (S) { for (var f = 0; f < 5; f++) { var fg = S.figure(r); g.add(fg.g); P.figs.push(fg) } arcV = S.arc(r, g) }
  if (GM) placeFigs();
});

/* ---------- cups ---------- */
function paintCups() {
  if (!P || !P.im) return; var d = P.dm, now = performance.now(), more = false;
  for (var i = 0; i < cups.length; i++) {
    var c = cups[i], vis = c.on, k = 0;
    if (!c.on && c.out) { k = (now - c.out) / 260; if (k < 1) { vis = true; more = true } else c.out = 0 }
    if (c.on && c.sl) { var e = Math.min(1, (now - c.sl) / 480), q = O.ease(e); c.u = c.fu + (c.tu - c.fu) * q; c.v = c.fv + (c.tv - c.fv) * q; if (e >= 1) c.sl = 0; else more = true }
    if (vis) { var s = c.on ? 1 : 1 - k; d.position.set(c.u, TB.h + (c.on ? 0 : k * 0.07), -c.v); d.rotation.set(0, 0, 0); d.scale.set(s, s, s); d.updateMatrix() }
    for (var m = 0; m < P.im.length; m++) P.im[m].setMatrixAt(i, vis ? d.matrix : P.zero);
  }
  P.im.forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true });
  O.rec() && SJHouse3D.req(); return more;
}
function left(s) { var n = 0; for (var i = 0; i < cups.length; i++) if (cups[i].s === s && cups[i].on) n++; return n }
function rerack(quiet) { fly = null; endGame(true); fullRack('team'); if (!quiet) hush('Re-racked. 21 a side.') }
/* do the cups on side s already sit in this formation? */
function formed(s, rows) { var base = s === 'A' ? 0 : NS, n = 0; rackPos(s, rows, POS);
  for (var i = 0; i < NS; i++) { var c = cups[base + i]; if (!c.on) continue; n++; var ok = false; for (var j = 0; j < POS.length; j++) if (Math.hypot(POS[j][0] - c.u, POS[j][1] - c.v) < 0.01) { ok = true; break } if (!ok) return false }
  return n === POS.length }
/* the formation side s may call a re-rack into right now, or null */
function rackable(s) { if (!GM || GM.phase !== 'play') return null; var n = left(s), rows = GM.M.racks[n]; if (!rows || GM.racked[s][n] || (GM.M.once && GM.racked[s].once) || formed(s, rows)) return null; return rows }
function aiWants(n) { return !GM.M.once || n === 6 || n === 4 || n === 3 }   /* the AI saves its one normal-pong rack for a clean shape */
function gents() {   /* 2 cups left on a side: automatic front-back line, centred (doesn't use the one re-rack) */
  if (!GM || GM.phase === 'over') return; ['A', 'B'].forEach(function (s) {
    if (left(s) !== 2 || GM.racked[s].g || formed(s, GENTS)) return; GM.racked[s].g = 1; rackSide(s, GENTS, true); paintCups();
    hush('Gents: ' + (s === GM.mine ? 'your' : 'their') + ' last two, lined up front to back.', 2200); O.blip(700, 60, 'triangle', 0.05);
  });
}

/* ---------- where you are ---------- */
function atEnd(w) { for (var i = 0; i < 2; i++) { var e = ENDS[i]; if (O.dist(w, e.u, e.v) < 0.75 && O.facing(w, TB.u, VC) > 0.75) return e } return null }
function nearTable(w) { var cu = Math.max(TB.u - TB.w / 2, Math.min(TB.u + TB.w / 2, w.u)), cv = Math.max(TB.v0, Math.min(TB.v1, w.v)); return Math.hypot(w.u - cu, w.v - cv) }
function nearEnd(w) { return O.dist(w, ENDS[0].u, ENDS[0].v) < O.dist(w, ENDS[1].u, ENDS[1].v) ? ENDS[0] : ENDS[1] }

/* ---------- game state ---------- */
/* GM: { mode, M, end, mine:'A'|'B', theirs, us:[pl], them:[pl], team:'us'|'them', shot, hits, phase:'play'|'redemption'|'over',
         island:{us,them}, ot, n:{throws,mine}, rot, racked:{A:{},B:{}}, redeem } ; pl = { p, me, sk, fig, drank } */
var LINEUP = null;   /* proposed teams for the picker: { us:[p..], them:[p..], grudge } */
function lineup(reroll) {
  var S = Gm(); if (!S) return null; if (LINEUP && !reroll) return LINEUP;
  var me = S.me(), rest = S.people().filter(function (p) { return p.slug !== me.slug }), rec = S.record.get(), g = null;
  S.shuffle(rest);
  if (!reroll && rec._last && !rec._last.won && rec._last.opps && rec._last.opps.length) {   /* a grudge: whoever beat you wants the rematch */
    var gs = rec._last.opps[0]; var k = rest.findIndex(function (p) { return p.slug === gs }); if (k > 0) { var t = rest[k]; rest.splice(k, 1); rest.unshift(t) } if (k >= 0) g = rest[0];
  }
  LINEUP = { us: [me, rest[3], rest[4]], them: [rest[0], rest[1], rest[2]], grudge: g }; return LINEUP;   /* 2 v 2 uses us[0..1] vs them[0..1] */
}
function vsLine(p) { var x = (Gm().record.get()[p.slug]) || null; return x ? ' You vs ' + p.name + ': ' + x[0] + '–' + x[1] + '.' : '' }
function pickerLine() {
  var L = lineup(); if (!L) return '';
  if (picker.lad === 2) return 'How everyone plays in the game. They play each other too.';
  if (picker.lad) return ladLine();
  if (picker.rules) return 'Re-racks have to be called (R) at 15/10/6/3/1, any time in your turn (mid-round in Team 21). Everyone hits = balls back. Bounce = 2 cups, but it can be swatted (Space); Shift throws a bounce. Team 21: one ball each, wash cup = water, no electricity. 2 v 2 and Solo: rim one cup into another = electricity, both go; a rimmed ball can be swatted too, if you are fast. Redemption: hit and you get your ball back. One re-rack per game there, any time in your side\'s turn, any shape (R); gents at 2 cups is automatic (front to back, centred); island once per player (I); redemption until you miss.';
  var sk = function (p) { return p.name };   /* skill stays in the AI only: no labels on real friends */
  return ((L.grudge ? L.grudge.name + ' wants the rematch. ' : '') + 'Team 21: you, ' + L.us[1].name + ', ' + L.us[2].name + ' vs ' + L.them.map(sk).join(', ') + '. 2 v 2: you + ' + L.us[1].name + ' vs ' + L.them[0].name + ' + ' + L.them[1].name + '. Solo: you vs ' + sk(L.them[0]) + '.' + vsLine(L.them[0])).replace(/([^.])\.\.(?!\.)/g, '$1.');
}
var picker = { rules: 0, lad: 0 };
function above() { var S = Gm(); if (!S || !S.ladder) return null; var L = S.ladder(), i = L.findIndex(function (x) { return x.me }); return i > 0 ? L[i - 1] : null }
function ladLine() {   /* matches the table below: only people who've actually played are ranked */
  var S = Gm(); if (!S || !S.ladder) return ''; var up = above();
  var played = (LB || []).map(function (x) { var s = x.s || {}, p = s.p || {}; return { me: x.me, r: s.r || 0, g: p.g || 0, w: p.w || 0 } }).filter(function (y) { return y.g })
    .sort(function (a, b) { return b.r - a.r || b.w - a.w }), k = played.findIndex(function (y) { return y.me });
  var head = !LB ? '' : k < 0 ? 'Play a game to get on the board. ' : k === 0 ? 'You\'re #1 of ' + played.length + ' who\'ve played (' + played[0].r + '). ' : 'You\'re #' + (k + 1) + ' of ' + played.length + ' who\'ve played (' + played[k].r + '). ';
  return head + (up ? 'Next to beat: ' + up.name + '. Beating people above you counts more.' : '');
}
/* the leaderboard: everyone's real numbers (yours live, the rest synced from their own devices) */
var LB = null;
function lbLoad() { var S = Gm(); if (!S || !S.stats) return; S.stats.board(function (rows) { LB = rows; if (picker.lad && window.SJIn && SJIn.panel) SJIn.panel.paint() }) }
function lbHtml() {
  if (picker.lad === 2) return '<p class="lb-h">Beer pong</p>' + npcTab('pong') + '<p class="lb-h">Pool pong</p>' + npcTab('pool');
  if (!LB) return '<p class="lb-n">Loading…</p>';
  return '<p class="lb-h">Beer pong</p>' + lbGame('p', 'r') + lbPerf() + '<p class="lb-h">Pool pong</p>' + lbGame('q', 'rq') + lbMore();
}
function mast(x) { var n = x.s && x.s.x && x.s.x.mast; return n ? ' <b class="lb-m">' + (n > 1 ? 'Master ★' : 'Master') + '</b>' : '' }
function lbGame(k, rk) {   /* one game's table; table pong and pool pong never mix */
  var e = SJ.esc, R = LB.map(function (x) { var s = x.s || {}; return { x: x, r: s[rk] || 0, p: s[k] || {} } }).filter(function (y) { return y.p.g })
    .sort(function (a, b) { return b.r - a.r || (b.p.w || 0) - (a.p.w || 0) });
  if (!R.length) return '<p class="lb-n">No games yet.</p>';
  return '<table class="lb-t"><thead><tr><th>#</th><th>Player</th><th>Rating</th><th>W–L</th><th>Cups</th><th>Hit</th><th class="lb-x">Best run</th></tr></thead><tbody>' +
    R.map(function (y, i) { var p = y.p, x = y.x;
      return '<tr class="' + (x.me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td><i class="lb-d" style="background:' + e(x.color || '#888') + '"></i>' + e(x.me ? 'You' : x.name) + mast(x) + '</td><td>' + (y.r || '–') + '</td><td>' + (p.w || 0) + '–' + (p.g - (p.w || 0)) + '</td><td>' + (p.c || 0) + '</td><td>' + (p.t ? Math.round(100 * (p.h || 0) / p.t) + '%' : '–') + '</td><td class="lb-x">' + (p.b || 0) + '</td></tr>' }).join('') + '</tbody></table>';
}
function roofFmt(ms) { var c = Math.floor(ms / 10), m = Math.floor(c / 6000); c -= m * 6000; var s = (c / 100).toFixed(2); return m + ':' + (s.length < 5 ? '0' : '') + s }
function npcTab(game) {
  var e = SJ.esc, R = Gm().npc.rows(game);
  return '<table class="lb-t"><thead><tr><th>#</th><th>NPC</th><th>Elo</th><th>W–L</th><th>Hit</th></tr></thead><tbody>' + R.map(function (y, i) { var p = y.p;
    return '<tr><td>' + (i + 1) + '</td><td><i class="lb-d" style="background:' + e(y.color || '#888') + '"></i>' + e(y.name) + '</td><td>' + y.r + '</td><td>' + p.w + '–' + (p.g - p.w) + '</td><td>' + (p.t ? Math.round(100 * p.h / p.t) + '%' : '–') + '</td></tr>' }).join('') + '</tbody></table>';
}
function lbPerf() { return lbMore('perf') }
function lbMore(only) {   /* below pong: best rooftop runs, and who's been knocking people out */
  var e = SJ.esc, X = function (x, k) { return (x.s && x.s.x && x.s.x[k]) || 0 }, T = function (title, k, f, up) {
    var R = LB.filter(function (x) { return X(x, k) }).sort(function (a, b) { return up ? X(a, k) - X(b, k) : X(b, k) - X(a, k) }); if (!R.length) return '';
    return '<table class="lb-t lb-two"><thead><tr><th>#</th><th>' + title + '</th><th></th></tr></thead><tbody>' + R.map(function (x, i) { return '<tr class="' + (x.me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td><i class="lb-d" style="background:' + e(x.color || '#888') + '"></i>' + e(x.me ? 'You' : x.name) + mast(x) + '</td><td>' + f(X(x, k)) + '</td></tr>' }).join('') + '</tbody></table>' };
  if (only) return T('Perfect game', 'perf', function (n) { return n + (n === 1 ? ' game' : ' games') }, 0);
  return T('Rooftop run', 'roof', roofFmt, 1) + T('King of the table', 'king', function (n) { return n + ' in a row' }, 0) + T('King of the pool', 'pking', function (n) { return n + ' in a row' }, 0) + T('Knockouts', 'ko', String, 0);
}
function challenge(e) {   /* Solo vs whoever is right above you on the ladder */
  var up = above(), S = Gm(); if (!up || !S) return false; var L = lineup(), p = S.people().filter(function (x) { return x.slug === up.slug })[0]; if (!p || !L) return false;
  var k = L.them.findIndex(function (x) { return x.slug === p.slug }); if (k > 0) { L.them[k] = L.them[0]; L.them[0] = p } else if (k < 0) { var j = L.us.findIndex(function (x) { return x.slug === p.slug }); if (j > 0) L.us[j] = L.them[0]; L.them[0] = p }
  SJIn.panel.close(true); startGame('solo', e); return true;
}
function openPicker(e) {
  if (!window.SJIn || !SJIn.panel || !Gm()) { startGame('team', e); return }
  sideOf = e; picker.rules = 0; picker.lad = 0; lineup();
  SJIn.panel.open('pong', {
    title: function () { return GM && GM.phase !== 'over' ? 'Beer pong · game on' : 'Beer pong' },
    line: pickerLine,
    html: function () { return picker.lad ? lbHtml() : '' },
    chips: function () {
      var c = [{ k: 'team', label: 'Team 21 · 3 v 3', pri: 1 }, { k: 'duo', label: '2 v 2 · 10 cups', pri: 1 }, { k: 'solo', label: 'Solo 10 · 1 v 1', pri: 1 }, { k: 'king', label: 'King of the table', pri: 1 }, { k: 'faces', label: 'New faces' }, { k: 'pool', label: 'Pool pong →' }, { k: 'lad', label: picker.lad ? 'Lineup' : 'Leaderboard' }, { k: 'rules', label: picker.rules ? 'Lineup' : 'House rules', on: !!picker.rules }];
      if (picker.lad) c.unshift({ k: 'lb1', label: 'People', on: picker.lad === 1 }, { k: 'lb2', label: 'NPCs', on: picker.lad === 2 });
      var up = above(); if (picker.lad === 1 && up) c.splice(2, 0, { k: 'chal', label: 'Challenge ' + up.name + ' · 1 v 1', pri: 1 });
      if (GM && GM.phase !== 'over') c.unshift({ k: 'keep', label: 'Keep playing' }), c.push({ k: 'quit', label: 'Quit game' });
      return c;
    },
    pick: function (k) {
      if (k === 'faces') { lineup(true); SJIn.panel.paint(); return }
      if (k === 'rules') { picker.rules = !picker.rules; picker.lad = 0; SJIn.panel.paint(); return }
      if (k === 'lad') { picker.lad = picker.lad ? 0 : 1; picker.rules = 0; if (picker.lad) lbLoad(); SJIn.panel.paint(); return }
      if (k === 'lb1' || k === 'lb2') { picker.lad = +k[2]; SJIn.panel.paint(); return }
      if (k === 'pool') { if (window.SJPoolPong && SJPoolPong.go) { SJIn.panel.close(true); SJPoolPong.go() } return }   /* go() ends a table game itself and glides you into the water */
      if (k === 'chal') { if (!challenge(e)) SJIn.panel.paint(); return }
      if (k === 'keep') { SJIn.panel.close(true); return }
      if (k === 'quit') { SJIn.panel.close(true); endGame(true); fullRack('team'); hush('Game called off.'); return }
      SJIn.panel.close(true); startGame(k, e);
    },
    near: function (r, w) { return nearTable(w) < 2.4 }
  });
}
var KING = { n: 0 }, kingT = 0;
function mkPl(p, me) { return { p: p, me: !!me, sk: Gm() ? Gm().skill(p.slug) : { p: 0.33 }, fig: null, drank: 0, isl: 0, heat: 0 } }
function startGame(mode, e, next) {
  clearTimeout(kingT); if (mode === 'king' && !next) KING.n = 0;
  if (mode === 'king') { var KS = Gm(), KM = KS.me(), KL = KS.people().filter(function (x) { return x.slug !== KM.slug }).sort(function (a, b) { return KS.skill(a.slug).p - KS.skill(b.slug).p }); LINEUP = { us: [KM], them: [KL[Math.min(KING.n, KL.length - 1)]] } }
  if (window.SJPoolPong && SJPoolPong.on()) SJPoolPong.out();
  if (window.SJDom) SJDom.end();
  var L = lineup(), M = MODES[mode]; if (!L) L = { us: [{ name: 'You', slug: 'you', color: '#E8705A' }], them: [{ name: 'Someone', slug: 'x', color: '#7A8A99' }] };
  e = e || sideOf || ENDS[0]; sideOf = e; fly = null; clearTimeout(aiT);
  if (!M) { mode = 'team'; M = MODES.team }
  hold = null; meterShow(false); PULL(null);
  GM = { mode: mode, M: M, end: e, mine: e.id, theirs: e.at, us: [], them: [], team: 'us', shot: 0, hits: 0, phase: 'play', rr: null, isl: -1, bnc: 0, ot: 0, n: { throws: 0, mine: 0 }, rot: 0, racked: { A: {}, B: {} } };
  for (var k = 0; k < M.size; k++) { if (L.us[k]) GM.us.push(mkPl(L.us[k], k === 0)); if (L.them[k]) GM.them.push(mkPl(L.them[k])) }
  LINEUP = null; fullRack(mode); placeFigs(); startTurn('us', true);
  var opp = GM.them.map(function (x) { return x.p.name });
  hush(mode === 'team' ? 'Team 21. You, ' + GM.us[1].p.name + ' and ' + GM.us[2].p.name + ' vs ' + opp.join(', ') + '. You shoot first.' : mode === 'duo' ? '2 v 2. You and ' + GM.us[1].p.name + ' vs ' + opp.join(' and ') + '. One ball each. You first.' : mode === 'king' ? (KING.n ? 'Next up: ' + opp[0] + '.' : 'King of the table. Win and you stay on. First up: ' + opp[0] + '.') + ' Six cups.' : 'Solo 10. You vs ' + opp[0] + '. Two balls a turn. You first.', 3400);
  talk('start', 'them');
}
function endGame(silent) { clearTimeout(kingT); clearTimeout(aiT); clearTimeout(pullT); GM = null; PULL(null); acts(); if (P && P.figs) P.figs.forEach(function (f) { f.g.visible = false }); var S = Gm(); S && S.board(null); stageCls(false); if (!silent) paintBoard() }
function placeFigs() {
  if (!P || !P.figs || !P.figs.length || !GM) return;
  var e = GM.end, o = e === ENDS[0] ? ENDS[1] : ENDS[0], used = 0;
  function put(pl, u, v, facePlusV) { var f = P.figs[used++]; if (!f) return; pl.fig = f.set(pl.p); f.g.position.set(u, 0.08, -v); f.base = 0.08; f.g.rotation.set(0, facePlusV ? Math.PI : 0, 0); f.g.visible = true; f.u = u; f.v = v }
  var nearV = e.id === 'A' ? e.v + 0.22 : e.v - 0.22, farV = o.v + (o.id === 'B' ? 0.35 : -0.35);
  GM.us.forEach(function (pl, i) { if (pl.me) return; put(pl, TB.u + (i === 1 ? -0.85 : 0.85), nearV, e.id === 'A') });
  if (GM.them.length === 1) put(GM.them[0], TB.u + 0.12, farV - (o.id === 'B' ? 0.15 : -0.15), o.id === 'A');
  else if (GM.them.length === 2) GM.them.forEach(function (pl, i) { put(pl, TB.u + (i - 0.5) * 0.9, farV, o.id === 'A') });
  else GM.them.forEach(function (pl, i) { put(pl, TB.u + (i - 1) * 0.78, farV + (i === 1 ? 0 : (o.id === 'B' ? -0.25 : 0.25)), o.id === 'A') });
  for (var k = used; k < P.figs.length; k++) P.figs[k].g.visible = false;
  SJHouse3D.req();
}
function shooter() { if (!GM) return null; var T = GM[GM.team]; return T[GM.M.size === 1 ? 0 : GM.shot % T.length] }
function perTurn() { return GM.phase === 'redemption' ? (GM.M.untilMiss ? 99 : GM[GM.team].length) : GM.M.per }
function targetSide(team) { return team === 'us' ? GM.theirs : GM.mine }
function startTurn(team, first) {
  GM.team = team; GM.shot = 0; GM.hits = 0; GM.rr = null; GM.isl = -1; GM.aiDelay = 0; GM.aiSkip = -1;
  var s = targetSide(team), rows = rackable(s);
  if (rows) {
    if (team === 'us') { GM.rr = { s: s, rows: rows }; hush('Re-rack is on: ' + rows.join('-') + '. Call it (R) or shoot as is.', 2600) }
    else if (!aiWants(left(s))) { }
    else if (Math.random() < 0.8) { doRack(s, rows); talk('rerack', 'them'); GM.aiDelay = 700 }
    else { talk('forgot', 'them'); GM.aiSkip = left(s) }
  }
  paintBoard(); acts(); nextShot(first);
}
function doRack(s, rows) {
  GM.racked[s][left(s)] = 1; if (GM.M.once) GM.racked[s].once = 1; rackSide(s, rows, true); paintCups();
  hush((s === GM.mine ? 'They call a re-rack on yours: ' : 'Re-rack called: ') + rows.join('-') + '.', 2200); O.blip(700, 60, 'triangle', 0.05);
}
function callRack() {   /* you (R / button): any time during your team's turn while no ball is in the air (mid-round in Team 21) */
  if (!GM || GM.team !== 'us' || fly || hold || GM.pull) return false;   /* any time it's your side's turn and no ball is up: before your shot, between balls, or while a teammate lines up */
  var s0 = targetSide('us'), rows0 = rackable(s0); GM.rr = null;
  if (!rows0) { flash(GM.M.once && GM.racked[s0].once ? 'Re-rack already used' : left(s0) + ' cups can\'t re-rack.', 1800); acts(); return false }
  doRack(s0, rows0); ST({ rr: 1 }); flash('Re-rack'); talk('rerackMe', 'us'); acts(); paintBoard(); return true;
}
var aiT = 0;
function nextShot(first) {
  clearTimeout(aiT); if (!GM || GM.phase === 'over') return; var sh = shooter(); paintBoard();
  if (sh.me) return;   /* your shot: the pill says Hold to throw */
  var dl = GM.aiDelay || 0; GM.aiDelay = 0;
  aiT = setTimeout(function () {
    var w = O.W(); if (!GM || fly || hold || GM.pull) { if (GM && !fly && !GM.pull) nextShot(); return }
    if (!w || atEnd(w) !== GM.end) { aiT = setTimeout(function () { nextShot() }, 700); return }   /* paused while you're away from your end */
    aiThrow(sh);
  }, (O.REDUCE ? 500 : first ? 900 : GM.team === 'us' ? 380 : 600) + dl);
}
function paintBoard() {
  var S = Gm(); if (!S) return;
  if (!GM) { S.board(null); return }
  var sh = shooter(), name = sh ? (sh.me ? 'Your shot' : sh.p.name + '\'s shot') + (sh.heat >= 3 ? ' · on fire' : '') : '';
  if (GM.pull) name = 'Pick one more';
  var note = GM.phase === 'over' ? GM.result : GM.pull ? 'Pick a cup to pull: ←/→ then E, or tap one' : GM.phase === 'redemption' ? 'Redemption: ' + (GM.M.untilMiss ? 'shoot until you miss' : 'one each, clear them all') : (GM.ot ? 'Overtime' + (GM.ot > 1 ? ' ' + GM.ot : '') + ' · ' : '') + (GM.bb ? 'Balls back · ' : '') + 'Ball ' + Math.min(GM.shot + 1, GM.M.per) + ' of ' + GM.M.per;
  var now = performance.now(), tk = GM.talk && now < GM.talk.until ? GM.talk : null, fl = GM.flash && now < GM.flash.until ? GM.flash.text : '';
  S.board({ mode: GM.M.name + ' · ' + GM.M.tag, side: GM.phase === 'over' ? '' : GM.team === 'us' ? 'a' : 'b',
    a: { n: left(GM.mine), dots: GM.us.map(function (x) { return x.p.color }) }, b: { n: left(GM.theirs), dots: GM.them.map(function (x) { return x.p.color }) },
    turn: GM.phase === 'over' ? { text: GM.won ? 'You win' : 'You lose' } : { text: name, color: sh && !GM.pull && sh.p.color }, note: note, talk: tk, flash: fl });
  stageCls(true); acts();
}
function stageCls(on) { var st = document.querySelector('#sjHouse3d .h3-stage'); if (st && st.classList.contains('gm-on') !== on) st.classList.toggle('gm-on', on) }

/* a shot resolved: res = { hit: bool, wash: bool, cups: n removed } */
function ST(o) { var S = Gm(); try { S && S.stats && S.stats.add('pong', o) } catch (e) { } }
function NP(pl, o) { try { Gm().npc.add('pong', pl.p.slug, o) } catch (e) { } }
function after(res) {
  if (!GM || GM.phase === 'over') return;
  var sh = shooter(); GM.n.throws++; if (sh && sh.me) { GM.n.mine++; if (!res.hit && !res.wash) GM.n.miss = 1; ST({ t: 1, h: res.hit ? 1 : 0, c: res.hit ? res.cups || 1 : 0 }) }
  else if (sh && !res.wash) NP(sh, { t: 1, h: res.hit ? 1 : 0 });
  if (res.hit) GM.hits++;
  /* heat: makes in a row, across turns. 2 = heating up, 3 = on fire; on fire in the 10-cup games = keep shooting until you miss */
  var hot = false;
  if (sh && !res.wash) {
    if (res.hit) { sh.heat++; hot = sh.heat >= 3 && GM.mode !== 'team' && GM.phase === 'play'; if (sh.heat === 2) flash(sh.me ? 'Heating up' : sh.p.name + ' is heating up'); else if (sh.heat === 3) { flash(sh.me ? 'On fire' : sh.p.name + ' is on fire'); if (GM.mode !== 'team') hush(sh.me ? 'On fire. Shoot until you miss.' : sh.p.name + ' is on fire. Shoots until they miss.', 2600) } }
    else { if (sh.heat >= 3) hush(sh.me ? 'Cooled off.' : sh.p.name + ' cooled off.', 1500); sh.heat = 0 }
    if (hot) { GM.shot--; GM.hits-- }
  }
  if (res.hit) crowd(GM.team === 'us' ? 0.05 : 0.025, 420);
  gents();
  var tgt = targetSide(GM.team);
  if (!left(tgt)) { cleared(); return }
  GM.shot++;
  if (GM.phase === 'redemption') {
    var miss = !res.hit;
    if (res.hit) { GM.shot--; var rs = shooter(); hush((rs && rs.me ? 'You hit' : (rs ? rs.p.name : 'They') + ' hits') + '. Ball back.', 1600) }   /* redemption: hit = your ball back, same shooter again */
    if (GM.M.untilMiss ? miss : GM.shot >= GM[GM.team].length) { finish(GM.team === 'us' ? false : true); return }
    nextShot(); return;
  }
  if (GM.shot >= perTurn()) {
    if (GM.hits >= perTurn()) { hush('Balls back. ' + (GM.team === 'us' ? 'Your team' : 'They') + ' go again.', 2400); flash('Balls back'); talk('ballsback', GM.team); cheer(GM.team); startTurn(GM.team); GM.bb = 1; paintBoard(); return }
    GM.bb = 0; startTurn(GM.team === 'us' ? 'them' : 'us'); return;
  }
  midRack();
  nextShot();
}
/* a re-rack can be called mid-round, between any two balls of the shooting team's turn (Team 21: each triangle; normal: the one per game) */
function midRack() {
  var s = targetSide(GM.team), rows = rackable(s); if (!rows) { GM.rr = null; return }
  if (GM.team === 'us') { var fresh = !GM.rr; GM.rr = { s: s, rows: rows }; if (fresh) hush('Re-rack is on: ' + rows.join('-') + '. Call it (R) or keep shooting.', 2400) }
  else if (GM.aiSkip !== left(s) && aiWants(left(s))) { if (Math.random() < 0.8) { doRack(s, rows); talk('rerack', 'them'); GM.aiDelay = 700 } else GM.aiSkip = left(s) }
}
function cleared() {   /* the shooting team just hit the last cup */
  if (GM.phase === 'redemption') {   /* redemption cleared the rest: overtime, 3 cups each */
    GM.ot++; GM.phase = 'play'; var M = { rows: [2, 1] };
    rackSide('A', M.rows); rackSide('B', M.rows); paintCups(); GM.racked = { A: { 3: 1 }, B: { 3: 1 } };
    hush((GM.team === 'us' ? 'You made it. ' : 'They made it. ') + 'Overtime: 3 cups each.', 3000); flash('Overtime'); cheer(GM.team);
    startTurn(GM.team === 'us' ? 'them' : 'us'); return;
  }
  var winners = GM.team; GM.phase = 'redemption'; GM.redeemFor = winners;
  hush(winners === 'us' ? 'Last cup. They get redemption.' : 'Your last cup. Redemption: ' + (GM.M.untilMiss ? 'shoot until you miss.' : 'one shot each. Clear them all.'), 3000);
  flash('Redemption'); talk('rebuttal', winners === 'us' ? 'them' : 'us'); GM.bb = 0;
  startTurn(winners === 'us' ? 'them' : 'us');
}
function finish(won) {
  GM.phase = 'over'; GM.won = won; clearTimeout(aiT); var S = Gm();
  var mineLeft = left(GM.mine), theirsLeft = left(GM.theirs), opp = GM.them.map(function (x) { return x.p.slug });
  if (won) {
    GM.result = GM.n.mine + ' throws from you · ' + mineLeft + ' of yours still standing';
    hush('You win. ' + (GM.them.length > 1 ? 'They finish what\'s left.' : GM.them[0].p.name + ' finishes what\'s left.') + ' Tap the table for another.', 4200); talk('lose', 'them');
    cheer('us'); S && S.confetti(P.r, P.g, TB.u, TB.h + 0.3, -(GM.end.id === 'A' ? TB.v0 + 0.3 : TB.v1 - 0.3), GM.us.map(function (x) { return x.p.color }).concat(['#FFFFFF', '#F6D46B']));
    S && S.quest('pong', 1);
    if (GM.mode === 'solo' && !GM.n.miss && GM.n.mine) { GM.result = 'Perfect game · ' + GM.n.mine + ' for ' + GM.n.mine; flash('Perfect game'); try { S.stats.x('perf', 1) } catch (e) { } S && S.quest('pong_perfect', 1) }
  } else {
    GM.result = theirsLeft + ' of theirs left · finish your cup';
    hush('You lose. ' + theirsLeft + ' of theirs still standing. Finish your cup. Tap the table for a rematch.', 4200); cheer('them'); talk('win', 'them');
    S && S.drink(0.6, 'pong loss');
  }
  S && S.record.add(opp, won); S && S.give && won && S.give('pongball', 1);
  if (S && S.ladAdd) { var lr = S.ladAdd(GM.us.map(function (x) { return x.p.slug }), opp, won); GM.ladder = lr;
    if (lr.to && lr.to !== lr.from) setTimeout(function () { hush('Ladder: #' + lr.from + ' → #' + lr.to + (lr.to === 1 ? '. Top of the house.' : '.'), 3200) }, 4400);
    else if (lr.to) GM.result += ' · ladder #' + lr.to + ' (' + (lr.d >= 0 ? '+' : '') + lr.d + ')' }
  ST({ won: !!won }); GM.us.concat(GM.them).forEach(function (x) { if (!x.me) NP(x, { g: 1, w: (GM.us.indexOf(x) >= 0) === !!won ? 1 : 0 }) });
  if (GM.mode === 'king') {
    if (won) { KING.n++; try { S.stats.x('king', KING.n) } catch (e) { }
      GM.result = KING.n + ' in a row'; if (KING.n < 11) { hush('You beat ' + GM.them[0].p.name + '. ' + KING.n + ' in a row. Next one\'s stepping up.', 3000); kingT = setTimeout(function kn() { var w = O.W(); if (!GM || GM.mode !== 'king' || GM.phase !== 'over') return; if (!w || atEnd(w) !== GM.end || (window.SJIn && SJIn.panel && SJIn.panel.id)) { kingT = setTimeout(kn, 800); return } startGame('king', GM.end, true) }, 4200) } else { hush('You beat everyone. All eleven.', 4200); GM.result = 'Beat the whole house' } }
    try { window.SJMaster && SJMaster.hit('m_king', KING.n, 1) } catch (e) { }
    if (!won) { GM.result = KING.n ? 'You beat ' + KING.n + ' before that' : 'First one got you'; hush(GM.them[0].p.name + ' takes the table. ' + (KING.n ? 'You beat ' + KING.n + '.' : ''), 3600) }
  }
  try { document.dispatchEvent(new CustomEvent('sj:game', { detail: { game: GM.mode === 'team' ? 'pong21' : GM.mode === 'duo' ? 'pong2v2' : 'pong10', ev: won ? 'win' : 'loss' } })) } catch (e) { }
  GM.rr = null; GM.isl = -1; PULL(null); acts(); paintBoard(); SJHouse3D.req();
}
/* ---------- trash talk: short dry lines from the real people, in their colour, top of the board; decks rotate ---------- */
var LINES = {
  start: ['Shoot whenever.', 'Let\'s go.', 'Loser buys ice.', 'You\'re up.'],
  miss: ['Not even close.', 'Nothing.', 'Air ball.', 'Bro.', 'Where was that going.', 'You\'re so bad at this.', 'Close.', 'Yikes.'],
  mateMiss: ['Next one.', 'You\'re fine.', 'Come on.', 'All good.'],
  myHit: ['Fine.', 'Lucky.', 'Yeah, yeah.', 'Okay.', 'Ugh, fine.', 'Calm down.'],
  mateHit: ['There it is.', 'Again.', 'Let\'s go.', 'Finally.', 'Nice.'],
  theyHit: ['Drink.', 'Drink up.', 'Keep up.', 'That\'s a cup.', 'Let\'s go.', 'Drink, bro.'],
  rerack: ['Re-rack.', 'Tighten it up. Re-rack.', 'Re-rack, please.', 'Calling it. Re-rack.'],
  rerackMe: ['Good call.', 'Yeah.', 'Now hit something.'],
  forgot: ['Wait, we never called the re-rack.', 'Nobody called it. Shooting as is.', 'Forgot to re-rack. Whatever.'],
  island: ['Island. Called it.', 'Calling island.', 'That one. Island.'],
  islandMe: ['Sure, go for it.', 'Island, okay.', 'Make it then.'],
  swat: ['Nope.', 'Swatted.', 'Get that out of here.', 'Nah.', 'Off the table.'],
  swatted: ['Dude.', 'Bro.', 'Come on.'],
  elec: ['Electricity. Two cups.', 'Rim and in. That\'s two.', 'Electric. Pull both.'],
  bounce: ['Bounce. Two.', 'Off the table. Counts double.', 'Bounce. Pick one.'],
  ballsback: ['Balls back.', 'All of them. Again.', 'Balls back. Line up.'],
  lastcup: ['Last cup.', 'One left.', 'Don\'t choke.'],
  rebuttal: ['Rebuttal. Make them all.', 'Not over yet.', 'Redemption.'],
  win: ['GG. Drink up.', 'That\'s game.', 'Run it back?'],
  lose: ['Run it back.', 'GG.', 'Again. Right now.']
};
var DECK = {};
function line(k) { var L = LINES[k]; if (!L) return ''; var d = DECK[k]; if (!d || !d.length) { d = DECK[k] = L.map(function (_, i) { return i }); var S = Gm(); S && S.shuffle(d); if (DECK[k + '_last'] === d[d.length - 1] && d.length > 1) d.unshift(d.pop()) } var i = d.pop(); DECK[k + '_last'] = i; return L[i] }
/* team: 'us' = one of your teammates (never you), 'them' = an opponent; pl = a specific speaker */
function talk(k, team, pl) {
  return;   /* people don't narrate the game */
  if (!GM) return; var L = team === 'us' ? GM.us.filter(function (x) { return !x.me }) : GM.them; if (!pl) { if (!L.length) return; pl = L[Math.floor(Math.random() * L.length)] }
  if (!pl || pl.me) return; var t = line(k); if (!t) return;
  GM.talk = { name: pl.p.name, color: pl.p.color, text: t, until: performance.now() + 3200 }; paintBoard();
}
function flash(t) { if (!GM) return; GM.flash = { text: t, until: performance.now() + 2200 }; paintBoard() }
function cheer(team) { if (!GM) return; GM[team].forEach(function (pl) { pl.fig && pl.fig.cheer() }); SJHouse3D.req() }

/* ---------- act pill ---------- */
O.act(function (r, w) {
  if (!P || !O.outside(w) || O.gliding()) return null;
  var d = nearTable(w); if (d > 1.6) return null;
  var e = atEnd(w);
  if (e) {
    sideOf = e;
    if (!GM || GM.phase === 'over' || GM.end !== e) return { id: 'pongpick', label: GM && GM.phase === 'over' ? 'Play again' : 'Pick a game', d: d, run: function () { openPicker(e) } };
    if (GM.pull) return { id: 'pongpull', label: 'Pull this cup', d: d, run: function () { pullPick(GM.pull.sel) } };
    var sh = shooter();
    if (!sh || !sh.me || fly) return { id: 'pongwait', label: fly ? 'Ball\'s in the air' : sh.p.name + '\'s shot', d: d, run: function () { hush('Not your shot. ' + sh.p.name + ' is up.', 1600) } };
    return { id: 'pong', label: hold ? 'Let go' : bounceOn(w) ? 'Hold to bounce it' : 'Hold to throw', d: d, down: down, up: up };
  }
  if (d > 1.1 || O.facing(w, TB.u, Math.max(TB.v0, Math.min(TB.v1, w.v))) < 0.5) return null;
  return { id: 'pongstep', label: GM && GM.phase !== 'over' ? 'Back to your end' : 'Step up to the table', d: d + 0.05, run: stepUp };
});
function stepUp() {
  var w = O.W(); if (!w) return;
  var e = GM && GM.phase !== 'over' ? GM.end : nearEnd(w);
  O.goTo(e.u, e.v, e.yaw, -13, function () { if (!GM || GM.phase === 'over') openPicker(e); else nextShot() });
}

/* ---------- your throw ---------- */
var DMIN = 1.55, DMAX = 3.45, PERIOD = 2800, SPINM = 0.16;
var L0 = { u: 0, v: 0, y: 0 }, LP = { u: 0, v: 0 }, YH = new Float32Array(16), YT = new Float32Array(16);
/* drunk (SJDrunk via SJGames.tipsy 0..1): the aim lags behind your turning, the power bar drifts, a rare hiccup or overshoot */
var LY = 0, AW = { u: 0, v: 0, y: 0, yaw: 0 };
function lvl() { var S = Gm(); return S ? S.tipsy() : 0 }
function aimW(w) { AW.u = w.u; AW.v = w.v; AW.y = w.y; AW.yaw = hold ? LY : w.yaw; return AW }
function bounceOn(w) { return !!(GM && (GM.bnc || (w && w.keys && w.keys.shift))) }
function launch(w, out) { var y = w.yaw * Math.PI / 180; out.u = w.u + Math.sin(y) * 0.3; out.v = w.v + Math.cos(y) * 0.3; out.y = w.y + 1.6 - 0.32; return out }
function hard() { return !!(window.SJMaster && SJMaster.on()) }   /* Master mode: faster meter, no arc preview */
function power(now) { var T9 = hard() ? PERIOD * 0.7 : PERIOD, t = ((now - hold.t0) % T9) / T9, p = t < 0.5 ? t * 2 : 2 - t * 2, k = lvl(); if (k > 0.05) p += Math.sin(now / 520) * 0.07 * k; return Math.max(0, Math.min(1, p)) }
/* landing point: power along your aim, + spin sideways, + the drunk wobble (what the ring shows is what you get) */
function land(w, p, spin, now, out) {
  var y = w.yaw * Math.PI / 180, D = DMIN + (DMAX - DMIN) * p, S = Gm(); launch(w, L0);
  var side = spin * SPINM + (S ? Math.tan(S.wobble(now / 1000, 0)) * D : 0), along = S ? S.wobble(now / 1000, 1) * D * 0.6 : 0;
  out.u = L0.u + Math.sin(y) * (D + along) + Math.cos(y) * side; out.v = L0.v + Math.cos(y) * (D + along) - Math.sin(y) * side; return out;
}
function down() {
  if (fly || !sideOf || !GM) return; var w = O.W(); if (!w) return;
  if (GM.pull || GM.phase === 'over') return; var sh0 = shooter(); if (!sh0 || !sh0.me) return;
  hold = { t0: performance.now(), p: 0, spin: 0, k: 0 }; LY = w.yaw; for (var i = 0; i < 16; i++) { YH[i] = w.yaw; YT[i] = hold.t0 }
  meterShow(true); SJHouse3D.req();
}
function up(cancelled) {
  if (!hold) return; var w0 = O.W(), w = w0 && aimW(w0), p = hold.p, sp = hold.spin, hT0 = hold.t0; hold = null; meterShow(false); if (ring) ring.visible = false; arcV && arcV.show(false);
  if (!w || fly || cancelled) return;
  if (O.quick(hT0)) return;
  var sh = shooter(); if (!GM || !sh || !sh.me || GM.pull || GM.phase === 'over') return;
  throwIt(w, p, sp, bounceOn(w0));
}
function spinNow(w, now) {   /* how fast you've been turning over the last ~220 ms → -1..1 */
  var k = hold.k = (hold.k + 1) % 16; YH[k] = w.yaw; YT[k] = now;
  var j = k; for (var n = 0; n < 15; n++) { var jj = (j + 15) % 16; if (now - YT[jj] > 220) break; j = jj }
  var dy = YH[k] - YH[j], raw = Math.max(-1, Math.min(1, -dy / 9));
  hold.spin += (raw - hold.spin) * 0.25; if (Math.abs(hold.spin) < 0.04) hold.spin = 0;
  return hold.spin;
}
function throwIt(w, p, spin, bnc) {
  var now = performance.now(); launch(w, L0); land(w, p, spin || 0, now, LP);
  var y = w.yaw * Math.PI / 180, k = lvl(), fx = '';
  if (GM && k > 0.25 && Math.random() < 0.1 * k) { var j = (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.08); LP.u += Math.cos(y) * j; LP.v -= Math.sin(y) * j; fx = 'Hiccup mid-throw.' }
  else if (GM && k > 0.2 && Math.random() < 0.14 * k) { var o = 0.12 + Math.random() * 0.16; LP.u += Math.sin(y) * o; LP.v += Math.cos(y) * o; fx = 'Overshot it.' }
  if (fx) hush(fx, 1400);
  var isl = -1; if (GM && GM.isl >= 0) { isl = GM.isl; var me = GM.us[0]; me.isl = 1; GM.isl = -1 }
  if (GM) { GM.rr = null; GM.bnc = 0; acts() }
  mkFly(L0.u, L0.y, L0.v, LP.u, LP.v, GM ? GM.theirs : (sideOf ? sideOf.at : 'B'), spin || 0, Math.cos(y), -Math.sin(y), null, { bounce: !!bnc, isl: isl });
  O.noise(90, 2400, 0.05, 0.6); SJ.buzz && SJ.buzz(4);
}
/* a flight: parabola to the landing point, + a sideways curve that grows with t² (so a spun ball bends in late).
   A bounce shot (o.bounce) is two legs: down onto the table ~60% of the way, then up and into the landing point. */
function mkFly(x0, y0, z0, lu, lv, target, spin, cx, cz, who, o) {
  o = o || {}; if (GM) GM.rr = null;
  var D = Math.hypot(lu - x0, lv - z0), tf = 0.42 + 0.13 * D, cu = spin * SPINM;
  var su = lu - cx * cu, sv = lv - cz * cu;   /* straight-line end (the curve adds the rest) */
  fly = { t0: clk(), tf: tf, x0: x0, z0: z0, y0: y0, vx: (su - x0) / tf, vz: (sv - z0) / tf, vy: (RIM_Y - y0 + 0.5 * G * tf * tf) / tf,
    x: x0, y: y0, z: z0, ph: 'arc', bounced: 0, sunk: -1, end: 0, target: target, said: 0, lp: { u: lu, v: lv }, spin: spin, cx: cx * cu, cz: cz * cu, who: who, rimmed: -1, isl: o.isl == null ? -1 : o.isl, bshot: !!o.bounce };
  if (o.bounce) {   /* leg 1 to the bounce spot (no spin on a bounce shot) */
    var bu = x0 + (lu - x0) * 0.6, bv = z0 + (lv - z0) * 0.6, t1 = 0.3 + 0.1 * D * 0.6, yb = TB.h + BR;
    fly.leg = 1; fly.tf = t1; fly.vx = (bu - x0) / t1; fly.vz = (bv - z0) / t1; fly.vy = (yb - y0 + 0.5 * G * t1 * t1) / t1; fly.cx = fly.cz = 0; fly.bp = { u: bu, v: bv };
  }
  ball.visible = true;
  if (O.REDUCE) resolveInstant();
  SJHouse3D.req();
}
function cupAt(u, v, rad, side, skip) {
  var best = -1, bd = rad;
  for (var i = 0; i < cups.length; i++) { var c = cups[i]; if (!c.on || i === skip || (side && c.s !== side && c.s !== 'W')) continue; var d = Math.hypot(c.u - u, c.v - v); if (d < bd) { bd = d; best = i } }
  return { i: best, d: bd };
}
function onTable(u, v) { return Math.abs(u - TB.u) < TB.w / 2 && v > TB.v0 && v < TB.v1 }
function isolated(i) { var c = cups[i]; for (var k = 0; k < cups.length; k++) { var o = cups[k]; if (k !== i && o.on && o.s === c.s && Math.hypot(o.u - c.u, o.v - c.v) < CUP.gap * 1.3) return false } return true }
function islands(s) { var L = []; if (left(s) < 2) return L; for (var i = 0; i < cups.length; i++) if (cups[i].on && cups[i].s === s && isolated(i)) L.push(i); return L }
var SINK = ['Cup.', 'In.', 'That counts.', 'Sunk it.', 'Wet.'];
/* a cup goes in. how: 'bounce' (made cup + the shooting team pulls one more), 'island' (same), 'elec' (made cup + the rimmed one) */
function sink(i, bounce, f) {
  var c = cups[i], sh = shooter(), S = Gm(), byMe = !!(sh && sh.me), name = sh ? (sh.me ? 'You' : sh.p.name) : 'You';
  if (i === WASH) {
    O.blip(420, 120, 'sine', 0.1, 160);
    if (byMe) { S && S.water(1.5); hush('Wash cup. Drink water.', 2400) } else hush(name + ' hit the wash cup. Water for ' + (GM && GM.team === 'us' ? 'your side.' : 'their side.'), 2400);
    return { hit: false, wash: true };
  }
  var removed = 1, extra = '', pull = 0;
  var isl = !bounce && GM && GM.M.island && f && f.isl === i;
  var elec = GM && GM.M.elec !== false && f && f.rimmed >= 0 && f.rimmed !== i && f.rimmed !== WASH && cups[f.rimmed].on && cups[f.rimmed].s === c.s;
  c.on = false; c.out = performance.now();
  if (elec && byMe) ST({ e: 1 });
  if (elec) { cups[f.rimmed].on = false; cups[f.rimmed].out = c.out; removed = 2; extra = 'Electricity. '; flash('Electricity'); talk('elec', GM && GM.team === 'us' ? 'us' : 'them', GM && GM.team === 'them' ? sh : null) }
  else if ((bounce || isl) && GM && left(c.s) > 0) { if (byMe) ST(bounce ? { bn: 1 } : { i: 1 }); pull = 1; removed = 2; extra = bounce ? 'Bounce. ' : 'Island. '; flash(bounce ? 'Bounce · 2 cups' : 'Island · 2 cups'); if (GM.team === 'them') talk(bounce ? 'bounce' : 'island', 'them', sh) }
  splash(c.u, c.v, removed > 1 || left(c.s) === 0); paintCups(); O.blip(320, 140, 'sine', 0.14, 110); O.noise(120, 700, 0.06, 1.2);
  if (byMe) { var ht = Math.min(6, sh.heat); O.blip(523 * Math.pow(1.122, ht * 2), 110, 'triangle', 0.07); if (ht) setTimeout(function () { O.blip(659 * Math.pow(1.122, ht * 2), 140, 'triangle', 0.06) }, 90) }
  SJ.buzz && SJ.buzz([8, 30, 12]);
  if (sh && sh.fig) sh.fig.cheer();
  var n = left(c.s) - pull, two = removed === 2 ? 'Two cups. ' : '';
  if (GM && c.s === GM.mine) {   /* your side got hit: someone on your team drinks (rotates; you're in it) */
    var d = GM.us[GM.rot++ % GM.us.length]; d.drank += removed;
    if (d.me) { S && S.drink(0.4 * removed, 'pong cup'); hush(extra + two + name + ' hits. You drink' + (removed > 1 ? ' twice' : '') + '. ' + n + ' left.', 2600) }
    else { hush(extra + two + name + ' hits. ' + d.p.name + ' drinks. ' + n + ' left.', 2400); S && S.sip && S.sip(d.p.slug, 0.04 * removed) }
    if (!extra) talk('theyHit', 'them', sh && !sh.me ? sh : null);
  } else if (GM) {
    var dd = GM.them[GM.n.throws % GM.them.length]; dd.drank += removed; S && S.sip && S.sip(dd.p.slug, 0.04 * removed);
    hush(extra + two + (elec ? '' : byMe ? SINK[Math.floor(Math.random() * SINK.length)] + ' ' : name + ' hits. ') + dd.p.name + ' drinks. ' + n + ' left.', 2400);
    if (!extra) { if (byMe) talk(Math.random() < 0.5 ? 'myHit' : 'mateHit', Math.random() < 0.5 || GM.us.length < 2 ? 'them' : 'us', null); else talk('mateHit', 'us') }
    if (byMe) { S && S.quest('cups', removed); try { document.dispatchEvent(new CustomEvent('sj:game', { detail: { game: 'pong', ev: 'cup', n: removed } })) } catch (e) { } }
  } else hush(SINK[0] + ' ' + n + ' left.');
  if (GM && n === 1 && !pull && GM.phase === 'play') talk('lastcup', c.s === GM.mine ? 'us' : 'them');
  return { hit: true, cups: removed, pull: pull ? c.s : null, near: i };
}
/* pick one more (bounce / island): you choose on your side's shots, the AI picks for itself */
var pullT = 0;
function PULL(p) { if (GM) GM.pull = p; if (!p) clearTimeout(pullT); if (P && P.mark) P.mark.visible = false }
function startPull(res, then) {
  var s = res.pull, L = cups.map(function (c, i) { return c.on && c.s === s ? i : -1 }).filter(function (i) { return i >= 0 });
  if (!L.length) { then(); return }
  {   /* both sides: the second cup comes off on its own (the back-most, tidiest rack). Picking by hand read as 'bounce only took one' */
    var best = L[0]; L.forEach(function (i) { if (Math.abs(cups[i].v - VC) > Math.abs(cups[best].v - VC)) best = i }), us = GM.team === 'us';
    setTimeout(function () { if (!GM) return; cups[best].on = false; cups[best].out = performance.now(); paintCups(); hush((us ? 'Second cup pulled. ' : 'They pull one more. ') + left(s) + ' left.', 1800); acts(); paintBoard(); then() }, 650); return;
  }
  var nb = cupAt(cups[res.near].u, cups[res.near].v, 9, s); GM.pull = { s: s, sel: nb.i >= 0 ? nb.i : L[0], then: then };
  pullT = setTimeout(function () { if (GM && GM.pull) pullPick(GM.pull.sel) }, 15000);   /* never wait forever */
  paintBoard(); acts(); SJHouse3D.req();
}
function pullStep(dir) {   /* ←/→ cycles across the live cups, left to right */
  if (!GM || !GM.pull) return; var s = GM.pull.s, L = cups.map(function (c, i) { return c.on && c.s === s ? i : -1 }).filter(function (i) { return i >= 0 });
  var sg = s === 'B' ? 1 : -1; L.sort(function (a, b) { return (cups[a].v - cups[b].v) * sg * 100 + (cups[a].u - cups[b].u) * sg });
  var k = L.indexOf(GM.pull.sel); GM.pull.sel = L[((k < 0 ? 0 : k + dir) + L.length) % L.length]; SJHouse3D.req();
}
function pullPick(i) {
  if (!GM || !GM.pull) return; var p = GM.pull; if (!cups[i] || !cups[i].on || cups[i].s !== p.s) return;
  PULL(null); cups[i].on = false; cups[i].out = performance.now(); paintCups(); O.blip(520, 80, 'triangle', 0.06);
  hush('Pulled. ' + left(p.s) + ' left.', 1600); acts(); paintBoard(); p.then();
}
function settle(res, ms) { setTimeout(function () { if (!GM) return; if (res.pull) startPull(res, function () { after(res) }); else after(res) }, ms) }
function missLine(f) {
  var sg = f.target === 'B' ? 1 : -1, end = f.target === 'B' ? TB.v1 : TB.v0;
  var front = 1e9, back = -1e9; cups.forEach(function (c) { if (c.on && c.s === f.target) { var x = c.v * sg; if (x < front) front = x; if (x > back) back = x } });
  var lv = f.lp.v * sg; if (front > 1e8) { front = (end - sg * 0.5) * sg; back = end * sg }
  if (lv < front - CUP.rt - 0.02) return 'Short.';
  if (lv > back + CUP.rt + 0.02) return 'Long.';
  return 'Wide.';
}
function who(f) { var sh = shooter(); return sh && !sh.me ? sh.p.name + ' ' : '' }
function missed(f) { if (!GM) return; if (who(f)) { if (f.target === GM.theirs) talk('mateMiss', 'us'); return } if (Math.random() < 0.6) talk(Math.random() < 0.75 || GM.us.length < 2 ? 'miss' : 'mateMiss', 'them') }
function resolveInstant() {
  var f = fly, h = cupAt(f.lp.u, f.lp.v, CUP.rt * 1.05, f.target); fly = null; ball.visible = false;
  var res = h.i >= 0 ? sink(h.i, f.bshot && onTable(f.bp.u, f.bp.v), f) : (hush(who(f) ? who(f) + 'misses.' : missLine(f)), missed(f), { hit: false });
  settle(res, 350);
}
/* the defending side gets a short window to swat a ball that bounced: you (Space / Swat button) or the AI (by skill) */
function bounced(f, now) {
  f.bounced++; O.blip(1900, 30, 'square', 0.04); if (!GM || GM.phase === 'over') return;
  if (f.target === GM.mine) { f.swat = { t0: now, until: now + 520 }; acts(); paintBoard() }
  else if (f.target === GM.theirs && !f.aiSw) {
    f.aiSw = 1; var L = GM.them, pl = L[Math.floor(Math.random() * L.length)], ch = 0.06 + pl.sk.p * 0.32;   /* was up to ~70%: bounce shots were pointless */
    if (!FORCE.noSwat && Math.random() < ch) setTimeout(function () { if (fly === f && f.ph !== 'drop') swatIt(f, pl) }, 120 + Math.random() * 160);
  }
}
/* a rimmed ball can be swatted before it drops (stops electricity), but the window is ~a quarter second and the AI rarely gets it */
function rimmed(f, now) {
  if (!GM || GM.phase === 'over' || f.swatted || GM.M.elec === false) return;   /* Team 21: no electricity, so nothing to swat on a rim */
  if (f.target === GM.mine) { f.swat = { t0: now, until: now + (TOUCH ? 440 : 260), rim: 1 }; acts(); paintBoard() }
  else if (f.target === GM.theirs && !f.aiRim) {
    f.aiRim = 1; var L = GM.them, pl = L[Math.floor(Math.random() * L.length)], ch = 0.04 + pl.sk.p * 0.22;
    if (Math.random() < ch) setTimeout(function () { if (fly === f && f.ph !== 'drop') swatIt(f, pl) }, 50 + Math.random() * 80);
  }
}
function swatIt(f, pl) {
  if (!f || fly !== f || f.ph === 'drop') return false;
  var rim = f.rimmed >= 0; f.swat = null; f.swatted = 1; f.ph = 'free'; f.leg = 0; var a = (Math.random() < 0.5 ? -1 : 1);
  f.vx = a * (1.6 + Math.random()); f.vz = (f.target === 'B' ? -1 : 1) * 0.6; f.vy = 1.4; f.said = 1; f.miss = 0;
  O.blip(260, 70, 'square', 0.08); SJ.buzz && SJ.buzz(10);
  if (pl) { hush(pl.p.name + (rim ? ' swats it off the rim. No electricity.' : ' swats it off the table. No cups.'), 2000); talk('swat', 'them', pl); flash('Swatted') }
  else { ST({ sw: 1 }); hush(rim ? 'Swatted off the rim. No electricity.' : 'Swatted. No cups.', 1800); flash('Swatted'); talk('swatted', 'them', shooter()) }
  acts(); return true;
}
function trySwat() { if (!fly || !fly.swat || !GM) return false; var now = clk(); if (now > fly.swat.until) return false; return swatIt(fly, null) }
function flyStep(now, dt) {
  var f = fly;
  if (f.swat && now > f.swat.until) { f.swat = null; acts() }
  if (f.ph === 'arc') {
    var t = (now - f.t0) / 1000;
    if (t < f.tf) { var q = (t / f.tf) * (t / f.tf); f.x = f.x0 + f.vx * t + f.cx * q; f.z = f.z0 + f.vz * t + f.cz * q; f.y = f.y0 + f.vy * t - 0.5 * G * t * t; ball.position.set(f.x, f.y, -f.z); return }
    if (f.leg === 1) {   /* the bounce spot */
      f.x = f.bp.u; f.z = f.bp.v; f.y = TB.h + BR;
      if (!onTable(f.x, f.z) || cupAt(f.x, f.z, CUP.rt, null).i >= 0) { f.vx = f.vx * 0.8; f.vz = f.vz * 0.8; f.vy = 0.8; f.ph = 'free'; f.leg = 0; f.bshot = false; return }
      var t2 = 0.42, sc = 0.03, ru = f.lp.u + (Math.random() - 0.5) * sc, rv = f.lp.v + (Math.random() - 0.5) * sc; f.lp = { u: ru, v: rv };
      f.leg = 2; f.t0 = now; f.tf = t2; f.x0 = f.x; f.z0 = f.z; f.y0 = f.y; f.vx = (ru - f.x) / t2; f.vz = (rv - f.z) / t2; f.vy = (RIM_Y - f.y + 0.5 * G * t2 * t2) / t2;
      bounced(f, now); return;
    }
    f.x = f.lp.u; f.z = f.lp.v; f.y = RIM_Y; f.vy = f.vy - G * f.tf;
    var h = cupAt(f.x, f.z, CUP.rt * 0.92, f.target);
    if (h.i >= 0) { f.ph = 'drop'; f.sunk = h.i; f.tD = now; return }
    var rim = cupAt(f.x, f.z, CUP.rt * 1.35, f.target);
    if (rim.i >= 0) {
      if (Math.abs(f.spin) > 0.35 && Math.random() < 0.5) { f.ph = 'drop'; f.sunk = rim.i; f.tD = now; f.spun = 1; O.blip(1500, 40, 'triangle', 0.06); return }
      var c = cups[rim.i], du = f.x - c.u, dv = f.z - c.v, L = Math.hypot(du, dv) || 1, kick = 0.45 + Math.random() * 0.35; f.vx = du / L * kick; f.vz = dv / L * kick; f.vy = 0.75 + Math.random() * 0.35; f.ph = 'free'; f.cx = f.cz = 0; f.rimmed = rim.i;
      O.blip(1500, 40, 'triangle', 0.06); if (!f.said) { f.said = 1; f.rimSaid = 1 } rimmed(f, now); return;
    }
    f.vx += 2 * f.cx / f.tf; f.vz += 2 * f.cz / f.tf; f.ph = 'free'; return;
  }
  if (f.ph === 'drop') {
    var k = Math.min(1, (now - f.tD) / 140), c2 = cups[f.sunk];
    ball.position.set(c2.u, RIM_Y - k * 0.06, -c2.v);
    if (k >= 1) { var b = f.bounced, sp = f.spun; endFly(true); if (sp && !who(f)) hush('Spun in off the rim.', 1400); var res = sink(f.sunk, b && !f.swatted, f); settle(res, sp ? 600 : 250) }
    return;
  }
  var sub = 3, h2 = dt / sub;
  for (var s = 0; s < sub; s++) {
    var py = f.y; f.vy -= G * h2; f.x += f.vx * h2; f.z += f.vz * h2; f.y += f.vy * h2;
    if (!f.swatted && f.vy < 0 && py >= RIM_Y && f.y < RIM_Y && (f.bounced || f.rimmed >= 0)) { var hh = cupAt(f.x, f.z, CUP.rt * 0.92, f.target, f.rimmed); if (hh.i >= 0) { f.ph = 'drop'; f.sunk = hh.i; f.tD = now; f.swat = null; ball.position.set(f.x, f.y, -f.z); return } }
    if (f.vy < 0 && onTable(f.x, f.z) && py >= TB.h + BR && f.y < TB.h + BR && cupAt(f.x, f.z, CUP.rt, null).i < 0) {
      f.y = TB.h + BR; f.vy = -f.vy * 0.55; f.vx *= 0.82; f.vz *= 0.82; if (!f.swatted) bounced(f, now); else O.blip(1900, 30, 'square', 0.04);
      if (f.bounced === 1 && !f.said) { f.said = 1; f.miss = 1 }
    }
    if (f.y < 0.08 + BR) { f.y = 0.08 + BR; f.vy = Math.abs(f.vy) * 0.45; f.vx *= 0.7; f.vz *= 0.7; if (!f.end) { f.end = now; if (!f.swatted) { hush(f.rimSaid ? (who(f) ? who(f) + 'rims out.' : 'Rimmed out.') : who(f) ? who(f) + 'misses.' : missLine(f)); missed(f) } } }
  }
  ball.position.set(f.x, f.y, -f.z);
  if ((f.end && now - f.end > 380) || now - f.t0 > 4500) endFly();
}
function endFly(sunk) { var f = fly; fly = null; if (ball) ball.visible = false; acts(); SJHouse3D.req(); if (f && !sunk) setTimeout(function () { after({ hit: false }) }, 200) }

/* ---------- AI throws: aim at a random live cup; skill drops a little per cup they've drunk. Sometimes a bounce shot;
   in 2 v 2 / Solo they call island on a lone cup now and then ---------- */
function aiThrow(sh) {
  if (!GM || !sh || !sh.fig) { after({ hit: false }); return }
  var tgt = targetSide(GM.team), list = cups.filter(function (c) { return c.on && c.s === tgt }); if (!list.length) return;
  var c = list[Math.floor(Math.random() * list.length)], pr = Math.max(0.1, sh.sk.p - sh.drank * 0.012 - (Gm() && Gm().level ? Gm().level(sh.p.slug) * 0.12 : 0)), isl = -1;
  if (sh.heat >= 2) pr += 0.06;
  if (GM.M.island && !sh.isl && GM.phase === 'play') { var I = islands(tgt); if (I.length && Math.random() < 0.5) { isl = I[Math.floor(Math.random() * I.length)]; c = cups[isl]; sh.isl = 1; talk('island', GM.team === 'us' ? 'us' : 'them', sh); hush(sh.p.name + ' calls island.', 1600); flash('Island called') } }
  var bnc = isl < 0 && (FORCE.bounce || Math.random() < 0.12);
  var hit = FORCE.hit != null ? !!FORCE.hit : Math.random() < pr * (bnc ? 0.8 : 1), a = Math.random() * Math.PI * 2, off = hit ? Math.random() * 0.015 : 0.06 + Math.random() * 0.22;
  if (!hit && Math.random() < 0.3) off = CUP.rt * (1.0 + Math.random() * 0.3);   /* sometimes a rim-out */
  var lu = c.u + Math.cos(a) * off, lv = c.v + Math.sin(a) * off, fg = sh.fig, toward = tgt === 'A' ? -1 : 1;
  var x0 = fg.u + (TB.u - fg.u) * 0.35, z0 = fg.v + toward * 0.25;
  mkFly(x0, 1.42, z0, lu, lv, tgt, 0, 0, 0, sh, { bounce: bnc, isl: isl }); fg.throw(); O.noise(90, 2400, 0.04, 0.6);
}

/* ---------- your calls: re-rack (R), island (I), swat (Space), bounce (Shift / button), pull (←/→ + E) ---------- */
var FORCE = {};   /* test hook: SJPong.force({ bounce: 1, hit: 1 }) for the AI's next shots */
function myShotNow() { var sh = shooter(); return !!(GM && GM.phase !== 'over' && GM.team === 'us' && sh && sh.me && !fly && !hold && !GM.pull) }
function islandCall() {
  if (!GM || !GM.M.island || !myShotNow() || GM.us[0].isl || GM.phase !== 'play') return false;
  var I = islands(GM.theirs); if (!I.length) { hush('No island. Every cup has a neighbour.', 1600); return false }
  var k = I.indexOf(GM.isl); GM.isl = I[(k + 1) % I.length];
  if (k < 0) { hush('Island called. Sink that one: two cups. Once a game.', 2200); talk('islandMe', 'them') } else hush('Island moved.', 900);
  acts(); paintBoard(); SJHouse3D.req(); return true;
}
SJHouse3D.key(function (e, down) {
  if (!GM || !P) return false; var w = O.W(); if (!w || !O.outside(w) || atEnd(w) !== GM.end) return false;
  var k = (e.key || '').toLowerCase();
  if (k === ' ' && fly && fly.swat) { if (down && !e.repeat) trySwat(); return true }
  if (GM.pull && (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd')) { if (down) pullStep(k === 'arrowleft' || k === 'a' ? -1 : 1); return true }
  if (k === 'r' && GM.team === 'us' && !fly && !hold && !GM.pull) { if (down && !e.repeat) callRack(); return true }
  if (k === 'i' && GM.M.island && myShotNow() && !GM.us[0].isl) { if (down && !e.repeat) islandCall(); return true }
  return false;
});
/* the call buttons (touch + mouse), one small row over the pill; repainted only when what's on offer changes */
var ACTS_EL = null, TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches), ACTS_T = 0;
function acts() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  if (!ACTS_EL || !st.contains(ACTS_EL)) {
    ACTS_EL = document.createElement('div'); ACTS_EL.className = 'gm-acts'; ACTS_EL.hidden = true; st.appendChild(ACTS_EL);
    ACTS_EL.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation() });   /* keep focus on the stage (keys keep working) */
    ACTS_EL.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); var k = b.dataset.k;
      if (performance.now() - ACTS_T < 300 && k !== 'sw') return;   /* buttons just changed: a late tap meant for the old one does nothing */
      if (k === 'rr') callRack(); else if (k === 'isl') islandCall(); else if (k === 'sw') trySwat(); else if (k === 'bnc') { if (GM) { GM.bnc = GM.bnc ? 0 : 1; acts() } }
      else if (k === 'mn') { var e0 = ENDS.filter(function (x) { return GM && x === GM.end })[0]; if (e0) openPicker(e0); return }
      else if (k === 'pl') pullStep(-1); else if (k === 'pr') pullStep(1); else if (k === 'pk' && GM && GM.pull) pullPick(GM.pull.sel);
      try { st.focus({ preventScroll: true }) } catch (x) { } SJHouse3D.req();
    });
  }
  var w = O.W(), here = !!(GM && w && O.outside(w) && atEnd(w) === GM.end), B = [];
  if (here && GM.phase !== 'over') {
    var K = TOUCH ? function (t) { return t.replace(/ · (Space|Shift|E|I|R|quit)$/, '').replace(' · I moves it', '') } : function (t) { return t };
    if (fly && fly.swat) B.push(['sw', K('Swat! · Space'), 1]);
    else if (GM.pull) { B.push(['pl', '◀', 0]); B.push(['pk', K('Pull this one · E'), 1]); B.push(['pr', '▶', 0]) }
    else if (GM.team === 'us' && !fly && !hold) {
      if (rackable(targetSide('us'))) B.push(['rr', K('Call re-rack · R'), 1]);
      if (TOUCH && !myShotNow()) B.push(['mn', TOUCH ? 'Menu' : 'Menu · quit', 0]);
    }
    if (here && GM.phase !== 'over' && !(fly && fly.swat) && !GM.pull && myShotNow()) {
      if (GM.M.island && !GM.us[0].isl && islands(GM.theirs).length) B.push(['isl', K(GM.isl >= 0 ? 'Island called · I moves it' : 'Call island · I'), GM.isl >= 0 ? 2 : 0]);
      B.push(['bnc', GM.bnc ? 'Bounce shot: on' : K('Bounce shot · Shift'), GM.bnc ? 2 : 0]);
      if (TOUCH) B.push(['mn', 'Menu', 0]);   /* mid-game the table is the only other way back to the picker, and fullscreen clicks are throws */
    }
  }
  var h = B.map(function (b) { return '<button type="button" data-k="' + b[0] + '" class="' + (b[2] === 1 ? 'pri' : b[2] === 2 ? 'on' : '') + '">' + b[1] + '</button>' }).join('');
  if (ACTS_EL._h !== h) { ACTS_EL._h = h; ACTS_EL.innerHTML = h; ACTS_T = performance.now() } ACTS_EL.hidden = !h; place();
}

/* phones: the pill sits bottom-right; dock the power meter right above it and the call buttons above that, all clear of the pad */
function place() {
  if (!TOUCH) return; var st = document.querySelector('#sjHouse3d .h3-stage'), pill = st && st.querySelector('.h3-act'), m = st && st.querySelector('.g-meter');
  if (!st || !pill) return; var sr = st.getBoundingClientRect(), pr = pill.hidden ? null : pill.getBoundingClientRect();
  var base = pr && pr.height ? sr.bottom - pr.top + 8 : 140;
  if (m) { var b = Math.round(base) + 'px'; if (m.style.bottom !== b) m.style.bottom = b }
  var top = base + (m && m.classList.contains('on') ? 38 : 0);
  if (ACTS_EL && !ACTS_EL.hidden) { var a = Math.round(top) + 'px'; if (ACTS_EL.style.bottom !== a) ACTS_EL.style.bottom = a; ACTS_EL.classList.add('gm-side') }
}
/* ---------- per frame ---------- */
var AP = [0, 0, 0];
function step(r, now, dt) {
  if (TOUCH && now - (place.t || 0) > 150) { place.t = now; place() }
  var more = false, w = r.walk, at = w && O.outside(w) && !O.gliding() && atEnd(w);
  var myShot = !!(GM && GM.phase !== 'over' && at === GM.end && shooter() && shooter().me && !fly);
  if (aim) {
    var show = myShot && !hold;
    if (show) { launch(w, L0); aim.position.set(L0.u, TB.h + 0.002, -L0.v); aim.rotation.y = -w.yaw * Math.PI / 180; aim.scale.set(1, 1, DMAX + 0.1) }
    if (aim.visible !== show) aim.visible = show;
  }
  var dk = lvl();
  if (hold) {
    if (!at) { hold = null; meterShow(false); ring.visible = false; arcV && arcV.show(false) }
    else {
      /* drunk: the aim trails your turning */
      if (dk < 0.05) LY = w.yaw; else { var dy0 = ((w.yaw - LY) % 360 + 540) % 360 - 180; LY += dy0 * Math.min(1, dt * (3 + 15 * (1 - dk))) }
      var bnc = bounceOn(w), ww = aimW(w);
      hold.p = power(now); var sp = bnc ? 0 : spinNow(w, now); land(ww, hold.p, sp, now, LP); w = ww;
      ring.visible = onTable(LP.u, LP.v); ring.position.set(LP.u, (cupAt(LP.u, LP.v, CUP.rt, GM ? GM.theirs : null).i >= 0 ? RIM_Y : TB.h) + 0.004, -LP.v); meterPaint(hold.p, sp);
      if (hard()) { arcV && arcV.show(false) } else if (arcV && GM && GM.n.mine > 0 && bnc) {   /* bounce preview: down to the table, up into the ring */
        launch(w, L0); var Bu = L0.u + (LP.u - L0.u) * 0.6, Bv = L0.v + (LP.v - L0.v) * 0.6, yb = TB.h + BR, D1 = Math.hypot(LP.u - L0.u, LP.v - L0.v), t1 = 0.3 + 0.06 * D1, v1 = (yb - L0.y + 0.5 * G * t1 * t1) / t1, t2 = 0.42, v2 = (RIM_Y - yb + 0.5 * G * t2 * t2) / t2;
        arcV.set(function (k, o) { if (k < 0.6) { var a = k / 0.6, t = a * t1; o[0] = L0.u + (Bu - L0.u) * a; o[1] = L0.y + v1 * t - 0.5 * G * t * t; o[2] = -(L0.v + (Bv - L0.v) * a) } else { var b = (k - 0.6) / 0.4, tt = b * t2; o[0] = Bu + (LP.u - Bu) * b; o[1] = yb + v2 * tt - 0.5 * G * tt * tt; o[2] = -(Bv + (LP.v - Bv) * b) } }, AP); arcV.show(true);
      } else if (arcV && GM && GM.n.mine > 0) {   /* the arc preview, once you've thrown one */
        launch(w, L0); var y = w.yaw * Math.PI / 180, cu = sp * SPINM, cx = Math.cos(y) * cu, cz = -Math.sin(y) * cu, su = LP.u - cx, sv = LP.v - cz, D = Math.hypot(LP.u - L0.u, LP.v - L0.v), tf = 0.42 + 0.13 * D, vy = (RIM_Y - L0.y + 0.5 * G * tf * tf) / tf;
        arcV.set(function (k, o) { var t = k * tf, q = k * k; o[0] = L0.u + (su - L0.u) * k + cx * q; o[1] = L0.y + vy * t - 0.5 * G * t * t; o[2] = -(L0.v + (sv - L0.v) * k + cz * q) }, AP); arcV.show(true);
      }
      more = true;
    }
  }
  w = r.walk;
  if (P && P.figs && GM) {
    var nearMe = w && O.outside(w) && O.dist(w, TB.u, VC) < 7;
    for (var i = 0; i < P.figs.length; i++) { var fg = P.figs[i]; if (fg.p && fg.g.visible !== !!(nearMe && isIn(fg))) fg.g.visible = !!(nearMe && isIn(fg)); if (fg.g.visible && fg.tick(now)) more = true }
    if (nearMe) O.ambient(r);
    var S = Gm(); if (S) { if (!nearMe) { S.board(null); stageCls(false); if (ACTS_EL && !ACTS_EL.hidden) acts() } else if (GM && now - (P.bT || 0) > 500) { P.bT = now; paintBoard() } }
  }
  /* markers: the called island cup (gold) / the cup you're about to pull (coral) */
  if (P && P.mark) {
    var mi = GM && GM.pull ? GM.pull.sel : GM && GM.isl >= 0 ? GM.isl : -1, mc = mi >= 0 && cups[mi] && cups[mi].on ? cups[mi] : null;
    if (mc) { P.mark.position.set(mc.u, RIM_Y + 0.006, -mc.v); P.mark.material.color.set(GM.pull ? '#E8705A' : '#F2C14E'); var ps = 1 + (O.REDUCE ? 0 : Math.sin(now / 160) * 0.12); P.mark.scale.set(ps, ps, ps); more = true }
    if (P.mark.visible !== !!mc) P.mark.visible = !!mc;
  }
  /* drunk at the table: double vision on the cups + a slow sway of the view (none under reduced motion) */
  if (P && P.ghost) {
    var gOn = !!(GM && at && dk > 0.12 && !O.REDUCE);
    if (gOn) { P.ghost.position.set(0.012 * dk + Math.sin(now / 1400) * 0.028 * dk, 0, Math.cos(now / 1900) * 0.014 * dk); P.ghost.material.opacity = 0.08 + 0.22 * dk; more = true }
    if (P.ghost.visible !== gOn) P.ghost.visible = gOn;
    if (gOn) { var tt2 = now / 1000; r.cam.rotateY(Math.sin(tt2 * 0.5) * 0.014 * dk); r.cam.rotateX(Math.sin(tt2 * 0.37 + 1.2) * 0.009 * dk) }
  }
  if (GM && now - (P.aT || 0) > 250) { P.aT = now; acts() }
  if (Gm() && Gm().confTick(now)) more = true;
  if (P && cups.some(moving) && paintCups()) more = true;
  var slow = 1;
  if (fly && !O.REDUCE) { more = true; slow = slowRate(fly); if (slow < 1) SLO += dt * 1000 * (1 - slow); flyStep(clk(), dt * slow) }
  if (fxStep(r, now, dt, at, slow)) more = true;
  return more;
}
/* ---------- feel: the ball runs on its own clock so a ball dropping at the last cup can slow down; the view leans in while you aim; a trail, a splash, the yard reacting ---------- */
var SLO = 0, ZM = 1, SHK = 0, SPL = [], TR = [], trT = 0;
function clk() { return performance.now() - SLO }
function slowRate(f) {
  if (!GM || f.ph === 'drop' && left(f.target) !== 1) return 1; if (left(f.target) > 1 && GM.phase !== 'redemption') return 1;
  var k = f.ph === 'arc' && f.leg !== 1 ? (clk() - f.t0) / 1000 / f.tf : 0, c = cupAt(f.lp.u, f.lp.v, CUP.rt * 1.8, f.target);
  return f.ph === 'drop' || (c.i >= 0 && (k > 0.55 || (f.rimmed >= 0 && f.y > RIM_Y - 0.03))) ? 0.28 : 1;
}
function crowd(v, ms) { O.noise(ms, 900, v, 0.4); setTimeout(function () { O.noise(ms * 0.7, 1500, v * 0.6, 0.5) }, 60) }
function splash(u, v, big, y) {
  if (O.REDUCE || !P) return; var y0 = y == null ? RIM_Y - 0.01 : y; for (var i = 0; i < (big ? 26 : 14); i++) { var a = Math.random() * 6.283, s = 0.25 + Math.random() * 0.55; SPL.push({ x: u, y: y0, f: y0 - 0.13, z: -v, vx: Math.cos(a) * s, vy: 1.1 + Math.random() * 1.1, vz: Math.sin(a) * s, t: performance.now() }) }
  if (SPL.length > 40) SPL.splice(0, SPL.length - 40); if (y == null) SHK = performance.now();
}
var EXT = null;   /* pool pong borrows the trail and the lean-in: { t, zoom, pos: [u, y, v] | null, hot } each frame */
function fxBuild() {
  var T = P.T, sg = new T.SphereGeometry(0.0065, 6, 4), hot = function () { var sh = GM && shooter(); return sh && sh.heat >= 3 };
  P.spl = new T.InstancedMesh(sg, new T.MeshBasicMaterial({ color: '#E9BC5E' }), 40); P.tr = new T.InstancedMesh(new T.SphereGeometry(BR * 0.8, 8, 6), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.35, depthWrite: false }), 14); P.hot = hot;
  [P.spl, P.tr].forEach(function (m) { m.frustumCulled = false; m.visible = false; P.g.add(m) }); P.fr = P.r; P.fd = new T.Object3D();
}
function fxStep(r, now, dt, at, slow) {
  if (!P || !P.T) return false; if (P.fr !== P.r || !P.spl) fxBuild(); var more = false, d = P.fd, i;
  /* lean in: while you hold a throw, and on the slow ones */
  var X = EXT && now - EXT.t < 150 ? EXT : null, tz = X ? X.zoom : slow < 1 ? 1.3 : hold && at ? 1.22 : 1; if (Math.abs(tz - ZM) > 0.002) { ZM += (tz - ZM) * Math.min(1, dt * 7); if (Math.abs(tz - ZM) < 0.003) ZM = tz; r.cam.zoom = ZM; r.cam.updateProjectionMatrix(); more = true }
  if (now - SHK < 160 && GM && at && !O.REDUCE) { r.cam.rotateX(Math.sin((now - SHK) / 18) * 0.004 * (1 - (now - SHK) / 160)); more = true }
  /* trail */
  if (X && X.pos && !O.REDUCE) { if (now - trT > 16) { trT = now; TR.unshift([X.pos[0], X.pos[1], -X.pos[2]]); if (TR.length > 14) TR.pop() } } else if (fly && !O.REDUCE && fly.ph !== 'drop') { if (now - trT > 16) { trT = now; TR.unshift([fly.x, fly.y, -fly.z]); if (TR.length > 14) TR.pop() } } else if (TR.length && now - trT > 16) { trT = now; TR.pop() }
  if (TR.length) { more = true; P.tr.visible = true; var ht = X ? X.hot : P.hot(); P.tr.material.color.set(ht ? '#FF7A2E' : '#FFFFFF'); P.tr.material.opacity = ht ? 0.6 : 0.3;
    for (i = 0; i < 14; i++) { var q = TR[i], s = q ? (1 - i / 14) * (ht ? 1.25 : 0.9) : 0; if (q) d.position.set(q[0], q[1], q[2]); d.rotation.set(0, 0, 0); d.scale.set(s, s, s); d.updateMatrix(); P.tr.setMatrixAt(i, d.matrix) } P.tr.instanceMatrix.needsUpdate = true } else if (P.tr.visible) P.tr.visible = false;
  /* splash */
  if (SPL.length) { more = true; P.spl.visible = true; SPL = SPL.filter(function (o) { return now - o.t < 620 && o.y > o.f });
    for (i = 0; i < 40; i++) { var o = SPL[i], k = o ? 1 - (now - o.t) / 620 : 0; if (o) { o.vy -= G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; d.position.set(o.x, o.y, o.z) } d.rotation.set(0, 0, 0); d.scale.set(k, k, k); d.updateMatrix(); P.spl.setMatrixAt(i, d.matrix) } P.spl.instanceMatrix.needsUpdate = true } else if (P.spl.visible) P.spl.visible = false;
  return more;
}
setInterval(function () { if (ZM !== 1 && ((!GM && !(EXT && performance.now() - EXT.t < 500)) || !O.W())) { ZM = 1; try { P.r.cam.zoom = 1; P.r.cam.updateProjectionMatrix() } catch (e) { } } }, 500);
function moving(c) { return c.out || c.sl }
function isIn(fg) { if (!GM) return false; for (var i = 0; i < GM.us.length; i++) if (GM.us[i].fig === fg) return true; for (var j = 0; j < GM.them.length; j++) if (GM.them[j].fig === fg) return true; return false }
O.tick(step);

/* tap the table / cups: from anywhere → walk up and step to your end; at your end → the picker */
O.tap(function () { return P && P.table ? P.table.concat(P.im) : null }, function (r, hit) {
  if (GM && GM.pull && hit && hit.object && P.im.indexOf(hit.object) >= 0 && hit.instanceId != null) { pullPick(hit.instanceId); return }   /* pick the cup to pull */
  if (fly) return; var w = r.walk, e = w && atEnd(w);
  if (GM && GM.pull) return;
  if (e) { if (!hold && (!GM || GM.phase === 'over' || GM.end !== e)) openPicker(e); return }   /* mid-game the picker is on Menu only: stray taps on the table don't open it */
  stepUp();
});

/* ---------- power meter: the band = the far rack along your aim; a spin arrow while you're turning ---------- */
function meterShow(on) {
  if (!on || !sideOf) { O.meter.show(on); spinEl(0, false); return }
  var w = O.W(); if (!w) return; launch(w, L0);
  var tgt = GM ? GM.theirs : sideOf.at, sg = tgt === 'B' ? 1 : -1, front = 1e9, back = -1e9;
  cups.forEach(function (c) { if (c.on && c.s === tgt) { var d = Math.abs(c.v - L0.v); if (d < front) front = d; if (d > back) back = d } });
  if (front > 1e8) { front = 2; back = 2.3 }
  O.meter.show(true, [(front - CUP.rt - DMIN) / (DMAX - DMIN), (back + CUP.rt - DMIN) / (DMAX - DMIN)]);
}
var spinE = null;
function spinEl(sp, on) {
  var m = document.querySelector('#sjHouse3d .g-meter'); if (!m) return;
  if (!spinE || !m.contains(spinE)) { spinE = document.createElement('em'); spinE.className = 'g-mspin'; m.insertBefore(spinE, m.firstChild) }
  var t = !on || Math.abs(sp) < 0.15 ? '' : (sp < 0 ? '↶ spin' : 'spin ↷'); if (spinE.textContent !== t) spinE.textContent = t;
}
function meterPaint(p, sp) { O.meter.paint(p); spinEl(sp, true) }

window.SJPong = { fx: function (o) { EXT = o }, splash: splash, _gm: function () { return GM }, _king: function () { return KING.n }, _start: startGame, _throw: function (w, p) { throwIt(w, p, 0, false) }, board: function () { var w = O.W(); if (!w) return; openPicker(nearEnd(w)); picker.lad = 1; lbLoad(); if (window.SJIn && SJIn.panel) SJIn.panel.paint() }, end: function () { if (GM) { fly = null; endGame(true); fullRack('team') } }, rerack: rerack, cups: function () { return cups }, left: left, TB: TB, ENDS: ENDS, game: function () { return GM }, start: startGame, picker: openPicker,
  test: function (side, p, spin, bnc) { var w = O.W(); if (!w) return; sideOf = side === 'A' ? ENDS[1] : ENDS[0]; throwIt(w, p, spin || 0, !!bnc) },
  force: function (o) { FORCE = o || {} }, swat: trySwat, island: islandCall, call: callRack, pull: function (d) { if (d === 'pick') { if (GM && GM.pull) pullPick(GM.pull.sel) } else pullStep(d || 1) },
  skipAI: function () { clearTimeout(aiT); var sh = shooter(); if (sh && !sh.me && !fly) aiThrow(sh) } };
