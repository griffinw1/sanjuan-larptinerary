/* 97g-in-tv: flip through movies on the downstairs living-room TV (walk mode).
   Stand in the living room facing the TV, or sit on the couch / at the table → "Watch something" → the TV shows plain
   title cards we draw ourselves (title, year, runtime, genre, one blunt line; no posters, no logos). ‹ › (or ←/→) flip,
   Play → a "Now playing" card with the real clock ("ends 11:42 PM"). Off gives the screen back to 97f-screens' Up next.
   The canvas is redrawn only on a flip. Runtimes are theatrical cuts. API window.SJTV. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D || !SJHouse3D.act) return;
var MOVIES = [
  ['Jaws', 1975, 124, 'Beach · thriller', 'A shark eats a beach town\'s summer. The mayor keeps the beaches open anyway.', '#0E3A52'],
  ['Ocean\'s Eleven', 2001, 116, 'Heist', 'Eleven guys rob the vault under three Las Vegas casinos in one night.', '#3B2A14'],
  ['Point Break', 1991, 122, 'Surf · heist', 'An FBI agent learns to surf to catch bank robbers who surf.', '#123E4A'],
  ['Forgetting Sarah Marshall', 2008, 111, 'Vacation · comedy', 'He gets dumped, flies to Hawaii to get over it, and she\'s at the same resort.', '#1F4A3A'],
  ['Pirates of the Caribbean: The Curse of the Black Pearl', 2003, 143, 'Caribbean · adventure', 'A blacksmith and a drunk pirate chase cursed pirates around the Caribbean.', '#2A2338'],
  ['The Italian Job', 2003, 111, 'Heist', 'A crew steals its gold back from the guy who stole it from them.', '#3A1E1E'],
  ['Into the Blue', 2005, 110, 'Bahamas · thriller', 'Divers in the Bahamas find a shipwreck and, nearby, a plane full of cocaine.', '#0B4660'],
  ['Mamma Mia!', 2008, 108, 'Greek island · musical', 'A bride on a Greek island invites the three guys who might be her dad. All ABBA songs.', '#4A2D52'],
  ['Fast Five', 2011, 130, 'Heist', 'The crew drags a bank vault through Rio with two cars. Most of "Rio" was shot in Puerto Rico.', '#2B2B2B'],
  ['Blue Crush', 2002, 104, 'Surf', 'A surfer on Oahu\'s North Shore trains for one big contest at Pipeline.', '#0F4F5C'],
  ['Couples Retreat', 2009, 113, 'Vacation · comedy', 'Four couples book a tropical resort that turns out to be couples therapy.', '#2F4A2B'],
  ['The Talented Mr. Ripley', 1999, 139, 'Italian coast · thriller', 'He\'s paid to bring a rich kid home from Italy and takes over his life instead.', '#3D3220'],
  ['Baby Driver', 2017, 113, 'Heist', 'A getaway driver times every job to whatever\'s in his headphones.', '#3A1427'],
  ['Fool\'s Gold', 2008, 112, 'Caribbean · treasure', 'A broke treasure hunter and his ex chase a sunken Spanish fortune around the Caribbean.', '#14485A'],
  ['Now You See Me', 2013, 115, 'Heist', 'Four magicians rob a bank on stage, in front of an audience, and the FBI goes after them.', '#1E2540'],
  ['The Beach', 2000, 119, 'Thailand · drama', 'A backpacker finds a secret island commune and it all falls apart.', '#1C4A48']
];
var S = null, idx = 0, on = false, playing = null;

function find(r) {
  var m = null; r.root.traverse(function (o) { if (!m && o.isMesh && o.userData.scr === 'next') m = o });
  return m;
}
function draw(c) {
  var g = c.getContext('2d'), W = c.width, H = c.height, mv = MOVIES[idx], SANS = I.SANS, SERIF = I.SERIF;
  g.clearRect(0, 0, W, H);
  var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, mv[5]); bg.addColorStop(1, '#07121A'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'top'; g.textAlign = 'left';
  if (playing != null) {
    var p = MOVIES[playing], end = new Date(Date.now() + p[2] * 60000);
    g.fillStyle = '#F2B544'; g.font = '800 22px ' + SANS; g.fillText('NOW PLAYING', 34, 30);
    g.fillStyle = '#FFF4E6'; lines(g, p[0], W - 68, '700 44px ' + SERIF, 2).forEach(function (l, i) { g.fillText(l, 34, 72 + i * 50) });
    g.fillStyle = 'rgba(255,244,230,.75)'; g.font = '600 22px ' + SANS; g.fillText(p[1] + ' · ' + rt(p[2]) + ' · ends ' + clock(end), 34, 186);
    g.fillStyle = 'rgba(255,244,230,.18)'; g.fillRect(34, 236, W - 68, 6); g.fillStyle = '#F2B544'; g.fillRect(34, 236, 8, 6);
    return;
  }
  g.fillStyle = 'rgba(255,244,230,.6)'; g.font = '700 18px ' + SANS; g.fillText(mv[3].toUpperCase(), 34, 26);
  g.textAlign = 'right'; g.fillText((idx + 1) + ' / ' + MOVIES.length, W - 34, 26); g.textAlign = 'left';
  var tl = lines(g, mv[0], W - 68, '700 ' + (mv[0].length > 30 ? 34 : 42) + 'px ' + SERIF, 2), lh = mv[0].length > 30 ? 40 : 48;
  g.fillStyle = '#FFF4E6'; tl.forEach(function (l, i) { g.fillText(l, 34, 58 + i * lh) });
  var y = 58 + tl.length * lh + 6;
  g.fillStyle = '#F2B544'; g.font = '700 22px ' + SANS; g.fillText(mv[1] + ' · ' + rt(mv[2]), 34, y);
  g.fillStyle = 'rgba(255,244,230,.9)'; lines(g, mv[4], W - 68, '500 27px ' + SANS, Math.max(1, Math.floor((H - 44 - (y + 38)) / 33))).forEach(function (l, i) { g.fillText(l, 34, y + 38 + i * 33) });
  g.fillStyle = 'rgba(255,244,230,.45)'; g.font = '600 16px ' + SANS; g.fillText('‹ ›  flip  ·  Play', 34, H - 34);
}
function lines(g, s, max, font, n) {
  g.font = font; var w = String(s).split(' '), out = [], cur = '';
  w.forEach(function (x) { var t = cur ? cur + ' ' + x : x; if (g.measureText(t).width > max && cur) { out.push(cur); cur = x } else cur = t }); if (cur) out.push(cur);
  if (out.length > n) { out = out.slice(0, n); var l = out[n - 1]; while (l.length > 3 && g.measureText(l + '…').width > max) l = l.slice(0, -1); out[n - 1] = l + '…' }
  return out;
}
function rt(m) { return Math.floor(m / 60) + 'h ' + (m % 60 < 10 ? '0' : '') + (m % 60) + 'm' }
function clock(d) { var h = d.getHours(), m = d.getMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM') }

function ensure(r) {
  if (S && S.r === r && S.scr && S.scr.parent) return true;
  var scr = find(r); if (!scr) return false;
  var c = document.createElement('canvas'); c.width = 512; c.height = 288;
  var t = new r.T.CanvasTexture(c); t.colorSpace = r.T.SRGBColorSpace; t.anisotropy = 4;
  S = { r: r, scr: scr, c: c, t: t, orig: scr.material.map, mat: new r.T.MeshBasicMaterial({ map: t, toneMapped: false }), omat: scr.material };
  var wp = scr.getWorldPosition(new r.T.Vector3()), lp = r.root.worldToLocal(wp); S.u = lp.x; S.v = -lp.z; S.y = lp.y;
  return true;
}
function show(v) {
  if (!S) return; on = v;
  if (v) { S.scr.material = S.mat; S.scr.userData.scr = null; repaint() }   /* while it's ours, tapping the screen doesn't leave the walk */
  else { S.scr.material = S.omat; S.scr.userData.scr = 'next'; playing = null }
  I.snd('click'); SJHouse3D.req();
}
function repaint() { if (!S) return; draw(S.c); S.t.needsUpdate = true; SJHouse3D.req() }
function flip(d) { playing = null; idx = (idx + d + MOVIES.length) % MOVIES.length; I.snd('click'); SJ.buzz && SJ.buzz(3); repaint(); I.panel.paint() }
function play() {
  if (!on) show(true);
  playing = idx; repaint(); I.panel.paint(); SJ.buzz && SJ.buzz(8);
  var m = MOVIES[idx]; I.say(m[0].length > 34 ? 'Now playing. ' + rt(m[2]) + '.' : m[0] + '. ' + rt(m[2]) + '.', 3000);
}

