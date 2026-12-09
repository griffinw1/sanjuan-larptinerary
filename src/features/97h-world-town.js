/* 97h-world-town (r3-world): what you can do on the walk to the beach. The pieces are built in media/house3d/beach3d.js
   (B.town): the colmado on the corner of Calle Loíza + Av. Las Américas, the domino table, street cats, the piragua cart at
   the beach access. All generic: no real business names. Shared action pill with {beach:true}; buys go into r3-sys's bag
   (SJInv) when it exists, else straight into your hand; quests 'bodega' and 'piragua' tick (r3-sys defines them). */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !window.SJHouse3D || !I) return;
var W0 = window.SJWorld = window.SJWorld || {};

function town(r) { var B = r && r.beach; return B && B.town && !B.placita ? B.town : null }
function d2(W, p) { return Math.hypot(W.u - p[0], W.v - p[1]) }
function inv() { return window.SJInv && SJInv.get ? SJInv : null }
function addItem(id, fallback) {
  var V = inv(), ok = false;
  try { if (V && V.get(id)) ok = V.add(id) > 0 } catch (e) { }
  if (!ok && fallback) fallback();
  return ok;
}
function quest(id) { try { window.SJQuest && SJQuest.progress(id) } catch (e) { } }

/* colmado: walk in, the glass cooler and the counter */
var SELL = [['medalla', 'Medalla Light', 'beer'], ['magna', 'Magna', 'magna'], ['water', 'Water', null], ['chips', 'Plantain chips', null], ['coffee', 'Café con leche', null]];
var LINES = { medalla: 'Medalla, from the colmado cooler.', magna: 'Magna.', water: 'Water.',
  chips: 'Plantain chips.', coffee: 'Café con leche in a paper cup.' };
function colmado() {
  var r = SJHouse3D._R, T = town(r); if (!T) return;
  I.panel.open('colmado', {
    beach: true, title: 'Colmado',
    line: 'Cooler on the wall, counter by the door. Cash is easiest; it\'s a corner store.',
    chips: SELL.map(function (s) { return { k: s[0], label: s[1], sw: s[0] === 'medalla' ? '#1D4E9E' : s[0] === 'magna' ? '#B3242F' : s[0] === 'water' ? '#5BB6E0' : s[0] === 'chips' ? '#E9B949' : '#8A5A2B' } }).concat([{ k: 'x', label: 'Done' }]),
    near: function (r2, W) { var t = town(r2); return !!(t && W && W.beach && W.u > t.colmado.u0 - 0.5 && W.u < t.colmado.u1 && W.v > t.colmado.v0 && W.v < t.colmado.v1) },
    pick: function (k) {
      if (k === 'x') { I.panel.close(); return }
      var s = SELL.filter(function (x) { return x[0] === k })[0]; if (!s) return;
      var kept = addItem(k, function () { if (s[2] && W0.give) { W0.give.src = 'colmado'; W0.give(s[2]) } });
      I.snd(s[2] ? 'can' : 'click'); SJ.buzz && SJ.buzz(6);
      if (k === 'medalla' || k === 'magna') quest('bodega');
      I.say(LINES[k] + (kept ? ' In your bag.' : ''), 2600);
    }
  });
}

/* cats */
var CATL = { '#D9893A': ['The orange one purrs.', 'He leans in.'], '#2A2A2E': ['Under the car. She stays there.', 'One eye opens.'],
  '#9A9AA0': ['The grey one allows one pat.', 'He keeps walking.'], '#F2EEE6': ['Beach cat. Sand in the fur.', 'She wants your piragua.'] };
function petCat(c) {
  var L = CATL[c.col] || ['A street cat.'], n = (c.n = (c.n || 0) + 1);
  c.petted = true; setTimeout(function () { c.petted = false }, 4000);
  I.say(L[(n - 1) % L.length], 2400); I.snd('plop');
  try { document.dispatchEvent(new CustomEvent('sj:world', { detail: { id: 'cat', ev: 'pet' } })) } catch (e) { }
}

