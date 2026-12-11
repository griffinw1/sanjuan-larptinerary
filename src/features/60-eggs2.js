/* 60-eggs2: more secrets than the coquís. 9 secrets + the 5 coquís = 14 for the Golden Ticket.
   Finds are stored per person: localStorage.sjSecrets = {person|'guest': {id: ts}}. Coquís come from the core's sjEggs.
   No typed codes or key sequences. API: window.SJEggs2 = {list, found, count, find(id), force(id), reset()}. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var reduce = !!SJ.reduce;
var fine = matchMedia('(pointer:fine)').matches;

var EGGS = [
  { id: 'plane', icon: '✈️', name: 'Low plane', clue: 'Bother the sun on the welcome screen.' },
  { id: 'kneecaps', icon: '🗂️', name: 'Your file', clue: 'Settle up with the guy who booked the house.' },
  { id: 'generator', icon: '🔌', name: 'Power cut', clue: 'Flip the lights on and off. A lot.' },
  { id: 'cannonball', icon: '🌊', name: 'Cannonball', clue: 'Jump in the pool. The house photo, three times.' },
  { id: 'cannon', icon: '💥', name: 'El Morro', clue: 'Hold the fort on Sunday.' },
  { id: 'wepa', icon: '📳', name: '¡Wepa!', clue: fine ? 'Shake it. On a laptop, shake the cursor.' : 'Shake it. Your phone, specifically.' },
  { id: 'ring', icon: '⭕', name: 'Bio bay ring', clue: 'Bio bay mode. Draw a circle.' },
  { id: 'gooners', icon: '🏝️', name: 'Headcount', clue: 'Take attendance on the island.' },
  { id: 'balloon', icon: '🎈', name: 'Water balloon fight', clue: 'Empty space is perfect for throwing things. Fast.' }
];
var COQ = ['c1', 'c2', 'c3', 'c4', 'c5'];
var TOTAL = EGGS.length + COQ.length;

/* ---------- storage ---------- */
function key() { return SJ.who() || 'guest' }
function all() { return SJ.LS.get('sjSecrets', {}) || {} }
function mine() { return all()[key()] || {} }
function coqs() { var f = SJ.LS.get('sjEggs', {}) || {}; return COQ.filter(function (c) { return f[c] }).length }
function count() { var m = mine(); return EGGS.filter(function (e) { return m[e.id] }).length + coqs() }
function byId(id) { return EGGS.filter(function (e) { return e.id === id })[0] }

var badge = document.createElement('div'); badge.className = 'sje-badge'; badge.setAttribute('aria-live', 'polite'); document.body.appendChild(badge);
function popBadge(txt) {
  badge.textContent = txt; badge.classList.remove('on'); void badge.offsetWidth; badge.classList.add('on');
  clearTimeout(badge._t); badge._t = setTimeout(function () { badge.classList.remove('on') }, 2600);
}
function find(id, line, x, y) {
  var e = byId(id); if (!e) return;
  var A = all(), k = key(), rec = A[k] || {}, isNew = !rec[id];
  if (line) SJ.toast(line, 3200);
  if (!isNew) return false;
  rec[id] = Date.now(); A[k] = rec; SJ.LS.set('sjSecrets', A);
  SJ.buzz([8, 40, 14]);
  popBadge('🔓 Secret ' + count() + ' / ' + TOTAL + ' · ' + e.name); SJ.confetti(16, x, y);
  paint(); checkGold(true);
  document.dispatchEvent(new CustomEvent('sj:secret', { detail: { id: id } }));
  return true;
}

