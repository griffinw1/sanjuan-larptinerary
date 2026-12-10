/* 97g-out-lboard: the pong leaderboard as a board on the yard's west wall, beside the beer pong table (right of it when
   you look from the pool end). Everyone's real numbers (SJGames.stats.board: yours live, the rest synced), redrawn on
   sj:stats and every minute while you're in the walk. Walk up + E / tap → the full table in the pong picker. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var WALLU = -4.25, BV = 11.6, BY = 1.55, BW = 1.6, BH = 1.2, CW = 1024, CH = 768;
var B = null, rows = null, at = 0, npc = false;   /* the board turns over every 12 s: people, then NPCs */
setInterval(function () { var R = window.SJHouse3D && SJHouse3D._R; if (!B || !R || !R.walk || document.hidden || R.walk.beach || !window.SJGames || !SJGames.npc) return; npc = !npc; paint() }, 12000);

O.build(function (r, T) {
  var yard = r.groups.yard, g = new T.Group(); g.name = 'gout-lboard'; yard.add(g);
  var frame = new T.Mesh(new T.BoxGeometry(0.05, BH + 0.1, BW + 0.1), O.mat(r, 'lbFrame', '#5A3E28', { r: 0.7 }));
  frame.position.set(WALLU + 0.03, BY, -BV); frame.castShadow = true; g.add(frame);
  var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  var face = new T.Mesh(new T.PlaneGeometry(BW, BH), new T.MeshStandardMaterial({ map: tx, roughness: 0.9 }));
  face.position.set(WALLU + 0.058, BY, -BV); face.rotation.y = Math.PI / 2; face.userData.fp = 'olboard'; g.add(face);
  B = { cv: cv, tx: tx, r: r }; paint(); load(true);
});

