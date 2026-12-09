/* 97h-world-beer (r3-world): more than one beer. Adds Magna, Modelo Especial, Corona (bottle) and White Claw (black cherry,
   mango) next to the party build's Medalla Light + Surfside.
   - SJIn.CANS gets the new kinds; SJIn.can() builds a long-neck bottle for Corona (plain-text labels, no logos).
   - Fridge: the door gets two shelves of the new ones; the fridge sheet lists them as extra chips (wraps SJIn.panel.open
     for id 'fridge', nothing in 97g-in-bar changes).
   - Cooler (97g-out-yard asks SJWorld.cooler first): a sheet with what's on the ice; the lid still opens.
   - Whatever you grab goes in your hand via SJBar.give (sip + "Empty." keep working) and, once r3-sys's inventory exists,
     SJInv.add(...) is offered as "Keep it" instead.
   ABV per beer is on SJWorld.BEERS[k].abv for the drunk meter. API window.SJWorld (beer part). */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D) return;
var W0 = window.SJWorld = window.SJWorld || {};

/* real beers, plain text on a flat colour; ABV = what's printed on the can/bottle in the US (approx, ±0.1) */
var BEERS = {
  beer: { name: 'Medalla Light', abv: 4.2, line: 'Medalla Light. Cold.', sw: '#1D4E9E' },
  magna: { name: 'Magna', abv: 5.5, line: 'Magna. Same brewery as Medalla, stronger.', sw: '#B3242F',
    can: { bg: '#B3242F', fg: '#F7E9C9', text: 'MAGNA', sub: 'CERVEZA · 12 OZ', top: '#C9CDD3' } },
  modelo: { name: 'Modelo Especial', abv: 4.4, line: 'Modelo. Cold.', sw: '#D9B45A',
    can: { bg: '#E3C56C', fg: '#1C2A4A', text: 'MODELO', sub: 'ESPECIAL', top: '#C9CDD3' } },
  corona: { name: 'Corona Extra', abv: 4.6, line: 'Corona. Limes are in the fridge.', sw: '#F2D36B', bottle: 1 },
  claw: { name: 'White Claw', abv: 5.0, line: 'White Claw. Black cherry.', sw: '#2B2B30',
    can: { bg: '#F4F4F2', fg: '#1A1A1C', text: 'WHITE CLAW', sub: 'BLACK CHERRY', top: '#D3D6DA', slim: 1 } },
  claw2: { name: 'White Claw', abv: 5.0, line: 'White Claw. Mango.', sw: '#F0A63A',
    can: { bg: '#F4F4F2', fg: '#C9721C', text: 'WHITE CLAW', sub: 'MANGO', top: '#D3D6DA', slim: 1 } },
  surf: { name: 'Surfside', abv: 4.5, line: 'Surfside. Lemonade.', sw: '#F6E7A8' }
};
W0.BEERS = BEERS;
Object.keys(BEERS).forEach(function (k) { if (BEERS[k].can && I.CANS && !I.CANS[k]) I.CANS[k] = BEERS[k].can });

/* ---------- Corona: clear long-neck, gold beer, white label, gold cap (≈ 23.5 cm) ---------- */
var baseCan = I.can;
I.can = function (r, kind) {
  if (!BEERS[kind] || !BEERS[kind].bottle) return baseCan(r, kind);
  var T = r.T, g = new T.Group();
  if (!r.whBottleG) {
    var pts = [[0, 0], [0.03, 0], [0.031, 0.004], [0.031, 0.13], [0.026, 0.165], [0.0125, 0.195], [0.0125, 0.228], [0.014, 0.232], [0.0, 0.232]].map(function (p) { return new T.Vector2(p[0], p[1]) });
    r.whBottleG = { glass: new T.LatheGeometry(pts, 16), lab: new T.CylinderGeometry(0.0315, 0.0315, 0.06, 16, 1, true), neck: new T.CylinderGeometry(0.0135, 0.0135, 0.022, 12, 1, true), cap: new T.CylinderGeometry(0.0145, 0.0145, 0.008, 12) };
  }
  var G = r.whBottleG;
  var lt = I.tex(r, 'whCoronaL', 256, 64, function (c, w, h) {
    c.fillStyle = '#F6F3E8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1F3F8C'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 24px ' + I.SANS; c.fillText('CORONA', w * 0.25, h * 0.42); c.fillText('CORONA', w * 0.75, h * 0.42);
    c.font = '600 12px ' + I.SANS; c.fillStyle = '#B08A2E'; c.fillText('EXTRA', w * 0.25, h * 0.76); c.fillText('EXTRA', w * 0.75, h * 0.76);
  });
  var body = new T.Mesh(G.glass, I.mat(r, 'whCoronaGlass', '#E8C866', { r: 0.12, m: 0.05, t: 0.9 })); g.add(body);
  var lab = new T.Mesh(G.lab, I.mat(r, 'whCoronaLab', '#ffffff', { map: lt, r: 0.6 })); lab.position.y = 0.075; g.add(lab);
  var nk = new T.Mesh(G.neck, I.mat(r, 'whCoronaLab', '#ffffff')); nk.position.y = 0.205; g.add(nk);
  var cap = new T.Mesh(G.cap, I.mat(r, 'whCap', '#C9A33A', { r: 0.3, m: 0.7 })); cap.position.y = 0.236; g.add(cap);
  g.userData.h = 0.24; return g;
};
/* 97g-in-0core's hand rotates children[0] for cans: a bottle's first child is the glass, so the label (a full wrap) is fine */

