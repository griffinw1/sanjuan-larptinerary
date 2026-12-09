/* 97h-sys-drunk: what the meter does (97h-sys-0core keeps the number).
   - Buzzed (3+): the view sways a little (roll + a slow drift), more as it climbs. Loose (5+): walking forward curves a bit
     (yaw wanders while you move). Wobbly (7+): a soft dark vignette. Reduced motion: none of the motion, vignette only.
   - The TV remote (97g-in-tv) at 5+: some presses miss ("Missed the button.") or skip two.
   - Aim wobble for the throwing games is SJDrunk.wobble(t) in the core; r3-games reads it.
   Frames: only asks for extra frames while 3+ and in the walk; nothing allocates per frame. */
var SJ = window.SJ, D = window.SJDrunk, I = window.SJInv; if (!SJ || !D || !I) return;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var DEG = Math.PI / 180, v = D.get(), lastT = 0, vig = null;
setInterval(function () { v = D.get(); paintVig() }, 500);
document.addEventListener('sj:drunk', function (e) { v = e.detail.v; paintVig(); var r = I.rec(); if (r) SJHouse3D.req() });
function paintVig() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  if (!vig || !st.contains(vig)) { vig = document.createElement('div'); vig.className = 'hx-blur'; vig.setAttribute('aria-hidden', 'true'); var cv = st.querySelector(':scope > canvas'); st.insertBefore(vig, cv ? cv.nextSibling : null) }
  var r = I.rec(), on = v >= 8 && r && I.inWalk(r); vig.classList.toggle('on', !!on);
}
SJHouse3D.hook(function (r, now) {
  var W = r.walk; if (!W || W.over || REDUCE || v < 3) { lastT = now; return false }
  var t = now / 1000, a = Math.min(1, (v - 3) / 7), dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
  /* sway: applied after 71h placed the camera this frame, so it never accumulates */
  var c = r.cam; c.rotation.z += (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 1.37) * 0.4) * 0.045 * a;
  c.rotateX((Math.sin(t * 0.61 + 1.1) * 0.6) * 0.02 * a); c.rotateY(Math.sin(t * 0.47) * 0.025 * a);
  /* wobbly walk: moving forward wanders a little */
  if (v >= 5 && !W.seat) { var k = W.keys || {}, mv = k.w || k.arrowup || k.s || k.arrowdown || (W.joy && Math.abs(W.joy.y) > 0.2); if (mv) W.yaw += Math.sin(t * 1.15) * 22 * a * dt }
  return true;
});
/* the remote */
function tv() { return window.SJIn && SJIn.panel && SJIn.panel.id === 'tv' }
function fumble() {
  if (v < 5 || Math.random() > 0.15 + (v - 5) * 0.07) return 0;
  return Math.random() < 0.5 ? 1 : 2;   /* 1 = miss, 2 = skips two */
}
window.addEventListener('keydown', function (e) {
  if (!tv() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.repeat) return;
  var f = fumble(); if (!f) return;
  if (f === 1) { e.preventDefault(); e.stopImmediatePropagation(); I.say('Missed the button.', 1200) }
  else if (window.SJTV) setTimeout(function () { SJTV.flip(e.key === 'ArrowLeft' ? -1 : 1); I.say('Two at once. Wrong button.', 1600) }, 0);
}, true);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.gi-panel[data-id="tv"] .gi-chip'); if (!b || (b.dataset.k !== 'prev' && b.dataset.k !== 'next')) return;
  var f = fumble(); if (!f) return;
  if (f === 1) { e.stopImmediatePropagation(); e.preventDefault(); I.say('Missed the button.', 1200) }
  else if (window.SJTV) setTimeout(function () { SJTV.flip(b.dataset.k === 'prev' ? -1 : 1) }, 0);
}, true);
