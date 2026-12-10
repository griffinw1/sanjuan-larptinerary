/* 97g-in-0core: shared bits for the indoor party pieces (97g-in-*: sit, fridge + drinks, burger, TV).
   - ready(builder): builder(rec, T) runs once per live 3D record (a rebuilt stage gets rebuilt pieces).
   - tick(fn): fn(rec, now) per frame from ONE house3d hook; return true only while something moves.
   - mat / tex: cached materials and one-off canvas textures (drawn once, never per frame).
   - panel: one small in-stage sheet (title, line, chips ≥44 px, keys 1–9, Esc closes) for picking things at a station.
   - hand: what you're carrying (a cup or a can), parented to the camera, bottom right of the view.
   - say(): a short line in the stage (works in full screen). snd(): tiny WebAudio sounds, only if Night sounds are on.
   The action pill itself is 71h's (SJHouse3D.act). House frame: u across (x), v front→back (z = -v), metres;
   f1 furniture heights are from the f1 group (floor slab top 0.15, tile 0.175). API window.SJIn. */
var SJ = window.SJ; if (!SJ) return;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var builders = [], tickers = [], curRec = null, hooked = false;

function rec() { var r = window.SJHouse3D && SJHouse3D._R; return r && r.groups && r.groups.f1 ? r : null }
function walk() { var r = rec(); return r && r.walk }
function inHouseWalk(w) { return !!(w && !w.beach && !w.over) }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }

function ensure(r) {
  if (!r || r._gin) return; r._gin = 1; r.ginMats = {}; r.ginTex = {};
  if (!r.cam.parent) r.scene.add(r.cam);   /* so things parented to the camera (the drink in your hand) render */
  builders.forEach(function (b) { try { b(r, r.T) } catch (e) { console.warn('97g-in build', e) } });
  if (!hooked) { hooked = true; SJHouse3D.hook(hook) }
  SJHouse3D.req();
}
var iv = setInterval(function () { var r = rec(); if (r && r !== curRec) { curRec = r; ensure(r) } }, 400);
function hook(r, now) {
  if (r !== curRec) return false;
  var more = false;
  for (var i = 0; i < tickers.length; i++) { try { if (tickers[i](r, now)) more = true } catch (e) { if (!tickers['e' + i]) { tickers['e' + i] = 1; console.warn('97g-in tick', e) } } }
  return more;
}

function mat(r, k, color, o) {
  var m = r.ginMats[k]; if (m) return m; o = o || {}; var T = r.T;
  m = o.basic ? new T.MeshBasicMaterial({ color: color, transparent: !!o.t, opacity: o.t || 1, toneMapped: false })
    : new T.MeshStandardMaterial({ color: color, roughness: o.r != null ? o.r : 0.6, metalness: o.m || 0, transparent: !!o.t, opacity: o.t || 1, emissive: o.e || 0x000000, emissiveIntensity: o.ei || 0 });
  if (o.map) m.map = o.map; if (o.ds) m.side = T.DoubleSide;
  r.ginMats[k] = m; return m;
}
function tex(r, k, w, h, draw) {
  if (r.ginTex[k]) return r.ginTex[k];
  var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  var t = new r.T.CanvasTexture(c); t.colorSpace = r.T.SRGBColorSpace; t.anisotropy = 4; t.userData = { c: c };
  r.ginTex[k] = t; return t;
}
var SANS = '"Outfit", system-ui, sans-serif', SERIF = '"Fraunces", Georgia, serif';

