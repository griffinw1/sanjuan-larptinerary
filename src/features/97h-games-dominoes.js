/* 97h-games-dominoes: dominoes at the gazebo table, the house game of Puerto Rico. 2 v 2 partners: you + the person across
   from you vs the two at your sides, all from the trip. Double-six set, 7 tiles each, first hand opens with the double six,
   then the last hand's winner leads. Play a tile on either end or pass. Hand ends when someone goes out (their team scores
   every pip left in all four hands; going out on a tile that fits both ends = Capicú, +25) or when nobody can play (tranque:
   the lowest hand wins it for their team). Match to 100, or one quick hand.
   Walk up → "Play dominoes" → you sit in a tub chair (SJSit) and your hand is in the sheet (SJIn.panel); the line of play is
   on the table in 3D (28 small meshes, one face atlas, drawn once). Quest `dominoes` (defined here) on a won hand. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var Gm = function () { return window.SJGames };
var TBL = { u: 2.525, v: 10.75, y: 0.535, half: 0.27 }, TW = 0.05, TH = 0.025, TD = 0.009;
var D = null, M3 = null, aiT = 0;

/* ---------- 3D: 28 tiles, ivory with a face from one atlas ---------- */
function atlas(T) {
  var c = document.createElement('canvas'), W = 128, H = 64; c.width = W * 7; c.height = H * 4; var x = c.getContext('2d');
  var PIPS = { 0: [], 1: [[.5, .5]], 2: [[.25, .25], [.75, .75]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.25, .25], [.75, .25], [.25, .75], [.75, .75]], 5: [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]], 6: [[.25, .22], [.75, .22], [.25, .5], [.75, .5], [.25, .78], [.75, .78]] };
  x.fillStyle = '#F4EFE3'; x.fillRect(0, 0, c.width, c.height);
  TILES.forEach(function (t, i) {
    var ox = (i % 7) * W, oy = Math.floor(i / 7) * H;
    x.strokeStyle = '#2A2A2A'; x.lineWidth = 3; x.beginPath(); x.moveTo(ox + W / 2, oy + 10); x.lineTo(ox + W / 2, oy + H - 10); x.stroke();
    [t[0], t[1]].forEach(function (n, h) { x.fillStyle = '#1C1C1C'; PIPS[n].forEach(function (p) { x.beginPath(); x.arc(ox + h * W / 2 + 8 + p[0] * (W / 2 - 16), oy + 8 + p[1] * (H - 16), 5.2, 0, Math.PI * 2); x.fill() }) });
  });
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
var TILES = []; for (var a0 = 0; a0 <= 6; a0++) for (var b0 = a0; b0 <= 6; b0++) TILES.push([a0, b0]);
O.build(function (r, T) {
  var g = new T.Group(); g.name = 'gm-dom'; r.groups.yard.add(g);
  var tex = atlas(T), geo = new T.BoxGeometry(TW, TD, TH), ivory = O.mat(r, 'domIvory', '#EFE8D8', { r: 0.4 });
  var meshes = TILES.map(function (t, i) {
    var tx = tex.clone(); tx.needsUpdate = true; tx.repeat.set(1 / 7, 1 / 4); tx.offset.set((i % 7) / 7, 1 - (Math.floor(i / 7) + 1) / 4);
    var face = new T.MeshStandardMaterial({ map: tx, roughness: 0.4 });
    var m = new T.Mesh(geo, [ivory, ivory, face, ivory, ivory, ivory]); m.visible = false; m.castShadow = true; g.add(m); return m;
  });
  M3 = { r: r, g: g, meshes: meshes, figs: [] };
  M3.stool = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, SEAT - 0.03, 16), O.mat(r, 'domStool', '#7A5A44', { r: 0.8 })); M3.stool.visible = false; M3.stool.castShadow = true; g.add(M3.stool);
  var S = Gm(); if (S) for (var f = 0; f < 3; f++) { var fg = S.figure(r); g.add(fg.g); M3.figs.push(fg) }
  if (D) layout();
});
function idx(t) { var a = Math.min(t[0], t[1]), b = Math.max(t[0], t[1]); for (var i = 0; i < TILES.length; i++) if (TILES[i][0] === a && TILES[i][1] === b) return i; return -1 }
/* the line of play as a snake across the table: up to 9 a row, rows alternate direction, centred */
function layout() {
  if (!M3) return; M3.meshes.forEach(function (m) { m.visible = false });
  if (!D) { M3.figs.forEach(function (f) { f.g.visible = false }); if (M3.stool) M3.stool.visible = false; SJHouse3D.req(); return }
  var n = D.chain.length, per = 9, rows = Math.ceil(n / per), sp = TW + 0.003;
  D.chain.forEach(function (t, i) {
    var row = Math.floor(i / per), col = i % per, inRow = Math.min(per, n - row * per), rev = row % 2 === 1;
    var x = (col - (inRow - 1) / 2) * sp * (rev ? -1 : 1), z = (row - (rows - 1) / 2) * (TH + 0.02);
    var m = M3.meshes[idx(t)], dbl = t[0] === t[1], k = idx(t), flip = TILES[k][0] !== t[0];
    m.visible = true; m.position.set(TBL.u + x, TBL.y + TD / 2, -TBL.v + z);
    m.rotation.set(0, (dbl ? Math.PI / 2 : 0) + ((flip ? 1 : 0) + (rev ? 1 : 0)) % 2 * Math.PI, 0);
  });
  SJHouse3D.req();
}

