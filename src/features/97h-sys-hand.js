/* 97h-sys-hand: whatever you hold shows in first person, lower right, like a game view-model.
   - What shows: the drink you're carrying (97g-in's SJIn.hand.obj, moved in here, not copied) wins; otherwise the selected
     hotbar item (SJInv.selected()). Shades / flip-flops you're wearing don't show (they're on you).
   - Every SJInv item id has a small crafted low-poly model (MODELS below); unknown ids get a shape from their icon.
   - Drawn in its own tiny overlay scene after the main render (SJHouse3D.after) with a cleared depth buffer, so it never
     clips into walls. Its lights copy the house's (hemi / ambient / sun) each frame. Materials taken from shared caches are
     cloned once, so the world's cups and cans don't recompile every frame.
   - Motion: bob with distance walked, sway when turning / looking up and down, a dip on landing, and extra wobble from
     SJDrunk.level(). Use (SJInv 'use' event) plays a short move per item (drink tilts to you, food to your mouth, ball
     bounces…). Sips on the carried drink are 97g-in-bar's own move. Reduced motion: no bob, sway, wobble or moves.
   - Hidden: station sheet open (R.ginPanel / SJIn.panel), seated, asleep / in the shower (.hx-fade.on), in a game
     (pong at the table, SJInv.game), map view. Placed from the DOM 4×/s so it stays above the walk bar, action pill,
     hotbar, joystick and jump button; smaller on phones.
   - Per frame: no allocation; frames are only asked for while a move or a settle is running.
   API window.SJHand { state(), show(id|null) (test override; undefined clears), play(kind), models() }. */
var SJ = window.SJ, I = window.SJInv, H = window.SJHouse3D; if (!SJ || !I || !H || !H.after) return;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var D = 0.5, FOV = 50, REF = 0.12;   /* overlay camera: the item sits D m in front; REF = the height that maps to the target px size */
var TAU = Math.PI * 2;
function IN() { return window.SJIn }

/* ---------- per-record caches: geometry, materials, textures, built models ---------- */
function C(r) { return r.hv || (r.hv = { g: {}, m: {}, t: {}, models: {}, clones: new Map() }) }
function G(r, k, make) { var c = C(r).g; return c[k] || (c[k] = make(r.T)) }
function M(r, k, color, o) {
  var c = C(r).m; if (c[k]) return c[k]; o = o || {}; var T = r.T;
  var m = o.basic ? new T.MeshBasicMaterial({ color: color, toneMapped: false }) :
    new T.MeshStandardMaterial({ color: color, roughness: o.r != null ? o.r : 0.55, metalness: o.m || 0, transparent: !!o.t, opacity: o.t || 1, emissive: o.e || 0x000000, emissiveIntensity: o.ei || 0, side: o.ds ? T.DoubleSide : T.FrontSide });
  if (o.map) m.map = o.map; m.userData.hv = 1; return (c[k] = m);
}
var SANS = '"Outfit", system-ui, sans-serif', SERIF = '"Fraunces", Georgia, serif';
function TX(r, k, w, h, draw) {
  var c = C(r).t; if (c[k]) return c[k];
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  var t = new r.T.CanvasTexture(cv); t.colorSpace = r.T.SRGBColorSpace; t.anisotropy = 4; return (c[k] = t);
}
function mesh(r, geo, mat, x, y, z, rx, ry, rz) { var o = new r.T.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); return o }
function lathe(T, pts, seg) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]) }), seg || 18) }
function plate(r, k, w, h, tex) { return mesh(r, G(r, 'pl' + k, function (T) { return new T.PlaneGeometry(w, h) }), M(r, 'pl' + k, '#ffffff', { map: tex, r: 0.6 })) }

/* ---------- the models: origin at the base, y up, front (+z) toward you. h = height, k = extra scale, rot = how it's held,
   anim = the use move. Real sizes in metres. ---------- */