/* ---------- sound (only with Night sounds on) ---------- */
var ac = null;
function soundOn() { try { return !!(window.SJSound && SJSound.on()) } catch (e) { return false } }
function snd(kind) {
  if (!soundOn()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    var t = ac.currentTime + 0.01;
    function noise(dur, f, q, vol, t0) {
      var n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
      g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(ac.destination); s.start(t0 || t);
    }
    function tone(f0, f1, dur, vol, type, t0) {
      var o = ac.createOscillator(), g = ac.createGain(), s = t0 || t; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + dur); o.connect(g); g.connect(ac.destination); o.start(s); o.stop(s + dur + 0.02);
    }
    if (kind === 'can') { noise(0.05, 3500, 1.2, 0.5); noise(0.25, 6000, 0.7, 0.18, t + 0.04) }          /* crack + fizz */
    else if (kind === 'pour') noise(0.45, 900, 0.8, 0.22);
    else if (kind === 'ice') { tone(2600, 2400, 0.05, 0.08, 'triangle'); tone(3100, 2900, 0.05, 0.06, 'triangle', t + 0.07) }
    else if (kind === 'fridge') { tone(90, 60, 0.18, 0.2); noise(0.12, 400, 1, 0.12) }
    else if (kind === 'sit') tone(120, 70, 0.16, 0.18);
    else if (kind === 'plop') tone(240, 120, 0.08, 0.14);
    else if (kind === 'click') tone(1400, 1200, 0.03, 0.08, 'square');
    else if (kind === 'sip') noise(0.18, 700, 2, 0.12);
  } catch (e) { }
}

/* ---------- say: one short line in the stage ---------- */
/* quiet by default. say() only gets through when something blocked you (or it's how a game ended); anything else goes nowhere.
   SJSayImportant(msg, ms) always counts: one at a time, 2 s at most, never two within 3 s (the newest waits its turn). */
var sayT = 0, sayQ = 0, SAYS = /^(Out of|Already|Too shallow|Need |Not your|No island|Nothing here|You win|You lose|Last cup|Your last cup|Overtime|Balls back|Ladder)|empty\.|\bfull\.|limit|can't|missed the button|wrong button|is up\.|at the table first/i;
function important(msg, ms) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return; var now = performance.now(), wait = (important.at || -1e9) + 3000 - now; clearTimeout(sayQ);
  if (wait > 0) { sayQ = setTimeout(function () { important(msg, ms) }, wait + 20); return }
  important.at = now; var el = st.querySelector('.gi-say'); if (!el) { el = document.createElement('div'); el.className = 'gi-say'; el.setAttribute('aria-live', 'polite'); st.appendChild(el) }
  el.textContent = msg; el.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(function () { el.classList.remove('on') }, Math.min(2000, ms || 2000));
}
window.SJSayImportant = important;
function say(msg, ms) { if (SAYS.test(String(msg))) important(String(msg), ms) }