/* ---------- game ---------- */
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a }
function pips(h) { return h.reduce(function (s, t) { return s + t[0] + t[1] }, 0) }
function fits(t) { if (!D.chain.length) return [1, 0]; var L = D.chain[0][0], R = D.chain[D.chain.length - 1][1]; return [t[0] === L || t[1] === L ? 1 : 0, t[0] === R || t[1] === R ? 1 : 0] }
function ends() { return D.chain.length ? [D.chain[0][0], D.chain[D.chain.length - 1][1]] : null }
function newMatch(quick) {
  if (window.SJPong && SJPong.end) SJPong.end();
  var S = Gm(); if (!S) return; var me = S.me(), rest = S.shuffle(S.people().filter(function (p) { return p.slug !== me.slug }));
  /* seats round the table, in turn order: you, left opponent, partner, right opponent */
  D = { quick: !!quick, pl: [{ p: me, me: 1, team: 0 }, { p: rest[0], team: 1 }, { p: rest[1], team: 0 }, { p: rest[2], team: 1 }], score: [0, 0], lead: -1, hands: 0, pick: null, log: '' };
  placeFigs(); deal();
}
function deal() {
  var bag = shuffle(TILES.map(function (t) { return [t[0], t[1]] }));
  D.pl.forEach(function (p, i) { p.hand = bag.slice(i * 7, i * 7 + 7); p.hand.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]) }) });
  D.chain = []; D.passes = 0; D.over = 0; D.hands++; D.pick = null;
  if (D.lead < 0) { for (var i = 0; i < 4; i++) if (D.pl[i].hand.some(function (t) { return t[0] === 6 && t[1] === 6 })) D.turn = i; D.must66 = 1 }
  else { D.turn = D.lead; D.must66 = 0 }
  layout(); D.log = D.must66 ? (D.pl[D.turn].me ? 'You have the double six. Open with it.' : D.pl[D.turn].p.name + ' has the double six.') : (D.pl[D.turn].me ? 'You lead.' : D.pl[D.turn].p.name + ' leads.');
  paint(); go();
}
function playable(p) { return p.hand.filter(function (t) { if (D.must66) return t[0] === 6 && t[1] === 6; var f = fits(t); return f[0] || f[1] }) }
function play(i, t, side) {   /* side 0 = left end, 1 = right end */
  var p = D.pl[i], k = p.hand.indexOf(t); p.hand.splice(k, 1);
  var e = ends(), placed;
  if (!e) placed = [t[0], t[1]];
  else if (side === 0) { placed = t[1] === e[0] ? [t[0], t[1]] : [t[1], t[0]]; D.chain.unshift(placed) }
  else { placed = t[0] === e[1] ? [t[0], t[1]] : [t[1], t[0]]; D.chain.push(placed) }
  if (!e) D.chain.push(placed);
  D.must66 = 0; D.passes = 0; layout(); O.noise(50, 3200, 0.12, 2); SJ.buzz && SJ.buzz(6);
  var capicu = !p.hand.length && e && e[0] !== e[1] && (t[0] === e[0] || t[1] === e[0]) && (t[0] === e[1] || t[1] === e[1]);
  D.log = (p.me ? 'You play ' : p.p.name + ' plays ') + t[0] + '·' + t[1] + '.';
  if (!p.hand.length) { handOver(i, capicu); return }
  next();
}
function pass(i) { var p = D.pl[i]; D.passes++; D.log = p.me ? 'You pass.' : p.p.name + ': "Paso."'; if (D.passes >= 4) { tranque(); return } next() }
function next() { D.turn = (D.turn + 1) % 4; paint(); go() }
function go() {
  clearTimeout(aiT); if (!D || D.over) return; var p = D.pl[D.turn];
  if (p.me) { paint(); return }
  aiT = setTimeout(function () {
    if (!D || D.over) return; var w = O.W(); if (!w || O.dist(w, TBL.u, TBL.v) > 3) { end(); return }
    var can = playable(p); if (!can.length) { pass(D.turn); return }
    can.sort(function (a, b) { return (b[0] + b[1] + (b[0] === b[1] ? 3 : 0)) - (a[0] + a[1] + (a[0] === a[1] ? 3 : 0)) });
    var t = can[0], f = fits(t); play(D.turn, t, f[1] && !f[0] ? 1 : f[0] && !f[1] ? 0 : Math.random() < 0.5 ? 0 : 1);
    var fg = p.fig; fg && fg.throw();
  }, O.REDUCE ? 400 : 900);
}
function handOver(i, capicu) {
  var team = D.pl[i].team, pts = D.pl.reduce(function (s, p) { return s + pips(p.hand) }, 0) + (capicu ? 25 : 0);
  finishHand(team, pts, (D.pl[i].me ? 'You go out' : D.pl[i].p.name + ' goes out') + (capicu ? '. Capicú. +25' : '') + '. ' + pts + ' points to ' + (team === 0 ? 'your team.' : 'them.'));
  D.lead = i;
}
function tranque() {
  var best = 0; D.pl.forEach(function (p, k) { if (pips(p.hand) < pips(D.pl[best].hand)) best = k });
  var team = D.pl[best].team, pts = D.pl.reduce(function (s, p) { return s + pips(p.hand) }, 0);
  finishHand(team, pts, 'Tranque. Nobody can play. Lowest hand: ' + (D.pl[best].me ? 'you' : D.pl[best].p.name) + '. ' + pts + ' to ' + (team === 0 ? 'your team.' : 'them.'));
  D.lead = best;
}
function finishHand(team, pts, line) {
  var S = Gm(); D.over = 1; D.score[team] += pts; D.log = line;
  if (team === 0) { S && S.quest('dominoes', 1); D.pl.forEach(function (p) { if (p.team === 0 && p.fig) p.fig.cheer() }) }
  var done = D.quick || D.score[0] >= 100 || D.score[1] >= 100;
  if (done) { D.match = 1; D.log += D.quick ? (D.score[0] > D.score[1] ? ' Your hand.' : ' Their hand. Losers buy the next round.') : D.score[0] > D.score[1] ? ' You win the match, ' + D.score[0] + '–' + D.score[1] + '.' : ' They win the match, ' + D.score[1] + '–' + D.score[0] + '. Losers buy the next round.'; if (D.score[0] <= D.score[1]) S && S.drink(0.4, 'dominoes'); else if (M3) S && S.confetti(M3.r, M3.g, TBL.u, TBL.y + 0.2, -TBL.v, D.pl.filter(function (p) { return p.team === 0 }).map(function (p) { return p.p.color }).concat(['#FFFFFF']));
    try { document.dispatchEvent(new CustomEvent('sj:game', { detail: { game: 'dominoes', ev: D.score[0] > D.score[1] ? 'win' : 'loss' } })) } catch (e) { } }
  O.say(line, 3400); paint();
}