/* ---------- hand it over: SJBar.give keeps sips + "Empty." working, then swap the model ---------- */
function give(k) {
  var r = I.rec(), B = BEERS[k]; if (!r || !r.walk || !B) return false;
  var ok = window.SJBar && SJBar.give ? SJBar.give(k === 'surf' ? 'surf' : 'beer', B.name) !== false : false;
  if (k !== 'beer' && k !== 'surf') I.hand.set(r, I.can(r, k), 'can');
  if (ok && SJBar.held) { SJBar.held.abv = B.abv; SJBar.held.beer = k }
  try { document.dispatchEvent(new CustomEvent('sj:drink', { detail: { kind: k, name: B.name, abv: B.abv, from: give.src || '' } })) } catch (e) { }
  SJHouse3D.req(); return ok;
}
W0.give = give;

/* ---------- fridge: the new ones live on the door ---------- */
var fridge = { magna: 4, modelo: 4, corona: 4, claw: 2, claw2: 2 }, doorIm = {};
I.ready(function (r, T) {
  var fg = null; r.groups.f1.traverse(function (o) { if (o.name === 'giFridge') fg = o }); if (!fg) return;
  var pv = fg.children.filter(function (c) { return c.isGroup && c.children.length >= 3 && c.children.length < 8 })[0]; if (!pv) return;
  var gw = 0.76, M = I.mat(r, 'whRail', '#DADDE0', { r: 0.3, m: 0.6 }), shelfM = I.mat(r, 'frLiner', '#F7F8F8');
  var dg = new T.Group(); dg.name = 'whDoor'; pv.add(dg);
  [1.0, 1.3].forEach(function (y) {
    var s = new T.Mesh(new T.BoxGeometry(gw - 0.14, 0.012, 0.09), shelfM); s.position.set(-gw / 2, y, -0.07); dg.add(s);
    var rl = new T.Mesh(new T.BoxGeometry(gw - 0.14, 0.03, 0.006), M); rl.position.set(-gw / 2, y + 0.045, -0.115); dg.add(rl);
  });
  function row(kind, n, y, x0, x1) {
    var proto = I.can(r, kind), dm = new T.Object3D(), out = [];
    if (proto.children.length === 1) {
      var m0 = proto.children[0], im = new T.InstancedMesh(m0.geometry, m0.material, n);
      for (var i = 0; i < n; i++) { dm.position.set(x0 + (x1 - x0) * (n === 1 ? 0 : i / (n - 1)), y + m0.geometry.parameters.height / 2 + 0.006, -0.07); dm.rotation.y = ((i * 5) % 3 - 1) * 0.12; dm.updateMatrix(); im.setMatrixAt(i, dm.matrix) }
      im.frustumCulled = false; dg.add(im); return im;
    }
    for (var j = 0; j < n; j++) { var b = j ? proto.clone() : proto; b.position.set(x0 + (x1 - x0) * (n === 1 ? 0 : j / (n - 1)), y + 0.006, -0.07); dg.add(b); out.push(b) }
    return { bottles: out, set count(c) { out.forEach(function (b, i) { b.visible = i < c }) } };
  }
  var x0 = -gw + 0.12, x1 = -0.12;
  doorIm.magna = row('magna', 4, 1.0, x0, x0 + 0.21); doorIm.modelo = row('modelo', 4, 1.0, x1 - 0.21, x1);
  doorIm.corona = row('corona', 4, 1.3, x0, x0 + 0.2); doorIm.claw = row('claw', 2, 1.3, x1 - 0.17, x1 - 0.11); doorIm.claw2 = row('claw2', 2, 1.3, x1 - 0.06, x1);
  dg.traverse(function (o) { o.userData.fp = 'f1kit' });
  paintDoor();
});
function paintDoor() { Object.keys(doorIm).forEach(function (k) { var m = doorIm[k]; if (m) { m.count = fridge[k]; if (m.instanceMatrix) m.instanceMatrix.needsUpdate = true } }); SJHouse3D.req() }