/* ---------- panel: chips at a station ---------- */
var P = null, closedT = -1e9;   /* { id, el, opts }; closedT: when a sheet last closed (a station handing straight to another keeps the first home) */
function panelEl() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  var el = st.querySelector('.gi-panel');
  if (!el) {
    el = document.createElement('div'); el.className = 'gi-panel'; el.hidden = true;
    el.innerHTML = '<div class="gi-ph"><b class="gi-pt"></b><button type="button" class="gi-px tap" aria-label="Close">✕</button></div><div class="gi-pl"></div><div class="gi-pk" hidden></div><div class="gi-pc"></div><div class="gi-pf">Esc or ✕ to close · or just walk away</div>';
    el.addEventListener('pointerdown', function (e) { e.stopPropagation() });
    el.addEventListener('click', function (e) {
      e.stopPropagation(); var b = e.target.closest('button'); if (!b || !P) return;
      if (b.classList.contains('gi-px')) { close(); return }
      if (b.dataset.k && !b.disabled) { SJ.buzz && SJ.buzz(5); var o = P.opts; o.pick && o.pick(b.dataset.k) }
      try { st.focus({ preventScroll: true }) } catch (x) { }   /* the chips get rebuilt under the click; keep WASD / Esc on the view */
    });
    st.appendChild(el);
  }
  return el;
}
function open(id, opts) {
  var el = panelEl(); if (!el) return;
  if (P && P.id !== id && P.opts.close) { try { P.opts.close() } catch (e) { } }
  P = { id: id, el: el, opts: opts }; el.hidden = false; el.dataset.id = id; paint(); el.parentNode.classList.add('gi-open');
  var r = rec(); if (r) r.ginPanel = id;
  SJHouse3D.ui && SJHouse3D.ui(true);
}
function paint() {
  if (!P) return; var o = P.opts, el = P.el;
  el.querySelector('.gi-pt').textContent = typeof o.title === 'function' ? o.title() : o.title;
  var line = typeof o.line === 'function' ? o.line() : (o.line || ''); el.querySelector('.gi-pl').textContent = line; el.querySelector('.gi-pl').hidden = !line;
  var hx = typeof o.html === 'function' ? o.html() : (o.html || ''), pk = el.querySelector('.gi-pk'); if (pk._h !== hx) { pk._h = hx; pk.innerHTML = hx } pk.hidden = !hx;   /* optional rich block (e.g. the leaderboard table); caller escapes */
  var chips = (typeof o.chips === 'function' ? o.chips() : o.chips) || [], fine = !(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  var h = chips.map(function (c, i) {
    return '<button type="button" class="gi-chip tap' + (c.pri ? ' pri' : '') + (c.on ? ' on' : '') + (c.cls ? ' ' + c.cls : '') + '" data-k="' + SJ.esc(c.k) + '"' + (c.off ? ' disabled' : '') + '>' +
      (c.img ? '<img class="gi-pic" src="' + c.img + '" alt="">' : c.sw ? '<i class="gi-sw" style="background:' + c.sw + '"></i>' : '') + SJ.esc(c.label) + (fine && i < 10 ? '<kbd>' + ((i + 1) % 10) + '</kbd>' : '') + '</button>';
  }).join('');
  var pc = el.querySelector('.gi-pc'); if (pc._h !== h) { pc._h = h; pc.innerHTML = h }
}
function close(silent) {
  if (!P) return; var o = P.opts; P.el.hidden = true; P.el.parentNode.classList.remove('gi-open'); P = null; var r = rec(); if (r) r.ginPanel = null;
  SJHouse3D.ui && SJHouse3D.ui(false);
  closedT = performance.now(); if (!P) setTimeout(function () { if (!P) stepBack() }, 0);   /* not when one station hands straight to another (fridge → mix) */
  if (!silent && o.close) { try { o.close() } catch (e) { } }
}
/* Esc with a sheet open closes only the sheet (not the walk, not full screen): window capture runs before everything */
window.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  if (P) { close(); e.preventDefault(); e.stopImmediatePropagation(); return }
  /* the sheet closed itself a moment ago (Done, you walked off): a second Esc meant for the sheet shouldn't throw you out of the walk */
  if (performance.now() - closedT < 900 && inHouseWalk(walk())) { e.preventDefault(); e.stopImmediatePropagation() }
}, true);
SJHouse3D && SJHouse3D.key && SJHouse3D.key(function (e, down) {
  if (!P) return false;
  if (/^[0-9]$/.test(e.key)) {   /* 1–9, and 0 for a 10th chip (Mix: Dump it) */
    if (down && !e.repeat) { var b = P.el.querySelectorAll('.gi-chip')[e.key === '0' ? 9 : +e.key - 1]; if (b && !b.disabled) b.click() }
    return true;
  }
  return P.opts.key ? P.opts.key(e, down) : false;
});
/* close the panel when you walk off (the station says whether you're still there), leave the walk, or the stage goes */
tickers.push(function (r, now) {
  if (!P) return false;
  if (now - (P.t || 0) < 250) return false; P.t = now;
  var w = r.walk; if (!(P.opts.beach ? !!(w && !w.over) : inHouseWalk(w)) || (P.opts.near && !P.opts.near(r, w))) close();   /* opts.beach: a sheet out on the beach walk / La Placita (r3-world) */
  return false;
});

/* ---------- carried things: cup / can in your hand ---------- */
var hand = { g: null, kind: null, obj: null };
function handSet(r, obj, kind) {
  var T = r.T;
  if (!hand.g || hand.g.parent !== r.cam) { hand.g = new T.Group(); hand.g.name = 'giHand'; r.cam.add(hand.g) }
  if (hand.obj) { hand.g.remove(hand.obj); hand.obj = null }
  hand.kind = kind || null;
  if (obj) {
    hand.obj = obj; obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); hand.g.add(obj);
    if (kind === 'can') obj.children[0].rotation.y = -Math.PI / 2 + 0.25;   /* label (drawn at u 0.25) toward you, not the seam */
    hand.g.scale.setScalar(0.72);
    var ph = window.matchMedia && matchMedia('(max-width:560px)').matches;
    var nar = r.cam.aspect < 0.9, hz = nar ? 0.5 : 0.4, ty = Math.tan(r.cam.fov * Math.PI / 360); hand.g.position.set(nar ? 0.05 : ph ? 0.1 : 0.17, -hz * ty * 0.72, -hz);   /* low in frame, but above the walk bar at any fov */ hand.g.rotation.set(0.12, -0.25, 0.05);
    obj.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.renderOrder = 2 } });
  }
  hand.g.visible = !!obj; SJHouse3D.req();
}
tickers.push(function (r) { if (hand.g) { var on = !!(hand.obj && r.walk && !r.walk.over); if (hand.g.visible !== on) hand.g.visible = on } return false });