/* ---------- sound (only if the user turned sound on with the coquí toggle) ---------- */
var actx = null;
function soundOn() { return !!SJ.LS.get('sjCoquiSound', false) }
function ctx() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx } catch (e) { return null } }
function noise(c, dur) { var b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; var s = c.createBufferSource(); s.buffer = b; return s }
function boom() {
  if (!soundOn()) return; var c = ctx(); if (!c) return; var t = c.currentTime;
  var n = noise(c, 1.2), lp = c.createBiquadFilter(), g = c.createGain();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1);
  g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
  n.connect(lp); lp.connect(g); g.connect(c.destination); n.start(t);
  var o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.5);
  og.gain.setValueAtTime(0.8, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.62);
}
/* ---------- helpers ---------- */
function taps(el, n, windowMs, cb) {
  var k = 0, last = 0;
  el.addEventListener('click', function (e) {
    var now = Date.now(); if (now - last > windowMs) k = 0; last = now; k++;
    if (k === n) { k = 0; cb(e) }
  });
}
/* delegated long-press: fires cb(el, e) after ms without moving; swallows the click that follows */
var swallow = 0, swallowEl = null;
function longPress(sel, ms, cb, opts) {
  var timer = null, sx = 0, sy = 0, el = null;
  document.addEventListener('pointerdown', function (e) {
    var t = e.target.closest(sel); if (!t || (opts && opts.test && !opts.test(t))) return;
    el = t; sx = e.clientX; sy = e.clientY; clearTimeout(timer);
    timer = setTimeout(function () { timer = null; swallow = Date.now(); swallowEl = el; cb(el, e) }, ms);
  }, true);
  function cancel() { clearTimeout(timer); timer = null }
  document.addEventListener('pointerup', cancel, true); document.addEventListener('pointercancel', cancel, true);
  document.addEventListener('pointermove', function (e) { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel() }, true);
}
document.addEventListener('click', function (e) { if (swallow && Date.now() - swallow < 500 && swallowEl && swallowEl.contains(e.target)) { e.preventDefault(); e.stopPropagation() } swallow = 0 }, true);
document.addEventListener('contextmenu', function (e) { if (e.target.closest('.daybanner,.plate')) e.preventDefault() });
function rect(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r } }

/* ===== 1. Low plane: tap the gate sky / sun 3× ===== */
var sky = $('#gate .gate-sky');
if (sky) taps(sky, 3, 1600, function () {
  var p = document.createElement('div'); p.className = 'sje-plane';
  p.innerHTML = '<svg viewBox="0 0 120 40" aria-hidden="true"><path d="M6 21c0-2.2 2-3.6 5-3.6h66l22-14h8l-12 14h14c5 0 9 1.6 9 3.6s-4 3.6-9 3.6H66l-14 11h-7l7-11H22l-6 6h-6l3-7.2C9 23.6 6 22.6 6 21z" fill="currentColor"/><path d="M80 25l9 9h5l-6-9z" fill="currentColor" opacity=".7"/></svg>';
  sky.appendChild(p);
  if (!reduce) p.animate([{ transform: 'translate(-30vw,0) scale(.9)' }, { transform: 'translate(130vw,34px) scale(1.25)' }], { duration: 2600, easing: 'cubic-bezier(.3,.1,.7,.9)' }).onfinish = function () { p.remove() };
  else setTimeout(function () { p.remove() }, 1200);
  SJ.buzz([30, 60, 30]);
  find('plane', 'That\'s how close the airport is. They land right over Ocean Park.');
});

/* ===== 2. Kneecaps: tick "Pay Noah back" ===== */
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-tick="payback"]'); if (!t) return;
  setTimeout(function () { if ((SJ.LS.get('sjTicks', {}) || {}).payback) find('kneecaps', 'Noah has updated your file.') }, 60);
});

