/* 87-mappics: a photo at the top of every map popup.
   Restaurants/bars: their real photos (food items / stop rphotos from data/restaurant_photos.json).
   Places/activities: the matching scene photo from SJ.MEDIA. The house: the listing photo.
   Needs the core to expose SJ.map + SJ.markers (it does, and fires 'sj:map' once the map exists). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc;
var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') };
var base = function (s) { return norm(String(s || '').split('(')[0].replace(/^(dinner|lunch|breakfast|brunch|drinks|coffee|big dinner|early dinner)\s*:\s*/i, '')) };
/* name → first photo, from every food item and every stop that has restaurant photos */
var BYNAME = {};
['nights', 'casual', 'nightlife'].forEach(function (g) { ((T.food || {})[g] || []).forEach(function (it) { if (it.photos && it.photos[0]) BYNAME[base(it.name)] = it.photos[0] }) });
(T.days || []).forEach(function (d) { d.stops.forEach(function (s) { if (s.rphotos && s.rphotos[0]) BYNAME[base(s.title)] = BYNAME[base(s.title)] || s.rphotos[0] }) });
/* bio bay + horses were cut plans, so their rules are gone (the "Fajardo" marina got the bio bay photo) */
var SCENE = [[/house|ocean pacific|our place/i, 'house'], [/yunque|yokah|la coca|angelito/i, 'yunque'], [/morro|old san juan|viejo|san crist/i, 'elmorro'],
  [/luquillo/i, 'luquillo'], [/icacos|catamaran|marina|villa marina|boat/i, 'boat'],
  [/carabal|atv|campo rico/i, 'atv_2'], [/jet ?ski|isla verde/i, 'jetski_2'], [/placita/i, 'placita'],
  [/condado|ashford/i, 'condado'], [/ocean park|beach/i, 'oceanpark'], [/airport|sju|munoz|muñoz/i, 'landing']];
function photoFor(p) {
  var b = base(p.name);
  if (BYNAME[b]) return { src: BYNAME[b].file, cap: BYNAME[b].credit || '' };
  for (var k in BYNAME) { if (k.length > 4 && (b.indexOf(k) >= 0 || k.indexOf(b) >= 0)) return { src: BYNAME[k].file, cap: BYNAME[k].credit || '' } }
  if (p.cat === 'home') {
    var L = T.house_layout, hp = T.house && T.house.photo;
    var first = L && L.spaces && L.spaces.filter(function (s) { return s.photos && s.photos[0] })[0];
    var src = (first && first.photos[0]) || hp; if (src) return { src: src, cap: 'The Airbnb listing' };
  }
  /* the place's NAME wins over its note (Mi Casita's note mentions jet skis, the ATV ranch's mentions El Yunque). Restaurants never borrow a
     scene photo from their note: no photo beats the wrong one. */
  function scene(txt) { for (var i = 0; i < SCENE.length; i++) { if (SCENE[i][0].test(txt)) { var m = SJ.MEDIA[SCENE[i][1]]; if (m) return { src: m.file, cap: (m.author ? 'Photo: ' + m.author : '') } } } return null }
  return scene(p.name) || (p.cat === 'food' ? null : scene(p.note || ''));
}
function wire() {
  if (!SJ.map || !SJ.markers || wire.done) return; wire.done = true;
  (T.places || []).forEach(function (p) {
    var m = SJ.markers[p.id]; if (!m) return; var ph = photoFor(p); if (!ph) return;
    var pop = m.getPopup(); if (!pop) return;
    var html = pop.getContent(); if (typeof html !== 'string' || html.indexOf('mp-photo') >= 0) return;
    pop.setContent('<div class="mp-photo tap" data-lb="' + esc(ph.src) + '" data-cap="' + esc(p.name) + '"><img src="' + esc(ph.src) + '" alt="" loading="lazy"></div>' + html + (ph.cap ? '<div class="mp-cred">' + esc(ph.cap) + '</div>' : ''));
    pop.options.minWidth = 200; pop.options.maxWidth = 260;
  });
}
document.addEventListener('sj:map', wire);
if (SJ.map) wire();
