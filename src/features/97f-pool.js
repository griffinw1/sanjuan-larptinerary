/* 97f-pool: cannonball in the 3D pool. Free walk: keep pushing into the pool edge for ~0.7 s, or tap the water and walk
   at it → the camera drops in (250 ms), blue tint + bubbles, holds, pops back on the edge facing the house. Counts as the
   existing "Cannonball" secret (SJEggs2.find, same as the photo). Once per 10 s. Reduced motion: no drop, just the find.
   The walker's state isn't touched: the hook only moves the camera between walkApply and render. */
var SJ = window.SJ; if (!SJ) return;
var REDUCE = !!SJ.reduce;
var push = 0, last = 0, aim = false, anim = null, lastT = 0;

function poolRect() { var M = window.SJHouse3D && SJHouse3D.M; var P = M && M.yard && M.yard.pool; return P ? { u0: P.u0 - 0.3, u1: P.u1 + 0.3, v0: P.v0 - 0.3, v1: P.v1 + 0.3, P: P } : null }
function near(W, R) { var cu = Math.max(R.u0, Math.min(R.u1, W.u)), cv = Math.max(R.v0, Math.min(R.v1, W.v)); return { d: Math.hypot(W.u - cu, W.v - cv), cu: cu, cv: cv } }
function forward(W) { var k = W.keys || {}; return !!(k.w || k.arrowup || (W.joy && W.joy.y < -0.3)) }

function fx(on) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.fp-splash');
  if (!el) { el = document.createElement('div'); el.className = 'fp-splash'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = new Array(9).join('<i></i>'); st.appendChild(el) }
  el.classList.toggle('on', on);
  var w = st.closest('.h3-wrap'); if (w) w.classList.toggle('fp-in', on);
  if (on) [].forEach.call(el.children, function (b, i) { b.style.left = (8 + Math.random() * 84) + '%'; b.style.animationDelay = (i * 0.07) + 's'; b.style.width = b.style.height = (6 + Math.random() * 12) + 'px' });
}
function trigger(rec, W, R) {
  var now = performance.now(); if (now - last < 10000) return; last = now; push = 0; aim = false;
  SJ.buzz && SJ.buzz([10, 30, 20]);
  var P = R.P, cu = Math.max(P.u0 + 0.6, Math.min(P.u1 - 0.6, W.u)), cv = Math.max(P.v0 + 0.8, Math.min(P.v1 - 0.8, W.v));
  if (!REDUCE) { anim = { t0: now, from: { u: W.u, v: W.v }, to: { u: cu, v: cv } }; fx(true) }
  setTimeout(function () {
    if (window.SJEggs2 && SJEggs2.found().indexOf('cannonball') < 0) SJEggs2.find('cannonball', 'Cannonball. No diving. It\'s in the house rules.');
    else if (window.SJEggs2) SJ.toast && SJ.toast('Still no diving.');
    else SJ.toast && SJ.toast('No diving. It\'s in the house rules.');
  }, REDUCE ? 0 : 450);
  if (window.SJHouse3D) SJHouse3D.req();
}
var DUR = 1300;   /* 250 drop · 700 hold · 350 up */
function camStep(rec, now) {
  if (!anim) return false; var W = rec.walk; if (!W) { anim = null; fx(false); return false }
  var t = now - anim.t0, T = rec.T;
  var k = t < 250 ? t / 250 : t < 950 ? 1 : Math.max(0, 1 - (t - 950) / 350);
  var e = k * k * (3 - 2 * k);
  var u = anim.from.u + (anim.to.u - anim.from.u) * e, v = anim.from.v + (anim.to.v - anim.from.v) * e;
  var y = (W.y + 1.6) + (0.22 - (W.y + 1.6)) * e + Math.sin(now / 160) * 0.03 * e;
  var yw = W.yaw * Math.PI / 180, pt = (W.pitch * (1 - e)) * Math.PI / 180;
  var p = new T.Vector3(u, y, -v).applyMatrix4(rec.root.matrixWorld);
  var q = new T.Vector3(u + Math.sin(yw) * Math.cos(pt), y + Math.sin(pt), -(v + Math.cos(yw) * Math.cos(pt))).applyMatrix4(rec.root.matrixWorld);
  rec.cam.position.copy(p); rec.cam.lookAt(q);
  if (t > 950 && t - 950 < 40) fx(false);
  if (t >= DUR) { anim = null; fx(false); return false }
  return true;
}
function hook(rec, now) {
  var dt = Math.min(0.1, (now - (lastT || now)) / 1000); lastT = now;
  var W = rec.walk; if (!W || W.beach || W.over || W.lvl !== 'f1') { push = 0; aim = false; if (anim) { anim = null; fx(false) } return false }
  if (anim) return camStep(rec, now);
  if (W.mode !== 'free') { push = 0; return false }
  var R = poolRect(); if (!R) return false;
  var n = near(W, R);
  if (W.target) { var tu = W.target[0], tv = W.target[1]; aim = tu > R.u0 && tu < R.u1 && tv > R.v0 && tv < R.v1 }
  else if (aim) { aim = false; if (n.d < 0.6) { trigger(rec, W, R); return true } }
  if (forward(W) && n.d < 0.45) {
    var fu = Math.sin(W.yaw * Math.PI / 180), fv = Math.cos(W.yaw * Math.PI / 180), du = n.cu - W.u, dv = n.cv - W.v, L = Math.hypot(du, dv) || 1;
    if ((fu * du + fv * dv) / L > 0.5) { push += dt; if (push > 0.7) { trigger(rec, W, R); return true } return true }
  }
  push = 0; return false;
}
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
window.SJPool3D = { jump: function () { var rec = window.SJHouse3D && SJHouse3D._R, R = poolRect(); if (rec && rec.walk && R) { last = 0; trigger(rec, rec.walk, R) } } };