/* ===== 3. Power cut: toggle dark mode 5× in 6 seconds ===== */
var flips = [];
new MutationObserver(function (muts) {
  var now = Date.now(); flips = flips.filter(function (t) { return now - t < 6000 }); muts.forEach(function () { flips.push(now) });
  if (flips.length < 5) return; flips = [];
  var f = document.createElement('div'); f.className = 'sje-flicker'; document.body.appendChild(f);
  var a = f.animate(reduce ? [{ opacity: 0 }, { opacity: .7 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: .92, offset: .08 }, { opacity: .15, offset: .16 }, { opacity: .96, offset: .3 }, { opacity: .4, offset: .42 }, { opacity: .98, offset: .6 }, { opacity: 0 }], { duration: reduce ? 500 : 1500 });
  a.onfinish = function () { f.remove(); find('generator', 'Power\'s out. Generator\'s on. The house has one.') };
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ===== 4. Cannonball: tap the house photo 3× ===== */
document.addEventListener('click', function (e) {
  var h = e.target.closest('#lodgingWrap .house-hero'); if (!h) return;
  var now = Date.now(); if (now - (h._t || 0) > 1500) h._n = 0; h._t = now; h._n = (h._n || 0) + 1;
  if (h._n < 3) return; h._n = 0;
  var r = h.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  for (var i = 0; i < 3; i++) {
    var ring = document.createElement('i'); ring.className = 'sje-ripple'; ring.style.left = x + 'px'; ring.style.top = y + 'px'; h.appendChild(ring);
    (function (ring, i) { ring.animate([{ transform: 'translate(-50%,-50%) scale(.1)', opacity: .95 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: reduce ? 300 : 1100, delay: i * 180, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = function () { ring.remove() } })(ring, i);
  }
  SJ.buzz([40, 30, 10]);
  find('cannonball', 'Cannonball. No diving. It\'s in the house rules.', e.clientX, e.clientY);
});

/* ===== 5. El Morro: long-press the Sunday banner or the El Morro photo ===== */
longPress('#day1 .daybanner, #s1-morro .plate', 650, function (el) {
  boom(); SJ.buzz([60, 30, 120]);
  if (!reduce) { var m = $('#main'); if (m) m.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-4px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 480 }) }
  var c = rect(el); find('cannon', 'Boom. El Morro\'s cannons last fired for real in 1898.', c.x, c.y);
});

/* ===== 6. ¡Wepa!: shake the phone (devicemotion) or shake the cursor on a laptop ===== */
var lastWepa = 0;
function wepa() {
  if (Date.now() - lastWepa < 10000) return; lastWepa = Date.now(); /* one per 10 s, even if you keep shaking */
  var w = document.createElement('div'); w.className = 'sje-wepa'; w.textContent = '¡WEPA!'; document.body.appendChild(w);
  w.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4) rotate(-8deg)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1) rotate(3deg)', offset: .3 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(0)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.3)' }], { duration: 1600 }).onfinish = function () { w.remove() };
  SJ.confetti(50, innerWidth * .3, innerHeight * .4); SJ.confetti(50, innerWidth * .7, innerHeight * .4);
  find('wepa', '¡Wepa! (That\'s the right reaction to most things there.)');
}
var shakes = [], motionOn = false;
function onMotion(e) {
  var a = e.acceleration && e.acceleration.x != null ? e.acceleration : null; if (!a) return;
  var m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z), now = Date.now();
  if (m > 18) { shakes = shakes.filter(function (t) { return now - t < 1200 }); if (!shakes.length || now - shakes[shakes.length - 1] > 120) shakes.push(now); if (shakes.length >= 4) { shakes = []; if (!document.body.classList.contains('gated')) wepa() } }
}
function armMotion() { if (motionOn) return; motionOn = true; addEventListener('devicemotion', onMotion) }
var needPerm = !fine && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
if (!needPerm && 'ondevicemotion' in window && !fine) armMotion();
if (fine) {
  var rev = [], lx = null, ldir = 0, ext = 0;
  addEventListener('mousemove', function (e) {
    if (lx == null) { lx = e.clientX; return }
    var dx = e.clientX - lx; lx = e.clientX; if (Math.abs(dx) < 2) return;
    var d = dx > 0 ? 1 : -1; ext += Math.abs(dx);
    if (d !== ldir) { var now = Date.now(); if (ldir && ext > 30) { rev = rev.filter(function (t) { return now - t < 900 }); rev.push(now); if (rev.length >= 7) { rev = []; if (!document.body.classList.contains('gated')) wepa() } } ldir = d; ext = 0 }
  }, { passive: true });
}

