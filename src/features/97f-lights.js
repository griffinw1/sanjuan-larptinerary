/* 97f-lights: the patio string lights are a switch (walk mode, both themes). Tap a bulb or near the strands (≤15 m) → they
   toggle; on the way on they flicker (90 ms). Dark mode: the patio's point light goes with them. Day: "on" = a soft glow.
   Five toggles inside 6 s → a 400 ms chase along the strands, then a deadpan toast. No storage; a theme change resets
   them to the theme's default (71h owns that). Only per-frame work is the 400 ms chase. */
var SJ = window.SJ; if (!SJ) return;
var state = null, hist = [], chase = null, flick = 0, P = null, M0 = null;

function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function isOn() { return state == null ? dark() : state }
function apply(rec, on) {
  var m = rec.mats && rec.mats.bulb; if (!m) return;
  m.emissive.set(on ? 0xffcf6a : 0x000000); m.emissiveIntensity = on ? (dark() ? 2.2 : 0.9) : 0;
  if (rec.patioLight) rec.patioLight.intensity = on && dark() ? 14 : 0;
  if (window.SJHouse3D) SJHouse3D.req();
}
function pts(rec) {
  if (P) return P; var b = rec.bulbs, T = rec.T; if (!b) return null;
  P = []; M0 = []; b.updateMatrixWorld(true);
  for (var i = 0; i < b.count; i++) { var m = new T.Matrix4(); b.getMatrixAt(i, m); M0.push(m.clone()); P.push(new T.Vector3().setFromMatrixPosition(m).applyMatrix4(b.matrixWorld)) }
  return P;
}
function hit(rec, cx, cy) {
  var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam); var L = pts(rec); if (!L) return false;
  var near = 1e9, cam = rec.cam.position;
  for (var i = 0; i < L.length; i++) {
    var d = L[i].distanceTo(cam); if (d > 15) continue;
    if (rc.ray.distanceSqToPoint(L[i]) < Math.pow(0.18 + d * 0.02, 2)) near = Math.min(near, d);
  }
  return near < 1e9;
}
function toggle(rec) {
  var now = Date.now(); hist = hist.filter(function (t) { return now - t < 6000 }); hist.push(now);
  var on = !isOn(); state = on; SJ.buzz && SJ.buzz(6);
  if (on && !SJ.reduce) { apply(rec, true); clearTimeout(flick); flick = setTimeout(function () { apply(rec, false); flick = setTimeout(function () { apply(rec, true) }, 30) }, 30) }
  else apply(rec, on);
  if (hist.length >= 5) { hist = []; state = true; apply(rec, true); if (!SJ.reduce) { chase = { t0: performance.now() }; SJHouse3D.req() } setTimeout(function () { SJ.toast && SJ.toast('Somebody\'s going to complain about the electric bill.') }, SJ.reduce ? 0 : 420) }
}
/* chase: bulbs blink out in a moving gap along the strands, 400 ms, then the matrices go back exactly */
function hook(rec, now) {
  if (!chase || !rec.bulbs) return false;
  var b = rec.bulbs, T = rec.T, L = pts(rec), t = (now - chase.t0) / 400, z = new T.Matrix4().makeScale(0, 0, 0);
  if (t >= 1) { for (var i = 0; i < M0.length; i++) b.setMatrixAt(i, M0[i]); b.instanceMatrix.needsUpdate = true; chase = null; return false }
  for (var j = 0; j < M0.length; j++) { var k = j / M0.length; b.setMatrixAt(j, Math.abs(k - t) < 0.08 ? z : M0[j]) }
  b.instanceMatrix.needsUpdate = true; return true;
}
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || rec.walk.beach || rec.walk.over || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600 || rec.noTap) return;
    if (!hit(rec, e.clientX, e.clientY)) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400);
    toggle(rec);
  }, true);
}
new MutationObserver(function () { state = null; hist = [] }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.bulbs) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJLights3D = { toggle: function () { var r = window.SJHouse3D && SJHouse3D._R; if (r) toggle(r) }, on: isOn };