/* ---------- shared props: a red 16 oz Solo cup (≈12 cm tall, 9.5 cm rim) and 12 oz cans ---------- */
var CUP = { h: 0.12, r0: 0.0475, r1: 0.03 };
function cupGeo(r) {
  if (r.ginCupG) return r.ginCupG; var T = r.T;
  r.ginCupG = { out: new T.CylinderGeometry(CUP.r0, CUP.r1, CUP.h, 20, 1, true), inn: new T.CylinderGeometry(CUP.r0 - 0.002, CUP.r1 - 0.002, CUP.h - 0.004, 20, 1, true), lip: new T.TorusGeometry(CUP.r0, 0.0025, 4, 20), bot: new T.CircleGeometry(CUP.r1, 16), liq: new T.CircleGeometry(1, 20), col: new T.CylinderGeometry(1, 1, 1, 20, 1, true) };
  return r.ginCupG;
}
function cup(r) {   /* group, origin at the cup's base; .userData.liq = liquid disc (scale/colour it), .userData.ice / lime groups */
  var T = r.T, G = cupGeo(r), g = new T.Group();
  var o = new T.Mesh(G.out, mat(r, 'solo', '#C8202A', { r: 0.45 })); o.position.y = CUP.h / 2; g.add(o);
  var i = new T.Mesh(G.inn, mat(r, 'soloIn', '#F4F1EC', { r: 0.6, ds: 1 })); i.position.y = CUP.h / 2 + 0.002; i.material.side = T.BackSide; g.add(i);
  var l = new T.Mesh(G.lip, mat(r, 'soloLip', '#F4F1EC', { r: 0.5 })); l.rotation.x = Math.PI / 2; l.position.y = CUP.h; g.add(l);
  var b = new T.Mesh(G.bot, mat(r, 'soloIn', '#F4F1EC')); b.rotation.x = -Math.PI / 2; b.position.y = 0.003; g.add(b);
  /* the drink: an opaque surface disc + a column lining the inner wall up to the fill line, so the colour reads from any angle */
  var lm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  var q = new T.Mesh(G.liq, lm); q.rotation.x = -Math.PI / 2; q.visible = false; q.renderOrder = 2; g.add(q);
  var cm = lm.clone(); cm.side = T.BackSide;
  var w = new T.Mesh(G.col.clone(), cm); w.visible = false; w.renderOrder = 2; g.add(w); q.userData.wall = w;
  g.userData.liq = q; return g;
}
function cupFill(g, frac, color) {   /* frac 0..1 of the cup's height; radius follows the taper */
  var q = g.userData.liq; if (!q) return;
  var w = q.userData.wall;
  if (frac <= 0.001) { q.visible = false; if (w) w.visible = false; return }
  var y = 0.004 + frac * (CUP.h - 0.016), rr = CUP.r1 + (CUP.r0 - CUP.r1) * (y / CUP.h) - 0.0035;
  q.visible = true; q.position.y = y; q.scale.set(rr, rr, 1);
  if (color) { if (Array.isArray(color)) q.material.color.setRGB(color[0], color[1], color[2], 'srgb'); else q.material.color.set(color) }
  if (w) {   /* rewrite the 2 rings in place: bottom at r1, top at the fill line (no allocation) */
    var p = w.geometry.attributes.position, rb = CUP.r1 - 0.0035, n = p.count;
    for (var i = 0; i < n; i++) { var x = p.getX(i), z = p.getZ(i), top = p.getY(i) > 0, len = Math.hypot(x, z) || 1, rad = top ? rr : rb; p.setXYZ(i, x / len * rad, top ? 0.5 : -0.5, z / len * rad) }
    p.needsUpdate = true; w.scale.set(1, y - 0.004, 1); w.position.y = 0.004 + (y - 0.004) / 2; w.visible = true; w.material.color.copy(q.material.color);
  }
}
function canGeo(r, slim) {
  var k = slim ? 'ginCanS' : 'ginCanG'; if (r[k]) return r[k]; var T = r.T;
  r[k] = slim ? new T.CylinderGeometry(0.029, 0.029, 0.157, 18) : new T.CylinderGeometry(0.033, 0.033, 0.122, 18); return r[k];
}
function labelMat(r, k, bg, fg, text, sub, slim) {   /* a can/bottle wrap: plain text on a flat colour, no logos */
  var t = tex(r, 'lbl_' + k, 256, 128, function (g, w, h) {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 34px ' + SANS; var fz = Math.max(14, Math.min(34, Math.floor(34 * 96 / (g.measureText(text).width || 96)))); g.font = '800 ' + fz + 'px ' + SANS; g.fillText(text, w * 0.25, h * 0.45); g.fillText(text, w * 0.75, h * 0.45);   /* fit ~96 px: a can shows about a third of its wrap (r3-world) */
    if (sub) { g.font = '600 ' + Math.max(10, Math.min(15, Math.floor(15 * 100 / (g.measureText(sub).width || 100)))) + 'px ' + SANS; g.fillText(sub, w * 0.25, h * 0.72); g.fillText(sub, w * 0.75, h * 0.72) }
  });
  return mat(r, 'lblm_' + k, '#ffffff', { map: t, r: 0.35, m: 0.25 });
}
var CANS = {
  beer: { bg: '#F3F4F6', fg: '#1D4E9E', text: 'MEDALLA', sub: 'LIGHT · 12 OZ', top: '#C9CDD3' },
  surf: { bg: '#F6E7A8', fg: '#2B6E6A', text: 'SURFSIDE', sub: 'VODKA LEMONADE', top: '#D3D6DA', slim: 1 },
  surf2: { bg: '#E9C9A2', fg: '#6B3A1E', text: 'SURFSIDE', sub: 'VODKA ICED TEA', top: '#D3D6DA', slim: 1 },
  sprite: { bg: '#2E8B4E', fg: '#F2F7E6', text: 'SPRITE', sub: 'LEMON-LIME', top: '#C9CDD3' },
  ginger: { bg: '#1F6B4F', fg: '#F0E6C8', text: 'GINGER ALE', sub: '12 FL OZ', top: '#C9CDD3' },
  soda: { bg: '#DCEFF3', fg: '#1B5C77', text: 'CLUB SODA', sub: 'SPARKLING', top: '#C9CDD3' }
};
function can(r, kind) {
  var T = r.T, c = CANS[kind], g = new T.Group(), geo = canGeo(r, c.slim), top = mat(r, 'canTop', c.top, { r: 0.3, m: 0.7 });
  var m = new T.Mesh(geo, [labelMat(r, kind, c.bg, c.fg, c.text, c.sub, c.slim), top, top]); m.position.y = geo.parameters.height / 2; g.add(m);
  g.userData.h = geo.parameters.height; return g;
}