var CHIP = { magna: 'Magna', modelo: 'Modelo', corona: 'Corona', claw: 'Claw · cherry', claw2: 'Claw · mango' };
var baseOpen = I.panel.open;
I.panel.open = function (id, opts) {
  if (id === 'fridge' && opts && !opts._wh) {
    var c0 = opts.chips, p0 = opts.pick, l0 = opts.line, o2 = {};
    Object.keys(opts).forEach(function (k) { o2[k] = opts[k] });
    o2._wh = 1;
    o2.line = function () {
      var base = typeof l0 === 'function' ? l0() : (l0 || ''), parts = [];
      if (fridge.magna) parts.push('Magna ×' + fridge.magna); if (fridge.modelo) parts.push('Modelo ×' + fridge.modelo); if (fridge.corona) parts.push('Corona ×' + fridge.corona);
      if (fridge.claw) parts.push('White Claw cherry ×' + fridge.claw); if (fridge.claw2) parts.push('mango ×' + fridge.claw2);
      return parts.length ? base.replace(' · Tito', ' · ' + parts.join(' · ') + ' · Tito') : base;
    };
    o2.chips = function () {
      var c = (typeof c0 === 'function' ? c0() : c0 || []).map(function (x) { var y = {}; for (var q in x) y[q] = x[q]; y.label = String(y.label).replace(/^Grab an? /, ''); return y }), at = 2;   /* bare names, like the new ones */
      Object.keys(CHIP).forEach(function (k) { if (fridge[k]) c.splice(at++, 0, { k: 'wh_' + k, label: CHIP[k], sw: BEERS[k].sw }) });
      return c;
    };
    o2.pick = function (k) {
      if (k.indexOf('wh_') === 0) {
        var b = k.slice(3); if (!fridge[b]) return; fridge[b]--; paintDoor();
        give.src = 'fridge'; give(b); I.snd('can'); SJ.buzz && SJ.buzz(8);
        I.say(BEERS[b].line + (fridge[b] === 0 ? ' Last one.' : ''), 2600); I.panel.paint(); return;
      }
      return p0 && p0(k);
    };
    opts = o2;
  }
  return baseOpen(id, opts);
};

/* ---------- the yard cooler: 97g-out-yard calls SJWorld.cooler(openLid) before its own Medalla-only grab ---------- */
var cooler = { beer: 12, magna: 4, modelo: 4, corona: 4, claw: 3, claw2: 3 }, lidFn = null;
function coolerChips() {
  return ['beer', 'magna', 'modelo', 'corona', 'claw', 'claw2'].map(function (k) {
    var n = cooler[k], nm = k === 'beer' ? 'Medalla' : CHIP[k];
    return { k: k, label: n ? nm + ' · ' + n : nm + ' · gone', off: !n, sw: BEERS[k].sw };
  }).concat([{ k: 'shut', label: 'Close it' }]);
}
W0.cooler = function (openLid) {
  lidFn = openLid; var total = 0; Object.keys(cooler).forEach(function (k) { total += cooler[k] });
  if (!total) { I.say('Cooler\'s empty.'); return true }
  I.panel.open('cooler', {
    title: 'Cooler',
    line: function () { var n = 0; Object.keys(cooler).forEach(function (k) { n += cooler[k] }); return n + ' on ice. Medalla is the house beer; the rest is whatever people brought.' },
    chips: coolerChips,
    near: function (r, w) { return w && !w.beach && w.v > 10.8 && w.v < 13.8 && w.u < -2.2 },
    pick: function (k) {
      if (k === 'shut') { I.panel.close(); return }
      if (!cooler[k]) return; cooler[k]--;
      try { lidFn && lidFn(k) } catch (e) { }
      give.src = 'cooler'; give(k); SJ.buzz && SJ.buzz(8);
      I.say(BEERS[k].line.replace('Limes are in the fridge.', 'Off the ice. Limes are inside.'), 2400); I.panel.paint();
    }
  });
  return true;
};
W0.stock = function () { return { fridge: fridge, cooler: cooler } };

/* ---------- bag items (r3-sys's SJInv): the new beers + a piragua ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var V = window.SJInv; if (!V || !V.def) return;
  function hand(k) { return function () { var held = window.SJBar && SJBar.held; if (held && held.kind && I.hand.kind) return { line: 'Hands full. Finish the ' + String(held.name).replace(/\.$/, '') + ' first.' }; return give(k) ? true : { line: 'Not here.' } } }
  [['magna', 'a Magna', 'can'], ['modelo', 'a Modelo', 'can'], ['corona', 'a Corona', 'bottle'], ['claw', 'a White Claw', 'slim']].forEach(function (b) {
    var B = BEERS[b[0]]; V.def(b[0], { name: B.name, a: b[1], icon: b[2], color: B.sw, max: 6, kind: 'drink', desc: B.line.split('. ').slice(1).join('. ') || B.name + '.', verb: b[2] === 'bottle' ? 'Open it' : 'Crack it', use: hand(b[0]) });
  });
  V.def('piragua', { name: 'Piragua', a: 'a piragua', icon: 'cone', color: '#E8705A', max: 2, kind: 'food', desc: 'Shaved ice and syrup in a paper cone.', verb: 'Eat it',
    use: function () { try { window.SJDrunk && SJDrunk.sober(1) } catch (e) { } return 'Brain freeze.' } });
});
