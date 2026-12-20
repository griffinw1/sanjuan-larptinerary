/* 97h-sys-quests: the quest list (tied to the real trip) + the detectors that tick them, and the drink → meter accounting.
   Three show at a time, in this order; done ones drop out and the next slides in. Ids others tick (SJQuest.progress):
   pong (r3-games: win a game), cups (sink 10), ringer, pool_pong, bodega, piragua, area2 (r3-world).
   Detectors here poll cheap state 3×/s only while you're in the walk: the grill's patties (97g-out-grill), the hand drink
   (97g-in-bar), panel clicks (TV play, burger top bun), the beach walk distance. Drinks: every sip of an alcoholic drink
   raises the meter by its share (a 4.2% can ≈ 1 over 5 sips; a Tito's mix ≈ 1.2 per shot over 4 sips). */
var SJ = window.SJ, I = window.SJInv, Q = window.SJQuest, D = window.SJDrunk; if (!SJ || !I || !Q || !D) return;
var LS = SJ.LS;
function me() { return I.me() }

I.def('pongball', { name: 'Pong ball', a: 'a pong ball', icon: 'ball', color: '#F4F1EC', max: 3, desc: 'From the game you won.', verb: 'Bounce it', use: function () { return 'Bounce.' } });

/* ---------- the list (order = the order they show) ---------- */
Q.define('sunscreen', { t: 'Find your sunscreen before the beach day', reward: 'water', hint: 'Upstairs bathroom, by the sink. Wednesday is the beach day.' });
Q.define('burgers', { t: 'Flip 4 burgers', n: 4, reward: 'burger', hint: 'The grill on the patio. Tap a burger or "Flip the burgers".' });
Q.define('capecodder', { t: 'Make Patty a Cape Codder', reward: 'sticker', hint: 'Bar downstairs: Tito\'s + cranberry. Then tap the drink on your hotbar → Patty.' });
Q.define('beach', { t: 'Walk to the beach', reward: 'flops', hint: '"Walk to the beach" on the 3D view. 440 m, past the bakery.' });
Q.define('pong', { t: 'Win a game of pong', reward: 'trophy', hint: 'The table on the patio. Step up at either end.' });
Q.define('nap', { t: 'Nap in your own bed', reward: 'coffee', hint: '"My bed" in the walk bar takes you there. Then Sleep.' });
Q.define('note', { t: 'Leave a note on the fridge', reward: 'water', hint: 'Downstairs fridge by the bar: open it, then Notes on the door. Everyone sees it.' });
Q.define('movie', { t: 'Put a movie on', hint: 'The TV in the downstairs living room.' });
Q.define('pass', { t: 'Find your boarding pass', reward: 'water', hint: 'In your room. Frontier, Fri Mar 12, 6:54 AM.' });
Q.define('burger', { t: 'Build a burger with everything on it', reward: 'chips', hint: 'The board at the west end of the bar.' });
Q.define('cups', { t: 'Sink 10 cups', n: 10, reward: 'medalla', rn: 2, hint: 'Pong on the patio. They count across games.' });
Q.define('towel', { t: 'Bring a towel to the beach', reward: 'water', hint: 'Laundry shelves downstairs. Use it once you\'re on the sand.' });
Q.define('ringer', { t: 'Ring a cone on the float', reward: 'ring', hint: 'The pool float. Hold to toss.' });
Q.define('torch', { t: 'Find the flashlight', hint: 'Laundry room shelves, downstairs.' });
Q.define('bodega', { t: 'Buy a Medalla at the colmado', reward: 'water', hint: 'On the beach walk: the corner of Loíza and Las Américas.' });
Q.define('pool_pong', { t: 'Sink one in pool pong', reward: 'medalla', hint: 'Stand in the pool and throw at the float.' });
Q.define('piragua', { t: 'Get a piragua', hint: 'The cart at the beach access, or La Placita.' });
Q.define('area2', { t: 'See La Placita at night', reward: 'water', hint: '"Call an Uber" on the sidewalk out front, then La Placita.' });
Q.define('water', { t: 'Drink a water', reward: 'advil', hint: 'Kitchen counter, downstairs. They come back.', first: true, when: function () { return D.get() >= 4 || Q.isDone('water') === false && (Q.state().p.water || 0) > 0 } });

