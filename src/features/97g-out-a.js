/* 97g-out-a: shared core for the outdoor party pieces (pong table, pool float, grill, yard extras).
   - Watches for the live 3D record (SJHouse3D._R) and calls every registered builder once per record (rebuilds survive).
   - act(): "walk up to it → do the thing" providers, passed straight to party-in's SJHouse3D.act (one shared pill + E).
   - One frame hook that runs registered tickers (they ask for frames only while something moves).
   - say(): a short in-stage line that works in full screen. snd(): tiny WebAudio blips, only if Night sounds are playing.
   - solid(): SJHouse3D.solid (walk blocker that reach() sees). tap(): raycast taps via SJHouse3D.ray (crosshair-aware).
   API window.SJOut. House frame: u across (x), v front→back (z = -v), metres. */
var SJ = window.SJ; if (!SJ) return;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var builders = [], tickers = [], taps = [], curRec = null, sayEl = null, sayT = 0;

function rec() { var r = window.SJHouse3D && SJHouse3D._R; return r && r.groups && r.groups.yard ? r : null }
function W() { var r = rec(); return r && r.walk }
function outside(w) { return !!(w && !w.beach && !w.over && w.lvl === 'f1' && w.v > 7.1) }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }

/* ---------- build per record ---------- */
function ensure(r) {
  if (!r || r._gout) return; r._gout = 1;
  var T = r.T; r.goutMats = {};
  builders.forEach(function (b) { try { b(r, T) } catch (e) { console.warn('97g-out build', e) } });
  if (!r._goutHook) { r._goutHook = 1; SJHouse3D.hook(hook); wireTap(r) }
  SJHouse3D.req();
}
setInterval(function () { var r = rec(); if (r && r !== curRec) { curRec = r; ensure(r) } }, 500);

function mat(r, k, color, o) {
  var m = r.goutMats[k]; if (m) return m; o = o || {};
  m = new r.T.MeshStandardMaterial({ color: color, roughness: o.r != null ? o.r : 0.6, metalness: o.m || 0 });
  if (o.em != null) m.emissive = new r.T.Color(o.em);
  if (o.side) m.side = o.side; if (o.op != null) { m.transparent = true; m.opacity = o.op; m.depthWrite = !!o.dw }
  if (o.map) m.map = o.map;
  r.goutMats[k] = m; return m;
}
function solid(r, u0, u1, v0, v1) {
  return SJHouse3D.solid(u0, u1, v0, v1);
}

/* ---------- frame hook ---------- */
var lastNow = 0;
function hook(r, now) {
  var dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now;
  var more = false;
  for (var i = 0; i < tickers.length; i++) { try { if (tickers[i](r, now, dt)) more = true } catch (e) { if (!tickers['e' + i]) { tickers['e' + i] = 1; console.warn('97g-out tick', e) } } }
  return more;
}
/* ---------- taps on 3D things (raycast, nearest wins) ---------- */
function wireTap(r) {
  var st = r.canvas.parentNode, dn = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === r.canvas) dn = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    var R = rec(); if (!dn || !R || !R.walk || R.walk.beach || R.walk.over || e.target !== R.canvas) { dn = null; return }
    var d = Math.hypot(e.clientX - dn.x, e.clientY - dn.y), dt = Date.now() - dn.t; dn = null;
    if (d > 10 || dt > 600 || R.noTap || !taps.length) return;
    var pl = R.stage.querySelector('.h3-act'); if (SJHouse3D.aim && SJHouse3D.aim() && pl && !pl.hidden) return;   /* crosshair click = the pill's action */
    var rc = SJHouse3D.ray(e); if (!rc) return; rc.far = 14;
    var best = null;
    taps.forEach(function (t) { var objs = t.objs(R); if (!objs || !objs.length) return; var h = rc.intersectObjects(objs, true)[0]; if (h && (!best || h.distance < best.h.distance)) best = { t: t, h: h } });
    if (!best) return;
    R.noTap = 1; setTimeout(function () { R.noTap = 0 }, 400);
    best.t.fn(R, best.h);
  }, true);
}

/* ---------- say ---------- */
function say(txt, ms) {
  txt = String(txt).replace(/([^.])\.\.(?!\.)/g, '$1.');   /* "Anna N." + ". " → one period */
  if (window.SJIn && SJIn.say) { SJIn.say(txt, ms || 2200); return }   /* one say line for indoor + outdoor (party-in's .gi-say) */
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) { SJ.toast && SJ.toast(txt); return }
  if (!sayEl || !st.contains(sayEl)) { sayEl = document.createElement('div'); sayEl.className = 'g-say'; sayEl.setAttribute('role', 'status'); sayEl.setAttribute('aria-live', 'polite'); st.appendChild(sayEl) }
  sayEl.textContent = txt; sayEl.classList.add('on'); clearTimeout(sayT);
  sayT = setTimeout(function () { sayEl.classList.remove('on') }, ms || 2200);
}

/* ---------- sound: only when the site's sound (Night sounds) is on ---------- */
var ac = null;
function soundOn() { try { return !!(window.SJSound && SJSound.on()) } catch (e) { return false } }
function ctx() { if (!soundOn()) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac } catch (e) { return null } }
function blip(f, ms, type, vol, f2) {
  var a = ctx(); if (!a) return; var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + ms / 1000);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + ms / 1000);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
}
function noise(ms, freq, vol, q) {
  var a = ctx(); if (!a) return null; var t = a.currentTime, n = Math.floor(a.sampleRate * ms / 1000), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 0.8;
  g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0008, t + ms / 1000);
  s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); return { src: s, gain: g };
}