function load(force) {
  var G = window.SJGames; if (!G || !G.stats || !B) return;
  if (!force && Date.now() - at < 60000) return; at = Date.now();
  G.stats.board(function (rs) { rows = rs; paint() });
}
function paint() {
  if (!B) return; var x = B.cv.getContext('2d');
  x.fillStyle = '#1E2B25'; x.fillRect(0, 0, CW, CH);
  x.fillStyle = 'rgba(255,255,255,.04)'; for (var i = 0; i < 60; i++) x.fillRect((i * 173) % CW, (i * 97) % CH, 90, 2);   /* chalk dust */
  x.fillStyle = '#F2EDE2'; x.font = '800 54px "Outfit", system-ui, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillText(npc ? 'NPC leaderboard' : 'Leaderboard', 48, 62);
  if (!rows && !npc) { x.fillStyle = 'rgba(242,237,226,.6)'; x.font = '600 30px "Outfit", system-ui, sans-serif'; x.fillText('Loading…', 60, 200); B.tx.needsUpdate = true; return }
  x.fillStyle = 'rgba(242,237,226,.2)'; x.fillRect(CW / 2 - 1, 110, 2, CH - 190);
  half('Beer pong', 'p', 'r', 48); half('Pool pong', 'q', 'rq', CW / 2 + 28);   /* two games, two boards: they never mix */
  function half(title, k, rk, x0) {
    var w = CW / 2 - 76, R = npc ? SJGames.npc.rows(k === 'q' ? 'pool' : 'pong').map(function (y) { return { y: y, r: y.r, p: y.p } }) : rows.map(function (y) { var s = y.s || {}; return { y: y, r: s[rk] || 0, p: s[k] || {} } }).filter(function (z) { return z.p.g }).sort(function (a, b) { return b.r - a.r || (b.p.w || 0) - (a.p.w || 0) });
    x.textAlign = 'left'; x.fillStyle = '#F2B84B'; x.font = '800 34px "Outfit", system-ui, sans-serif'; x.fillText(title, x0, 132);
    x.textAlign = 'right'; x.fillStyle = 'rgba(242,237,226,.5)'; x.font = '700 20px "Outfit", system-ui, sans-serif'; x.fillText('W–L', x0 + w - 130, 134); x.fillText('HIT', x0 + w - 62, 134); x.fillText(npc ? 'ELO' : 'RTG', x0 + w, 134);
    x.fillStyle = 'rgba(242,237,226,.25)'; x.fillRect(x0, 158, w, 2);
    if (!R.length) { x.textAlign = 'left'; x.fillStyle = 'rgba(242,237,226,.55)'; x.font = '600 26px "Outfit", system-ui, sans-serif'; x.fillText('No games yet', x0, 200); return }
    var rh = Math.min(46, (CH - 250) / R.length);
    R.forEach(function (z, i) {
      var yy = 164 + rh * (i + 0.5), p = z.p, me = z.y.me;
      if (me) { x.fillStyle = 'rgba(242,184,75,.18)'; x.fillRect(x0 - 8, yy - rh / 2 + 2, w + 16, rh - 4) }
      x.font = (me ? '800 ' : '600 ') + Math.round(rh * 0.58) + 'px "Outfit", system-ui, sans-serif'; x.textAlign = 'left'; x.fillStyle = z.y.s && z.y.s.x && z.y.s.x.mast ? '#FFC440' : '#F2EDE2'; x.fillText((i + 1) + '  ' + (me ? 'You' : z.y.name), x0, yy);
      x.fillStyle = '#F2EDE2'; x.textAlign = 'right'; x.fillText((p.w || 0) + '–' + (p.g - (p.w || 0)), x0 + w - 130, yy); x.fillText(p.t ? Math.round(100 * (p.h || 0) / p.t) + '%' : '–', x0 + w - 62, yy); x.fillText(String(z.r || '–'), x0 + w, yy);
    });
  }
  if (npc) { B.tx.needsUpdate = true; if (window.SJHouse3D) SJHouse3D.req(); return }
  /* chalked along the bottom: the rooftop record and the most knockouts */
  var bst = function (k, up) { return rows.filter(function (y) { return y.s && y.s.x && y.s.x[k] }).sort(function (a, b) { return up ? a.s.x[k] - b.s.x[k] : b.s.x[k] - a.s.x[k] })[0] }, ro = bst('roof', 1), ko = bst('ko', 0), tx = [];
  var pf = rows.filter(function (y) { return y.s && y.s.x && y.s.x.perf }).sort(function (a, b) { return b.s.x.perf - a.s.x.perf });
  if (pf.length) tx.push('Perfect games: ' + pf.slice(0, 3).map(function (y) { return (y.me ? 'You' : y.name) + ' ' + y.s.x.perf }).join(', '));
  if (ro) { var cs = Math.floor(ro.s.x.roof / 10), mn = Math.floor(cs / 6000), sc = ((cs - mn * 6000) / 100).toFixed(2); tx.push('Rooftops: ' + ro.name + ' ' + mn + ':' + (sc.length < 5 ? '0' : '') + sc) }
  if (ko) tx.push('Knockouts: ' + ko.name + ' ' + ko.s.x.ko);
  if (tx.length) { x.fillStyle = 'rgba(242,237,226,.25)'; x.fillRect(48, CH - 68, CW - 96, 2); x.textAlign = 'left'; x.fillStyle = '#F2B84B'; x.font = '700 28px "Outfit", system-ui, sans-serif'; x.fillText(tx.join('    ·    '), 60, CH - 34, CW - 120) }
  B.tx.needsUpdate = true; if (window.SJHouse3D) SJHouse3D.req();
}
document.addEventListener('sj:stats', function () { if (rows) { var G = window.SJGames; G && G.stats && G.stats.board(function (rs) { rows = rs; paint() }) } });
document.addEventListener('sj:who', function () { load(true) });
setInterval(function () { var R = window.SJHouse3D && SJHouse3D._R; if (R && R.walk && !document.hidden) load(false) }, 15000);

/* walk up to it → the full table (pong picker, leaderboard view) */
O.act(function (r, w) {
  if (!B || !O.outside(w) || O.gliding()) return null;
  var d = Math.hypot(w.u - (WALLU + 0.3), w.v - BV); if (d > 1.9 || O.facing(w, WALLU, BV) < 0.6) return null;
  var f = O.facing(w, WALLU, BV); return { id: 'lboard', label: 'Leaderboard', d: f > 0.9 ? d - 0.6 : d + 0.2,   /* looking right at it beats the cooler below */ run: function () { if (window.SJPong && SJPong.board) SJPong.board(); else O.say('Play a game at the table first.', 1600) } };
});
window.SJLboard = { paint: paint, load: function () { load(true) } };
