/* 97f-frog: the coquí in the yard. Dark mode, walk mode: one coquí sits on top of the pergola's north-east post, with a faint
   glow. If the site's Night sounds are on (SJCoqui.playing()), it calls "co-quí" every ~6 s from that spot, panned and
   attenuated by where you stand and which way you face (one StereoPanner + gain, updated ≤4×/s from the frame hook).
   Tap it (≤12 m): it hops, calls louder, and a deadpan toast. Not a collectible. Light mode: it isn't there. */
var SJ = window.SJ; if (!SJ) return;
var FROG = null, ctx = null, pan = null, gain = null, lastUpd = 0, hopT = 0, toasted = false;

function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function spot() { var G = window.SJHouse3D && SJHouse3D.M && SJHouse3D.M.yard && SJHouse3D.M.yard.gazebo; return G ? { u: G.u1 - 0.5, v: G.v0 + 0.47, y: 2.67 } : null   /* on the beam's overhang, clear of the first slat */ }
function build(rec) {
  var T = rec.T, s = spot(); if (!s) return null;
  var g = new T.Group(); g.name = 'sjFrog';
  var skin = new T.MeshStandardMaterial({ color: '#9A7A4A', roughness: 0.7, emissive: '#2a1d0c', emissiveIntensity: 0.6 });
  var body = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), skin); body.scale.set(1, 0.6, 1.3); body.position.y = 0.035; g.add(body);
  var head = new T.Mesh(new T.SphereGeometry(0.042, 10, 8), skin); head.position.set(0, 0.05, -0.065); g.add(head);
  var eyeM = new T.MeshBasicMaterial({ color: '#111111' });
  [-1, 1].forEach(function (k) { var e = new T.Mesh(new T.SphereGeometry(0.014, 8, 6), eyeM); e.position.set(k * 0.026, 0.075, -0.08); g.add(e) });
  /* faint glow so you can find it at night: one additive sprite, static */
  var cv = document.createElement('canvas'); cv.width = cv.height = 64; var c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(190,255,170,.55)'); gr.addColorStop(1, 'rgba(190,255,170,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
  var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
  sp.scale.set(0.5, 0.5, 1); sp.position.y = 0.05; g.add(sp);
  g.position.set(s.u, s.y, -s.v); g.rotation.y = 2.4;
  var hitM = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshBasicMaterial({ visible: false })); hitM.position.y = 0.05; g.add(hitM); g.userData.hit = hitM;
  rec.root.add(g); return g;
}
function audio() {
  if (ctx) return true; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  try { ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0; pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) { gain.connect(pan); pan.connect(ctx.destination) } else gain.connect(ctx.destination) } catch (e) { ctx = null; return false }
  return true;
}
/* "co" ~1.1 kHz, then "quí" sweeping up toward ~2.2 kHz */
function call(loud) {
  if (!audio()) return; if (ctx.state === 'suspended') ctx.resume();
  var t = ctx.currentTime + 0.02;
  [[1100, 1150, 0, 0.1], [1900, 2250, 0.16, 0.16]].forEach(function (n) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(n[0], t + n[2]); o.frequency.linearRampToValueAtTime(n[1], t + n[2] + n[3]);
    g.gain.setValueAtTime(0, t + n[2]); g.gain.linearRampToValueAtTime(loud ? 0.5 : 0.28, t + n[2] + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + n[2] + n[3]);
    o.connect(g); g.connect(gain); o.start(t + n[2]); o.stop(t + n[2] + n[3] + 0.02);
  });
}
function where(rec) {
  var W = rec.walk, s = spot(); if (!W || !s) return { d: 99, p: 0 };
  var du = s.u - W.u, dv = s.v - W.v, d = Math.hypot(du, dv), yaw = W.yaw * Math.PI / 180;
  var rx = Math.cos(yaw) * du - Math.sin(yaw) * dv;   /* + = to your right */
  return { d: d, p: Math.max(-1, Math.min(1, rx / Math.max(1, d))) };
}
function active(rec) { var W = rec.walk; return !!(W && !W.beach && !W.over && dark()) }
function hook(rec, now) {
  if (!FROG) { FROG = build(rec); if (!FROG) return false }
  var on = active(rec); if (FROG.visible !== on) FROG.visible = on;
  if (!on) return false;
  /* silent phones get a lead: one dry clause on the gazebo caption, dark mode only */
  var W = rec.walk, ST = window.SJHouse3D && SJHouse3D.STOPS;
  if (W.mode !== 'free' && ST && ST[W.i] && ST[W.i].id === 'gazebo') { var cap = document.querySelector('#sjHouse3d .h3-ws'); if (cap && cap.textContent.indexOf('won\'t shut up') < 0) cap.textContent = cap.textContent.replace(/\.?\s*$/, '') + ', and something on the beam that won\'t shut up.' }
  if (ctx && now - lastUpd > 250) { lastUpd = now; var w = where(rec), v = Math.max(0, Math.min(1, 2.2 / Math.max(1, w.d))) * 0.9; gain.gain.setTargetAtTime(v, ctx.currentTime, 0.1); if (pan) pan.pan.setTargetAtTime(w.p, ctx.currentTime, 0.1) }
  if (hopT) { var k = (now - hopT) / 260; if (k >= 1) { hopT = 0; FROG.position.y = spot().y; FROG.scale.setScalar(1); return false } FROG.position.y = spot().y + Math.sin(k * Math.PI) * 0.12; FROG.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.15); return true }
  return false;
}
setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R; if (!rec || !FROG || !active(rec) || document.hidden) return;
  if (window.SJCoqui && SJCoqui.playing()) call(false);
}, 6000);
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !FROG || !FROG.visible || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600 || rec.noTap) return;
    var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam); var h = rc.intersectObject(FROG.userData.hit, false)[0];
    if (!h || h.distance > 12) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400);
    poke();
  }, true);
}
function poke() {
  var rec = window.SJHouse3D && SJHouse3D._R; if (!rec || !FROG) return;
  SJ.buzz && SJ.buzz(8);
  if (!SJ.reduce) { hopT = performance.now(); SJHouse3D.req() }
  if (window.SJCoqui && SJCoqui.playing()) call(true);
  SJ.toast && SJ.toast(toasted ? 'Co-quí.' : 'Found the one that keeps everyone up.'); toasted = true;
}
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.root) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJFrog3D = { poke: poke, where: function () { var r = window.SJHouse3D && SJHouse3D._R; return r ? where(r) : null } };
