/* 97h-games-pool: pool beer pong on the float (97g-out-float).
   Getting in:
   - at the pool edge from any side: the pill says "Pool pong" (facing the float the pill is ring toss, so a "Pool pong · P"
     button sits above it); P works there too. Either opens the picker (SJIn.panel).
   - SJPoolPong.go(mode) from anywhere on the house walk (the pong table's picker chip): glides you into the water and starts.
   - Every start puts you in the water at the float's red end (the house side), facing it, with the game running.
   Modes, with real people from the trip (SJGames.people / figure / skill), everyone in the water:
   - 1 v 1 · you vs one at the blue end. 2 v 2 · you + a teammate (beside you) vs two at the blue end.
   - King of the pool · 1 v 1, 6 cups: win and the next one gets in (better every time); lose and it's over.
   - Island (I): once per player per game, call a cup with no neighbour; sink it = 2 cups. Skip shot (Shift / button): off the water, then in = 2 cups,
     but they can swat it (and you can swat theirs: Space). 3 in a row = on fire: shoot until you miss.
   - 10 cups a side (4-3-2-1), two balls a turn (2 v 2: one each). Both in = balls back. One re-rack per side per game, any time in your turn (R);
     gents at 2 cups is automatic (front-back line, centred). Clear their cups → redemption: hit and you get the ball back,
     miss and the next one shoots; clear the rest in redemption → overtime, 3 cups each.
   - The float drifts (faster while you play). The landing ring shows where the ball comes down; a ball headed for the
     deck lands on that spot of the float, wherever the float has drifted to by then (what the ring shows is what you get).
   Cups you lose: you drink (SJGames.drink), the others sip (SJGames.sip 0.04 per cup); the losers finish the rest.
   Stats: SJGames.stats.add('pool', {t}) per throw of yours, {h, c} per cup you sink, {won} at the end; SJGames.ladAdd too.
   Getting out: Get out (walk bar / button), Esc, or walk (W/S/A/D, the stick). Quests: pool_pong (sink one),
   pong_pool_win (win; defined here). API window.SJPoolPong {on, inWater, go(mode), pick, start, out, quit, test(p), state, rack, skipAI}. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var Gm = function () { return window.SJGames }, Fl = function () { return window.SJFloat };
var EYE = 1.42, WATER = 0.115, GRAV = 9.8, FIGB = WATER - 0.78,   /* eye high enough to see the blue cups over the cooler */ PER_TURN = 2;
var islM = null, R3 = null, ball = null, ring = null, splash = null, arcV = null, figs = [], V = null, A2 = [0, 0], AP = [0, 0, 0];
var PP = null, IN = false, hold = null, fly = null, aiT = 0, openT = 0, entering = null, GID = 0, LAST = 'solo', LINEUP = null, picker = { rules: 0 };
var SHAPES = /* counts that can re-rack (Float.rackPts has the holders) */ { 8: [3, 2, 3], 7: [2, 3, 2], 6: [3, 2, 1], 5: [3, 2], 4: [1, 2, 1], 3: [2, 1] };
var RING_C = '#E8705A', RING_ON = '#F2C14E';

