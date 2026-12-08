/* 97d-gate3d: the gate's street becomes a diorama. Four depth planes behind/in front of the existing facade row:
   far  = El Morro's headland + wall + a garita, hazy
   back = a second, hazier row of houses with the cathedral's bell tower peeking over the front row
   mid  = the existing #facadeSvg (untouched: the c2 coquí + diamond hunt live in it)
   near = an iron street lamp (left) and a bougainvillea branch (top right), out of focus
   The planes shift by different amounts with the pointer (desktop), the phone's tilt (gyro; iOS asks once via a small
   "Tilt to look around" button) and the gate's own scroll. transform only, one rAF loop that stops when settled,
   nothing at all with reduced motion. */
var SJ = window.SJ; if (!SJ) return;
var gate = document.getElementById('gate'); if (!gate) return;
var sky = gate.querySelector('.gate-sky'), mid = sky && sky.querySelector('.facades'); if (!mid) return;
var reduce = SJ.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS = 'http://www.w3.org/2000/svg';
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }

/* ---------- layers ---------- */
function layer(cls, before) {
  var d = document.createElement('div'); d.className = 'd3-l ' + cls; d.setAttribute('aria-hidden', 'true');
  sky.insertBefore(d, before); return d;
}
var far = layer('d3-far', mid), back = layer('d3-back', mid), near = layer('d3-near', null);
mid.classList.add('d3-l', 'd3-mid');