/* ---------- figures: partner across, opponents either side (standing round the little table) ---------- */
var CHAIRS = [200, 320, 80].map(function (a) { return a * Math.PI / 180 }), CR = 0.85, SEAT = 0.545;
function placeFigs() {
  if (!M3 || !D) return; var w = O.W(), am = w ? Math.atan2(w.u - TBL.u, w.v - TBL.v) : 0;
  /* your chair = the nearest tub; the two opponents sit in the other two (facing in), your partner stands back across the table */
  var mine = 0, bd = 9; CHAIRS.forEach(function (a, k) { var d = Math.abs(((a - am) % 6.283 + 9.425) % 6.283 - 3.1416); if (d < bd) { bd = d; mine = k } });
  var others = [CHAIRS[(mine + 1) % 3], CHAIRS[(mine + 2) % 3]], myA = CHAIRS[mine];
  var spots = [[1, others[0], CR, 1], [3, others[1], CR, 1], [2, myA + Math.PI, CR, 1]];   /* partner across on a stool */
  if (M3.stool) { M3.stool.position.set(TBL.u + Math.sin(myA + Math.PI) * CR, 0.08 + SEAT / 2, -(TBL.v + Math.cos(myA + Math.PI) * CR)); M3.stool.visible = true }
  spots.forEach(function (q, k) {
    var f = M3.figs[k]; if (!f) return; var a = q[1], u = TBL.u + Math.sin(a) * q[2], v = TBL.v + Math.cos(a) * q[2];
    D.pl[q[0]].fig = f.set(D.pl[q[0]].p); f.sit(!!q[3]); f.base = q[3] ? 0.08 + SEAT - 0.8 + 0.04 : 0.11;
    f.g.position.set(u, f.base, -v); f.g.rotation.y = Math.atan2(u - TBL.u, -(v - TBL.v)) + Math.PI; f.g.visible = true;
  });
  SJHouse3D.req();
}
O.tick(function (r, now) { if (!D || !M3) return Gm() ? Gm().confTick(now) : false; if (!r.walk || r.walk.beach || O.dist(r.walk, TBL.u, TBL.v) > 3.5) { end(); return false } var more = false; M3.figs.forEach(function (f) { if (f.g.visible && f.tick(now)) more = true }); if (Gm() && Gm().confTick(now)) more = true; var w = r.walk; if (w && O.dist(w, TBL.u, TBL.v) < 6) O.ambient(r); return more });