/* ===== 7. Bio bay ring: in dark mode, draw a circle (finger or mouse) ===== */
/* Screen (client) coords, so the circle survives the page scrolling under the finger. On touch, hold ~200 ms before
   moving to enter "draw mode": that gesture alone blocks scrolling (non-passive touchmove + preventDefault). A quick
   swipe still scrolls normally (and a circle drawn while scrolling still counts, because the coords are screen-based). */
var path = null, drawLock = false, holdT = null, swallowDraw = 0;
function okStart(t) { return !t.closest('input,textarea,select,.leaflet-container,#map,.mapstage,.h3-stage,.mapwrap,#sjpr,canvas,#lb,.sheet,#sjSearch,#sjTour,.dchips,.hwalk,.ostrip,.topbar,.bottombar,.sjs-panel') }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function pt(x, y) { path.push([x, y]) }
function endPath() {
  var P = path; path = null; clearTimeout(holdT); drawLock = false; document.body.classList.remove('sje-drawing');
  if (!P || P.length < 2 || !dark()) return;
  var len = 0, cx = 0, cy = 0; P.forEach(function (p, i) { cx += p[0]; cy += p[1]; if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) }); cx /= P.length; cy /= P.length;
  if (len > 40) swallowDraw = Date.now(); /* a drawn stroke that ends on a button shouldn't also click it */
  if (P.length < 12) return;
  var rs = P.map(function (p) { return Math.hypot(p[0] - cx, p[1] - cy) }), r = rs.reduce(function (a, b) { return a + b }, 0) / rs.length;
  if (r < 28 || len < 160) return;
  var close = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < Math.max(50, r * 0.7);
  var sweep = 0; for (var i = 1; i < P.length; i++) { var a1 = Math.atan2(P[i - 1][1] - cy, P[i - 1][0] - cx), a2 = Math.atan2(P[i][1] - cy, P[i][0] - cx), d = a2 - a1; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; sweep += d }
  var round = rs.every(function (x) { return x > r * 0.45 && x < r * 1.7 });
  if (!close || Math.abs(sweep) < Math.PI * 1.65 || !round) return;
  var ring = document.createElement('div'); ring.className = 'sje-ring';
  ring.style.cssText = 'left:' + cx + 'px;top:' + cy + 'px;width:' + (r * 2) + 'px;height:' + (r * 2) + 'px';
  document.body.appendChild(ring);
  ring.animate(reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], { duration: 2200, easing: 'ease-out' }).onfinish = function () { ring.remove() };
  find('ring', 'A glowing ring. The bay does this, but dimmer. Expect sparkles, not a rave.', cx, cy);
}
document.addEventListener('click', function (e) { if (swallowDraw && Date.now() - swallowDraw < 450) { e.preventDefault(); e.stopPropagation() } swallowDraw = 0 }, true);
/* mouse */
document.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button || !dark() || !okStart(e.target)) return; path = []; pt(e.clientX, e.clientY) }, true);
document.addEventListener('pointermove', function (e) { if (path && e.pointerType === 'mouse' && e.buttons) pt(e.clientX, e.clientY) }, { passive: true });
document.addEventListener('pointerup', function (e) { if (path && e.pointerType === 'mouse') endPath() }, true);
document.addEventListener('dragstart', function (e) { if (path) e.preventDefault() }, true); /* images would start a native drag */
/* touch */
document.addEventListener('touchstart', function (e) {
  clearTimeout(holdT); drawLock = false;
  if (e.touches.length !== 1 || !dark() || !okStart(e.target) || document.body.classList.contains('gated')) { path = null; return }
  path = []; pt(e.touches[0].clientX, e.touches[0].clientY);
  holdT = setTimeout(function () { if (path && path.length === 1) { drawLock = true; document.body.classList.add('sje-drawing'); SJ.buzz(5) } }, 200);
}, { passive: true });
document.addEventListener('touchmove', function (e) {
  if (!path || e.touches.length !== 1) return;
  if (!drawLock) clearTimeout(holdT);
  if (drawLock && e.cancelable) e.preventDefault();
  pt(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });
document.addEventListener('touchend', function () { if (path) endPath() }, { passive: true });
document.addEventListener('touchcancel', function () { path = null; clearTimeout(holdT); drawLock = false; document.body.classList.remove('sje-drawing') }, { passive: true });

/* ===== 8. Headcount: tap "12 gooners on an island." 12 times ===== */
var hl = $('#overview .hero-in p');
if (hl) {
  var orig = hl.textContent, k = 0, last = 0, isl = null, restoreT = null;
  hl.classList.add('sje-gooners');
  hl.addEventListener('click', function (e) {
    var now = Date.now(); if (now - last > 2500) { k = 0; if (isl) { isl.remove(); isl = null } } last = now; k++;
    clearTimeout(restoreT);
    if (k === 1) {
      isl = document.createElement('div'); isl.className = 'sje-island'; isl.setAttribute('aria-hidden', 'true');
      isl.innerHTML = '<svg viewBox="0 0 200 70"><path d="M8 38c6-10 22-14 40-15 20-2 34-6 56-6 24 0 46 2 66 6 14 3 24 6 26 12 1 7-8 10-22 13-20 4-42 7-68 8-30 1-58 0-78-4-14-3-24-7-20-14z" class="land"/><g class="dots"></g></svg>';
      hl.parentNode.appendChild(isl); /* absolutely positioned (CSS): nothing in the hero moves */
    }
    var g = isl && $('.dots', isl);
    if (g) { var x = 30 + ((k * 37) % 140) + Math.random() * 8, y = 26 + ((k * 13) % 22); g.insertAdjacentHTML('beforeend', '<circle cx="' + x.toFixed(1) + '" cy="' + y + '" r="4"/>') }
    SJ.buzz(5);
    if (k < 12) { hl.textContent = 'Headcount: ' + k + ' of 12.'; restoreT = setTimeout(function () { hl.textContent = orig; if (isl) { isl.remove(); isl = null } k = 0 }, 2600); return }
    k = 0; hl.textContent = '12 of 12. Nobody missed the flight. Yet.';
    find('gooners', 'Headcount confirmed. 12 gooners on an island.', e.clientX, e.clientY);
    restoreT = setTimeout(function () { hl.textContent = orig; if (isl) { isl.classList.add('out'); var d = isl; isl = null; setTimeout(function () { d.remove() }, 500) } }, 4200);
  });
}

/* ===== 9. Water balloon fight: rapid taps on empty page background (after the Aspen snowball fight) ===== */
var BCOL = ['#E8705A', '#F2B544', '#1B9AA0', '#E3638C'];
function busy() {
  var b = document.body;
  return b.classList.contains('gated') || document.hidden ||
    !!document.querySelector('#sjTour.on, #sjSearch.on, #lb.on, .sheet.on, .sje-splash.big');
}
function interactive(t) {
  /* only real controls are off-limits; cards, photos, the hero and text all count as "empty space" (like Aspen's snow) */
  return !!(t && t.closest && t.closest('a,button,input,select,textarea,label,summary,[role="button"],[contenteditable],[data-lb],[data-go],[data-tick],[data-pk],[data-room],[data-space],' +
    '.coqui,.svgcoqui,.leaflet-container,#map,.mapstage,.maprail,.topbar,.bottombar,.dchips,.sheet,#lb,.sje-gooners,.ostrip,.hwalk,video,iframe,.h3-stage,.mapwrap,#sjpr,canvas'));
}
function splashSVG(size, col) {
  var n = 12, p = 'M50 8';
  for (var i = 1; i <= n; i++) { var a = i / n * Math.PI * 2 - Math.PI / 2, r = 26 + (i % 2 ? 16 : 5) * (0.6 + Math.random() * 0.7); p += ' Q' + (50 + Math.cos(a - 0.26) * 40).toFixed(1) + ' ' + (50 + Math.sin(a - 0.26) * 40).toFixed(1) + ' ' + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r).toFixed(1) }
  var drops = '';
  for (var k = 0; k < 9; k++) { var b = Math.random() * Math.PI * 2, d = 40 + Math.random() * 9; drops += '<circle cx="' + (50 + Math.cos(b) * d).toFixed(1) + '" cy="' + (50 + Math.sin(b) * d).toFixed(1) + '" r="' + (1.2 + Math.random() * 2.2).toFixed(1) + '"/>' }
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true" style="--c:' + col + '">' +
    '<circle class="rip" cx="50" cy="50" r="30"/><path class="blob" d="' + p + 'Z"/>' +
    '<ellipse class="shine" cx="42" cy="40" rx="9" ry="5" transform="rotate(-25 42 40)"/><g class="drops">' + drops + '</g></svg>';
}
function splash(x, y, big, col) {
  var size = big ? Math.min(innerWidth, 520) : 64 + Math.random() * 34;
  var s = document.createElement('div'); s.className = 'sje-splash' + (big ? ' big' : ''); s.style.left = x + 'px'; s.style.top = y + 'px';
  s.innerHTML = splashSVG(size, col); document.body.appendChild(s);
  var rip = s.querySelector('.rip');
  if (!reduce) {
    s.animate([{ transform: 'translate(-50%,-50%) scale(.25)' }, { transform: 'translate(-50%,-50%) scale(1.1)', offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 280, easing: 'ease-out', fill: 'forwards' });
    rip.animate([{ transform: 'scale(.6)', opacity: .9 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
    /* a few droplets fall off */
    for (var i = 0; i < (big ? 10 : 4); i++) {
      var d = document.createElement('i'); d.className = 'sje-drop'; d.style.cssText = 'left:' + (x + (Math.random() - .5) * size * .7) + 'px;top:' + (y + (Math.random() - .3) * size * .3) + 'px;--c:' + col;
      document.body.appendChild(d);
      (function (d) { d.animate([{ transform: 'translateY(0) scale(1)', opacity: .95 }, { transform: 'translateY(' + (60 + Math.random() * (big ? 260 : 90)) + 'px) scale(.6,1.3)', opacity: 0 }], { duration: 700 + Math.random() * 600, delay: 120 + Math.random() * 200, easing: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' }).onfinish = function () { d.remove() } })(d);
    }
  } else { s.style.transform = 'translate(-50%,-50%)'; rip.style.opacity = '0' }
  setTimeout(function () {
    var a = s.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 0, transform: reduce ? 'translate(-50%,-50%)' : 'translate(-50%,-42%) scale(.92,.7)' }], { duration: 800, fill: 'forwards' });
    a.onfinish = function () { s.remove() };
  }, big ? 1500 : 1000);
}
function throwBalloon(x, y, big) {
  var col = BCOL[Math.floor(Math.random() * BCOL.length)];
  if (reduce) return splash(x, y, big, col);
  var b = document.createElement('i'); b.className = 'sje-balloon' + (big ? ' big' : ''); b.style.setProperty('--c', col); document.body.appendChild(b);
  var r = big ? 44 : 13, sx = innerWidth / 2 + (Math.random() - .5) * 220, sy = innerHeight + 40;
  var a = b.animate([
    { left: sx - r + 'px', top: sy + 'px', transform: 'rotate(-20deg) scale(1.25,1.1)' },
    { left: (sx + x) / 2 - r + 'px', top: Math.min(sy, y) - 130 + 'px', transform: 'rotate(10deg) scale(.92,1.08)', offset: .5 },
    { left: x - r + 'px', top: y - r + 'px', transform: 'rotate(30deg) scale(1.08,.9)' }
  ], { duration: 420, easing: 'cubic-bezier(.3,.6,.5,1)' });
  a.onfinish = function () { b.remove(); splash(x, y, big, col) };
}
var wb = { n: 0, t: 0 }, down = null;
function houseTarget(t) { return !!(t && t.closest && t.closest('.hroom,.house-hero,.hslide,.hplan')) }
document.addEventListener('pointerdown', function (e) {
  down = null;
  if (e.button || busy() || interactive(e.target) || houseTarget(e.target)) return;
  down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
}, true);
document.addEventListener('pointermove', function (e) { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down.moved = true }, { passive: true });
document.addEventListener('pointercancel', function () { down = null }, true); /* the browser took it as a scroll */
document.addEventListener('pointerup', function (e) {
  var d = down; down = null;
  if (!d || d.moved || Date.now() - d.t > 450 || busy()) return; /* part of a scroll/swipe/hold, not a tap */
  var now = Date.now(); wb.n = now - wb.t < 650 ? wb.n + 1 : 1; wb.t = now;
  if (wb.n >= 4 && wb.n < 10) { throwBalloon(e.clientX, e.clientY, false); SJ.buzz(6) }
  else if (wb.n >= 10) {
    wb.n = 0; throwBalloon(e.clientX, e.clientY, true); /* like Aspen: the big one lands where you tapped */
    setTimeout(function () { SJ.buzz([30, 40, 30, 40, 80]); find('balloon', 'Water balloon fight. Nobody\'s dry.') }, reduce ? 0 : 430);
  }
}, true);

/* ---------- the Secrets card on Overview + the Golden Ticket ---------- */
var card = document.createElement('div'); card.className = 'card sje-card'; card.id = 'secretsCard';
var anchor = $('.eggs-card'); if (anchor) anchor.parentNode.insertBefore(card, anchor.nextSibling);
function paint() {
  var m = mine(), n = count(), cq = coqs();
  var rows = EGGS.map(function (e) {
    var got = !!m[e.id];
    return '<li class="' + (got ? 'got' : '') + '"><span class="sje-i" aria-hidden="true">' + (got ? e.icon : '?') + '</span><span><b>' + (got ? esc(e.name) : '???') + '</b><small>' + esc(e.clue) + '</small></span>' + (got ? '<span class="sje-tick" aria-label="found">✓</span>' : '') + '</li>';
  }).join('');
  rows += '<li class="' + (cq === 5 ? 'got' : '') + '"><span class="sje-i" aria-hidden="true">🐸</span><span><b>Coquís · ' + cq + ' of 5</b><small>The five frogs. See above.</small></span>' + (cq === 5 ? '<span class="sje-tick">✓</span>' : '') + '</li>';
  var gold = n >= TOTAL;
  var who = SJ.who() ? SJ.PBY[SJ.who()] : null;
  var openList = card.querySelector('details') ? card.querySelector('details').open : false;
  card.innerHTML = '<div class="sje-head"><div><div class="eyebrow">Everything hidden · the 5 coquís + ' + EGGS.length + ' secrets</div><h3>' + n + ' / ' + TOTAL + ' found</h3></div><div class="sje-meter" aria-hidden="true"><i style="width:' + (n / TOTAL * 100) + '%"></i></div></div>' +
    '<p class="soft sje-lead">' + (who ? 'Tracked per person. These are ' + esc(who.name) + '\'s.' : 'Pick who you are to keep your own tally.') + ' No codes to type. Everything is a tap, a hold, a shake or a drawing. All ' + TOTAL + ' gets you the Golden Ticket.</p>' +
    (needPerm && !motionOn ? '<button class="btn ghost sm tap sje-perm" type="button">📳 Allow shake (for one secret)</button>' : '') +
    (gold ? ticketHTML(who) : '') +
    '<details class="sje-list"' + (openList ? ' open' : '') + '><summary><span class="sje-chev" aria-hidden="true">▸</span><span class="sje-show">Show clues</span><span class="sje-hide">Hide clues</span></summary><ul>' + rows + '</ul></details>';
  var pb = $('.sje-perm', card);
  if (pb) pb.addEventListener('click', function () { DeviceMotionEvent.requestPermission().then(function (s) { if (s === 'granted') { armMotion(); SJ.toast('Shake permission on. Now shake.'); paint() } else SJ.toast('No shaking, then.') }).catch(function () { SJ.toast('Your phone said no.') }) });
  var gb = $('.sje-goldbtn', card);
  if (gb) gb.addEventListener('click', function () { var on = !document.documentElement.classList.contains('sj-gold'); setGold(on); SJ.buzz(10); paint() });
}
function ticketHTML(who) {
  var on = document.documentElement.classList.contains('sj-gold');
  return '<div class="sje-ticket tilt"><div class="sje-tk-in"><div class="sje-tk-top"><span>ADMIT ONE</span><span>No. ' + (who ? String(T.people.indexOf(who) + 1).padStart(3, '0') : '000') + '</span></div>' +
    '<div class="sje-tk-title">Golden Ticket</div><div class="sje-tk-name">' + esc(who ? who.name : 'A guest') + ' found all ' + TOTAL + '.</div>' +
    '<div class="sje-tk-fine">Redeemable for nothing. Bragging rights in the group chat only.</div></div></div>' +
    '<button class="btn sm tap sje-goldbtn" type="button" aria-pressed="' + on + '">' + (on ? 'Gold mode: on' : 'Turn on gold mode') + '</button>';
}
function setGold(on) { document.documentElement.classList.toggle('sj-gold', on); var A = SJ.LS.get('sjGold', {}) || {}; A[key()] = on; SJ.LS.set('sjGold', A) }
var goldShown = {};
function checkGold(fresh) {
  if (count() < TOTAL) { document.documentElement.classList.remove('sj-gold'); return }
  var A = SJ.LS.get('sjGold', {}) || {}; if (A[key()]) document.documentElement.classList.add('sj-gold');
  if (fresh && !goldShown[key()]) {
    goldShown[key()] = 1;
    setTimeout(function () {
      SJ.toast('🎟️ Golden Ticket. All ' + TOTAL + ' secrets. Check Home.', 4200);
      if (!reduce) { SJ.confetti(90, innerWidth * .2, innerHeight * .35); setTimeout(function () { SJ.confetti(90, innerWidth * .8, innerHeight * .35) }, 250); setTimeout(function () { SJ.confetti(120) }, 550) }
      SJ.buzz([20, 50, 20, 50, 80]);
    }, 900);
  }
}
/* coquís are found by the core: re-check after any coquí tap */
document.addEventListener('click', function (e) { if (e.target.closest('.coqui,.svgcoqui')) setTimeout(function () { paint(); checkGold(true) }, 80) }, true);
['sj:who', 'sj:eggsync'].forEach(function (ev) { document.addEventListener(ev, function () { checkGold(false); paint() }) });
checkGold(false); paint();

window.SJEggs2 = {
  list: function () { return EGGS.map(function (e) { return e.id }) },
  found: function () { return Object.keys(mine()) },
  total: TOTAL, count: count, coqs: coqs, meta: function () { return EGGS.slice() }, gold: function () { return count() >= TOTAL },
  find: function (id, line) { return find(id, line) },
  force: function (id) { if (id === 'wepa') return wepa(); if (id === 'balloon') { throwBalloon(innerWidth / 2, innerHeight / 2, true); return find('balloon', 'Water balloon fight. Nobody\'s dry.') } return find(id, byId(id) ? byId(id).name : '') },
  reset: function () { var A = all(); delete A[key()]; SJ.LS.set('sjSecrets', A); setGold(false); goldShown = {}; paint() }
};
