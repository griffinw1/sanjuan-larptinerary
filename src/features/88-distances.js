/* 88-distances: "🚗 6 min · 🚶 24 min from the house" on Food cards, day stops and map popups.
   Data: SJ.T.distances (data/distances.json, built by _dev/distances.py: real OSRM car + foot routes from the house).
   Routed from the house itself (2157 Calle Loíza). */
var SJ = window.SJ; if (!SJ || !SJ.T.distances) return;
var X = SJ.T.distances, esc = SJ.esc;
var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') };
var base = function (s) { return norm(String(s || '').split('(')[0].replace(/^(dinner|lunch|breakfast|brunch|drinks|coffee|dessert|big dinner|early dinner)\s*:\s*/i, '')) };
var KEYS = Object.keys(X).map(function (k) { return { k: k, b: base(k) } }).filter(function (o) { return o.b.length > 3 });
function find(name) {
  var b = base(name); if (!b) return null;
  for (var i = 0; i < KEYS.length; i++) if (KEYS[i].b === b) return X[KEYS[i].k];
  for (var j = 0; j < KEYS.length; j++) { var kb = KEYS[j].b; if (kb.length > 5 && (b.indexOf(kb) >= 0 || kb.indexOf(b) >= 0)) return X[KEYS[j].k] }
  return null;
}
SJ.distFor = find; /* 86m-map3d uses this when the live route server fails */
/* neighbourhood for every place: the restaurant's listed area if we have one, else worked out from its coordinates */
var DET = SJ.T.restaurant_details || {}, FOOD = [];
['nights', 'casual', 'nightlife'].forEach(function (g) { ((SJ.T.food || {})[g] || []).forEach(function (it) { FOOD.push(it) }) });
/* most specific first: 'Miramar / Santurce' should say Miramar */
var CLEAN = { 'calle loiza': 'Calle Loíza', 'old san juan': 'Old San Juan', 'miramar': 'Miramar', 'la placita': 'Santurce (La Placita)', 'isla verde': 'Isla Verde', 'luquillo': 'Luquillo', 'fajardo': 'Fajardo', 'el yunque': 'El Yunque', 'bayola': 'Condado', 'condado': 'Condado', 'ocean park': 'Ocean Park', 'parque': 'Santurce', 'minillas': 'Santurce', 'pueblo': 'Santurce', 'santurce': 'Santurce' };
function cleanArea(a) { a = String(a || '').toLowerCase(); for (var k in CLEAN) { if (a.indexOf(k) >= 0) return CLEAN[k] } return '' }
function areaFromCoords(lat, lng) {
  if (lng > -65.70) return 'Fajardo';
  if (lng > -65.86) return lat < 18.345 ? 'El Yunque' : 'Luquillo';
  if (lng > -66.0 && lat > 18.447) return 'Piñones';
  if (lng > -66.02) return lat < 18.445 ? 'Isla Verde / airport' : 'Isla Verde';
  if (lng < -66.098 && lat > 18.455) return 'Old San Juan';
  if (lat < 18.40) return 'San Juan (south)';
  if (lng > -66.062) return 'Ocean Park';
  if (lat > 18.452 && lng > -66.085) return 'Condado';
  if (lng < -66.075) return 'Miramar';
  return 'Santurce';
}
function areaOf(name, d) {
  var b = base(name), det = null;
  for (var k in DET) { var kb = base(k); if (kb === b || (kb.length > 5 && (b.indexOf(kb) >= 0 || kb.indexOf(b) >= 0))) { det = DET[k]; break } }
  var a = det && cleanArea(det.area); if (a) return a;
  for (var i = 0; i < FOOD.length; i++) { var fb = base(FOOD[i].name); if (fb === b || (fb.length > 5 && (b.indexOf(fb) >= 0 || fb.indexOf(b) >= 0))) { a = cleanArea(FOOD[i].area); if (a) return a } }
  return d && d.lat ? areaFromCoords(d.lat, d.lng) : '';
}
function fmt(m) { return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) : '') : m + ' min' }
function line(d, name) {
  var area = areaOf(name || '', d);
  var walk =d.walk_min <= 40 ? fmt(d.walk_min) + ' walk' : (d.walk_min <= 75 ? fmt(d.walk_min) + ' walk (long)' : 'not walkable');
  return '<div class="dx" title="From the house. Real walking and driving routes.">' + (area ? '<span class="dx-a plaque">' + esc(area) + '</span>' : '') + '<span class="dx-c">' + fmt(d.car_min) + ' drive · ' + d.car_km + ' km</span><span class="dx-w' + (d.walk_min <= 20 ? ' near' : '') + '">' + walk + '</span><span class="dx-f">from the house</span></div>';
}
function decorate() {
  document.querySelectorAll('#food .fitem').forEach(function (c) {
    if (c.querySelector('.dx')) return; var h = c.querySelector('h4'); var d = h && find(h.textContent); if (!d) return;
    var sub = c.querySelector('.sub'); (sub || h).insertAdjacentHTML('afterend', line(d, h.textContent));
  });
  document.querySelectorAll('#days li.stop[id] .bd').forEach(function (bd) {
    if (bd.querySelector('.dx')) return; var h = bd.querySelector('h4'); if (!h) return;
    var d = find(h.textContent); if (!d || d.car_min < 1) return;
    h.insertAdjacentHTML('afterend', line(d, h.textContent));
  });
}
function mapPopups() {
  if (!SJ.map || !SJ.markers) return;
  (SJ.T.places || []).forEach(function (p) {
    if (p.cat === 'home') return; var m = SJ.markers[p.id]; if (!m) return; var d = X[p.name] || find(p.name); if (!d) return;
    var pop = m.getPopup(); if (!pop) return; var html = pop.getContent();
    if (typeof html !== 'string' || html.indexOf('class="dx"') >= 0) return;
    pop.setContent(html.replace(/(<b>[^<]*<\/b>)/, '$1' + line(d, p.name)));
  });
}
decorate();
document.addEventListener('sj:tab', function () { setTimeout(decorate, 60) });
document.addEventListener('sj:map', function () { setTimeout(mapPopups, 50) });
if (SJ.map) setTimeout(mapPopups, 50);
new MutationObserver(function () { clearTimeout(decorate._t); decorate._t = setTimeout(decorate, 160) }).observe(document.getElementById('main'), { childList: true, subtree: true });