/* ---------- sheet + board ---------- */
function paint() {
  var S = Gm(); if (S && D) {
    var t = D.pl[D.turn];
    S.board({ mode: D.quick ? 'Dominoes · one hand' : 'Dominoes · to 100', side: D.over ? '' : t.team === 0 ? 'a' : 'b', a: { n: D.score[0], dots: [D.pl[0].p.color, D.pl[2].p.color] }, b: { n: D.score[1], dots: [D.pl[1].p.color, D.pl[3].p.color] },
      turn: D.over ? { text: D.match ? 'Match over' : 'Hand over' } : { text: t.me ? 'Your turn' : t.p.name + '\'s turn', color: t.p.color }, note: D.chain.length ? 'Ends ' + ends().join(' · ') + ' · ' + D.pl.map(function (p) { return p.me ? 'you ' + p.hand.length : p.p.name + ' ' + p.hand.length }).join(', ') : 'Partner: ' + D.pl[2].p.name });
    var st = document.querySelector('#sjHouse3d .h3-stage'); st && st.classList.add('gm-on');
  }
  if (window.SJIn && SJIn.panel && SJIn.panel.id === 'dominoes') SJIn.panel.paint();
}
function chips() {
  if (!D) return [{ k: 'q', label: 'One hand', pri: 1 }, { k: 'm', label: 'Match to 100', pri: 1 }];
  if (D.over) return D.match ? [{ k: 'q', label: 'One more hand', pri: 1 }, { k: 'm', label: 'New match to 100' }, { k: 'x', label: 'Get up' }] : [{ k: 'n', label: 'Next hand', pri: 1 }, { k: 'x', label: 'Get up' }];
  var me = D.pl[0];
  if (D.pick) { var e = ends(); return [{ k: 'L', label: '◀ on the ' + e[0], pri: 1 }, { k: 'R', label: 'on the ' + e[1] + ' ▶', pri: 1 }, { k: 'c', label: 'Back' }] }
  var mine = D.turn === 0, can = mine ? playable(me) : [];
  var c = me.hand.map(function (t, i) { return { k: 't' + i, label: t[0] + ' · ' + t[1], off: !mine || can.indexOf(t) < 0, cls: 'gm-tile' } });
  c.sort(function (a, b) { return (a.off ? 1 : 0) - (b.off ? 1 : 0) });   /* playable tiles first (the row scrolls on a phone) */
  if (mine && !can.length) c.unshift({ k: 'p', label: 'Paso (pass)', pri: 1 });
  return c;
}
function pick(k) {
  if (k === 'q' || k === 'm') { newMatch(k === 'q'); return }
  if (k === 'n') { deal(); return }
  if (k === 'x') { SJIn.panel.close(); var w = O.W(); if (w && w.seat && SJHouse3D.stand) SJHouse3D.stand(); return }   /* Get up = stand up too */
  if (!D || D.over || D.turn !== 0) return;
  if (k === 'p') { pass(0); return }
  if (k === 'c') { D.pick = null; paint(); return }
  if (k === 'L' || k === 'R') { var t0 = D.pick; D.pick = null; play(0, t0, k === 'L' ? 0 : 1); return }
  var t = D.pl[0].hand[+k.slice(1)]; if (!t) return; var f = fits(t), e = ends();
  if (f[0] && f[1] && e && e[0] !== e[1]) { D.pick = t; paint(); return }
  play(0, t, f[1] && !f[0] ? 1 : 0);
}
function end() { clearTimeout(aiT); if (!D) return; D = null; layout(); Gm() && Gm().board(null); var st = document.querySelector('#sjHouse3d .h3-stage'); st && st.classList.remove('gm-on'); if (window.SJIn && SJIn.panel && SJIn.panel.id === 'dominoes') SJIn.panel.close(true) }
function open() {
  if (!window.SJIn || !SJIn.panel) return;
  if (SJHouse3D.lookAt) SJHouse3D.lookAt(TBL.u, TBL.y + 0.02, TBL.v, O.REDUCE ? 0 : 450);
  SJIn.panel.open('dominoes', {
    title: function () { return 'Dominoes' + (D ? ' · you + ' + D.pl[2].p.name + ' vs ' + D.pl[1].p.name + ' + ' + D.pl[3].p.name : '') },
    line: function () { return (D ? D.log + (D.turn === 0 && !D.over ? (D.pick ? ' Which end?' : ' Your turn.') : '') : 'Two v two. Your partner sits across. Double six opens. Capicú is +25.').replace(/([^.])\.\.(?!\.)/g, '$1.') },
    chips: chips, pick: pick,
    near: function (r, w) { return O.dist(w, TBL.u, TBL.v) < 2.4 },
    close: function () { end() }
  });
}
O.act(function (r, w) {
  if (!O.outside(w) || O.gliding() || (window.SJIn && SJIn.panel && SJIn.panel.id === 'dominoes')) return null;
  var d = O.dist(w, TBL.u, TBL.v); if (d > 1.5) return null;
  if (w.seat && d > 1.1) return null;
  if (!w.seat && O.facing(w, TBL.u, TBL.v) < 0.75) return null;
  return { id: 'dominoes', label: 'Play dominoes', d: 0.05, run: function () {
    if (!w.seat && window.SJSit && SJSit.sitOn) { var ok = SJSit.sitOn(function (s) { return s.kind === 'tub' && Math.hypot(s.u - w.u, s.v - w.v) < 1.8 }, function () { open() }); if (ok) return }
    open();
  } };
});
/* quest of our own */
(window.SJSysQ = window.SJSysQ || []).push(function () { try { window.SJQuest && SJQuest.define && SJQuest.define('dominoes', { t: 'Win a hand of dominoes', n: 1, hint: 'Gazebo table, out back.' }) } catch (e) { } });
window.SJDom = { end: end, state: function () { return D }, open: open, start: newMatch, pick: pick };
