/* 97g-in-burger: build a burger on the downstairs bar (west end of the marble top, kitchen side).
   A board with a plate, and the makings laid out next to it: buns, patties "off the grill", cheese, lettuce, tomato, onion,
   a squeeze bottle of sauce. Walk up, face it → "Make a burger" → chips stack layers on the plate in any order; each one
   drops in (160 ms). Real sizes: a ~11 cm bun. Top bun on with something under it → it's rated, deadpan, out of 10
   (nobody gets a 10). Then Eat it (3 bites) or Start over. Layers share geometries + materials; nothing per frame except
   the drop / bite. API window.SJBurger. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D || !SJHouse3D.act) return;
var BAR = 1.06, AT = { u: -2.55, v: 0.6 }, S = null, stack = [], eaten = 0, anim = null, rated = '';
var L = {
  bunB: { label: 'Bottom bun', h: 0.026, sw: '#D9A45B' }, patty: { label: 'Patty', h: 0.018, sw: '#4A2A1A' }, cheese: { label: 'Cheese', h: 0.004, sw: '#F2B630' },
  lettuce: { label: 'Lettuce', h: 0.007, sw: '#7DBE4B' }, tomato: { label: 'Tomato', h: 0.008, sw: '#D2372B' }, onion: { label: 'Onion', h: 0.006, sw: '#E3D3E6' },
  sauce: { label: 'Sauce', h: 0.003, sw: '#E88B5A' }, bunT: { label: 'Top bun', h: 0.034, sw: '#D49A4E' }
};
var ORDER = ['bunB', 'patty', 'cheese', 'lettuce', 'tomato', 'onion', 'sauce', 'bunT'];

function build(r, T) {
  var G = r.groups.f1, M = I.mat, g = new T.Group(); g.name = 'giBurger'; G.add(g);
  var geo = {
    bunB: new T.CylinderGeometry(0.055, 0.052, 0.026, 22), patty: new T.CylinderGeometry(0.058, 0.058, 0.018, 20), cheese: new T.BoxGeometry(0.104, 0.004, 0.104),
    lettuce: new T.CylinderGeometry(0.066, 0.064, 0.007, 11), tomato: new T.CylinderGeometry(0.046, 0.046, 0.008, 16), onion: new T.TorusGeometry(0.036, 0.005, 5, 18),
    sauce: new T.CylinderGeometry(0.05, 0.05, 0.003, 16), bunT: new T.SphereGeometry(0.056, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  };
  var mats = {
    bunB: [M(r, 'bunCrust', '#C98A3E', { r: 0.8 }), M(r, 'bunCrumb', '#EBCB91', { r: 0.95 }), M(r, 'bunCrust', '#C98A3E')], patty: M(r, 'patty', '#4A2A1A', { r: 0.9 }), cheese: M(r, 'cheese', '#F2B630', { r: 0.5 }),
    lettuce: M(r, 'lettuce', '#7DBE4B', { r: 0.7 }), tomato: M(r, 'tomato', '#D2372B', { r: 0.4 }), onion: M(r, 'onion', '#E3D3E6', { r: 0.5 }), sauce: M(r, 'sauce', '#E88B5A', { r: 0.3 }), bunT: M(r, 'bunTop', '#C98A3E', { r: 0.7 })
  };
  function at(o, du, y, dv) { o.position.set(AT.u + du, BAR + y, -(AT.v + dv)); g.add(o); return o }
  at(new T.Mesh(new T.BoxGeometry(0.42, 0.02, 0.27), M(r, 'board', '#B88A5A', { r: 0.8 })), 0.06, 0.01, 0);
  var plate = at(new T.Mesh(new T.CylinderGeometry(0.115, 0.09, 0.014, 24), M(r, 'plate', '#F5F3EF', { r: 0.35 })), 0, 0.027, 0);
  /* the makings, laid out on the board's east half */
  var bunS = at(new T.Mesh(geo.bunT, mats.bunT), 0.17, 0.02, 0.07); bunS.scale.set(0.8, 0.55, 0.8);
  at(new T.Mesh(geo.patty, mats.patty), 0.17, 0.03, -0.06).scale.set(0.85, 1, 0.85);
  var ch = at(new T.Mesh(geo.cheese, mats.cheese), 0.27, 0.023, 0.07); ch.scale.set(0.8, 1, 0.8); ch.rotation.y = 0.3;
  at(new T.Mesh(geo.tomato, mats.tomato), 0.27, 0.025, -0.04).scale.set(0.8, 1, 0.8);
  var on = at(new T.Mesh(geo.onion, mats.onion), 0.29, 0.024, -0.1); on.rotation.x = Math.PI / 2; on.scale.set(0.8, 0.8, 0.8);
  at(new T.Mesh(geo.lettuce, mats.lettuce), 0.34, 0.024, 0.02).scale.set(0.7, 1, 0.7);
  var sq = at(new T.Mesh(new T.CylinderGeometry(0.025, 0.028, 0.17, 12), M(r, 'squeeze', '#D9462E', { r: 0.4 })), 0.38, 0.105, 0.1);
  at(new T.Mesh(new T.CylinderGeometry(0.004, 0.013, 0.03, 8), M(r, 'squeezeCap', '#F4F1EA')), 0.38, 0.205, 0.1);
  g.traverse(function (o) { o.userData.fp = 'f1kit'; o.castShadow = false });
  var pile = new T.Group(); g.add(pile); pile.position.set(AT.u, BAR + 0.034, -AT.v);
  S = { r: r, g: g, geo: geo, mats: mats, pile: pile };
  paint(true);
}
function layerMesh(k) {
  var T = S.r.T, m = new T.Mesh(S.geo[k], S.mats[k]);
  if (k === 'cheese') m.rotation.y = Math.PI / 4 + (Math.random() - 0.5) * 0.3;
  if (k === 'onion') m.rotation.x = Math.PI / 2;
  if (k === 'lettuce') { m.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * 3, (Math.random() - 0.5) * 0.08) }
  m.userData.fp = 'f1kit'; return m;
}
function topY() { var y = 0; for (var i = 0; i < stack.length; i++) y += L[stack[i]].h; return y }
function paint(all) {
  if (!S) return;
  if (all) { while (S.pile.children.length) S.pile.remove(S.pile.children[0]); var y = 0; stack.forEach(function (k) { var m = layerMesh(k); m.position.y = y + (k === 'bunT' || k === 'onion' ? 0 : L[k].h / 2); S.pile.add(m); y += L[k].h }) }
  SJHouse3D.req();
}
function add(k) {
  if (rated) { stack = []; rated = ''; paint(true) }
  if (stack.length >= 14) { I.say('That won\'t fit in a mouth. It doesn\'t fit on the plate either.'); return }
  var y = topY(), m = layerMesh(k), y1 = y + (k === 'bunT' || k === 'onion' ? 0 : L[k].h / 2);
  stack.push(k); S.pile.add(m); m.position.y = y1 + (I.REDUCE ? 0 : 0.12);
  anim = { m: m, y1: y1, t0: performance.now(), kind: 'drop' }; I.snd('plop'); SJ.buzz && SJ.buzz(4);
  if (k === 'bunT' && stack.length >= 2) { rated = rate(); setTimeout(function () { I.panel.paint() }, I.REDUCE ? 0 : 180) }
  I.panel.paint(); SJHouse3D.req();
}
function count(k) { return stack.filter(function (x) { return x === k }).length }
/* deadpan, out of 10, nobody gets a 10 */
function rate() {
  var s = stack, n = s.length, notes = [], sc = 7, pat = count('patty'), first = s[0], last = s[n - 1], bun = { bunB: 1, bunT: 1 };
  var buns = count('bunB') + count('bunT');
  if (!pat && buns === n) return 'Bread. 1/10.';
  if (!pat) { notes.push('No patty. That\'s a salad with a hat.'); sc = 3 }
  if (pat >= 4) { notes.push('That\'s not a burger, that\'s a dare.'); sc = 5 } else if (pat >= 2) { notes.push('Double. Respect.'); sc += 1 }
  if (first === 'bunT' && last === 'bunB') { notes.push('Built upside down. It still counts.'); sc -= 1 }
  else if (first === 'bunT') { notes.push('Top bun on the bottom.'); sc -= 2 }
  else if (!bun[first]) { notes.push('No bottom bun. The plate\'s doing the work.'); sc -= 2 }
  var pi = s.indexOf('patty'), ci = s.indexOf('cheese');
  if (pat && ci >= 0) { if (ci === pi + 1 || s[ci - 1] === 'patty') { notes.push('Cheese on the patty. Correct.'); sc += 1 } else if (ci < pi) { notes.push('Cheese under the patty. Bold.'); sc -= 1 } }
  if (s[1] === 'lettuce' && first === 'bunB') notes.push('Lettuce on the bottom bun. Some people swear by it.');
  if (count('bunB') + count('bunT') > 2) notes.push('Extra bun in the middle. Club style.');
  if (!count('cheese') && !count('lettuce') && !count('tomato') && !count('onion') && !count('sauce') && pat) { notes.push('Meat and bread. Honest.'); sc -= 1 }
  if (count('sauce') >= 3) { notes.push('That\'s a lot of sauce.'); sc -= 1 }
  if (n > 11) { notes.push('Won\'t fit in a mouth.'); sc -= 1 }
  if (!notes.length) notes.push(sc >= 7 ? 'Standard issue. No notes.' : 'It\'s food.');
  sc = Math.max(1, Math.min(9, sc));
  var tail = sc === 9 ? '9/10. Nobody gets a 10.' : sc + '/10.';
  return (notes.slice(0, 2).join(' ') + ' ' + tail).trim();
}
function eat() {
  if (!stack.length) return;
  anim = { t0: performance.now(), kind: 'eat' }; eaten++; I.snd('sip'); SJHouse3D.req();
  setTimeout(function () {
    stack = []; rated = ''; paint(true); I.panel.paint();
    I.say(eaten === 1 ? 'Gone. Plate goes in the sink, not next to it.' : eaten === 2 ? 'Burger number two. Pace yourself.' : 'Burger number ' + eaten + '. The grill outside is for everyone.', 3000);
  }, I.REDUCE ? 0 : 640);
}
I.tick(function (r, now) {
  if (!anim || !S || S.r !== r) return false;
  if (anim.kind === 'drop') {
    var t = I.REDUCE ? 1 : Math.min(1, (now - anim.t0) / 160); anim.m.position.y = anim.y1 + 0.12 * (1 - t * t);
    if (t >= 1) { anim = null; return false } return true;
  }
  var t2 = I.REDUCE ? 1 : Math.min(1, (now - anim.t0) / 600), b = Math.floor(t2 * 3);   /* three bites: the pile shrinks in steps */
  var k = 1 - b / 3; S.pile.scale.set(Math.max(0.01, k), 1, Math.max(0.01, k));
  if (t2 >= 1) { S.pile.scale.set(1, 1, 1); anim = null; return false } return true;
});