/* the day you're on (97h-sys-sleep moves it when you sleep) brings its own quest, first in line */
function day() { return window.SJSleep ? SJSleep.now().d : 0 }
Q.define('d0_placita', { t: 'Get to La Placita tonight', first: true, reward: 'water', hint: 'Sat night is La Placita. "Call an Uber" on the sidewalk out front, then La Placita.', when: function () { return day() === 0 && !!(window.SJWorld && SJWorld.placita) } });
Q.define('d1_coffee', { t: 'Café con leche before Kasalta', first: true, hint: 'Upstairs coffee maker. Breakfast is at 7:45.', when: function () { return day() === 1 } });
Q.define('d4_spf', { t: 'Sunscreen on before the jet skis', first: true, reward: 'shades', hint: 'Use the sunscreen from your bag. Jet skis at 10.', when: function () { return day() === 4 } });
Q.define('d5_pack', { t: 'Shower before Condado', first: true, hint: 'Either bathroom.', when: function () { return day() === 5 } });
Q.define('d6_pass', { t: 'Boarding pass in your bag', first: true, hint: 'Your room. Frontier at 6:54 AM.', when: function () { return day() === 6 } });
I.on('use', function (d) { if (d.id === 'coffee' && day() === 1) Q.done('d1_coffee'); if (d.id === 'sunscreen' && day() === 4) Q.done('d4_spf') });
document.addEventListener('sj:shower', function () { if (day() === 5) Q.done('d5_pack') });
document.addEventListener('sj:sleep', function () { if (day() === 6 && I.count('pass')) Q.done('d6_pass') });
I.on('pickup', function (d) { if (d.id === 'pass' && day() === 6) Q.done('d6_pass') });
var wasP = false;
setInterval(function () { var p = !!(window.SJWorld && SJWorld.inPlacita && SJWorld.inPlacita()); if (p && !wasP) { if (window.SJSleep) { var t = SJSleep.now(); if (t.h < 22.5 && t.h >= 5) SJSleep.set(null, 22.5) } if (day() === 0) Q.done('d0_placita'); Q.done('area2') } wasP = p }, 1000);