/* walker helpers */
function dist(w, u, v) { return Math.hypot(w.u - u, w.v - v) }
function facing(w, u, v) { /* cos of the angle between where you look and the thing */
  var du = u - w.u, dv = v - w.v, L = Math.hypot(du, dv) || 1, y = w.yaw * Math.PI / 180; return (Math.sin(y) * du + Math.cos(y) * dv) / L;
}
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }
/* glide the walker to a spot (same pattern as 97f-bed) */
var glide = null;
function goTo(u, v, yaw, pitch, done) {
  var w = W(); if (!w) return;
  w.mode = 'free'; w.vu = w.vv = 0; w.target = null; w.keys = {}; w.joy = null; w.glide = null;
  if (REDUCE) { w.u = u; w.v = v; w.yaw = yaw; w.pitch = pitch; done && done(); SJHouse3D.req(); return }
  var dy = ((yaw - w.yaw) % 360 + 540) % 360 - 180;
  glide = { t0: performance.now(), ms: Math.min(900, 380 + Math.hypot(u - w.u, v - w.v) * 160), fr: { u: w.u, v: w.v, yaw: w.yaw, pitch: w.pitch }, to: { u: u, v: v, yaw: w.yaw + dy, pitch: pitch }, done: done };
  SJHouse3D.req();
}
tickers.push(function (r, now) {
  if (!glide) return false; var w = r.walk; if (!w) { glide = null; return false }
  var t = Math.min(1, (now - glide.t0) / glide.ms), e = ease(t), f = glide.fr, to = glide.to;
  w.u = f.u + (to.u - f.u) * e; w.v = f.v + (to.v - f.v) * e; w.vu = w.vv = 0; if ((w.lookT || 0) < glide.t0) { w.yaw = f.yaw + (to.yaw - f.yaw) * e; w.pitch = f.pitch + (to.pitch - f.pitch) * e }   /* moving the mouse takes the view back */
  if (t >= 1) { var d = glide.done; glide = null; d && d(); return false }
  return true;
});

/* ---------- power meter (DOM, in the stage): show(on, band[a,b] in 0..1), paint(p) ---------- */
var meter = null;
function meterEl() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  if (!meter || !st.contains(meter)) { meter = document.createElement('div'); meter.className = 'g-meter'; meter.setAttribute('aria-hidden', 'true'); meter.innerHTML = '<b>Power</b><i class="g-mz"></i><i class="g-mf"></i>'; st.appendChild(meter) }
  return meter;
}
function meterShow(on, band) {
  var m = meterEl(); if (!m) return; m.classList.toggle('on', !!on);
  var z = m.querySelector('.g-mz');
  if (on && band) { var a = Math.max(0, Math.min(1, band[0])), b = Math.max(0, Math.min(1, band[1])); z.style.display = b > 0 && a < 1 ? '' : 'none'; z.style.left = (a * 100).toFixed(1) + '%'; z.style.width = (Math.max(0.02, b - a) * 100).toFixed(1) + '%' }
  else if (on) z.style.display = 'none';
  if (!on) m.lastChild.style.transform = 'scaleX(0)';
}
function meterPaint(p) { if (meter) meter.lastChild.style.transform = 'scaleX(' + p.toFixed(3) + ')' }
function tri(t0, now, period) { var t = ((now - t0) % period) / period; return t < 0.5 ? t * 2 : 2 - t * 2 }

/* look at a thing so it sits in the upper half of the view (above the pill / walk bar): party-in's SJHouse3D.lookAt */
/* ~30 fps ambient frames (bobbing, smoke, speaker) while you're out back; never when hidden / off screen / reduced motion */
var ambT = 0;
function ambient(r) { if (REDUCE || ambT || document.hidden || r.vis === false) return; ambT = setTimeout(function () { ambT = 0; SJHouse3D.req() }, 33) }
function look(u, y, v, ms) { var w = W(); if (matchMedia('(pointer:fine)').matches || !w || !window.SJHouse3D || !SJHouse3D.lookAt) return; var d = Math.hypot(u - w.u, v - w.v); SJHouse3D.lookAt(u, y - 0.14 * d, v, ms) }

/* a hold pill released in under ~150 ms: say how it works instead of throwing */
function quick(t0) { if (performance.now() - t0 > 150) return false; say('Hold it, then let go.', 1800); return true }

window.SJOut = {
  look: look, ambient: ambient, quick: quick,
  meter: { show: meterShow, paint: meterPaint }, tri: tri,
  REDUCE: REDUCE, rec: rec, W: W, outside: outside, dark: dark, mat: mat, solid: solid, say: say, blip: blip, noise: noise, ctx: ctx, soundOn: soundOn,
  dist: dist, facing: facing, ease: ease, goTo: goTo, gliding: function () { return !!glide },
  build: function (fn) { builders.push(fn); var r = rec(); if (r && r._gout) { try { fn(r, r.T) } catch (e) { console.warn(e) } SJHouse3D.req() } },
  tick: function (fn) { tickers.push(fn) },
  act: function (fn) { SJHouse3D.act(fn) },
  tap: function (objs, fn) { taps.push({ objs: objs, fn: fn }) }
};
