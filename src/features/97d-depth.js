/* 97d-depth: two cheap depth cues on photos.
   1. Scroll depth on the big photos (Home hero, the open day's banner): the picture drifts against the scroll inside its
      frame (pre-scaled 10% in CSS so no edge shows) and the title lifts away faster as it slides under the top bar, so
      the photo reads as further back than the text.
   2. Photo plates are windows: the picture sits a few px behind its frame and shifts against the scroll (all devices)
      and against the pointer (mouse only). The image is pre-scaled 6% so the shift never shows an edge.
   One passive scroll listener, one rAF per frame at most, only on-screen elements are touched, transform only.
   Nothing runs with reduced motion. */
var SJ = window.SJ; if (!SJ) return;
if (SJ.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
var root = document.documentElement;
root.classList.add('d3-depth');

/* ---------- 1. scroll depth ---------- */
function bigPhoto() {
  var cur = SJ.cur && SJ.cur();
  if (cur === 'overview') return document.querySelector('#overview .hero');
  if (cur === 'days') return document.querySelector('#day' + SJ.curDay() + ' .daybanner');
  return null;
}
var lastBig = null;
function resetBig(el) {
  if (!el) return;
  el.querySelectorAll(':scope > img, :scope > .hm-slides, :scope > .hero-in, :scope > .t').forEach(function (n) { n.style.translate = ''; n.style.opacity = '' });
}
function paintBig() {
  var el = bigPhoto();
  if (el !== lastBig) { resetBig(lastBig); lastBig = el }
  if (!el) return;
  var r = el.getBoundingClientRect(), vh = innerHeight, top = parseFloat(getComputedStyle(root).getPropertyValue('--toph')) || 60;
  /* on Days the sticky day-chip bar covers more than the top bar: fade the title as it goes under that instead */
  if (el.classList.contains('daybanner')) { var db = document.querySelector('#days .daybar'); if (db) top = Math.max(top, db.getBoundingClientRect().bottom) }
  if (r.bottom < 0 || r.top > vh) return;
  var h = r.height;
  /* c: -1 when the photo's centre is at the top of the screen, +1 at the bottom. The picture drifts against the scroll
     inside its frame (pre-scaled 1.1 so no edge ever shows); p: how far it has slid up under the top bar, for the title */
  var c = Math.max(-1, Math.min(1, (r.top + h / 2 - vh / 2) / (vh / 2 + h / 2)));
  var p = Math.max(0, Math.min(1, (top - r.top) / h));
  var img = el.querySelectorAll(':scope > img, :scope > .hm-slides'), txt = el.querySelector(':scope > .hero-in, :scope > .t');
  img.forEach(function (n) { n.style.translate = '0 ' + (c * h * .045).toFixed(1) + 'px' });
  if (txt) { txt.style.translate = '0 ' + (-p * h * .12).toFixed(1) + 'px'; txt.style.opacity = Math.max(0, Math.min(1, 1 - (p - .4) * 2.6)).toFixed(3) }
}

/* ---------- 2. plates as windows ---------- */
var vis = new Set();
var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target) }); kick() }, { rootMargin: '40px' });
function watch() { document.querySelectorAll('.plate .frame:not([data-d3])').forEach(function (f) { f.setAttribute('data-d3', ''); io.observe(f) }) }
watch(); document.addEventListener('sj:ready', watch); document.addEventListener('sj:tab', function () { setTimeout(watch, 80) });
new MutationObserver(function () { clearTimeout(watch._t); watch._t = setTimeout(watch, 200) }).observe(document.getElementById('main') || document.body, { childList: true, subtree: true });

var hover = null, hx = 0, hy = 0;
function paintPlates() {
  var vh = innerHeight;
  vis.forEach(function (f) {
    var img = f.querySelector('img'); if (!img) return;
    var r = f.getBoundingClientRect(), c = (r.top + r.height / 2 - vh / 2) / vh; /* -0.5..0.5 across the screen */
    var room = r.height * .03, y = Math.max(-room, Math.min(room, -c * r.height * .07)), x = 0;
    if (f === hover) { x = -hx * r.width * .025; y += -hy * r.height * .02; y = Math.max(-room, Math.min(room, y)) }
    img.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
  });
}

var raf = 0;
function frame() { raf = 0; paintBig(); paintPlates() }
function kick() { if (!raf) raf = requestAnimationFrame(frame) }
addEventListener('scroll', kick, { passive: true });
addEventListener('resize', kick);
document.addEventListener('sj:tab', function () { resetBig(lastBig); lastBig = null; setTimeout(kick, 60) });
if (matchMedia('(pointer:fine)').matches) {
  document.addEventListener('pointermove', function (e) {
    var f = e.target.closest && e.target.closest('.plate .frame');
    if (f !== hover) { if (hover) hover.classList.remove('d3-hov'); hover = f; if (f) f.classList.add('d3-hov') }
    if (f) { var r = f.getBoundingClientRect(); hx = (e.clientX - r.left) / r.width * 2 - 1; hy = (e.clientY - r.top) / r.height * 2 - 1 }
    if (f || vis.size) kick();
  }, { passive: true });
}
kick();