/* ---------- detectors ---------- */
I.on('pickup', function (d) { if (d.id === 'sunscreen') Q.done('sunscreen'); if (d.id === 'pass') Q.done('pass'); if (d.id === 'torch') Q.done('torch') });
I.on('handoff', function (d) { if (d.to === 'patty' && /tito's cran(?! soda)/i.test(d.name)) Q.done('capecodder'); else if (d.to === 'patty') I.say('Patty: "That\'s not a Cape Codder."', 2600) });
document.addEventListener('sj:sleep', function (e) { if (e.detail && e.detail.own) Q.done('nap') });

/* panel clicks: TV Play, burger top bun (all 8 layers) */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.gi-panel .gi-chip'); if (!b) return;
  var id = b.closest('.gi-panel').dataset.id, k = b.dataset.k;
  if (id === 'tv' && k === 'play') setTimeout(function () { Q.done('movie') }, 0);
  if (id === 'burger') setTimeout(function () { var s = window.SJBurger && SJBurger.stack; if (s && s.length >= 8 && new Set(s).size >= 8) Q.done('burger') }, 30);
}, true);
/* TV by key: Enter / P on the remote counts too */
SJHouse3D.key(function (e, down) { if (down && window.SJIn && SJIn.panel.id === 'tv' && (e.key === 'Enter' || e.key === 'p')) setTimeout(function () { Q.done('movie') }, 0); return false });

var side = {}, plat = {}, beachOk = false;
setInterval(function () {
  var r = I.rec(), W = r && r.walk; if (!W || W.over || document.hidden) return;
  /* grill: count burger flips, plated food lands in your bag */
  if (window.SJGrill && SJGrill.items) {
    var its = SJGrill.items(), np = 0, nd = 0;
    its.forEach(function (it, k) {
      var key = it.k + it.i;
      if (it.k === 'pat' && side[key] != null && side[key] !== it.side && !it.plated) Q.progress('burgers');
      side[key] = it.side;
      if (it.plated && !plat[key]) { plat[key] = 1; if (it.k === 'pat') np++; else nd++ }
      if (!it.plated && plat[key]) plat[key] = 0;
    });
    if (np || nd) { if (np) I.add('burger', 1); if (nd) I.add('hotdog', 1); setTimeout(function () { I.say('One burger, one dog. In your bag.', 2200) }, 1400) }
  }
  /* beach: past the end of the walk (434 m) */
  if (W.beach && r.beach && W.mode === 'free' ? r.beach.project && r.beach.project(W.u, W.v).s >= 430 : W.beach && r.beach && r.beach.stops[W.i] && r.beach.stops[W.i].id === 'water') { Q.done('beach'); beachOk = true }
}, 330);

/* ---------- drinks → meter: per sip of whatever's in your hand ---------- */
function units(held) {
  var nm = String(held.name || '');
  if (held.kind === 'can') { var abv = held.abv || (/surfside/i.test(nm) ? 4.5 : /magna/i.test(nm) ? 5.5 : /claw/i.test(nm) ? 5 : /corona/i.test(nm) ? 4.6 : /modelo/i.test(nm) ? 4.4 : /water|soda|sprite|ginger/i.test(nm) ? 0 : 4.2); return abv / 4.2 / 5 }
  if (held.kind === 'cup') {
    if (!/tito|screwdriver|madras/i.test(nm)) return 0;
    var shots = /mostly tito/i.test(nm) ? 3 : /^double/i.test(nm) ? 2 : 1; return shots * 1.2 / 4;
  }
  return 0;
}
if (window.SJIn && SJIn.snd) {
  var snd0 = SJIn.snd;
  SJIn.snd = function (k) {
    if (k === 'sip') { var h = window.SJBar && SJBar.held; if (h && h.kind) { var u = units(h); if (u > 0) D.add(u, 'sip'); else D.sober(0.25, 'water') } }
    return snd0.apply(this, arguments);
  };
}
/* the bar sips are silent when sound is off, but snd() is still called, so this always counts */

/* ---------- Patty is on the patio: walk up with a drink → "Hand Patty the …" (no menu needed) ---------- */
var PATTY = { u: 0.6, v: 12.9, yaw: -100 };   /* standing on the patio between the gazebo and the pong table, watching the game */
var pf = null, talkN = 0;
function pattyBuild(r) {
  if (!window.SJGames || !SJGames.figure || pf && pf.g.userData.rec === r) return;
  var p = (SJ.T.people || []).filter(function (x) { return x.slug === 'patty' })[0]; if (!p) return;
  pf = SJGames.figure(r).set(p); pf.g.userData.rec = r; pf.g.position.set(PATTY.u, 0.08, -PATTY.v); pf.g.rotation.y = PATTY.yaw * Math.PI / 180; pf.g.visible = true;
  pf.g.traverse(function (o) { if (o.isMesh) o.userData.npc = 'patty' }); r.root.add(pf.g); SJHouse3D.req();
}
if (window.SJIn && SJIn.ready) SJIn.ready(function (r) { setTimeout(function () { pattyBuild(r) }, 0) });
setTimeout(function () { var r = I.rec(); if (r) pattyBuild(r) }, 3000);
window.SJNpcPatty = function () { return pf };
/* bug-out: while Patty is in a game lineup (pong / pool pong / dominoes) he's that figure, so the patio one steps out */
function inLineup(o, d) {
  if (!o || typeof o !== 'object' || d > 3 || o.isObject3D || o.nodeType) return false;
  if (o.slug === 'patty') return true;
  var ks = Array.isArray(o) ? o : Object.keys(o).map(function (k) { return o[k] });
  for (var i = 0; i < ks.length && i < 40; i++) if (inLineup(ks[i], d + 1)) return true;
  return false;
}
setInterval(function () {
  if (me() === 'patty' && !Q.isDone('capecodder') && window.SJBar && SJBar.held && SJBar.held.kind && /tito's cran(?! soda)/i.test(SJBar.held.name || '')) Q.done('capecodder');   /* you are Patty: making it is enough */
  if (!pf) return; var busy = me() === 'patty';
  try { busy = busy || (window.SJPong && SJPong.game && inLineup(SJPong.game(), 0)) || (window.SJPoolPong && SJPoolPong.state && inLineup(SJPoolPong.state(), 0)) || (window.SJDom && SJDom.state && inLineup(SJDom.state(), 0)) } catch (e) { }
  if (pf.g.visible === !!busy) { pf.g.visible = !busy; SJHouse3D.req() }
}, 500);
SJHouse3D.act(function (r, W) {
  if (me() === 'patty' || W.lvl !== 'f1' || !pf || !pf.g.visible) return null;
  var d = Math.hypot(W.u - PATTY.u, W.v - PATTY.v); if (d > 2.2 || SJHouse3D.facing(W, PATTY.u, PATTY.v) > 50) return null;
  var h = window.SJBar && SJBar.held;
  if (!h || !h.kind || !window.SJIn || !SJIn.hand.kind) return { id: 'pattytalk', label: 'Talk to Patty', d: d - 0.6, run: function () {
    var L = Q.isDone('capecodder') ? ['Patty: "Saturday is La Placita. Don\'t forget."', 'Patty: "Who\'s on the grill?"', 'Patty: "Wear sunscreen. Seriously."']
      : ['Patty: "Can you make me a Tito\'s cran?"', 'Patty: "The bar\'s downstairs. Cranberry is the red jug."'];
    I.say(L[(talkN++) % L.length], 2800); if (pf) pf.g.rotation.y = Math.atan2(W.u - PATTY.u, -(W.v - PATTY.v)) + 0; SJHouse3D.req() } };
  var nm = String(h.name || '').replace(/\.$/, '');
  return { id: 'patty', d: d - 1, label: 'Hand Patty the ' + nm.replace(/^Double /, 'double ').replace(/^(Club|Cranberry|Orange|Mocktail|Ginger|Sprite|Cup|Screwdriver|Madras)/, function (x) { return x.toLowerCase() }), run: function () {
    SJIn.hand.set(r, null); h.kind = null;
    if (/tito's cran(?! soda)/i.test(nm)) { Q.done('capecodder'); I.say('Patty: "Yes. Thank you."', 2600) }
    else I.say('Patty: "Not what I asked for but okay."', 2600);
  } };
});