/* ---------- look at a station: glide to a spot (unless seated) and aim so the thing sits in the top half, above the sheet ---------- */
var lookA = null, DEG = Math.PI / 180;
var lookHome = null;   /* where you stood before a station stepped you in */
/* a free spot for a station's stand point: the nearest one that isn't inside a solid */
function freeSpot(lvl, u, v, tu, tv) {
  var H = window.SJHouse3D; if (!H || !H.free || H.free(u, v, lvl)) return [u, v];
  return H.freeNear(u, v, lvl, 2) || [u, v];   /* nearest free spot (the fridge aisle is narrow: backing straight off would put you in the counter) */
}
function stepBack() {
  var r = rec(), W = r && r.walk, h = lookHome; lookHome = null;
  if (W && h && !W.seat && (W.lvl !== h.lvl || Math.hypot(W.u - h.tu, W.v - h.tv) > 0.4)) {   /* you walked off yourself: stay put, but lift your eyes off the counter */
    if (W.pitch < -25) { lookA = { t0: performance.now(), ms: REDUCE ? 0 : 220, a: { u: W.u, v: W.v, yaw: W.yaw, pitch: W.pitch }, b: { u: W.u, v: W.v, yaw: W.yaw, pitch: -15 }, look: 1 }; SJHouse3D.req() }
    return;
  }
  if (!W || !h || W.seat) return;
  if (window.SJHouse3D && SJHouse3D.free && !SJHouse3D.free(h.u, h.v, h.lvl)) { var fn = SJHouse3D.freeNear(h.u, h.v, h.lvl, 2); if (fn) { h.u = fn[0]; h.v = fn[1] } }   /* land on a free spot */
  lookA = { t0: performance.now(), ms: REDUCE ? 0 : 220, a: { u: W.u, v: W.v, yaw: W.yaw, pitch: W.pitch }, b: { u: h.u, v: h.v, yaw: W.yaw, pitch: Math.max(-20, Math.min(10, W.pitch)) } };
  SJHouse3D.req();
}
function look(r, o) {   /* o: { tu, tv, ty (absolute y), su, sv (where to stand; skipped when seated), drop (deg below the target, default 13) } */
  var W = r && r.walk; if (!W) return; if (matchMedia('(pointer:fine)').matches && !o.force) { W.target = null; lookHome = null; return }   /* with a mouse, opening a panel never moves your view */
  delete (r.tw || {}).walk; W.target = null;
  var seated = !!W.seat, u = seated || o.su == null ? W.u : o.su, v = seated || o.sv == null ? W.v : o.sv, eye = seated ? W.seat.eye : W.y + 1.6;
  if (!seated && o.su != null) { var fs = freeSpot(W.lvl, u, v, o.tu, o.tv); u = fs[0]; v = fs[1] }   /* never stand you inside the counter / fridge (bughunt) */
  /* a station that steps you in close (into the counter, up to the cup) puts you back where you stood when it closes */
  if (u !== W.u || v !== W.v) { if (!((P || performance.now() - closedT < 60) && lookHome)) lookHome = { u: W.u, v: W.v, lvl: W.lvl, tu: u, tv: v }; else { lookHome.tu = u; lookHome.tv = v } } else if (!P) lookHome = null;
  var yaw = Math.atan2(o.tu - u, o.tv - v) / DEG, dist = Math.hypot(o.tu - u, o.tv - v), pitch = Math.atan2(o.ty - eye, dist) / DEG - (o.drop == null ? 13 : o.drop);
  yaw = W.yaw + (((yaw - W.yaw) % 360 + 540) % 360 - 180);
  lookA = { t0: performance.now(), ms: REDUCE ? 0 : 260, a: { u: W.u, v: W.v, yaw: W.yaw, pitch: W.pitch }, b: { u: u, v: v, yaw: yaw, pitch: Math.max(-70, pitch) } };
  SJHouse3D.req();
}
tickers.push(function (r, now) {
  if (!lookA) return false; var W = r.walk; if (!W) { lookA = null; return false }
  var t = lookA.ms ? Math.min(1, (now - lookA.t0) / lookA.ms) : 1, e = 1 - Math.pow(1 - t, 3), a = lookA.a, b = lookA.b;
  if (!lookA.look) { W.u = a.u + (b.u - a.u) * e; W.v = a.v + (b.v - a.v) * e; W.yaw = a.yaw + (b.yaw - a.yaw) * e } W.pitch = a.pitch + (b.pitch - a.pitch) * e;   /* look:1 = eyes only, keep walking */
  if (t >= 1) { lookA = null; return false } return true;
});

window.SJIn = {
  look: look, lookCancel: function () { lookA = null; lookHome = null },
  ready: function (b) { builders.push(b); var r = rec(); if (r && r._gin) { try { b(r, r.T) } catch (e) { console.warn(e) } SJHouse3D.req() } },
  tick: function (fn) { tickers.push(fn) }, rec: rec, walk: walk, inHouseWalk: inHouseWalk, dark: dark, REDUCE: REDUCE,
  mat: mat, tex: tex, snd: snd, say: say, SANS: SANS, SERIF: SERIF,
  panel: { open: open, paint: paint, close: close, get id() { return P && P.id } },
  hand: { set: handSet, get kind() { return hand.kind }, get obj() { return hand.obj } },
  cup: cup, cupFill: cupFill, CUP: CUP, can: can, CANS: CANS,
  /* f1 floor height in the f1 group frame is 0; absolute (root frame) = group y */
  f1y: function (r) { return r.groups.f1.position.y }
};