O.build(function (r, T) {
  var yard = r.groups.yard; R3 = { r: r, T: T, yard: yard };
  ball = new T.Mesh(new T.SphereGeometry(0.02, 12, 8), O.mat(r, 'ppBall', '#F28C28', { r: 0.4 })); ball.visible = false; ball.castShadow = true; yard.add(ball);
  ring = new T.Mesh(new T.RingGeometry(0.04, 0.058, 28), new T.MeshBasicMaterial({ color: RING_C, transparent: true, opacity: 0.92, depthWrite: false, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 5;   /* never hidden behind the cooler */ yard.add(ring);
  splash = new T.Mesh(new T.RingGeometry(0.05, 0.08, 28), new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.8, depthWrite: false })); splash.rotation.x = -Math.PI / 2; splash.visible = false; splash.renderOrder = 3; yard.add(splash);
  V = new T.Vector3(); islM = new T.Mesh(new T.RingGeometry(0.056, 0.08, 28), new T.MeshBasicMaterial({ color: '#F2C14E', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false })); islM.rotation.x = -Math.PI / 2; islM.visible = false; islM.renderOrder = 6; yard.add(islM);
  var S = Gm(); figs = [];
  if (S) { for (var i = 0; i < 3; i++) { var f = S.figure(r); yard.add(f.g); figs.push(f) } arcV = S.arc(r, yard, '#F28C28') }
});

/* where you stand: past the float's red end (the house side), on its long axis, at its home spot. Your teammate (2 v 2) wades
   beside the float's west side, ahead on your left, so you can see them; the far end and your teammate follow the float */
var YAW0 = -12 * Math.PI / 180, SP = [0, 0], SP2 = [0, 0];
function spot(out) { var B = Fl().BASE, lz = 1.75; out[0] = B.u + lz * Math.sin(YAW0); out[1] = B.v - lz * Math.cos(YAW0); return out }
function inWater() { var w = O.W(); return !!(IN && w && w.seat && w.seat.stand === out) }
function on() { return inWater() }
function facingFloat(w) { var F = Fl(); return O.facing(w, F.F.u, F.F.v) > 0.8 && O.dist(w, F.F.u, F.F.v) < 5 }
function atEdge(w) { var F = Fl(); return !!(F && F.group && w && O.outside(w) && !w.seat && w.v >= 14.6 && F.poolD(w) <= 1.1) }
function S_() { return Gm() }
function pick(L) { return L[Math.floor(Math.random() * L.length)] }
function dots(t) { return String(t).replace(/([^.])\.\.(?!\.)/g, '$1.') }   /* "Anna B." + "." */
function say2(t, ms) { }   /* the scoreboard says it */

/* ---------- the pill ---------- */
O.act(function (r, w) {
  var F = Fl(); if (!F || !F.group || !O.outside(w) || w.v < 14.6) return null;
  if (inWater()) {
    if (entering) return null;
    if (!PP) return { id: 'pppick', label: 'Pick a game', d: 0.1, run: openPicker };
    if (PP.phase === 'over') return { id: 'ppagain', label: 'Rematch', d: 0.1, run: function () { begin(PP.mode, true) } };
    var sh = shooter();
    if (fly || !sh || !sh.me) return { id: 'ppwait', label: fly ? 'Ball\'s in the air' : sh ? sh.p.name + '\'s shot' : 'Wait', d: 0.1, run: function () { say2(sh && !sh.me ? 'Not your shot. ' + sh.p.name + ' is up.' : 'Wait for it.', 1400) } };
    return { id: 'pp', label: hold ? 'Let go' : PP.phase === 'redemption' ? 'Hold to throw · redemption' : PP.bnc ? 'Hold to skip it' : 'Hold to throw', d: 0.1, down: down, up: up };
  }
  if (w.seat || O.gliding() || !atEdge(w)) return null;
  if (facingFloat(w)) return null;   /* the ring toss has the pill; the "Pool pong · P" button sits above it */
  return { id: 'ppin', label: 'Pool pong', d: F.poolD(w) + 0.35, run: openPicker };
});

/* ---------- picker (SJIn.panel, like the table's) ---------- */
function lineup(reroll) {
  var S = S_(); if (!S) return null; if (LINEUP && !reroll) return LINEUP;
  var me = S.me(), rest = S.people().filter(function (p) { return p.slug !== me.slug }), rec = S.record.get('pool'), g = null;
  S.shuffle(rest);
  if (!reroll && rec._last && !rec._last.won && rec._last.opps && rec._last.opps.length) {   /* whoever beat you last wants the rematch */
    var k = rest.findIndex(function (p) { return p.slug === rec._last.opps[0] }); if (k > 0) { var t = rest[k]; rest.splice(k, 1); rest.unshift(t) } if (k >= 0) g = rest[0];
  }
  LINEUP = { us: [me, rest[2] || rest[0]], them: [rest[0], rest[1] || rest[0]], grudge: g }; return LINEUP;
}
var RULES = 'Two balls a turn (2 v 2: one each). Both in: balls back. Three in a row: on fire, shoot until you miss. Island (I): once a game, call a cup with no neighbour, two cups. Skip it off the water (Shift): two cups, but they can swat it. Blue cups are yours to hit. Sink one and their side drinks. One re-rack per game, any time in your turn: R. At 2 cups it goes to gents on its own: a front-back line, centred. The float drifts: the ring shows where the ball lands, and that spot rides with the float. Clear their cups and they get redemption: a hit gets the ball back. Clear the rest in redemption and it goes to overtime, 3 cups each. Loser finishes the drinks. Get out: Esc, walk, or Get out.';
function vsLine(p) { var x = (S_().record.get('pool')[p.slug]) || null; return x ? ' You vs ' + p.name + ': ' + x[0] + '–' + x[1] + '.' : '' }
function pickerLine() {
  if (picker.rules) return RULES; var L = lineup(); if (!L) return '';
  return dots((L.grudge ? L.grudge.name + ' wants the rematch. ' : '') + '1 v 1: you vs ' + L.them[0].name + '. 2 v 2: you + ' + L.us[1].name + ' vs ' + L.them[0].name + ' + ' + L.them[1].name + '. Everyone in the water.' + vsLine(L.them[0]));
}
function openPicker() {
  if (!window.SJIn || !SJIn.panel || !S_()) { begin(LAST); return }
  if (hold || entering) return;
  picker.rules = 0; lineup();
  SJIn.panel.open('poolpong', {
    title: function () { return PP && PP.phase !== 'over' ? 'Pool pong · game on' : 'Pool pong' },
    line: pickerLine,
    chips: function () {
      var live = PP && PP.phase !== 'over', c = [];
      if (live) c.push({ k: 'keep', label: 'Keep playing', pri: 1 });
      if (PP && PP.phase === 'over') c.push({ k: 'again', label: 'Rematch · ' + (PP.mode === 'duo' ? '2 v 2' : PP.mode === 'king' ? 'King of the pool' : '1 v 1'), pri: 1 });
      c.push({ k: 'solo', label: '1 v 1 · in the water', pri: !live && !PP ? 1 : 0 }, { k: 'duo', label: '2 v 2 · in the water', pri: !live && !PP ? 1 : 0 }, { k: 'king', label: 'King of the pool', pri: !live && !PP ? 1 : 0 }, { k: 'faces', label: 'New faces' }, { k: 'rules', label: picker.rules ? 'Lineup' : 'House rules', on: !!picker.rules });
      if (live) c.push({ k: 'quit', label: 'Quit game' });
      if (inWater()) c.push({ k: 'out', label: 'Get out' });
      return c;
    },
    pick: function (k) {
      if (k === 'faces') { lineup(true); picker.rules = 0; SJIn.panel.paint(); return }
      if (k === 'rules') { picker.rules = !picker.rules; SJIn.panel.paint(); return }
      SJIn.panel.close(true);
      if (k === 'keep') return;
      if (k === 'quit') { endGame(); paint(); acts(); say2('Game called off. Still in the pool.', 2000); return }
      if (k === 'out') { out(); return }
      if (k === 'again') { begin(PP ? PP.mode : LAST, true); return }
      begin(k);
    },
    near: function (r, w) { return inWater() || !!(Fl() && w && O.outside(w) && Fl().poolD(w) < 2.2) }
  });
}

/* ---------- in / out ---------- */
function enter() {
  var w = O.W(); if (!w) return;
  if (!O.outside(w)) { w.lvl = 'f1'; spot(SP); SJHouse3D.walkTo && SJHouse3D.walkTo(SP[0], 15.45, 0, -8) }   /* from indoors: to the pool edge first */
  spot(SP); w.target = null; w.keys = {}; w.joy = null; w.mode = 'free'; w.glide = null;
  w.seat = { eye: EYE, label: 'Get out', stand: out, off: function () { if (IN) out() } }; IN = true; var Fc = Fl(); Fc && Fc.cones && Fc.cones(false);   /* cones off while you're in the water: they hid the cups */
  var B = Fl().BASE, yaw = Math.atan2(B.u - SP[0], B.v - SP[1]) * 180 / Math.PI, d = Math.hypot(SP[0] - w.u, SP[1] - w.v);
  if (O.REDUCE) { w.u = SP[0]; w.v = SP[1]; w.yaw = yaw; w.pitch = -31; entering = null }
  else entering = { t0: performance.now(), ms: Math.min(1500, 650 + d * 110), a: { u: w.u, v: w.v, yaw: w.yaw, pitch: w.pitch, eye: w.y + 1.6 }, b: { u: SP[0], v: SP[1], yaw: w.yaw + ((((yaw - w.yaw) % 360) + 540) % 360 - 180), pitch: -31, eye: EYE } };
  O.noise(380, 500, 0.08, 0.7);
  try { window.SJInv && SJInv.game && SJInv.game(true, ['pool_pong', 'pong_pool_win']) } catch (e) { }
  stageCls(true); SJHouse3D.req();
}
function out() {   /* Get out / Esc / walk: wade to the near edge and climb out */
  var w = O.W(), was = IN; endGame(); dry(); if (!w || !was) return;
  spot(SP); var u = SP[0], v = Math.min(SP[1], 16) - 0.55;
  w.seat = null; w.mode = 'free'; w.keys = {}; w.joy = null;
  if (SJHouse3D.walkTo) SJHouse3D.walkTo(u, v, 0, -8); else { w.u = u; w.v = v; w.yaw = 0; w.pitch = -8 }
  say2('Out of the pool.', 1600); SJHouse3D.req();
}
function dry() {   /* leave the water state (no move): figures, HUD, cups back */
  IN = false; entering = null; hold = null; var Fc = Fl(); Fc && Fc.cones && Fc.cones(true); O.meter.show(false); if (ring) ring.visible = false; arcV && arcV.show(false);
  figs.forEach(function (f) { f.g.visible = false });
  var S = S_(); S && S.board(null); stageCls(false); try { window.SJInv && SJInv.game && SJInv.game(false) } catch (e) { }
  if (window.SJIn && SJIn.panel && SJIn.panel.id === 'poolpong') SJIn.panel.close(true);
  if (Fl() && Fl().reset) Fl().reset(); acts();
}
function endGame() {   /* the game stops; you stay where you are */
  clearTimeout(aiT); clearTimeout(openT); fly = null; hold = null; PP = null;
  [ball, ring, splash].forEach(function (m) { if (m) m.visible = false }); arcV && arcV.show(false); O.meter.show(false);
  figs.forEach(function (f) { f.g.visible = false });
  var S = S_(); S && S.board(null);
}
function quit() { endGame(); if (IN) { paint(); acts() } }
function stageCls(on) { var st = document.querySelector('#sjHouse3d .h3-stage'); if (st && st.classList.contains('gm-on') !== on) st.classList.toggle('gm-on', on) }

/* ---------- a game ---------- */
var KING = { n: 0 };
function mkPl(p, me) { return { heat: 0, isl: 0, p: p, me: !!me, sk: S_() ? S_().skill(p.slug) : { p: 0.33 }, fig: null } }
function begin(mode, rematch, next) {
  var w = O.W(), S = S_(), F = Fl(); if (!w || !S || !F || !F.group) return false;
  if (w.beach || w.over) { say2('Head back to the house first.', 2000); return false }
  if (window.SJPong && SJPong.end) SJPong.end();
  if (window.SJDom && SJDom.end) SJDom.end();
  if (window.SJIn && SJIn.panel && SJIn.panel.id === 'poolpong') SJIn.panel.close(true);
  mode = mode === 'duo' || mode === 'king' ? mode : 'solo'; LAST = mode; if (mode === 'king' && !next) KING.n = 0;
  var L = mode === 'king' ? kingUp() : rematch && PP ? { us: PP.us.map(function (x) { return x.p }), them: PP.them.map(function (x) { return x.p }) } : lineup();
  endGame(); if (!inWater()) enter();
  var size = mode === 'duo' ? 2 : 1;
  PP = { gid: ++GID, mode: mode, us: [], them: [], team: 'us', shot: 0, hits: 0, phase: 'play', rr: { red: 0, blue: 0 }, gents: { red: 0, blue: 0 }, ot: 0, mine: 0, rIdx: 0, redeemFor: null, won: false, talk: null, talkT: 0, flash: null, flashT: 0, isl: null, bnc: 0 };
  for (var k = 0; k < size; k++) { PP.us.push(mkPl(L.us[k], k === 0)); PP.them.push(mkPl(L.them[k])) }
  if (!rematch) LINEUP = null;
  F.reset(); if (mode === 'king') ['red', 'blue'].forEach(function (s) { F.rack(s, F.rackPts(s, 6)) }); placeFigs(); startTurn('us'); if (mode === 'king') flash('Next up: ' + L.them[0].name);
  var opp = PP.them.map(function (x) { return x.p.name }).join(' and ');
  say2((rematch ? 'Rematch. ' : '') + (mode === 'duo' ? 'You and ' + PP.us[1].p.name + ' vs ' + opp + '. One ball each.' : 'You vs ' + opp + '. Two balls a turn.') + ' Hit the blue cups. You first.' + (rematch ? '' : ' Esc gets you out.'), 3600);
  talk('them', 'start', 1); paint(); acts(); SJHouse3D.req();
  return true;
}
function kingUp() { var S = S_(), me = S.me(), L = S.people().filter(function (x) { return x.slug !== me.slug }).sort(function (a, b) { return S.skill(a.slug).p - S.skill(b.slug).p }); return { us: [me], them: [L[Math.min(KING.n, L.length - 1)]] } }
function placeFigs() {
  figs.forEach(function (f) { f.g.visible = false }); if (!PP) return; var n = 0;
  function put(pl, role) { var f = figs[n++]; if (!f) return; pl.fig = f.set(pl.p); f.base = FIGB; f.role = role; f.g.visible = true }
  PP.us.forEach(function (pl) { if (!pl.me) put(pl, 'mate') });
  PP.them.forEach(function (pl, i) { put(pl, PP.them.length > 1 ? (i ? 'oR' : 'oL') : 'o') });
}
function figPos(f, out) {   /* where a figure stands this frame: your teammate stays put, the far end follows the float */
  if (f.role === 'mate') { Fl().toWorld(-0.8, 0.42, out); return out }
  Fl().toWorld(f.role === 'oL' ? -0.62 : f.role === 'oR' ? 0.16 : -0.25, -1.42, out); return out;   /* shifted west, clear of the donut (and whoever is lounging on it) */
}
function left(side) { var n = 0; Fl().cups().forEach(function (c) { if (c.side === side && c.on) n++ }); return n }
function shooter() { if (!PP) return null; var T = PP[PP.team]; if (PP.phase === 'redemption') return T[PP.rIdx] || null; return T[PP.shot % T.length] }
function other(t) { return t === 'us' ? 'them' : 'us' }
function startTurn(team) {
  PP.team = team; PP.shot = 0; PP.hits = 0;
  if (team === 'them') aiRack();
  paint(); acts(); queueAI();
}
function queueAI(ms) {
  clearTimeout(aiT); if (!PP || PP.phase === 'over') return; var sh = shooter(); if (!sh || sh.me) return;
  var g = PP.gid; aiT = setTimeout(function () { if (PP && PP.gid === g) aiThrow() }, ms || (O.REDUCE ? 600 : PP.team === 'us' ? 400 : 700));
}
/* re-racks: one per side per game, into the tightest shape for what's left; gents at 2 is automatic */
function rackable(side) { var n = left(side); return !!(PP && PP.phase === 'play' && !PP.rr[side] && SHAPES[n] && !(PP.mode === 'king' && n >= 6)) }
function canRack() { var sh = shooter(); return !!(PP && PP.team === 'us' && sh && sh.me && !fly && !hold && !entering && rackable('blue')) }
function doRack(side) { var n = left(side); Fl().rack(side, Fl().rackPts(side, n)); PP.rr[side] = 1; O.blip(520, 60, 'triangle', 0.05); flash('Re-rack') }
function callRack() { if (!canRack()) return; doRack('blue'); talk('them', 'rerackMe'); paint(); acts(); bandShow(false) }
function aiRack() { var n = left('red'); if (rackable('red') && n <= 6 && Math.random() < 0.6) { doRack('red'); say2(PP.them[0].p.name + ' calls the re-rack on your cups.', 1800); talk('them', 'rerack', 1) } }
function gents(side) { if (!PP || PP.gents[side] || left(side) !== 2) return; PP.gents[side] = 1; Fl().rack(side, Fl().rackPts(side, 2)); flash('Gents') }
function flash(t) { if (PP) { PP.flash = t; PP.flashT = performance.now() } }

/* trash talk: dry, from the real people in the game */
var TALK = {
  start: ['Let\'s go.', 'Loser finishes the cooler.', 'Don\'t hit the cooler.', 'Shoot whenever.'],
  hitMe: ['Lucky.', 'That was the float, not you.', 'Fine.', 'Whatever.', 'Okay.'],
  missMe: ['Nope.', 'Water.', 'Not even close.', 'Bro, the cups are right there.', 'Nice.'],
  hitThem: ['Drink.', 'Your move.', 'Let\'s go.', 'Drink up.', 'Another one.'],
  rerack: ['Re-rack. Tighten it up.', 'Calling it. Re-rack.'],
  rerackMe: ['Doesn\'t matter.', 'Won\'t help.'],
  redemption: ['Redemption.', 'Make them all.'],
  win: ['Finish it.', 'GG.', 'Too easy.'],
  lose: ['Run it back.', 'The float moved.', 'Again.']
};
function talk(team, k, force) {
  return;   /* people don't narrate the game */
  var L = PP[team].filter(function (x) { return !x.me }); if (!L.length) return;
  var p = pick(L).p, lines = TALK[k]; if (!lines) return; PP.talk = { name: p.name, color: p.color, text: pick(lines) }; PP.talkT = performance.now();
}

/* ---------- scoreboard ---------- */
function paint() {
  var S = S_(); if (!S) return;
  if (!PP) { if (inWater()) S.board({ mode: 'Pool pong', a: { n: '–', dots: [S.me().color] }, b: { n: '–', dots: [] }, turn: { text: 'No game' }, note: 'M or Pick a game · Esc gets you out' }); else S.board(null); return }
  var now = performance.now(), sh = shooter(), mode = 'Pool pong · ' + (PP.mode === 'duo' ? '2 v 2' : PP.mode === 'king' ? 'King of the pool' : '1 v 1') + (PP.ot ? ' · overtime' : '');
  var turn = PP.phase === 'over' ? { text: PP.won ? 'You win' : 'You lose' } : sh && sh.me ? { text: PP.phase === 'redemption' ? 'Redemption: you' : 'Your shot', color: sh.p.color } : sh ? { text: (PP.phase === 'redemption' ? 'Redemption: ' : '') + sh.p.name + '\'s shot', color: sh.p.color } : { text: '' };
  var note = PP.phase === 'over' ? 'Rematch, M for modes, or Get out' : PP.phase === 'redemption' ? 'Redemption: a hit gets the ball back' : PP.team === 'us' ? 'Blue is yours · ball ' + Math.min(PP.shot + 1, PER_TURN) + ' of ' + PER_TURN + '' : 'They\'re aiming at red';
  S.board({ mode: mode, side: PP.phase === 'over' ? '' : PP.team === 'us' ? 'a' : 'b', a: { n: left('red'), dots: PP.us.map(function (x) { return x.p.color }) }, b: { n: left('blue'), dots: PP.them.map(function (x) { return x.p.color }) },
    turn: turn, note: note, flash: PP.flash && now - PP.flashT < 1600 ? PP.flash : null, talk: PP.talk && now - PP.talkT < 4200 ? PP.talk : null });
  stageCls(true);
}

/* ---------- your throw ---------- */
var DMIN = 0.9, DMAX = 3.1, PER = 3000;
function from(w, out) { var y = w.yaw * Math.PI / 180; out[0] = w.u + Math.sin(y) * 0.25; out[1] = w.v + Math.cos(y) * 0.25; out[2] = EYE - 0.1; return out }
var L0 = [0, 0, 0], LP = [0, 0];
function landAt(w, p, now, out) {
  var y = w.yaw * Math.PI / 180, D = DMIN + (DMAX - DMIN) * p, S = S_(), side = S ? Math.tan(S.wobble(now / 1000, 0)) * D : 0, along = S ? S.wobble(now / 1000, 1) * D * 0.6 : 0; from(w, L0);
  out[0] = L0[0] + Math.sin(y) * (D + along) + Math.cos(y) * side; out[1] = L0[1] + Math.cos(y) * (D + along) - Math.sin(y) * side; return out;
}
/* island: a live cup with no live neighbour. Called with I, once per player per game */
function islands(side) { var L = Fl().cups().filter(function (c) { return c.on && c.side === side }); if (L.length < 2) return []; return L.filter(function (c) { return !L.some(function (d) { return d !== c && Math.hypot(d.x - c.x, d.z - c.z) < 0.16 }) }) }
function canIsl() { return !!(myShot() && !hold && PP.phase === 'play' && !PP.us[0].isl && islands('blue').length) }
function islandCall() { if (!canIsl()) return; var I = islands('blue'), k = I.indexOf(PP.isl); if (k === I.length - 1 && k >= 0) PP.isl = null; else PP.isl = I[k + 1]; flash(PP.isl ? 'Island' : ''); O.blip(700, 60, 'triangle', 0.05); paint(); acts(); SJHouse3D.req() }
/* a skipped ball can be swatted while it's hopping */
function swat(f, pl) { if (!f || fly !== f || f.leg !== 2 || f.ph !== 'arc') return false; var b = ball.position; f.ph = 'skip'; f.leg = 0; f.tD = pclk(); f.su = b.x; f.sv = -b.z; f.yT = b.y; var s = Math.random() < 0.5 ? -1 : 1, g = Fl().group.rotation.y; f.eu = f.su + Math.cos(g) * s * 1.1; f.ev = f.sv + 0.3; f.swat = 0; O.blip(260, 70, 'square', 0.08); SJ.buzz && SJ.buzz(10); flash('Swatted'); if (pl && pl.fig) pl.fig.throw(); if (!pl) { var S = S_(); S && S.stats.add('pool', { sw: 1 }) } acts(); return true }
/* the ball's own clock: slows down as it drops on the last cup */
var PSLO = 0;
function pclk() { return performance.now() - PSLO }
function pslow(f) { if (O.REDUCE || !PP || f.ph !== 'arc' || f.leg === 1 || left(f.target) !== 1) return 1; var k = (pclk() - f.t0) / 1000 / f.tf; return k > 0.5 && cupNear(f.lu, f.lv, f.target, 0.09) ? 0.3 : 1 }
function myShot() { var sh = shooter(); return !!(PP && PP.phase !== 'over' && sh && sh.me && !fly && !entering) }
function down() { if (!myShot()) return; hold = { t0: performance.now(), p: 0 }; bandShow(true); acts(); SJHouse3D.req() }
function up(cancelled) {
  if (!hold) return; var w = O.W(), p = hold.p, t0 = hold.t0; hold = null; O.meter.show(false); ring.visible = false; arcV && arcV.show(false); acts();
  if (!w || cancelled || !myShot() || O.quick(t0)) return;
  throwIt(w, p);
}
function bandShow(on) {   /* the band = the blue cups' distance along where you look */
  if (on === false && !hold) return; var w = O.W(); if (!w) return; from(w, L0); var lo = 9, hi = 0;
  Fl().cups().forEach(function (c) { if (c.side !== 'blue' || !c.on) return; Fl().cupWorld(c, V); var d = Math.hypot(V.x - L0[0], -V.z - L0[1]); lo = Math.min(lo, d); hi = Math.max(hi, d) });
  if (lo > hi) { lo = 1.8; hi = 2.2 } O.meter.show(true, [(lo - 0.05 - DMIN) / (DMAX - DMIN), (hi + 0.05 - DMIN) / (DMAX - DMIN)]);
}
function throwIt(w, p) {
  var me = PP.us[0]; from(w, L0); landAt(w, p, performance.now(), LP); launch(L0[0], L0[2], L0[1], LP[0], LP[1], 'blue', me, PP.bnc, PP.isl); if (PP.isl) { me.isl = 1; PP.isl = null } PP.bnc = 0;
  PP.mine++; var S = S_(); S && S.stats && S.stats.add('pool', { t: 1 }); O.noise(90, 2400, 0.05, 0.6); SJ.buzz && SJ.buzz(4); acts();
}
function onDeckL(l) { return Math.abs(l[0]) < 0.55 && Math.abs(l[1]) < 0.92 }
function launch(x0, y0, v0, lu, lv, target, pl, bnc, isl) {
  var D = Math.hypot(lu - x0, lv - v0), tf = 0.38 + 0.12 * D, yT = WATER + Fl().TOP + 0.06;
  Fl().local(lu, lv, A2); var loc = onDeckL(A2) ? [A2[0], A2[1]] : null;   /* headed for the deck: lock the spot on the float, so drift can't steal it */
  fly = { isl: isl || null, b: !!bnc, t0: pclk(), tf: tf, x0: x0, y0: y0, v0: v0, lu: lu, lv: lv, loc: loc, vy: (yT - y0 + 0.5 * GRAV * tf * tf) / tf, yT: yT, target: target, pl: pl, ph: 'arc', gid: PP.gid };
  ball.visible = true; SJHouse3D.req();
  if (bnc) {   /* skip shot: down onto the water short of the float, then a long hop to where you aimed */
    var q = fly, wk = 0.22; q.leg = 1; q.fu = lu; q.fv = lv; q.wu = x0 + (lu - x0) * wk; q.wv = v0 + (lv - v0) * wk; q.t1 = 0.3; q.vy1 = (WATER - y0 + 0.5 * GRAV * 0.09) / 0.3;
  }
  if (O.REDUCE) { fly.t0 -= tf * 1000 }
}
/* the cup (on the target side) closest to (u, v) right now, in yard u/v */
function cupNear(u, v, side, rad) {
  var best = null, bd = rad;
  Fl().cups().forEach(function (c) { if (!c.on || c.side !== side) return; Fl().cupWorld(c, V); var d = Math.hypot(V.x - u, -V.z - v); if (d < bd) { bd = d; best = c } });
  return best;
}
function flyStep(now) {
  var f = fly; if (!PP || f.gid !== PP.gid) { fly = null; ball.visible = false; return }
  if (f.leg === 1) {
    var t1 = (now - f.t0) / 1000, k1 = Math.min(1, t1 / f.t1); ball.position.set(f.x0 + (f.wu - f.x0) * k1, f.y0 + f.vy1 * t1 - 0.5 * GRAV * t1 * t1, -(f.v0 + (f.wv - f.v0) * k1));
    if (k1 < 1) return;
    var sc = f.pl.me ? 0.05 : 0.02, ju = (Math.random() - 0.5) * sc, jv = (Math.random() - 0.5) * sc; f.leg = 2; f.lu = f.fu + ju; f.lv = f.fv + jv;
    Fl().local(f.lu, f.lv, A2); f.loc = onDeckL(A2) ? [A2[0], A2[1]] : null;
    f.x0 = f.wu; f.v0 = f.wv; f.y0 = WATER; f.t0 = now; f.tf = 0.62; f.vy = (f.yT - f.y0 + 0.5 * GRAV * f.tf * f.tf) / f.tf; O.noise(140, 1400, 0.08, 0.7); if (window.SJPong && SJPong.splash) SJPong.splash(f.wu, f.wv, false, WATER + 0.02);
    if (f.target === 'red') { f.swat = 1; acts() } else { var dp = pick(PP.them); if (Math.random() < 0.05 + dp.sk.p * 0.3) setTimeout(function () { swat(f, dp) }, 220 + Math.random() * 200) }
    return;
  }
  if (f.ph === 'arc') {
    if (f.loc) { Fl().toWorld(f.loc[0], f.loc[1], A2); f.lu = A2[0]; f.lv = A2[1] }
    var t = (now - f.t0) / 1000;
    if (t < f.tf) { var k = t / f.tf; ball.position.set(f.x0 + (f.lu - f.x0) * k, f.y0 + f.vy * t - 0.5 * GRAV * t * t, -(f.v0 + (f.lv - f.v0) * k)); return }
    var c = cupNear(f.lu, f.lv, f.target, 0.046);
    if (c) { f.ph = 'drop'; f.c = c; f.tD = now; return }
    Fl().local(f.lu, f.lv, A2);
    if (onDeckL(A2)) {   /* on the deck: skip off the side into the water */
      var rim = cupNear(f.lu, f.lv, f.target, 0.075);
      f.ph = 'skip'; f.tD = now; f.su = f.lu; f.sv = f.lv; var a = Math.atan2(f.lu - Fl().group.position.x, f.lv + Fl().group.position.z);
      f.eu = f.lu + Math.sin(a) * 0.7; f.ev = f.lv + Math.cos(a) * 0.7; O.blip(1700, 30, 'square', 0.04);
      say(f, rim ? 'rim' : 'deck'); return;
    }
    land(f, now); return;
  }
  if (f.ph === 'skip') {
    var k2 = Math.min(1, (now - f.tD) / 420); ball.position.set(f.su + (f.eu - f.su) * k2, f.yT + Math.sin(k2 * Math.PI) * 0.12 - k2 * (f.yT - WATER), -(f.sv + (f.ev - f.sv) * k2));
    if (k2 >= 1) { f.lu = f.eu; f.lv = f.ev; land(f, now, true) } return;
  }
  if (f.ph === 'drop') {
    var k3 = Math.min(1, (now - f.tD) / 150); Fl().cupWorld(f.c, V); ball.position.set(V.x, V.y - k3 * 0.05, V.z);
    if (k3 >= 1) { ball.visible = false; fly = null; sunk(f) } return;
  }
  if (f.ph === 'float') {
    var k4 = (now - f.tD) / 1000; ball.position.set(f.lu, WATER + 0.012 + Math.sin(k4 * 5) * 0.004, -f.lv);
    splash.scale.setScalar(1 + k4 * 4); splash.material.opacity = Math.max(0, 0.8 - k4 * 0.9); splash.visible = k4 < 0.9;
    if (k4 > 0.75) { ball.visible = false; splash.visible = false; fly = null; next(f, false) } return;
  }
}
function land(f, now, quiet) {
  f.ph = 'float'; f.tD = now; splash.position.set(f.lu, WATER + 0.004, -f.lv); splash.scale.setScalar(1); splash.visible = !O.REDUCE;
  O.noise(220, 900, 0.07, 0.6); if (!quiet) say(f, 'water');
}
function say(f, k) {
  if (!f.pl.me) { say2(f.pl.p.name + (k === 'rim' ? ' rims out.' : k === 'deck' ? ' skips it off the float.' : ' misses. Splash.'), 1500); if (f.target === 'red') talk('us', 'missMe'); return }
  say2(k === 'rim' ? 'Rimmed out. Into the pool.' : k === 'deck' ? 'Off the deck. Into the pool.' : pick(['Splash.', 'In the pool.', 'Water.']), 1500);
  talk('them', 'missMe');
}
function sunk(f) {
  var S = S_(), side = f.target, pl = f.pl, two = (f.b && f.leg === 2) || (f.isl && f.isl === f.c), took = 1; Fl().cupWorld(f.c, V); if (window.SJPong && SJPong.splash) SJPong.splash(V.x, -V.z, two, V.y + 0.02);
  Fl().cupOn(f.c, false); O.blip(320, 140, 'sine', 0.14, 110); O.noise(120, 700, 0.06, 1.2);
  if (two) { var rest = Fl().cups().filter(function (c) { return c.on && c.side === side }).sort(function (a, b) { return Math.abs(b.z) - Math.abs(a.z) }); if (rest.length) { Fl().cupOn(rest[0], false); took = 2 } flash(took === 2 ? (f.b ? 'Skipped it in · 2 cups' : 'Island · 2 cups') : 'In') }
  if (pl.me) { var ht = Math.min(6, pl.heat); O.blip(523 * Math.pow(1.122, ht * 2), 110, 'triangle', 0.07) }
  O.noise(420, 900, side === 'blue' ? 0.05 : 0.025, 0.4); SJ.buzz && SJ.buzz([8, 30, 12]);
  var defenders = side === 'blue' ? PP.them : PP.us, n = left(side);
  if (S) defenders.forEach(function (d) { if (d.me) S.drink(0.4 * took, 'pool pong'); else S.sip(d.p.slug, 0.04 * took) });
  if (pl.me) { S && S.stats && S.stats.add('pool', { h: 1, c: took }); S && S.quest('pool_pong', 1); say2((n ? pick(['Cup.', 'In.', 'Wet. Counts.']) + ' ' + PP.them.map(function (x) { return x.p.name }).join(' and ') + ' drink' + (PP.them.length > 1 ? '' : 's') + '. ' + n + ' left.' : 'Last cup.'), 2200); talk('them', 'hitMe') }
  else if (side === 'blue') { say2(pl.p.name + ' hits. ' + n + ' left.', 2000); pl.fig && pl.fig.cheer() }
  else { say2(pl.p.name + ' hits. You drink. ' + n + ' left.', 2200); pl.fig && pl.fig.cheer(); talk('them', 'hitThem') }
  gents(side);
  next(f, true);
}
function next(f, hit) {
  if (!PP || PP.phase === 'over') return; var side = f.target, sh0 = f.pl, hot = false;
  if (!sh0.me) { try { S_().npc.add('pool', sh0.p.slug, { t: 1, h: hit ? 1 : 0 }) } catch (e) { } }
  if (hit) { sh0.heat++; hot = sh0.heat >= 3 && PP.phase === 'play'; if (sh0.heat === 2) flash(sh0.me ? 'Heating up' : sh0.p.name + ' is heating up'); else if (sh0.heat === 3) flash(sh0.me ? 'On fire · shoot until you miss' : sh0.p.name + ' is on fire') } else sh0.heat = 0;
  if (PP.phase === 'redemption') {
    if (hit) { if (!left(side)) { overtime(); return } var rs = shooter(); say2((rs && rs.me ? 'You hit' : (rs ? rs.p.name : 'They') + ' hits') + '. Ball back.', 1600); paint(); acts(); queueAI(); return }
    PP.rIdx++; if (PP.rIdx >= PP[PP.team].length) { over(PP.redeemFor === 'us'); return }
    paint(); acts(); queueAI(); return;
  }
  if (!left(side)) { cleared(); return }
  if (hot) { paint(); acts(); queueAI(); return }   /* on fire: same shooter again */
  if (hit) PP.hits++;
  PP.shot++; if (PP.shot >= PER_TURN && PP.hits >= PER_TURN) { flash('Balls back'); startTurn(PP.team) }   /* both balls in: same side again */
  else if (PP.shot >= PER_TURN) startTurn(other(PP.team)); else { paint(); acts(); queueAI() }
}
function cleared() {   /* the shooting side cleared: the other side gets redemption */
  var winners = PP.team; PP.phase = 'redemption'; PP.redeemFor = winners; PP.team = other(winners); PP.rIdx = 0; PP.shot = 0;
  say2(winners === 'us' ? 'Last cup. They get redemption.' : 'Your last cup. Redemption: hit and you get the ball back.', 3000);
  talk(winners === 'us' ? 'them' : 'us', 'redemption'); paint(); acts(); queueAI(1500);
}
function overtime() {
  PP.ot++; PP.phase = 'play'; PP.gents = { red: 0, blue: 0 };
  Fl().rack('red', Fl().rackPts('red', 3)); Fl().rack('blue', Fl().rackPts('blue', 3));
  say2('Redemption cleared them. Overtime: 3 cups each.', 2800); flash('Overtime');
  startTurn(PP.redeemFor);
}
function over(won) {
  var S = S_(); PP.phase = 'over'; PP.won = won; clearTimeout(aiT); hold = null; O.meter.show(false);
  var us = PP.us.map(function (x) { return x.p.slug }), them = PP.them.map(function (x) { return x.p.slug }), lad = null;
  if (S) {
    (won ? PP.them : PP.us).forEach(function (d) { if (d.me) S.drink(0.6, 'pool pong loss'); else S.sip(d.p.slug, 0.06) });
    S.stats && S.stats.add('pool', { won: !!won }); PP.us.concat(PP.them).forEach(function (x) { if (!x.me && S.npc) S.npc.add('pool', x.p.slug, { g: 1, w: (PP.us.indexOf(x) >= 0) === !!won ? 1 : 0 }) });
    try { lad = S.ladAdd ? S.ladAdd(us, them, !!won, 'pool') : null } catch (e) { }
    S.record.add(them, won, 'pool');
    if (won) { if (left('red') >= 7 && PP.mode !== 'king') { try { window.SJMaster && SJMaster.hit('m_pool', 1) } catch (e) { } } S.quest('pong_pool_win', 1); S.confetti(R3.r, R3.yard, SP[0], 1.0, -SP[1] - 0.8, PP.them.map(function (x) { return x.p.color }).concat(['#FFFFFF', '#F6D46B', '#1F4FA8'])) }
  }
  var names = PP.them.map(function (x) { return x.p.name }).join(' and '), lt = lad && lad.d ? ' Ladder ' + (lad.d > 0 ? '+' : '') + lad.d + (lad.to !== lad.from ? ', now #' + lad.to : '') + '.' : '';
  say2((won ? 'You win. ' + PP.mine + ' throws. ' + names + ' finish' + (PP.them.length > 1 ? '' : 'es') + ' the cooler.' : names + ' win' + (PP.them.length > 1 ? '' : 's') + '. You drink what\'s left.') + lt, 3800);
  talk('them', won ? 'lose' : 'win', 1); if (!won) PP.them.forEach(function (x) { x.fig && x.fig.cheer() });
  try { document.dispatchEvent(new CustomEvent('sj:game', { detail: { game: 'poolpong', ev: won ? 'win' : 'loss' } })) } catch (e) { }
  if (PP.mode === 'king') {
    if (won) { KING.n++; try { S.stats.x('pking', KING.n) } catch (e) { } flash(KING.n + ' in a row') } else flash('You beat ' + KING.n);
    paint(); acts();
    if (won && KING.n < 11) { var gk = PP.gid; clearTimeout(openT); openT = setTimeout(function () { if (PP && PP.gid === gk && inWater()) begin('king', false, true) }, 3400); return }
  }
  paint(); acts();
  var g = PP.gid; clearTimeout(openT); openT = setTimeout(function () { if (PP && PP.gid === g && PP.phase === 'over' && inWater() && !(window.SJIn && SJIn.panel && SJIn.panel.id)) openPicker() }, 2200);
}
/* AI throws (opponents, and your teammate in 2 v 2): a random live cup; skill drops as they drink */
function aiThrow() {
  if (!PP || PP.phase === 'over' || fly) return; var sh = shooter(); if (!sh || sh.me) return;
  if (window.SJIn && SJIn.panel && SJIn.panel.id === 'poolpong') { queueAI(700); return }   /* the menu is up: they wait */
  var side = PP.team === 'us' ? 'blue' : 'red', list = Fl().cups().filter(function (c) { return c.on && c.side === side }); if (!list.length) return;
  var S = S_(), lv = S && S.level ? S.level(sh.p.slug) : 0, c = pick(list), hit = Math.random() < sh.sk.p * 0.9 * (1 - lv * 0.35); Fl().cupWorld(c, V);
  var a = Math.random() * 6.283, off = hit ? 0.01 : 0.07 + Math.random() * 0.3, isl = null, sk = Math.random() < 0.1;
  if (PP.phase === 'play' && !sh.isl && !sk) { var I = islands(side); if (I.length && Math.random() < 0.5) { isl = pick(I); sh.isl = 1; Fl().cupWorld(isl, V); flash(sh.p.name + ' calls island') } }
  var lu = V.x + Math.cos(a) * off, lv2 = -V.z + Math.sin(a) * off;
  figPos(sh.fig || { role: 'o' }, A2); var tu = lu - A2[0], tv = lv2 - A2[1], tl = Math.hypot(tu, tv) || 1;
  launch(A2[0] + tu / tl * 0.25, WATER + 0.5, A2[1] + tv / tl * 0.25, lu, lv2, side, sh, sk, isl);
  sh.fig && sh.fig.throw(); O.noise(90, 2400, 0.04, 0.6); paint(); acts();
}

/* ---------- buttons over the pill (touch + mouse) ---------- */
var ACTS_EL = null;
function acts() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  if (!ACTS_EL || !st.contains(ACTS_EL)) {
    ACTS_EL = document.createElement('div'); ACTS_EL.className = 'gm-acts pp-acts'; ACTS_EL.hidden = true; st.appendChild(ACTS_EL);
    ACTS_EL.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation() });
    ACTS_EL.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); var k = b.dataset.k;
      if (k === 'isl') islandCall(); else if (k === 'bnc') { if (PP) { PP.bnc = PP.bnc ? 0 : 1; acts() } } else if (k === 'sw') swat(fly, null); else if (k === 'in' || k === 'mn') openPicker(); else if (k === 'rr') callRack(); else if (k === 'out') out();
      try { st.focus({ preventScroll: true }) } catch (x) { } SJHouse3D.req();
    });
  }
  var w = O.W(), B = [], fine = !(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  if (inWater()) {
    if (!entering && !hold) {
      if (PP && PP.phase !== 'over' && canRack()) B.push(['rr', fine ? 'Call re-rack · R' : 'Call re-rack', 1]);
      if (fly && fly.swat && fly.leg === 2) B.push(['sw', fine ? 'Swat! · Space' : 'Swat!', 1]);
      if (canIsl()) B.push(['isl', PP.isl ? 'Island called' : fine ? 'Call island · I' : 'Call island', PP.isl ? 2 : 0]);
      if (myShot()) B.push(['bnc', PP.bnc ? 'Skip shot: on' : fine ? 'Skip shot · Shift' : 'Skip shot', PP.bnc ? 2 : 0]);
      B.push(['mn', (PP && PP.phase !== 'over' ? 'Menu' : 'Modes') + (fine ? ' · M' : ''), 0]);
    }
  } else if (w && atEdge(w) && facingFloat(w) && !O.gliding()) B.push(['in', fine ? 'Pool pong · P' : 'Pool pong', 1]);
  var h = B.map(function (b) { return '<button type="button" data-k="' + b[0] + '" class="' + (b[2] === 1 ? 'pri' : b[2] === 2 ? 'on' : '') + '">' + b[1] + '</button>' }).join('');
  if (ACTS_EL._h !== h) { ACTS_EL._h = h; ACTS_EL.innerHTML = h } if (ACTS_EL.hidden !== !h) ACTS_EL.hidden = !h;
}
SJHouse3D.key(function (e, down) {
  var w = O.W(); if (!w) return false; var k = (e.key || '').toLowerCase();
  if (inWater()) {
    if (k === 'escape') { if (down && !e.repeat) out(); return true }
    if (k === ' ' && fly && fly.swat) { if (down && !e.repeat) swat(fly, null); return true }
    if (k === 'i' && PP && PP.phase === 'play') { if (down && !e.repeat) islandCall(); return true }
    if (k === 'shift' && PP) { if (down && !e.repeat && myShot()) { PP.bnc = 1; acts() } else if (!down && !hold) { PP.bnc = 0; acts() } return true }
    if (k === 'm') { if (down && !e.repeat) openPicker(); return true }
    if (k === 'r' && down && canRack()) { if (!e.repeat) callRack(); return true }   /* otherwise R is look-up, as usual */
    return false;
  }
  if (k === 'p' && atEdge(w) && !(window.SJIn && SJIn.panel && SJIn.panel.id)) { if (down && !e.repeat) openPicker(); return true }
  return false;
});