function farSVG() {
  var dk = dark(), land = dk ? '#123545' : '#E7B9A2', wall = dk ? '#164356' : '#EDC6AE', sea = dk ? '#0E3A4A' : '#BFE3E4';
  /* headland on the left half, the fort wall stepping down to the water, two garitas (sentry boxes) */
  var s = '<svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice">' +
    '<rect x="0" y="236" width="1200" height="64" fill="' + sea + '" opacity="' + (dk ? .7 : .55) + '"/>' +
    '<path d="M0 300V168c60-8 120-22 190-26 80-4 130 18 200 30 50 8 90 6 130 18 40 12 70 34 110 46H0z" fill="' + land + '"/>' +
    '<path d="M150 186h300l40 20h120l26 30H150z" fill="' + wall + '"/>';
  [[300, 186], [610, 206]].forEach(function (g) {
    var x = g[0], y = g[1];
    s += '<path d="M' + (x - 9) + ' ' + y + 'v-20h18v20z" fill="' + wall + '"/><path d="M' + (x - 12) + ' ' + (y - 20) + 'q12-16 24 0z" fill="' + wall + '"/>' +
      '<rect x="' + (x - 2.5) + '" y="' + (y - 15) + '" width="5" height="8" rx="2.5" fill="' + land + '" opacity=".8"/>';
  });
  /* a lighthouse at the end of the headland */
  s += '<rect x="404" y="142" width="14" height="44" fill="' + wall + '"/><rect x="400" y="136" width="22" height="8" fill="' + wall + '"/>' +
    (dk ? '<circle cx="411" cy="132" r="12" fill="#FFE7A8" opacity=".25"/><circle cx="411" cy="132" r="3.5" fill="#FFE7A8"/>' : '');
  return s + '</svg>';
}
function backSVG() {
  var dk = dark(), cols = ['#F6B8A6', '#F8DA92', '#9AD6D2', '#F7C3D3', '#C9BEEC', '#BEE0A8', '#AECDEA'];
  var s = '<svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice"><g opacity="' + (dk ? .78 : .85) + '">', x = -30, i = 0;
  while (x < 1230) {
    var w = 84 + ((i * 29) % 46), h = 232 + ((i * 41) % 40), y = 300 - h, c = cols[(i + 3) % cols.length];   /* tall enough to clear the front row on phones */
    /* a gap now and then: the headland and sea show through between the rows */
    if (i % 4 === 2) { x += 64 + ((i * 17) % 40); i++; continue }
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>' +
      '<rect x="' + (x - 2) + '" y="' + (y - 4) + '" width="' + (w + 4) + '" height="6" fill="#fff" opacity=".7"/>';
    var n = Math.max(2, Math.floor(w / 36)), gap = (w - n * 14) / (n + 1);
    for (var k = 0; k < n; k++) s += '<rect x="' + (x + gap + k * (14 + gap)) + '" y="' + (y + 16) + '" width="14" height="24" rx="7" fill="' + (dk ? '#FFE7A8' : '#4F6C7C') + '" opacity="' + (dk ? .85 : .5) + '"/>';
    x += w; i++;
  }
  /* the cathedral's bell tower with its dome, just right of centre */
  var tx = 690, tc = dk ? '#2B5566' : '#F3E3CF';
  /* whole tower in frame: dome + cross top out at y≈8, not cut by the top edge */
  s += '<rect x="' + tx + '" y="44" width="44" height="256" fill="' + tc + '"/><path d="M' + (tx - 4) + ' 46h52v8h-52z" fill="#fff" opacity=".8"/>' +
    '<path d="M' + tx + ' 46q22-34 44 0z" fill="' + tc + '"/><rect x="' + (tx + 20) + '" y="8" width="4" height="16" fill="' + tc + '"/><rect x="' + (tx + 16) + '" y="13" width="12" height="3" fill="' + tc + '"/>' +
    '<rect x="' + (tx + 14) + '" y="64" width="16" height="30" rx="8" fill="' + (dk ? '#FFE7A8' : '#4F6C7C') + '" opacity="' + (dk ? .9 : .55) + '"/>';
  return s + '</g></svg>';
}
function nearHTML() {
  var dk = dark(), iron = dk ? '#020F15' : '#263E4B';
  /* street lamp: post, arm, lantern. In dark mode the lantern is lit (static gradient, no blur filter) */
  var lamp = '<svg class="d3-lamp" viewBox="0 0 90 300" preserveAspectRatio="xMinYMax meet">' +
    '<defs><radialGradient id="d3glow"><stop offset="0" stop-color="#FFE3A0" stop-opacity=".9"/><stop offset=".35" stop-color="#FFC96B" stop-opacity=".35"/><stop offset="1" stop-color="#FFC96B" stop-opacity="0"/></radialGradient></defs>' +
    (dk ? '<circle cx="58" cy="74" r="56" fill="url(#d3glow)"/>' : '') +
    '<rect x="16" y="96" width="7" height="204" fill="' + iron + '"/><rect x="11" y="286" width="17" height="14" rx="3" fill="' + iron + '"/>' +
    '<path d="M20 104c4-26 24-38 38-38" stroke="' + iron + '" stroke-width="4" fill="none"/>' +
    '<path d="M46 66h24l-4 26H50z" fill="' + (dk ? '#FFE3A0' : '#F7EEDB') + '" stroke="' + iron + '" stroke-width="3"/>' +
    '<path d="M44 66l14-12 14 12z" fill="' + iron + '"/><rect x="48" y="92" width="20" height="4" fill="' + iron + '"/></svg>';
  /* bougainvillea: a curved stem with leaf clusters and magenta bracts, hanging from the top-right corner */
  var pinks = dk ? ['#B03A78', '#8E2C63', '#C94E8C'] : ['#E3638C', '#D9467A', '#F08DB0'], leaf = dk ? '#0B3A2F' : '#5E9A55';
  var b = '<svg class="d3-bougie" viewBox="0 0 220 170" preserveAspectRatio="xMaxYMin meet"><path d="M222 4C170 10 140 34 118 66 104 88 90 104 70 112" stroke="' + (dk ? '#06231C' : '#6B5A3A') + '" stroke-width="4" fill="none"/>';
  var pts = [[200, 10], [182, 22], [164, 18], [150, 40], [136, 50], [124, 64], [112, 82], [100, 92], [86, 104], [72, 112], [190, 34], [158, 60], [128, 96]];
  pts.forEach(function (p, i) {
    b += '<ellipse cx="' + (p[0] + 6) + '" cy="' + (p[1] + 8) + '" rx="9" ry="5" transform="rotate(' + (i * 47 % 180) + ' ' + (p[0] + 6) + ' ' + (p[1] + 8) + ')" fill="' + leaf + '"/>';
  });
  pts.forEach(function (p, i) {
    var c = pinks[i % 3];
    for (var k = 0; k < 3; k++) {
      var a = k * 2.1 + i, cx = p[0] + Math.cos(a) * 6, cy = p[1] + Math.sin(a) * 6;
      b += '<path d="M' + cx.toFixed(1) + ' ' + (cy - 7).toFixed(1) + 'q7 5 0 12q-7-5 0-12z" transform="rotate(' + (k * 120 + i * 13) + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')" fill="' + c + '"/>';
    }
  });
  return lamp + b + '</svg>';
}
function paint() { far.innerHTML = farSVG(); back.innerHTML = backSVG(); near.innerHTML = nearHTML() }
paint();
new MutationObserver(function () { if (document.getElementById('gate')) paint() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

if (reduce) return;

/* ---------- motion ---------- */
/* px of travel at full deflection (x, y) and per px of gate scroll; the sun/moon drift too so the sky has depth */
var sun = sky.querySelector('.gate-sun');
var L = [
  { el: far, x: 5, y: 3, s: .42 },
  { el: back, x: 10, y: 5, s: .28 },
  /* the street and the lamp stand on the ground: they slide sideways only, or a strip of sky would open under them */
  { el: mid, x: 18, y: 0, s: .12 },
  { el: near, x: 34, y: 0, s: 0 }
];
if (sun) L.unshift({ el: sun, x: 3, y: 2, s: .5, sun: true });
var tx = 0, ty = 0, cx = 0, cy = 0, scroll = 0, raf = 0, alive = true;
function frame() {
  raf = 0; if (!alive) return;
  cx += (tx - cx) * .12; cy += (ty - cy) * .12;
  var sc = Math.min(scroll, 400);
  for (var i = 0; i < L.length; i++) {
    var l = L[i], X = (-cx * l.x).toFixed(2), Y = (-cy * l.y + sc * l.s).toFixed(2);
    l.el.style.translate = X + 'px ' + Y + 'px';
  }
  if (Math.abs(tx - cx) > .002 || Math.abs(ty - cy) > .002) raf = requestAnimationFrame(frame);
}
function kick() { if (!raf && alive && !document.hidden) raf = requestAnimationFrame(frame) }
function clamp(v) { return v < -1 ? -1 : v > 1 ? 1 : v }

gate.addEventListener('scroll', function () { scroll = gate.scrollTop; kick() }, { passive: true });
if (matchMedia('(pointer:fine)').matches) {
  window.addEventListener('pointermove', function (e) {
    if (!alive) return; tx = clamp(e.clientX / innerWidth * 2 - 1); ty = clamp(e.clientY / innerHeight * 2 - 1) * .6; kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { tx = ty = 0; kick() });
}

/* gyro: Android fires without asking; iOS needs a tap on our button first. Baseline = how you're holding the phone,
   drifting slowly so a change of posture re-centres instead of leaving the street shoved to one side. */
var b0 = null, g0 = null, gotGyro = false;
function onTilt(e) {
  if (!alive || e.gamma == null || e.beta == null) return;
  gotGyro = true; if (b0 === null) { b0 = e.beta; g0 = e.gamma }
  b0 += (e.beta - b0) * .004; g0 += (e.gamma - g0) * .004;
  tx = clamp((e.gamma - g0) / 18); ty = clamp((e.beta - b0) / 22); kick();
}
var coarse = matchMedia('(pointer:coarse)').matches;
var DOE = window.DeviceOrientationEvent;
if (coarse && DOE) {
  if (typeof DOE.requestPermission === 'function') {
    if (SJ.LS && SJ.LS.get('sjD3Gyro', '') === 'no') { /* said no before: leave it */ }
    else {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'd3-gyro tap';
      btn.setAttribute('aria-label', 'Tilt to look around'); btn.title = 'Tilt to look around';
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M3 9c-1.4 2-1.4 4 0 6M21 9c1.4 2 1.4 4 0 6"/></svg>';
      sky.appendChild(btn);
      /* quiet: a round icon, gone after 8 s if nobody wants it */
      setTimeout(function () { if (btn.isConnected) { btn.classList.add('bye'); setTimeout(function () { btn.remove() }, 400) } }, 8000);
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        DOE.requestPermission().then(function (r) {
          btn.remove();
          if (r === 'granted') { window.addEventListener('deviceorientation', onTilt); if (SJ.buzz) SJ.buzz(8) }
          else if (SJ.LS) SJ.LS.set('sjD3Gyro', 'no');
        }).catch(function () { btn.remove() });
      });
    }
  } else {
    window.addEventListener('deviceorientation', onTilt);
  }
}

document.addEventListener('visibilitychange', function () { if (!document.hidden) kick() });
document.addEventListener('sj:gate-closed', function () {
  alive = false; window.removeEventListener('deviceorientation', onTilt);
});
/* the gate can come back (97v "gate-back"); a fresh gate element gets nothing, which is fine */
window.SJGate3D = { set: function (x, y) { tx = clamp(x); ty = clamp(y); kick() }, layers: L, gyro: function () { return gotGyro } };
