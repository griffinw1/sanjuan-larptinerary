/* 97f-bridge: the trip map and the house 3D point at each other. On the map, the house card gets "Walk inside in 3D →" and
   the Parque Barbosa card gets "Walk to the beach in 3D →" (Lodging tab, load the 3D if needed, start the walk). In the 3D
   beach walk's Map overview, "Open the real map" leaves the walk and flies the Map tab to the beach card. */
var SJ = window.SJ; if (!SJ) return;
var LINK = { house: ['h', 'Walk inside in 3D →'], barbosa: ['b', 'Walk to the beach in 3D →'] };

function paint() {
  var c = document.getElementById('mapCard'), st = window.SJMap3D && SJMap3D._state; if (!c || c.hidden || !st) return;
  var L = LINK[st.open], have = c.querySelector('.fbr-go');
  if (!L) { if (have) have.remove(); return }
  if (have && have.dataset.fbr === L[0]) return; if (have) have.remove();
  var body = c.querySelector('.mc-body'); if (!body) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'fbr-go tap'; b.dataset.fbr = L[0]; b.textContent = L[1];
  body.appendChild(b);
}
function cover(on) {   /* Play → the game straight away, not a scroll down the Lodging page */
  var c = document.getElementById('gxLoad');
  if (!on) { if (c) { c.classList.add('off'); setTimeout(function () { c.remove() }, 350) } return }
  if (c) return; c = document.createElement('div'); c.id = 'gxLoad'; c.innerHTML = '<b>Loading the house</b><i></i>'; document.body.appendChild(c);
}
function walkIn(kind) {
  if (SJ.cur && SJ.cur() !== 'lodging') window.SJBridge.from = SJ.cur(); cover(true);
  /* take the mouse now, while the click still counts: the house can need longer to load than the browser allows. The game's canvas takes it over once it's up */
  if (kind !== 'b' && matchMedia('(hover:hover) and (pointer:fine)').matches) { try { var pl = document.documentElement.requestPointerLock(); if (pl && pl.catch) pl.catch(function () { }) } catch (e) { } }
  SJ.go && SJ.go('lodging');
  var t0 = Date.now();
  (function wait() {
    var w = document.getElementById('sjHouse3d');
    if (w && window.SJHouse3D) {
      if (!SJHouse3D._R) SJHouse3D.start();
      if (SJHouse3D._R) {
        var tb = document.querySelector('.topbar'), th = tb ? tb.getBoundingClientRect().bottom : 0;   /* below the sticky top bar, not under it */
        window.scrollTo({ top: Math.max(0, w.getBoundingClientRect().top + window.scrollY - Math.max(0, th) - 6), behavior: 'instant' });
        if (kind === 'b') SJHouse3D.beach(0).then(function () { cover(false) }, function () { cover(false) });
        else { SJHouse3D.walk(kind === 'front' ? 0 : 11); setTimeout(function () { cover(false) }, 250) }   /* out back: the pong table, the pool, everybody */
        return;
      }
    }
    if (Date.now() - t0 < 20000) setTimeout(wait, 200); else cover(false), document.exitPointerLock && document.exitPointerLock(), SJ.toast && SJ.toast('The 3D house didn\'t load. Try it from the Lodging tab.');
  })();
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('.fbr-go'); if (b) { e.stopPropagation(); SJ.buzz && SJ.buzz(6); walkIn(b.dataset.fbr); return }
  var m = e.target.closest('.fbr-map'); if (!m) return;
  e.stopPropagation(); SJ.buzz && SJ.buzz(6);
  if (window.SJHouse3D) SJHouse3D.walkExit();
  SJ.go && SJ.go('map-tab');
  if (window.SJMap3D) { var p = SJMap3D.open(); var f = function () { SJMap3D.fly('barbosa') }; if (p && p.then) p.then(f); else f() }
}, true);

var c0 = document.getElementById('mapCard');
if (c0 && window.MutationObserver) new MutationObserver(paint).observe(c0, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

/* Leaflet fallback (no WebGL / MapLibre failed): same buttons in the popup, matched by place name */
function paintPop() {
  var NAMES = {}; ((window.SJ.T || {}).places || []).forEach(function (p) { if (LINK[p.id]) NAMES[p.name] = LINK[p.id] });
  var pc = document.querySelector('#map-tab .leaflet-popup-content'); if (!pc || pc.querySelector('.fbr-go')) return;
  var txt = pc.textContent || '', L = null; for (var n in NAMES) if (txt.indexOf(n) === 0 || (pc.querySelector('b,h3,h4,strong') || {}).textContent === n) L = NAMES[n];
  if (!L) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'fbr-go tap'; b.dataset.fbr = L[0]; b.textContent = L[1]; pc.appendChild(b);
}
var mw = document.getElementById('map-tab'), pq = 0;
if (mw && window.MutationObserver) new MutationObserver(function () { if (pq) return; pq = 1; setTimeout(function () { pq = 0; paintPop() }, 30) }).observe(mw, { childList: true, subtree: true });

/* the reverse link lives in the beach overview only */
function hook(rec) {
  var w = document.getElementById('sjHouse3d'); if (!w) return false;
  var on = !!(rec.walk && rec.walk.beach && rec.walk.over), a = w.querySelector('.fbr-map');
  if (on && !a) { var st = w.querySelector('.h3-stage'); if (st) { a = document.createElement('button'); a.type = 'button'; a.className = 'fbr-map tap'; a.textContent = 'Open the real map'; st.appendChild(a) } }
  if (a) a.hidden = !on;
  return false;
}
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
window.SJBridge = { paint: paint, paintPop: paintPop, walkIn: walkIn };