/* ---------- per frame ---------- */
var aT = 0, bT = 0, lastT = 0;
O.tick(function (r, now) {
  if (!R3) return false; var more = false, w = r.walk;
  if (entering && w) {
    var k = Math.min(1, (now - entering.t0) / entering.ms), e = O.ease(k), a = entering.a, b = entering.b;
    w.u = a.u + (b.u - a.u) * e; w.v = a.v + (b.v - a.v) * e; w.yaw = a.yaw + (b.yaw - a.yaw) * e; w.pitch = a.pitch + (b.pitch - a.pitch) * e; if (w.seat) w.seat.eye = a.eye + (b.eye - a.eye) * e;
    if (k >= 1) { entering = null; acts() } more = true;
  }
  if (IN && (!w || w.beach || !w.seat || w.seat.stand !== out)) { endGame(); dry(); return more }   /* something else took you out (beach, another seat): clean up */
  if (!IN) { if (PP) endGame(); if (now - aT > 250) { aT = now; acts() } return more }
  if (PP && Fl().group) {
    for (var i = 0; i < figs.length; i++) { var f = figs[i]; if (!f.g.visible) continue; figPos(f, A2); f.g.position.set(A2[0], f.base, -A2[1]); f.g.rotation.y = Fl().group.rotation.y + (f.role === 'mate' ? Math.PI : 0); if (f.tick(now)) more = true }
  }
  if (hold && w) {
    if (!myShot()) { hold = null; O.meter.show(false); ring.visible = false; arcV && arcV.show(false) }
    else {
      hold.p = O.tri(hold.t0, now, window.SJMaster && SJMaster.on() ? PER * 0.7 : PER); O.meter.paint(hold.p); landAt(w, hold.p, now, LP);
      Fl().local(LP[0], LP[1], A2); var onDeck = onDeckL(A2), c = onDeck && cupNear(LP[0], LP[1], 'blue', 0.046);
      ring.visible = true; ring.position.set(LP[0], WATER + (onDeck ? Fl().TOP + (c ? 0.05 : 0.004) : 0.006), -LP[1]);
      var col = c ? RING_ON : RING_C; if (ring.material.userData.c !== col) { ring.material.userData.c = col; ring.material.color.set(col) }
      if (arcV && (PP.bnc || (window.SJMaster && SJMaster.on()))) arcV.show(false); else if (arcV && PP.mine > 0) { from(w, L0); var D = Math.hypot(LP[0] - L0[0], LP[1] - L0[1]), tf = 0.38 + 0.12 * D, yT = WATER + Fl().TOP + 0.06, vy = (yT - L0[2] + 0.5 * GRAV * tf * tf) / tf;
        arcV.set(function (q, o) { var t = q * tf; o[0] = L0[0] + (LP[0] - L0[0]) * q; o[1] = L0[2] + vy * t - 0.5 * GRAV * t * t; o[2] = -(L0[1] + (LP[1] - L0[1]) * q) }, AP); arcV.show(true) }
      more = true;
    }
  }
  var sl = fly ? pslow(fly) : 1; if (sl < 1) PSLO += (now - (lastT || now)) * (1 - sl); lastT = now;
  if (fly) { flyStep(pclk()); more = true }
  if (window.SJPong && SJPong.fx && inWater()) { var shf = shooter(); SJPong.fx({ t: now, zoom: O.REDUCE ? 1 : sl < 1 ? 1.6 : hold ? 1.45 : PP && PP.phase !== 'over' && myShot() ? 1.15 : 1, pos: fly && ball.visible && fly.ph === 'arc' ? [ball.position.x, ball.position.y, -ball.position.z] : null, hot: !!(shf && shf.heat >= 3) }) }
  if (islM) { var mk = PP && PP.isl && PP.isl.on; if (mk) { Fl().cupWorld(PP.isl, V); islM.position.set(V.x, V.y + 0.015, V.z); var ps = 1 + (O.REDUCE ? 0 : Math.sin(now / 160) * 0.12); islM.scale.set(ps, ps, ps); more = true } if (islM.visible !== !!mk) islM.visible = !!mk }
  if (now - bT > 400) { bT = now; paint() }
  if (now - aT > 250) { aT = now; acts() }
  if (S_() && S_().confTick(now)) more = true;
  O.ambient(r);
  return more;
});

/* quests: pool_pong (sink one) lives in r3-sys; the win is ours. Deferred so it lands after the quest file's own defines. */
(window.SJSysQ = window.SJSysQ || []).push(function () { setTimeout(function () { try { var Q = window.SJQuest; if (!Q || !Q.define) return;
  Q.define('pong_pool_win', { t: 'Win a game of pool pong', reward: 'medalla', hint: 'Pool edge out back: Pool pong (or P). The pong table has a Pool pong chip too.' });
  Q.define('pool_pong', { hint: 'Pool edge out back: Pool pong (or P). You throw from the water at the blue cups.' });
} catch (e) { } }, 0) });

window.SJPoolPong = { on: on, inWater: inWater, go: function (mode) { return begin(mode || LAST) }, pick: openPicker, start: function (again) { return begin(LAST, !!again && !!PP) }, out: out, quit: quit,
  test: function (p) { var w = O.W(); if (w && myShot()) throwIt(w, p == null ? 0.5 : p) }, state: function () { return PP }, rack: callRack, canRack: canRack,
  skipAI: function () { clearTimeout(aiT); aiThrow() } };