var MODELS = {
  pongball: function (r) {
    var g = new r.T.Group(); g.add(mesh(r, G(r, 'ball', function (T) { return new T.SphereGeometry(0.02, 16, 12) }), M(r, 'ball', '#F7F4EE', { r: 0.35 }), 0, 0.02));
    return { g: g, h: 0.04, k: 1.9, anim: 'bounce' };
  },
  sunscreen: function (r) {
    var g = new r.T.Group();
    var body = G(r, 'spf', function (T) { var s = new T.CylinderGeometry(0.028, 0.022, 0.15, 16); s.scale(1, 1, 0.55); return s });
    g.add(mesh(r, body, M(r, 'spf', '#F2B33D', { r: 0.4 }), 0, 0.105));
    g.add(mesh(r, G(r, 'spfcrimp', function (T) { return new T.BoxGeometry(0.058, 0.012, 0.008) }), M(r, 'spfc', '#E9A72E', { r: 0.4 }), 0, 0.185));
    g.add(mesh(r, G(r, 'spfcap', function (T) { return new T.CylinderGeometry(0.019, 0.02, 0.03, 14) }), M(r, 'white', '#F4F1EC', { r: 0.4 }), 0, 0.015));
    var t = TX(r, 'spf', 128, 192, function (c, w, h) { c.fillStyle = '#FFF6E2'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8705A'; c.beginPath(); c.arc(w / 2, 52, 30, 0, TAU); c.fill(); c.fillStyle = '#1F5E7A'; c.textAlign = 'center'; c.font = '800 44px ' + SANS; c.fillText('SPF', w / 2, 122); c.font = '800 40px ' + SANS; c.fillText('50', w / 2, 162); c.font = '600 13px ' + SANS; c.fillText('REEF-SAFE', w / 2, 184) });
    g.add(mesh(r, G(r, 'plspf', function (T) { return new T.PlaneGeometry(0.036, 0.075) }), M(r, 'plspf', '#ffffff', { map: t, r: 0.6 }), 0, 0.1, 0.0158));
    return { g: g, h: 0.19, k: 0.85, rot: [0.1, -0.3, -0.12], anim: 'squeeze' };
  },
  shades: function (r) {
    var T = r.T, g = new T.Group(), lm = M(r, 'lens', '#1b2530', { r: 0.08, m: 0.6 }), fm = M(r, 'frame', '#26282b', { r: 0.4 });
    var lens = G(r, 'lens', function (T) { var s = new T.CylinderGeometry(0.026, 0.026, 0.004, 18); s.rotateX(Math.PI / 2); s.scale(1, 0.82, 1); return s });
    var rim = G(r, 'rim', function (T) { var s = new T.TorusGeometry(0.026, 0.0035, 5, 20); s.scale(1, 0.82, 1); return s });
    [-1, 1].forEach(function (k) { g.add(mesh(r, lens, lm, k * 0.032, 0.03, 0)); g.add(mesh(r, rim, fm, k * 0.032, 0.03, 0)) });
    g.add(mesh(r, G(r, 'bridge', function (T) { return new T.BoxGeometry(0.014, 0.005, 0.005) }), fm, 0, 0.042, 0));
    var arm = G(r, 'arm', function (T) { return new T.BoxGeometry(0.004, 0.005, 0.13) });
    [-1, 1].forEach(function (k) { g.add(mesh(r, arm, fm, k * 0.059, 0.04, -0.065, 0, k * 0.06, 0)) });
    return { g: g, h: 0.06, k: 1.15, rot: [0.25, -0.55, 0.1], anim: 'flick' };
  },
  pass: function (r) {   /* your phone, boarding pass on screen */
    var g = new r.T.Group();
    g.add(mesh(r, G(r, 'phone', function (T) { return new T.BoxGeometry(0.072, 0.148, 0.008) }), M(r, 'phone', '#1c1d20', { r: 0.3, m: 0.4 }), 0, 0.074));
    var t = TX(r, 'pass', 144, 296, function (c, w, h) {
      c.fillStyle = '#F7F7F2'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E7A4C'; c.fillRect(0, 0, w, 58);
      c.fillStyle = '#fff'; c.font = '800 20px ' + SANS; c.textAlign = 'center'; c.fillText('FRONTIER', w / 2, 36);
      c.fillStyle = '#1d2328'; c.font = '800 34px ' + SANS; c.fillText('SJU  BOS', w / 2, 104); c.font = '600 15px ' + SANS; c.fillText('FRI MAR 12 · 6:54 AM', w / 2, 132);
      c.fillStyle = '#1d2328'; for (var i = 0; i < 9; i++) for (var j = 0; j < 9; j++) if ((i * 7 + j * 3 + i * j) % 3) c.fillRect(30 + i * 9.5, 160 + j * 9.5, 8.5, 8.5);
      c.font = '600 13px ' + SANS; c.fillText('ZONE 2 · SEAT 14C', w / 2, 266);
    });
    g.add(mesh(r, G(r, 'plpass', function (T) { return new T.PlaneGeometry(0.064, 0.132) }), M(r, 'plpass', '#ffffff', { map: t, r: 0.4, e: '#ffffff', ei: 0.25 }), 0, 0.074, 0.0042));
    return { g: g, h: 0.15, k: 0.9, rot: [0.18, -0.35, 0.06], anim: 'raise' };
  },
  towel: function (r) {   /* folded, three layers, teal with white stripes */
    var g = new r.T.Group(), a = M(r, 'towA', '#2BB3A8', { r: 0.95 }), b = M(r, 'towB', '#F4F1EC', { r: 0.95 });
    var slab = G(r, 'tow', function (T) { return new T.BoxGeometry(0.17, 0.026, 0.11) }), st = G(r, 'towst', function (T) { return new T.BoxGeometry(0.172, 0.027, 0.016) }),
      fold = G(r, 'towf', function (T) { return new T.CylinderGeometry(0.013, 0.013, 0.11, 10, 1, false, 0, Math.PI); });
    for (var i = 0; i < 3; i++) { var y = 0.013 + i * 0.027; g.add(mesh(r, slab, a, 0, y, 0)); g.add(mesh(r, st, b, 0, y, -0.03)); g.add(mesh(r, st, b, 0, y, 0.03)) }
    g.add(mesh(r, fold, a, 0.085, 0.027, 0, Math.PI / 2, 0, 0)); g.add(mesh(r, fold, a, -0.085, 0.054, 0, Math.PI / 2, Math.PI, 0));
    return { g: g, h: 0.08, k: 0.72, rot: [0.3, -0.3, 0.05], anim: 'wave' };
  },
  torch: function (r) {   /* points away from you; the lens glows when it's on */
    var g = new r.T.Group(), body = M(r, 'torchB', '#2a2d31', { m: 0.5, r: 0.35 }), chrome = M(r, 'torchH', '#C9CDD3', { m: 0.75, r: 0.25 });
    var lens = M(r, 'torchL', '#FFF4D6', { r: 0.2, e: '#FFE7A8', ei: 0 });
    g.add(mesh(r, G(r, 'tb', function (T) { return new T.CylinderGeometry(0.016, 0.016, 0.13, 14) }), body, 0, 0.065));
    g.add(mesh(r, G(r, 'tg', function (T) { return new T.CylinderGeometry(0.0168, 0.0168, 0.05, 14) }), M(r, 'torchG', '#3a3e44', { r: 0.9 }), 0, 0.05));
    g.add(mesh(r, G(r, 'th', function (T) { return new T.CylinderGeometry(0.025, 0.017, 0.045, 16) }), chrome, 0, 0.152));
    g.add(mesh(r, G(r, 'tl', function (T) { return new T.CircleGeometry(0.022, 16) }), lens, 0, 0.1752, 0, -Math.PI / 2));
    g.add(mesh(r, G(r, 'tsw', function (T) { return new T.BoxGeometry(0.008, 0.016, 0.006) }), M(r, 'torchS', '#C8202A', { r: 0.5 }), 0, 0.1, 0.017));
    g.userData.lens = lens;
    return { g: g, h: 0.175, k: 0.85, rot: [-1.15, -0.2, 0.15], anim: 'flick' };
  },
  water: function (r) {
    var g = new r.T.Group(), T = r.T;
    var prof = [[0, 0], [0.03, 0], [0.032, 0.006], [0.032, 0.05], [0.029, 0.06], [0.032, 0.07], [0.032, 0.15], [0.026, 0.175], [0.013, 0.195], [0.012, 0.2], [0, 0.2]];
    g.add(mesh(r, G(r, 'wb', function (T) { return lathe(T, prof, 18) }), M(r, 'wb', '#CFEAF6', { r: 0.08, m: 0.05, t: 0.72 })));
    g.add(mesh(r, G(r, 'wl', function (T) { return new T.CylinderGeometry(0.0326, 0.0326, 0.055, 18, 1, true) }), M(r, 'wl', '#1B6FB0', { r: 0.45 }), 0, 0.105));
    g.add(mesh(r, G(r, 'wc', function (T) { return new T.CylinderGeometry(0.0145, 0.0145, 0.018, 14) }), M(r, 'wc', '#2A7FC9', { r: 0.4 }), 0, 0.208));
    var lt = TX(r, 'wl', 256, 64, function (c, w, h) { c.fillStyle = '#1B6FB0'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 22px ' + SANS; c.fillText('AGUA', w * 0.25, 30); c.fillText('AGUA', w * 0.75, 30); c.font = '600 11px ' + SANS; c.fillText('16.9 FL OZ', w * 0.25, 50); c.fillText('16.9 FL OZ', w * 0.75, 50) });
    g.children[1].material = M(r, 'wlt', '#ffffff', { map: lt, r: 0.45 }); g.children[1].rotation.y = -Math.PI / 2;   /* u 0.25 (the text) to the front */
    return { g: g, h: 0.215, k: 0.8, rot: [0.12, -0.3, 0.06], anim: 'drink' };
  },
  coffee: function (r) {
    var g = new r.T.Group();
    g.add(mesh(r, G(r, 'mug', function (T) { return new T.CylinderGeometry(0.041, 0.037, 0.095, 18, 1, true) }), M(r, 'mug', '#F4F1EC', { r: 0.35, ds: 1 }), 0, 0.0475));
    g.add(mesh(r, G(r, 'mugb', function (T) { return new T.CircleGeometry(0.037, 18) }), M(r, 'mug', '#F4F1EC'), 0, 0.001, 0, Math.PI / 2));
    g.add(mesh(r, G(r, 'mugc', function (T) { return new T.CircleGeometry(0.039, 18) }), M(r, 'cof', '#B98A5E', { r: 0.2 }), 0, 0.082, 0, -Math.PI / 2));
    g.add(mesh(r, G(r, 'mugh', function (T) { return new T.TorusGeometry(0.025, 0.007, 8, 14, Math.PI) }), M(r, 'mug', '#F4F1EC'), 0.04, 0.05, 0, 0, 0, -Math.PI / 2));
    g.add(mesh(r, G(r, 'mugst', function (T) { return new T.CylinderGeometry(0.0412, 0.0412, 0.012, 18, 1, true) }), M(r, 'mugst', '#2BB3A8', { r: 0.4 }), 0, 0.072));
    return { g: g, h: 0.1, k: 1, rot: [0.3, -0.5, 0.05], anim: 'drink' };
  },
  chips: function (r) {
    var g = new r.T.Group();
    var bag = G(r, 'cbag', function (T) {   /* a pillow: flat box, puffed in the middle */
      var s = new T.BoxGeometry(0.13, 0.18, 0.05, 6, 8, 2), p = s.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i) / 0.065, y = p.getY(i) / 0.09; p.setZ(i, p.getZ(i) * Math.max(0.12, (1 - x * x * 0.55) * (1 - Math.pow(Math.abs(y), 3) * 0.85))) }
      s.computeVertexNormals(); return s;
    });
    g.add(mesh(r, bag, M(r, 'cbag', '#E9B949', { r: 0.3, m: 0.35 }), 0, 0.1));
    var crimp = G(r, 'ccr', function (T) { return new T.BoxGeometry(0.11, 0.012, 0.01) });
    g.add(mesh(r, crimp, M(r, 'ccr', '#C9CDD3', { r: 0.3, m: 0.7 }), 0, 0.19)); g.add(mesh(r, crimp, M(r, 'ccr', '#C9CDD3'), 0, 0.01));
    var t = TX(r, 'chips', 128, 128, function (c, w, h) { c.fillStyle = '#2E8B4E'; c.beginPath(); c.arc(w / 2, h / 2, 60, 0, TAU); c.fill(); c.fillStyle = '#F4D37A'; c.beginPath(); c.ellipse(w / 2, h / 2 + 18, 30, 16, -0.3, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 20px ' + SANS; c.fillText('PLÁTANO', w / 2, 52) });
    g.add(mesh(r, G(r, 'plchips', function (T) { return new T.CircleGeometry(0.042, 20) }), M(r, 'plchips', '#ffffff', { map: t, r: 0.5, t: 0.999 }), 0, 0.1, 0.0265));
    return { g: g, h: 0.2, k: 0.75, rot: [0.08, -0.35, -0.08], anim: 'eat' };
  },
  advil: function (r) {
    var g = new r.T.Group();
    g.add(mesh(r, G(r, 'adb', function (T) { return lathe(T, [[0, 0], [0.022, 0], [0.023, 0.004], [0.023, 0.06], [0.016, 0.068], [0, 0.068]], 16) }), M(r, 'white', '#F4F1EC', { r: 0.4 })));
    g.add(mesh(r, G(r, 'adc', function (T) { return new T.CylinderGeometry(0.018, 0.018, 0.016, 16) }), M(r, 'adc', '#C8202A', { r: 0.5 }), 0, 0.075));
    var t = TX(r, 'adv', 256, 64, function (c, w, h) { c.fillStyle = '#1F3F8C'; c.fillRect(0, 0, w, h); c.fillStyle = '#F2C230'; c.textAlign = 'center'; c.font = '800 26px ' + SANS; c.fillText('ADVIL', w * 0.25, 40); c.fillText('ADVIL', w * 0.75, 40) });
    g.add(mesh(r, G(r, 'adl', function (T) { return new T.CylinderGeometry(0.0233, 0.0233, 0.036, 16, 1, true) }), M(r, 'adl', '#ffffff', { map: t, r: 0.5 }), 0, 0.032, 0, 0, -Math.PI / 2 + 0.3, 0));
    return { g: g, h: 0.085, k: 1.2, rot: [0.1, -0.3, 0.05], anim: 'eat' };
  },
  burger: function (r) {
    var g = new r.T.Group(), bun = M(r, 'bun', '#C98A3F', { r: 0.6 });
    g.add(mesh(r, G(r, 'bunb', function (T) { return new T.CylinderGeometry(0.05, 0.047, 0.018, 18) }), bun, 0, 0.009));
    g.add(mesh(r, G(r, 'pat', function (T) { return new T.CylinderGeometry(0.052, 0.052, 0.017, 18) }), M(r, 'pat', '#4A2A18', { r: 0.85 }), 0, 0.027));
    g.add(mesh(r, G(r, 'chz', function (T) { return new T.BoxGeometry(0.084, 0.004, 0.084) }), M(r, 'chz', '#F2B33D', { r: 0.5 }), 0, 0.037, 0, 0, Math.PI / 4, 0));
    g.add(mesh(r, G(r, 'tom', function (T) { return new T.CylinderGeometry(0.046, 0.046, 0.007, 16) }), M(r, 'tom', '#C8322A', { r: 0.5 }), 0, 0.042));
    g.add(mesh(r, G(r, 'let', function (T) { return new T.CylinderGeometry(0.056, 0.054, 0.006, 12) }), M(r, 'let', '#7DB544', { r: 0.7 }), 0, 0.048, 0, 0, 0.3, 0));
    g.add(mesh(r, G(r, 'bunt', function (T) { var s = new T.SphereGeometry(0.051, 18, 8, 0, TAU, 0, Math.PI / 2); s.scale(1, 0.62, 1); return s }), bun, 0, 0.051));
    var seed = G(r, 'seed', function (T) { return new T.SphereGeometry(0.0032, 5, 3) }), sm = M(r, 'seed', '#F3E6C4', { r: 0.6 });
    for (var i = 0; i < 9; i++) { var a = i * 2.4, rr = 0.012 + (i % 3) * 0.011, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = 0.051 + 0.0316 * Math.sqrt(Math.max(0, 1 - (rr * rr) / (0.051 * 0.051))); var s = mesh(r, seed, sm, x, y, z); s.scale.set(1, 0.5, 1.6); s.rotation.y = a; g.add(s) }
    return { g: g, h: 0.084, k: 1.15, rot: [0.35, -0.3, 0.05], anim: 'eat' };
  },
  hotdog: function (r) {
    var g = new r.T.Group();
    g.add(mesh(r, G(r, 'hdb', function (T) { var s = new T.CapsuleGeometry(0.024, 0.11, 4, 12); s.rotateZ(Math.PI / 2); s.scale(1, 0.9, 1.25); return s }), M(r, 'bun', '#C98A3F', { r: 0.6 }), 0, 0.022));
    g.add(mesh(r, G(r, 'hds', function (T) { var s = new T.CapsuleGeometry(0.0125, 0.15, 4, 10); s.rotateZ(Math.PI / 2); return s }), M(r, 'hds', '#A3402A', { r: 0.45 }), 0, 0.042));
    var mu = G(r, 'hdm', function (T) { return new T.BoxGeometry(0.03, 0.004, 0.005) }), mm = M(r, 'hdm', '#F2C230', { r: 0.4 });
    for (var i = 0; i < 5; i++) g.add(mesh(r, mu, mm, -0.06 + i * 0.03, 0.055, 0, 0, i % 2 ? 0.7 : -0.7, 0));
    return { g: g, h: 0.06, k: 1.05, rot: [0.4, -0.35, 0.2], anim: 'eat' };
  },
  flops: function (r) {   /* a pair, hanging off two fingers by the straps */
    var g = new r.T.Group(), sole = G(r, 'sole', function (T) { var s = new T.CylinderGeometry(0.045, 0.04, 0.014, 16); s.scale(1, 1, 2.4); s.rotateX(Math.PI / 2); return s }),
      m = M(r, 'flop', '#E8705A', { r: 0.7 }), st = M(r, 'strap', '#1d2328', { r: 0.5 }), strap = G(r, 'strap', function (T) { return new T.TorusGeometry(0.035, 0.005, 5, 12, Math.PI) });
    [-1, 1].forEach(function (k) { var s = mesh(r, sole, m, k * 0.03, 0.105, k * -0.012, 0, 0, k * 0.12); g.add(s); g.add(mesh(r, strap, st, k * 0.03, 0.16, k * -0.012 + 0.012, 0, 0, k * 0.12)) });
    return { g: g, h: 0.2, k: 0.75, rot: [0.15, -0.5, 0.05], anim: 'wave' };
  },
  trophy: function (r) {
    var g = new r.T.Group(), gold = M(r, 'gold', '#E9B949', { m: 0.85, r: 0.25 });
    g.add(mesh(r, G(r, 'trb', function (T) { return new T.BoxGeometry(0.07, 0.03, 0.07) }), M(r, 'trbase', '#2a2420', { r: 0.4 }), 0, 0.015));
    g.add(mesh(r, G(r, 'trs', function (T) { return lathe(T, [[0, 0], [0.022, 0], [0.008, 0.02], [0.006, 0.05], [0.014, 0.06], [0, 0.06]], 14) }), gold, 0, 0.03));
    g.add(mesh(r, G(r, 'trc', function (T) { return lathe(T, [[0, 0], [0.012, 0], [0.032, 0.02], [0.042, 0.06], [0.044, 0.075], [0.042, 0.075], [0.04, 0.06], [0.03, 0.022], [0, 0.008]], 18) }), M(r, 'goldds', '#E9B949', { m: 0.85, r: 0.25, ds: 1 }), 0, 0.09));
    var hd = G(r, 'trh', function (T) { return new T.TorusGeometry(0.018, 0.004, 6, 12, Math.PI) });
    g.add(mesh(r, hd, gold, 0.043, 0.13, 0, 0, 0, -Math.PI / 2)); g.add(mesh(r, hd, gold, -0.043, 0.13, 0, 0, 0, Math.PI / 2));
    return { g: g, h: 0.165, k: 0.9, rot: [0.1, -0.3, 0.04], anim: 'raise' };
  },
  sticker: function (r) {
    var g = new r.T.Group();
    var t = TX(r, 'coqui', 128, 128, function (c, w, h) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.fillStyle = '#3E8E41'; c.beginPath(); c.arc(64, 64, 54, 0, TAU); c.fill();
      c.fillStyle = '#C9E37A'; c.beginPath(); c.ellipse(64, 72, 20, 26, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(52, 44, 9, 0, TAU); c.arc(76, 44, 9, 0, TAU); c.fill();
      c.fillStyle = '#1d2328'; c.beginPath(); c.arc(52, 44, 4, 0, TAU); c.arc(76, 44, 4, 0, TAU); c.fill();
      c.strokeStyle = '#C9E37A'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(46, 80); c.lineTo(30, 96); c.moveTo(82, 80); c.lineTo(98, 96); c.moveTo(50, 94); c.lineTo(40, 108); c.moveTo(78, 94); c.lineTo(88, 108); c.stroke();
    });
    g.add(mesh(r, G(r, 'stk', function (T) { return new T.CircleGeometry(0.04, 24) }), M(r, 'stk', '#ffffff', { map: t, r: 0.4, ds: 1 }), 0, 0.04));
    return { g: g, h: 0.08, k: 1.1, rot: [0.05, -0.25, 0.1], anim: 'raise' };
  },
  charger: function (r) {
    var g = new r.T.Group(), w = M(r, 'white', '#F4F1EC', { r: 0.4 });
    g.add(mesh(r, G(r, 'chb', function (T) { return new T.BoxGeometry(0.042, 0.042, 0.028) }), w, 0, 0.04));
    var pin = G(r, 'chp', function (T) { return new T.BoxGeometry(0.003, 0.016, 0.009) }), pm = M(r, 'pin', '#C9CDD3', { m: 0.8, r: 0.3 });
    g.add(mesh(r, pin, pm, -0.008, 0.069, 0)); g.add(mesh(r, pin, pm, 0.008, 0.069, 0));
    var coil = G(r, 'chc', function (T) { return new T.TorusGeometry(0.028, 0.003, 5, 20) });
    for (var i = 0; i < 3; i++) g.add(mesh(r, coil, w, 0.004 * i, 0.004 + i * 0.005, 0, Math.PI / 2, 0, 0));   /* the cable, coiled under the brick */
    g.add(mesh(r, G(r, 'chu', function (T) { return new T.BoxGeometry(0.009, 0.005, 0.018) }), w, 0.03, 0.016, 0.012));
    return { g: g, h: 0.08, k: 1.1, rot: [0.2, -0.4, 0.1], anim: 'raise' };
  },
  ring: function (r) {   /* toss ring: four arcs, coral and white */
    var g = new r.T.Group(), arc = G(r, 'ring', function (T) { return new T.TorusGeometry(0.075, 0.016, 8, 10, Math.PI / 2) });
    for (var i = 0; i < 4; i++) g.add(mesh(r, arc, i % 2 ? M(r, 'ringW', '#F4F1EC', { r: 0.5 }) : M(r, 'ringC', '#E8705A', { r: 0.5 }), 0, 0.091, 0, 0, 0, i * Math.PI / 2));
    return { g: g, h: 0.18, k: 0.7, rot: [0.5, -0.5, 0.1], anim: 'spin' };
  },
  piragua: function (r) {
    var g = new r.T.Group();
    g.add(mesh(r, G(r, 'cone', function (T) { var s = new T.ConeGeometry(0.038, 0.11, 16, 1, true); s.rotateX(Math.PI); return s }), M(r, 'cone', '#F4F1EC', { r: 0.8, ds: 1 }), 0, 0.055));
    g.add(mesh(r, G(r, 'ice', function (T) { var s = new T.SphereGeometry(0.04, 14, 8, 0, TAU, 0, Math.PI / 2); s.scale(1, 1.1, 1); return s }), M(r, 'pir', '#E8705A', { r: 0.95 }), 0, 0.108));
    g.add(mesh(r, G(r, 'ice2', function (T) { var s = new T.SphereGeometry(0.025, 10, 6, 0, TAU, 0, Math.PI / 2); return s }), M(r, 'pir2', '#F6B26B', { r: 0.95 }), 0.006, 0.136, 0.004));
    g.add(mesh(r, G(r, 'straw', function (T) { return new T.CylinderGeometry(0.003, 0.003, 0.08, 6) }), M(r, 'straw', '#2BB3A8', { r: 0.5 }), 0.014, 0.16, 0, 0, 0, -0.3));
    return { g: g, h: 0.19, k: 0.85, rot: [0.15, -0.3, 0.08], anim: 'eat' };
  },
  chiringa: function (r) {   /* a diamond kite: two colours, cross sticks, a tail with bows */
    var g = new r.T.Group(), tri = function (k, x, c) { g.add(mesh(r, G(r, 'kt' + k, function (T) { var s = new T.Shape(); s.moveTo(0, 0.06); s.lineTo(x, 0.015); s.lineTo(0, -0.075); return new T.ShapeGeometry(s) }), M(r, 'kt' + k, c, { ds: 1, r: 0.7 }), 0, 0, 0)) };
    tri('a', -0.05, '#E8705A'); tri('b', 0.05, '#F2C14E');
    var st = M(r, 'kts', '#8A6A4A', { r: 0.8 }); g.add(mesh(r, G(r, 'kts1', function (T) { return new T.CylinderGeometry(0.0014, 0.0014, 0.135, 6) }), st, 0, -0.0075, 0.001)); g.add(mesh(r, G(r, 'kts2', function (T) { return new T.CylinderGeometry(0.0014, 0.0014, 0.1, 6) }), st, 0, 0.015, 0.001, 0, 0, Math.PI / 2));
    for (var i = 0; i < 4; i++) g.add(mesh(r, G(r, 'ktb', function (T) { return new T.OctahedronGeometry(0.007) }), M(r, 'ktb' + i % 2, i % 2 ? '#2BB3A8' : '#FFFFFF', { r: 0.8 }), Math.sin(i * 1.4) * 0.008, -0.085 - i * 0.017, 0));
    return { g: g, h: 0.07, k: 1, rot: [0.55, -0.6, 0.1], anim: 'flick' };
  },
  napkin: function (r) {   /* folded napkin with a number on it */
    var g = new r.T.Group(); g.add(mesh(r, G(r, 'nk', function (T) { return new T.BoxGeometry(0.1, 0.1, 0.006) }), M(r, 'nk', '#F7F5EF', { r: 0.95 })));
    var p = plate(r, 'nkT', 0.094, 0.094, TX(r, 'nkT', 128, 128, function (x) { x.fillStyle = '#F7F5EF'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(0,0,0,.12)'; x.strokeRect(6, 6, 116, 116); x.fillStyle = '#2A4FA0'; x.font = 'italic 700 30px ' + SERIF; x.textAlign = 'center'; x.save(); x.translate(64, 60); x.rotate(-0.12); x.fillText('787', 0, 0); x.fillText('call me', 0, 34); x.restore() })); p.position.z = 0.0035; g.add(p);
    return { g: g, h: 0.07, k: 1, rot: [0.55, -0.6, 0.1], anim: 'flick' };
  },
  trafficcone: function (r) {
    var g = new r.T.Group(), o = M(r, 'tcO', '#F26A21', { r: 0.6 }), w = M(r, 'tcW', '#F4F4F0', { r: 0.5 });
    g.add(mesh(r, G(r, 'tcB', function (T) { return new T.BoxGeometry(0.1, 0.008, 0.1) }), o, 0, -0.056, 0)); g.add(mesh(r, G(r, 'tcC', function (T) { return new T.CylinderGeometry(0.007, 0.038, 0.11, 20) }), o));
    g.add(mesh(r, G(r, 'tc1', function (T) { return new T.CylinderGeometry(0.0185, 0.0255, 0.024, 20) }), w, 0, 0.005, 0));
    return { g: g, h: 0.07, k: 1, rot: [0.55, -0.6, 0.1], anim: 'flick' };
  },
  adoquin: function (r) {   /* blue cobblestone: glazed slag, slightly rounded */
    var g = new r.T.Group(), geo = G(r, 'ado', function (T) {
      var s = new T.BoxGeometry(0.1, 0.07, 0.14, 3, 2, 3), p = s.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = (Math.abs(x) > 0.049 ? 1 : 0) + (Math.abs(y) > 0.034 ? 1 : 0) + (Math.abs(z) > 0.069 ? 1 : 0); if (e >= 2) p.setXYZ(i, x * 0.93, y * 0.9, z * 0.95) }
      s.computeVertexNormals(); return s;
    });
    g.add(mesh(r, geo, M(r, 'ado', '#3E78B8', { r: 0.32, m: 0.15 }), 0, 0.035));
    return { g: g, h: 0.07, k: 1, rot: [0.55, -0.6, 0.1], anim: 'flick' };
  },
  titos: function (r) {   /* the 750 ml square bottle (the bar's is fixed to its shelf; this one is yours) */
    var g = new r.T.Group(), glass = M(r, 'titosG', '#E8F0F0', { r: 0.05, t: 0.45 });
    g.add(mesh(r, G(r, 'tib', function (T) { return new T.BoxGeometry(0.078, 0.2, 0.078) }), glass, 0, 0.1));
    g.add(mesh(r, G(r, 'til', function (T) { return new T.BoxGeometry(0.07, 0.17, 0.07) }), M(r, 'vodka', '#F4FAFA', { r: 0.05, t: 0.35 }), 0, 0.09));
    var t = TX(r, 'titos', 256, 256, function (c, w, h) { c.fillStyle = '#E7D6B0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6B4A2A'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#4A2E17'; c.textAlign = 'center'; c.font = '800 46px ' + SERIF; c.fillText('TITO\'S', w / 2, h * 0.38); c.font = '700 20px ' + SANS; c.fillText('HANDMADE', w / 2, h * 0.57); c.fillText('VODKA', w / 2, h * 0.68) });
    g.add(mesh(r, G(r, 'tilab', function (T) { return new T.PlaneGeometry(0.068, 0.08) }), M(r, 'titosLab', '#ffffff', { map: t, r: 0.7 }), 0, 0.1, 0.0395));
    g.add(mesh(r, G(r, 'tish', function (T) { var s = new T.CylinderGeometry(0.016, 0.039, 0.035, 4); s.rotateY(Math.PI / 4); return s }), glass, 0, 0.2175));
    g.add(mesh(r, G(r, 'tin', function (T) { return new T.CylinderGeometry(0.014, 0.015, 0.035, 10) }), glass, 0, 0.252));
    g.add(mesh(r, G(r, 'tic', function (T) { return new T.CylinderGeometry(0.0165, 0.0165, 0.022, 12) }), M(r, 'titosCap', '#1E1E1E', { r: 0.4 }), 0, 0.28));
    return { g: g, h: 0.29, k: 0.62, rot: [0.1, -0.3, 0.05], anim: 'drink' };
  }
};
/* drinks in a can / bottle use 97g-in's own (unopened, label toward you) */
var CANK = { medalla: 'beer', surfside: 'surf', magna: 'magna', modelo: 'modelo', corona: 'corona', claw: 'claw', claw2: 'claw2' };
function faceLabel(g, h) {   /* the wrap's text (u 0.25) toward your eye; the can sits right of centre, so a bit past -90° */
  var lab = h > 0.2 ? g.children[1] : g.children[0]; if (lab) lab.rotation.y = -Math.PI / 2 + 0.03;
}
function canModel(r, kind) {
  var S = IN(); if (!S || !S.can) return null;
  var g = S.can(r, kind), h = g.userData.h || 0.122, bottle = h > 0.2;
  faceLabel(g, h);
  if (!bottle) g.add(mesh(r, G(r, 'tab', function (T) { return new T.BoxGeometry(0.012, 0.0015, 0.02) }), M(r, 'tab', '#C9CDD3', { m: 0.8, r: 0.3 }), 0, h + 0.001, 0.008));
  return { g: g, h: h, k: bottle ? 0.62 : 1, rot: [0.12, -0.12, 0.05], anim: 'drink', shared: 1 };
}
/* unknown ids: a shape from the icon, in the item's colour */
function generic(r, id) {
  var d = I.get(id) || {}, ic = d.icon || 'dot', col = d.color || '#9AA0A6', T = r.T, g = new T.Group();
  if (ic === 'can' || ic === 'slim' || ic === 'bottle') {
    var sl = ic === 'slim', geo = G(r, sl ? 'gcanS' : 'gcan', function (T) { return sl ? new T.CylinderGeometry(0.029, 0.029, 0.157, 18) : new T.CylinderGeometry(0.033, 0.033, 0.122, 18) });
    var hh = sl ? 0.157 : 0.122; g.add(mesh(r, geo, M(r, 'gc' + col, col, { r: 0.35, m: 0.35 }), 0, hh / 2)); return { g: g, h: hh, k: 1, anim: 'drink' };
  }
  if (ic === 'cup' && IN() && IN().cup) { var c = IN().cup(r); IN().cupFill(c, 0.7, col); return { g: c, h: 0.12, k: 1, anim: 'drink', shared: 1 } }
  var map = { tube: 'sunscreen', shades: 'shades', towel: 'towel', torch: 'torch', water: 'water', coffee: 'coffee', chips: 'chips', burger: 'burger', cone: 'piragua', trophy: 'trophy', phone: 'pass', sticker: 'sticker', flop: 'flops', ring: 'ring', ball: 'pongball' };
  if (map[ic]) { var m = MODELS[map[ic]](r); recolor(m.g, r, col); return m }
  if (d.mesh) { try { var w = d.mesh(r, T); return { g: w, h: 0.1, k: 1, anim: 'flick', shared: 1 } } catch (e) { } }
  g.add(mesh(r, G(r, 'gbox', function (T) { var s = new T.BoxGeometry(0.08, 0.08, 0.08, 2, 2, 2); var p = s.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1; p.setXYZ(i, x * 0.85 + x / l * 0.008, y * 0.85 + y / l * 0.008, z * 0.85 + z / l * 0.008) } s.computeVertexNormals(); return s }), M(r, 'gb' + col, col, { r: 0.5 }), 0, 0.04));
  return { g: g, h: 0.08, k: 1, anim: 'flick' };
}
function recolor(g, r, col) {   /* a borrowed shape for an unknown item: the first material takes the item's colour */
  var done = false; g.traverse(function (o) { if (!done && o.isMesh && o.material && !o.material.map) { o.material = M(r, 'rc' + col, col, { r: 0.5 }); done = true } });
}
/* materials from shared caches get one overlay clone each (src → clone), so the house's copies never switch light setups */
function own(r, g, skip) {
  var cl = C(r).clones;
  g.traverse(function (o) {
    if (!o.isMesh || (skip && skip(o))) return;
    var swap = function (m) { if (!m || (m.userData && m.userData.hv)) return m; var c = cl.get(m); if (!c) { c = m.clone(); c.userData = { hv: 1 }; cl.set(m, c) } return c };
    if (!o.userData.hvOrig) o.userData.hvOrig = o.material;
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
  });
}
function unown(g) { g.traverse(function (o) { if (o.isMesh && o.userData.hvOrig) { o.material = o.userData.hvOrig; delete o.userData.hvOrig } }) }
function build(r, id) {
  var c = C(r).models; if (c[id]) return c[id];
  var m = null;
  try { m = CANK[id] ? canModel(r, CANK[id]) : MODELS[id] ? MODELS[id](r) : generic(r, id) } catch (e) { console.warn('97h-sys-hand model', id, e) }
  if (!m) m = generic(r, '__none');
  own(r, m.g); m.id = id; return (c[id] = m);
}

/* ---------- the overlay: its own scene + camera + lights; rig → pose (moves) → holder (how it's held) → model ---------- */
var OV = null;
function overlay(r) {
  if (OV && OV.r === r) return OV; var T = r.T;
  var sc = new T.Scene(), cam = new T.PerspectiveCamera(FOV, r.cam.aspect || 1, 0.01, 6);
  var hemi = new T.HemisphereLight(0xdff1ff, 0xb7a58a, 0.85), amb = new T.AmbientLight(0xfff4e6, 0), fill = new T.AmbientLight(0xffffff, 0), key = new T.DirectionalLight(0xfff1dc, 1.2);
  key.position.set(-0.6, 1, 0.8); sc.add(hemi, amb, fill, key, key.target);
  var rig = new T.Group(), pose = new T.Group(), holder = new T.Group(); rig.add(pose); pose.add(holder); sc.add(rig); rig.visible = false;
  OV = { r: r, sc: sc, cam: cam, hemi: hemi, amb: amb, fill: fill, key: key, rig: rig, pose: pose, holder: holder, cur: null, curKey: null, drink: null, box: new T.Box3() };
  return OV;
}

/* ---------- state ---------- */
var S = {
  want: null,          /* 'drink' | item id | null */
  block: '',           /* why it's hidden (slow check): '', 'sleep', 'game', 'panel' */
  force: undefined,    /* SJHand.show(id) test override */
  worn: {}, lvl: 0, torchOn: false,
  L: { x: 0.12, y: -0.1, s: 1, ph: false }, P: { x: 0.12, y: -0.1, s: 1, ok: false },   /* L: target layout in overlay view space (from the DOM, 4×/s); P: where it is now (eases to L) */
  m: { u: 0, v: 0, y: 0, yaw: 0, pitch: 0, t: 0, ok: false },   /* last walker sample */
  spd: 0, ph: 0, sx: 0, sy: 0, sr: 0, vy: 0, land: 0,
  eq: 0, use: null, useT: 0, ghost: null, frames: 0
};
function me() { return I.me ? I.me() : 'guest' }
function readWorn() { try { var w = (SJ.LS.get('sjH3Wear', {}) || {})[me()] || {}; S.worn = w; S.torchOn = !!w.torch } catch (e) { S.worn = {} } }
readWorn();
function stage() { var w = document.getElementById('sjHouse3d'); return w && w.querySelector('.h3-stage') }
function decide() {
  if (S.force !== undefined) return S.force;
  var hs = IN() && IN().hand; if (hs && hs.obj) return 'drink';
  var id = I.selected && I.selected(); if (!id) return null;
  if ((id === 'shades' && S.worn.shades) || (id === 'flops' && S.worn.flops)) return null;   /* on you, not in your hand */
  return id;
}
var BLOCKERS = ['.h3-act', '.hx-hot', '.h3-jump', '.h3-joy', '.h3-wbar > *', '.hx-toast.on'];
function layout() {
  var st = stage(); if (!st) return; var SR = st.getBoundingClientRect(); if (!SR.width || !SR.height) return;
  var ph = SR.width < 600 || (window.matchMedia && matchMedia('(pointer:coarse)').matches && SR.width < 820);
  var px = ph ? Math.min(SR.height * 0.11, SR.width * 0.19) : Math.min(SR.height * 0.15, SR.width * 0.11);   /* apparent height of a 12 cm thing */
  var wpx = px * 1.05, right = SR.right - (ph ? 12 : Math.max(24, SR.width * 0.06)), left = right - wpx;
  var bottom = SR.bottom - (ph ? 10 : Math.max(10, SR.height * 0.035));
  for (var i = 0; i < BLOCKERS.length; i++) {
    var L = st.querySelectorAll(BLOCKERS[i]);
    for (var j = 0; j < L.length; j++) {
      var el = L[j]; if (el.hidden) continue; var b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if (b.right < left - 8 || b.left > right + 8 || b.top > bottom) continue;
      if (b.top - 10 < bottom) bottom = b.top - 10;
    }
  }
  var room = bottom - SR.top - SR.height * 0.42; if (px * 1.6 > room) px = Math.max(px * 0.65, room / 1.6);   /* squeezed above a blocker: smaller, never over it */
  var cx = (left + right) / 2, by = bottom - px * 0.08;   /* by: where the base of a 12 cm thing sits */
  var halfH = D * Math.tan(FOV * Math.PI / 360), asp = SR.width / SR.height, halfW = halfH * asp;
  var s = px / SR.height * 2 * halfH / REF, nx = ((cx - SR.left) / SR.width * 2 - 1) * halfW, ny = (1 - (by - SR.top) / SR.height * 2) * halfH;
  var moved = Math.abs(nx - S.L.x) + Math.abs(ny - S.L.y) + Math.abs(s - S.L.s) > 0.0005;
  S.L.x = nx; S.L.y = ny; S.L.s = s; S.L.ph = ph; return moved;
}
/* slow checks, 4×/s, only in the walk */
setInterval(function () {
  var r = I.rec && I.rec(), W = r && r.walk; if (!W || W.over || document.hidden) return;
  var st = stage(), blk = '';
  if (st && st.querySelector('.hx-fade.on')) blk = 'sleep';
  else if (st && st.querySelector('.hx-hot.game')) blk = 'game';
  else if (window.SJPong && SJPong.game && SJPong.TB && !W.beach) { var Gm = SJPong.game(), TB = SJPong.TB; if (Gm && Gm.phase && Gm.phase !== 'over' && Math.abs(W.u - TB.u) < 2.2 && W.v > TB.v0 - 2.2 && W.v < TB.v1 + 2.2) blk = 'game' }
  if (blk !== S.block) H.req(); S.block = blk; S.lvl = window.SJDrunk ? Math.max(0, Math.min(1, SJDrunk.level())) : 0;
  var w = decide(), ch = false; if (w !== S.want) { S.want = w; ch = true }
  if (layout()) ch = true;
  var pn = IN() && IN().panel && IN().panel.id, vis = !!(S.want || S.ghost) && !r.ginPanel && !pn && !W.seat && !blk;
  if (ch || (OV && OV.r === r && OV.rig.visible !== vis)) H.req();   /* only when something changed: no idle frames from here */
}, 250);
document.addEventListener('sj:inv', function () { var w = decide(); if (w !== S.want) { S.want = w; H.req() } });
document.addEventListener('sj:who', function () { readWorn(); S.want = decide(); H.req() });
document.addEventListener('sj:drunk', function (e) { S.lvl = Math.max(0, Math.min(1, ((e.detail && e.detail.v) || 0) / 10)) });
window.addEventListener('resize', function () { setTimeout(function () { layout(); H.req() }, 60) });

/* ---------- use moves ---------- */
var DUR = { drink: 700, eat: 620, squeeze: 520, raise: 900, bounce: 640, spin: 700, flick: 300, wave: 620 };
function play(kind, ghost) {
  if (REDUCE || !kind) return;
  S.use = kind; S.useT = performance.now(); S.ghost = ghost || null; H.req();
}
I.on('use', function (d) {
  readWorn();
  var id = d && d.id, o = OV; if (!id || !o || !o.cur || o.curKey !== id) { S.want = decide(); return }
  if (CANK[id]) { S.want = decide(); return }   /* cracked: the open can takes over in the hand */
  play(o.cur.anim || 'flick', I.count(id) ? null : id);   /* the last one: keep showing it until the move ends */
  if (id === 'torch') { var L = o.cur.g.userData.lens; if (L) L.emissiveIntensity = S.torchOn ? 1.6 : 0 }
});
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }
function useStep(o, now) {   /* pose = the use move at its time; returns true while it runs */
  var p = o.pose; p.scale.set(1, 1, 1);
  if (!S.use) { p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); return false }
  var dur = DUR[S.use] || 500, t = Math.min(1, (now - S.useT) / dur), k = Math.sin(t * Math.PI), e = ease(t);
  switch (S.use) {
    case 'drink': p.position.set(-0.07 * k, 0.07 * k, 0.05 * k); p.rotation.set(0.75 * k, 0, 0.55 * k); break;   /* tilt the top to you */
    case 'eat': p.position.set(-0.09 * k, 0.07 * k, 0.12 * k); p.rotation.set(0.35 * k, 0.2 * k, 0.15 * k); break;
    case 'squeeze': p.position.set(-0.02 * k, 0.02 * k, 0); p.rotation.set(0, 0, Math.sin(t * TAU * 3) * 0.18 * k); p.scale.set(1 + 0.08 * k, 1 - 0.06 * k, 1); break;
    case 'raise': var h = Math.min(1, Math.sin(Math.min(1, t * 1.4) * Math.PI / 2)) * (t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1); p.position.set(-0.07 * h, 0.1 * h, 0.04 * h); p.rotation.set(-0.1 * h, 0.25 * h, 0); break;
    case 'bounce': var b = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t); p.position.set(0, 0.09 * b, 0); p.rotation.set(t * 4, 0, 0); break;
    case 'spin': p.position.set(0, 0.02 * k, 0); p.rotation.set(0, e * TAU, 0); break;
    case 'wave': p.position.set(-0.03 * k, 0.03 * k, 0); p.rotation.set(0, 0, Math.sin(t * TAU) * 0.35); break;
    default: p.position.set(0, 0.012 * k, 0); p.rotation.set(-0.3 * k, 0, 0.05 * k);   /* flick */
  }
  if (t >= 1) { S.use = null; S.ghost = null; p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); p.scale.set(1, 1, 1); S.want = decide(); return false }
  return true;
}

/* ---------- swap what's in the holder ---------- */
function drinkSync(o, r) {
  var hs = IN() && IN().hand, obj = hs ? hs.obj : null;
  if (o.drink === obj) return;
  if (o.drink) { unown(o.drink); if (o.drink.parent === o.holder) o.holder.remove(o.drink); if (o.curKey === 'drink') { o.cur = null; o.curKey = null } }   /* emptied / handed off: it goes away */
  o.drink = obj || null;
  if (obj) {
    own(r, obj, function (m) { return m === obj.userData.liq || (obj.userData.liq && m === obj.userData.liq.userData.wall) });   /* the liquid stays live: cupFill recolours it */
    if (hs.kind === 'can') faceLabel(obj, obj.userData.h || 0.122);
    o.holder.add(obj); obj.visible = o.curKey === 'drink'; if (o.curKey === 'drink') o.cur = { g: obj, h: obj.userData.h || 0.12, k: (obj.userData.h || 0.12) > 0.2 ? 0.62 : 1, anim: 'drink' };
  }
}
/* fit what's held into the slot: at most 12 cm wide × 20 cm tall (rig units), right edge at +6 cm, base at 0, centred in depth */
function fit(o, m) {
  var rig = o.rig, p = o.pose, h = o.holder, b = o.box;
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); p.scale.set(1, 1, 1); h.position.set(0, 0, 0);
  rig.updateMatrixWorld(true); b.setFromObject(m.g);
  var w = b.max.x - b.min.x, hh = b.max.y - b.min.y, f = Math.min(1, 0.12 / (w || 1), 0.2 / (hh || 1));
  if (f < 1) { h.scale.multiplyScalar(f); b.min.multiplyScalar(f); b.max.multiplyScalar(f) }
  h.position.set(0.06 - b.max.x, -b.min.y, -(b.min.z + b.max.z) / 2);
}
function setModel(o, r, key) {
  if (o.cur && o.cur.g !== o.drink && o.cur.g.parent === o.holder) o.holder.remove(o.cur.g);
  o.cur = null; o.curKey = key;
  if (!key) return;
  if (key === 'drink') { if (!o.drink) return; o.cur = { g: o.drink, h: o.drink.userData.h || 0.12, k: (o.drink.userData.h || 0.12) > 0.2 ? 0.62 : 1, anim: 'drink' }; if (o.drink.parent !== o.holder) o.holder.add(o.drink) }
  else { o.cur = build(r, key); if (o.drink && o.drink.parent === o.holder) o.drink.visible = false; o.holder.add(o.cur.g) }
  if (o.drink) o.drink.visible = key === 'drink';
  var m = o.cur, rt = m.rot || [0.12, -0.12, 0.05];
  o.holder.rotation.set(rt[0], rt[1], rt[2]); o.holder.scale.setScalar(m.k || 1); fit(o, m);
  if (key === 'torch' && m.g.userData.lens) m.g.userData.lens.emissiveIntensity = S.torchOn ? 1.6 : 0;
  S.eq = REDUCE ? 0 : performance.now();
}

/* ---------- per frame: motion (no allocation) ---------- */
H.hook(function (r, now) {
  var W = r.walk, o = OV && OV.r === r ? OV : null;
  if (!W || W.over) { if (o) o.rig.visible = false; S.m.ok = false; return false }
  o = overlay(r); drinkSync(o, r);
  var pn = IN() && IN().panel && IN().panel.id;
  if (S.force === undefined && !!o.drink !== (S.want === 'drink')) S.want = decide();   /* a drink landed in / left your hand */
  var key = S.ghost || S.want;
  if (key !== o.curKey) setModel(o, r, key);
  var show = !!o.cur && !r.ginPanel && !pn && !W.seat && !S.block;
  if (!show) { o.rig.visible = false; S.m.ok = false; S.use = null; S.ghost = null; return false }
  o.rig.visible = true;
  /* walker sample → speed, turn rates */
  var m = S.m, dt = m.ok ? Math.min(0.05, Math.max(0.001, (now - m.t) / 1000)) : 0.016;
  var du = m.ok ? W.u - m.u : 0, dv = m.ok ? W.v - m.v : 0, ds = Math.sqrt(du * du + dv * dv); if (ds > 1) ds = 0;   /* a teleport isn't a step */
  var dyaw = m.ok ? (((W.yaw - m.yaw) % 360 + 540) % 360 - 180) : 0, dp = m.ok ? W.pitch - m.pitch : 0, eye = W.y || 0, dy = m.ok ? eye - m.y : 0; if (Math.abs(dy) > 1) dy = 0;
  m.u = W.u; m.v = W.v; m.yaw = W.yaw; m.pitch = W.pitch; m.y = eye; m.t = now; m.ok = true;
  var L = S.L, P = S.P, la = REDUCE || !P.ok ? 1 : Math.min(1, dt * 9); P.x += (L.x - P.x) * la; P.y += (L.y - P.y) * la; P.s += (L.s - P.s) * la; P.ok = true;
  var settling = Math.abs(L.x - P.x) + Math.abs(L.y - P.y) + Math.abs(L.s - P.s) > 0.0005, x = P.x, y = P.y, rz = 0, rx = 0, ry = 0;
  if (!REDUCE) {
    var a = Math.min(1, dt * 8);
    S.spd += (Math.min(1, ds / dt / 1.6) - S.spd) * a; S.ph += ds / 0.72 * Math.PI;   /* one bob per step (~0.72 m) */
    var amp = S.spd * (1 + S.lvl * 0.8);
    x += Math.sin(S.ph) * 0.006 * amp; y -= Math.abs(Math.cos(S.ph)) * 0.009 * amp;
    var lag = 1 - S.lvl * 0.55, tsx = Math.max(-0.04, Math.min(0.04, -dyaw / dt * 0.00012)), tsy = Math.max(-0.03, Math.min(0.03, -dp / dt * 0.00012));
    var sa = Math.min(1, dt * 10 * lag); S.sx += (tsx - S.sx) * sa; S.sy += (tsy - S.sy) * sa; S.sr += (tsx * 3 - S.sr) * sa;
    S.vy += ((dy / dt) * -0.004 - S.vy) * Math.min(1, dt * 12); S.vy = Math.max(-0.03, Math.min(0.03, S.vy));
    x += S.sx; y += S.sy + S.vy; rz += S.sr; ry += S.sx * 2;
    if (S.lvl > 0.05) { var t = now / 1000, q = S.lvl; x += Math.sin(t * 1.3) * 0.012 * q; y += Math.sin(t * 1.9 + 1.1) * 0.008 * q; rz += Math.sin(t * 0.9 + 0.4) * 0.14 * q; rx += Math.sin(t * 1.15) * 0.08 * q }
    settling = settling || Math.abs(S.sx) + Math.abs(S.sy) + Math.abs(S.vy) > 0.0004 || S.spd > 0.01;
    if (S.eq) { var te = Math.min(1, (now - S.eq) / 220), ee = 1 - Math.pow(1 - te, 3); y -= (1 - ee) * 0.14 * P.s; rx += (1 - ee) * 0.4; if (te >= 1) S.eq = 0; else settling = true }
  }
  o.rig.position.set(x, y, -D); o.rig.rotation.set(rx, ry - Math.atan2(x, D) * 0.85, rz);   /* turn its face to the eye (it sits off to the right) */ o.rig.scale.setScalar(P.s);
  var moving = useStep(o, now);
  /* lights follow the house's */
  if (r.hemi) { o.hemi.color.copy(r.hemi.color); o.hemi.groundColor.copy(r.hemi.groundColor); o.hemi.intensity = r.hemi.intensity }
  if (r.amb) { o.amb.color.copy(r.amb.color); o.amb.intensity = r.amb.intensity }
  var si = r.sun ? r.sun.intensity : 1; if (r.sun) o.key.color.copy(r.sun.color); o.key.intensity = 0.35 + Math.min(1.4, si * 0.45);
  o.fill.intensity = Math.max(0, 0.9 - o.hemi.intensity - o.amb.intensity) + (S.torchOn ? 0.25 : 0);
  if (o.cam.aspect !== r.cam.aspect) { o.cam.aspect = r.cam.aspect; o.cam.updateProjectionMatrix() }
  return moving || settling;
});
/* draw it on top: same renderer, depth cleared, after the house */
H.after(function (r) {
  var o = OV; if (!o || o.r !== r || !o.rig.visible) return;
  var ren = r.renderer, ac = ren.autoClear; ren.autoClear = false; ren.clearDepth();
  ren.render(o.sc, o.cam); ren.autoClear = ac;
});

/* ---------- item pictures: each model rendered once, small, for the item bar and the bag ---------- */
var PICS = {}, TH = null, PX = 176;
function thumb(id) { return PICS[id] || '' }
function shoot(r, id) {
  var T = r.T, ren = r.renderer, m = build(r, id), g = m.g.clone(true); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); g.visible = true;
  if (!TH || TH.r !== r) {
    var sc = new T.Scene(), key = new T.DirectionalLight(0xffffff, 2.4), rim = new T.DirectionalLight(0xcfe4ff, 1.1); key.position.set(-0.7, 1.2, 1.4); rim.position.set(1.2, 0.5, -0.8); sc.add(new T.HemisphereLight(0xffffff, 0x8d8578, 1.5), key, rim);
    var tn = new T.Group(); sc.add(tn);
    TH = { r: r, sc: sc, turn: tn, cam: new T.PerspectiveCamera(24, 1, 0.01, 20), rt: new T.WebGLRenderTarget(PX, PX, { samples: 4 }) };
  }
  var o = TH; o.turn.clear(); var hold = new T.Group(); hold.add(g); o.turn.add(hold);
  hold.rotation.set(0.3, /^(pass|sticker|napkin|chiringa)$/.test(id) ? 0 : CANK[id] || id === 'water' ? 0.12 : -0.45, /^(sunscreen|torch|water|titos|medalla|surfside|trophy)$/.test(id) ? -0.22 : 0);
  hold.updateMatrixWorld(true); var bx = new T.Box3().setFromObject(hold), c = bx.getCenter(new T.Vector3()), s = bx.getSize(new T.Vector3());
  var d = Math.max(s.x, s.y) * 0.54 / Math.tan(12 * Math.PI / 180) + s.z / 2; o.cam.position.set(c.x, c.y, c.z + d); o.cam.near = d / 50; o.cam.far = d * 4; o.cam.lookAt(c); o.cam.updateProjectionMatrix();
  var rt0 = ren.getRenderTarget(), al = ren.getClearAlpha(), col = ren.getClearColor(new T.Color()), sh = ren.shadowMap.autoUpdate, px = new Uint8Array(PX * PX * 4);
  try { ren.shadowMap.autoUpdate = false; ren.setRenderTarget(o.rt); ren.setClearColor(0x000000, 0); ren.clear(true, true, true); ren.render(o.sc, o.cam); ren.readRenderTargetPixels(o.rt, 0, 0, PX, PX, px) }
  finally { ren.setRenderTarget(rt0); ren.setClearColor(col, al); ren.shadowMap.autoUpdate = sh; o.turn.clear() }
  var cv = document.createElement('canvas'); cv.width = cv.height = PX; var x = cv.getContext('2d'), im = x.createImageData(PX, PX), any = false;
  for (var j = 0; j < PX; j++) for (var i = 0; i < PX; i++) {   /* the target is linear and premultiplied, bottom row first */
    var a = ((PX - 1 - j) * PX + i) * 4, b = (j * PX + i) * 4, A = px[a + 3]; if (!A) continue; any = true;
    for (var k = 0; k < 3; k++) { var v = Math.min(1, px[a + k] / A); im.data[b + k] = 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) } im.data[b + 3] = A;
  }
  if (!any) return; x.putImageData(im, 0, 0); PICS[id] = cv.toDataURL('image/png');
}
/* one at a time while you're in the walk, so nothing hitches: what you own first, then the rest */
var shotBad = {};
setInterval(function () {
  var r = H._R; if (!r || !r.walk || !r.renderer || document.hidden) return;
  var own1 = (I.list ? I.list() : []).map(function (x) { return x.id }), id = own1.concat(Object.keys(I.defs)).filter(function (k) { return !PICS[k] && !shotBad[k] })[0]; if (!id) return;
  try { shoot(r, id) } catch (e) { console.warn('97h-sys-hand pic', id, e) } if (!PICS[id]) shotBad[id] = 1; else I.repaint();
}, 160);

window.SJHand = {
  thumb: thumb,
  state: function () { var o = OV; return { want: S.want, key: o && o.curKey, shown: !!(o && o.rig.visible), block: S.block, use: S.use, lvl: +S.lvl.toFixed(2), layout: { x: +S.L.x.toFixed(3), y: +S.L.y.toFixed(3), s: +S.L.s.toFixed(3), ph: !!S.L.ph } } },
  show: function (id) { S.force = id; S.want = decide(); H.req() },
  play: function (k) { play(k || (OV && OV.cur && OV.cur.anim) || 'flick') },
  models: function () { return Object.keys(MODELS).concat(Object.keys(CANK)) },
  _layout: layout
};