SJHouse3D.act(function (r, W) {
  var T = town(r); if (!T || !W || !W.beach || W.over || I.panel.id) return null;
  var C = T.colmado, inside = W.u > C.u0 && W.u < C.u1 && W.v > C.v0 && W.v < C.v1, best = null;
  function offer(o) { if (!best || o.d < best.d) best = o }
  if (inside) {
    var dc = Math.min(d2(W, T.spots.cooler), d2(W, T.spots.counter));
    offer({ id: 'tw-col', label: 'Buy something', d: Math.min(dc, 1.2), run: colmado });
  } else if (W.u > C.u0 - 2.2 && W.u < C.u0 + 0.4 && W.v > -8.6 && W.v < -6) offer({ id: 'tw-in', label: 'Go into the colmado', d: 0.8, run: function () { SJHouse3D.walkTo(-58.6, -7.3, 60, -6) } });
  var dd = d2(W, T.spots.domino); if (dd < 2) offer({ id: 'tw-dom', label: 'Watch the dominoes', d: dd, run: function () { I.say(['Somebody slams a tile.', 'Capicú: the last tile fit both ends.', 'They\'ve been playing since 4.'][Math.floor(Math.random() * 3)], 3000) } });
  var dp = d2(W, T.spots.piragua); if (dp < 2.4) offer({ id: 'tw-pir', label: 'Get a piragua', d: dp, run: piragua });
  T.cats.forEach(function (c) { var d = Math.hypot(W.u - c.u, W.v - c.v); if (d < 1.4) offer({ id: 'tw-cat' + c.i, label: 'Pet the cat', d: d, run: function () { petCat(c) } }) });
  return best;
}, { beach: true });

function piragua() {
  var flv = ['tamarindo', 'coco', 'frambuesa', 'parcha', 'limón'][Math.floor(Math.random() * 5)];
  var kept = addItem('piragua', function () { try { window.SJDrunk && SJDrunk.sober(1) } catch (e) { } });
  quest('piragua'); I.snd('ice');
  I.say('Piragua, ' + flv + '. ' + (kept ? 'In your bag.' : 'Gone.'), 2600);
}
W0.piragua = piragua;

/* the beach walk follows the house clock: once the sun is down (light mode), Calle Loíza goes night too — sky, fog,
   shop fronts lit, lamps on. Dark mode is already night (71h). Applied only on change; 71h's own beachFog on a theme
   switch is caught because we compare against our fog object. */
var NB = { on: false, fog: null, bg: null, save: null };
function realBeach(r) { var B = r && r.beach; return B && B.town && !B.placita ? B : null }
SJHouse3D.hook(function (r) {
  var B = realBeach(r), here = !!(B && r.walk && r.walk.beach), dk = document.documentElement.getAttribute('data-theme') === 'dark';
  var h = null; try { h = window.SJClock && SJClock.get ? +SJClock.get() : null } catch (e) { }
  var nightH = h != null && isFinite(h) ? (h >= 19 || h < 6) : !!(r.sunInfo && r.sunInfo.el < -1);   /* sunset in San Juan in March ~6:50 PM */
  var want = here && !dk && nightH;
  if (want) {
    if (!NB.fog) { NB.fog = new r.T.Fog('#1C3A4E', 140, 1250); NB.bg = new r.T.Color('#1C3A4E') }
    if (!NB.on) { NB.on = true; NB.save = { a: r.amb.intensity, h: r.hemi.intensity, hc: r.hemi.color.getHex(), hg: r.hemi.groundColor.getHex() }; B.night(true) }
    if (r.scene.fog !== NB.fog) { r.scene.fog = NB.fog; r.scene.background = NB.bg }
    if (r.sun.intensity > 0.2) r.sun.intensity = 0.15;
    if (r.hemi.intensity !== 0.32) { r.hemi.intensity = 0.32; r.hemi.color.set(0x6d8fb3); r.hemi.groundColor.set(0x0b1a22); r.amb.intensity = 0.45 }
  } else if (NB.on) {
    NB.on = false; var s = NB.save; NB.save = null;
    if (s && !(r.beach && r.beach.placita)) { try { SJHouse3D.sun(SJClock.get()) } catch (e) { } r.amb.intensity = s.a; r.hemi.intensity = s.h; r.hemi.color.setHex(s.hc); r.hemi.groundColor.setHex(s.hg) }
    if (B) { B.night(dk); if (here && !dk) { r.scene.fog = new r.T.Fog('#D6EAF0', 140, 1250); r.scene.background = new r.T.Color('#D6EAF0') } }
  }
  return false;
});