function onStool(W) { var s = W.seat && window.SJSit && SJSit.seat; return !!(s && s.kind === 'stool') }
function near(W) { return W.lvl === 'f1' && W.u > -3.7 && W.u < -1.4 && (onStool(W) || (!W.seat && ((W.v > 0.95 && W.v < 2.0) || (W.v > -0.8 && W.v < 0.3)))) }   /* kitchen side, across the bar, or from a stool */
function offer(r, W, ctx) {
  if (!S || S.r !== r || !I.inHouseWalk(W) || !near(W) || I.panel.id) return null;
  if (SJHouse3D.facing(W, AT.u, AT.v) > (onStool(W) ? 70 : 50)) return null;
  if (ctx.aim) { var h = ctx.hit(), o = h && h.object, mine = false; while (o) { if (o === S.g) { mine = true; break } o = o.parent } if (!mine || h.distance > 3) return null }
  return { id: 'burger', label: stack.length ? (rated ? 'The burger' : 'Keep building') : 'Make a burger', d: onStool(W) ? 0.5 : 0.3 * Math.hypot(W.u - AT.u, W.v - AT.v) + SJHouse3D.facing(W, AT.u, AT.v) / 60, run: open };
}
function open() {
  var W = S.r.walk, kitchen = W && W.v > 0.6;
  I.look(S.r, { tu: AT.u, tv: AT.v, ty: I.f1y(S.r) + BAR + 0.06, su: kitchen ? AT.u : null, sv: kitchen ? AT.v + 0.72 : null });
  I.panel.open('burger', {
    title: function () { return rated ? 'Rated' : stack.length ? 'Burger · ' + stack.length + ' layer' + (stack.length === 1 ? '' : 's') : 'Make a burger' },
    line: function () { return rated || (stack.length ? stack.map(function (k) { return L[k].label.toLowerCase() }).join(' · ') : 'Any order. Top bun goes on last, usually.') },
    chips: function () {
      if (rated) return [{ k: 'eat', label: 'Eat it', pri: 1 }, { k: 'again', label: 'Start over' }];
      return ORDER.map(function (k) { return { k: k, label: L[k].label, sw: L[k].sw } }).concat(stack.length ? [{ k: 'again', label: 'Start over' }] : []);
    },
    near: function (r, W) { return near(W) },
    pick: function (k) {
      if (k === 'eat') { eat(); return }
      if (k === 'again') { stack = []; rated = ''; paint(true); I.panel.paint(); return }
      add(k);
    }
  });
}
SJHouse3D.act(offer);
/* a fresh plate each walk */
var was = false;
I.tick(function (r) { var on = !!(r.walk && !r.walk.beach); if (on !== was) { was = on; if (on) { stack = []; rated = ''; paint(true) } } return false });
I.ready(build);
window.SJBurger = { open: open, add: add, eat: eat, rate: function () { return rate() }, get stack() { return stack.slice() }, set: function (a) { stack = a.slice(); rated = ''; paint(true) } };
