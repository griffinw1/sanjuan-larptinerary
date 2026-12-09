/* 97g-out-lboard: the pong leaderboard as a board on the yard's west wall, beside the beer pong table (right of it when
   you look from the pool end). Everyone's real numbers (SJGames.stats.board: yours live, the rest synced), redrawn on
   sj:stats and every minute while you're in the walk. Walk up + E / tap → the full table in the pong picker. */
var SJ = window.SJ, O = window.SJOut; if (!SJ || !O) return;
var WALLU = -4.25, BV = 11.6, BY = 1.55, BW = 1.6, BH = 1.2, CW = 1024, CH = 768;
var B = null, rows = null, at = 0;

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
  x.fillText('Leaderboard', 48, 62);
  x.font = '600 24px "Outfit", system-ui, sans-serif'; x.fillStyle = 'rgba(242,237,226,.55)'; x.textAlign = 'right'; x.fillText('beer pong · table + pool', CW - 48, 66);
  var cols = [[60, 'left', '#'], [110, 'left', 'Player'], [640, 'right', 'Rating'], [790, 'right', 'W–L'], [900, 'right', 'Cups'], [980, 'right', 'Hit']];
  x.font = '700 22px "Outfit", system-ui, sans-serif'; x.fillStyle = 'rgba(242,237,226,.5)';
  cols.forEach(function (c) { x.textAlign = c[1]; x.fillText(c[2].toUpperCase(), c[0], 128) });
  x.fillStyle = 'rgba(242,237,226,.25)'; x.fillRect(48, 148, CW - 96, 2);
  if (!rows) { x.textAlign = 'left'; x.fillStyle = 'rgba(242,237,226,.6)'; x.font = '600 30px "Outfit", system-ui, sans-serif'; x.fillText('Loading…', 60, 200); B.tx.needsUpdate = true; return }
  var R = rows.map(function (y) { var s = y.s || {}, p = s.p || {}, q = s.q || {}; return { y: y, r: s.r || 0, w: (p.w || 0) + (q.w || 0), g: (p.g || 0) + (q.g || 0), c: (p.c || 0) + (q.c || 0), t: (p.t || 0) + (q.t || 0), h: (p.h || 0) + (q.h || 0) } })
    .sort(function (a, b) { return (b.g ? 1 : 0) - (a.g ? 1 : 0) || b.r - a.r || b.w - a.w });
  var rh = Math.min(48, (CH - 180) / Math.max(1, R.length)), y0 = 150 + rh / 2 + 4, n = 0;
  R.forEach(function (z, i) {
    var yy = y0 + i * rh, me = z.y.me;
    if (me) { x.fillStyle = 'rgba(242,184,75,.18)'; x.fillRect(48, yy - rh / 2 + 3, CW - 96, rh - 6) }
    x.globalAlpha = z.g ? 1 : 0.4; x.font = (me ? '800 ' : '600 ') + Math.round(rh * 0.6) + 'px "Outfit", system-ui, sans-serif';
    x.textAlign = 'left'; x.fillStyle = '#F2EDE2'; x.fillText(z.g ? String(++n) : '', 60, yy);
    x.fillStyle = z.y.color || '#999'; x.beginPath(); x.arc(122, yy, rh * 0.18, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#F2EDE2'; x.fillText(me ? z.y.name + ' (you)' : z.y.name, 146, yy);
    x.textAlign = 'right';
    if (z.g) { x.fillText(String(z.r || '–'), 640, yy); x.fillText(z.w + '–' + (z.g - z.w), 790, yy); x.fillText(String(z.c), 900, yy); x.fillText(z.t ? Math.round(100 * z.h / z.t) + '%' : '–', 980, yy) }
    else { x.fillStyle = 'rgba(242,237,226,.7)'; x.fillText('no games yet', 980, yy) }
    x.globalAlpha = 1;
  });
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