function inLiving(W) { return W.lvl === 'f1' && W.u < -0.4 && W.u > -4.2 && W.v > -5.5 && W.v < -1.2 }
function seatedHere() { var s = window.SJSit && SJSit.seat; return !!(s && s.room === 'f1liv') }
function offer(r, W, ctx) {
  if (!I.inHouseWalk(W) || !ensure(r) || I.panel.id) return null;
  var seated = !!W.seat && seatedHere();
  if (!seated && (W.seat || !inLiving(W) && !(W.lvl === 'f1' && W.u < 0 && W.v > -1.3 && W.v < 1.6))) return null;   /* the kitchen sees the TV too */
  if (!seated && SJHouse3D.facing(W, S.u, S.v) > 32) return null;
  if (ctx.aim && !seated) { var h = ctx.hit(); if (!h || (h.object !== S.scr && h.object !== S.scr.parent)) return null }
  return { id: 'tv', label: on ? 'Remote' : 'Watch something', d: seated ? 0.5 : 1.1 + SJHouse3D.facing(W, S.u, S.v) / 60, run: open };   /* a chair right in front of you wins over the TV across the room */
}
function open() {
  var r = I.rec(), W = r && r.walk;
  /* standing, the TV is a postage stamp: sit on the couch first (facing it), then the remote */
  if (W && !W.seat && window.SJSit && SJSit.sitOn(function (s) { return s.room === 'f1liv' && s.kind === 'sofa' }, remote)) return;
  remote();
}
function remote() {
  if (!on) show(true);
  /* the couch faces the room, not the set: turn to the screen so it's whole at every width (look() keeps it above the sheet) */
  var r = I.rec(); if (r && r.walk && S) I.look(r, { tu: S.u, tv: S.v, ty: S.y, drop: 9 });
  I.panel.open('tv', {
    title: function () { return playing != null ? 'Now playing' : 'Movies · ' + (idx + 1) + ' of ' + MOVIES.length },
    line: function () { var m = MOVIES[idx]; return m[0] + ' (' + m[1] + ') · ' + rt(m[2]) + ' · ' + m[4] },
    chips: function () { return [{ k: 'prev', label: '‹', cls: 'arw' }, { k: 'next', label: '›', cls: 'arw' }, { k: 'play', label: playing === idx ? 'Playing' : 'Play', pri: 1, off: playing === idx }, { k: 'off', label: 'TV off' }] },
    near: function (r, W) { return seatedHere() || (inLiving(W) && (!S || SJHouse3D.facing(W, S.u, S.v) < 75)) },
    key: function (e, down) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (down) flip(e.key === 'ArrowLeft' ? -1 : 1); return true }
      if (e.key === 'Enter') { if (down) play(); return true }
      return false;
    },
    pick: function (k) {
      if (k === 'prev') flip(-1); else if (k === 'next') flip(1); else if (k === 'play') play();
      else if (k === 'off') { show(false); I.panel.close(true) }
    }
  });
}
SJHouse3D.act(offer);
/* leaving the walk turns it off */
var was = false;
var sat = false;
I.tick(function (r) {
  var w = !!(r.walk && !r.walk.beach); if (w !== was) { was = w; if (!w && on) show(false) }
  var s = seatedHere(); if (sat && !s && I.panel.id === 'tv') I.panel.close(true); sat = s;   /* Stand up closes the remote; the movie keeps playing */
  return false;
});
document.fonts && document.fonts.ready && document.fonts.ready.then(function () { if (on) repaint() });
window.SJTV = { open: open, flip: flip, play: play, off: function () { show(false) }, MOVIES: MOVIES, get idx() { return idx } };
