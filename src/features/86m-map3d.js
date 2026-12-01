/* 86m-map3d: the Map tab, rebuilt (Dec 2026). MapLibre GL + OpenFreeMap vector tiles with 3D buildings.
   - Loads lazily the first time the Map tab opens (core initMap → SJMap3D.open()). Pinned maplibre-gl@4.7.1 from unpkg.
   - Pins are DOM markers (same .pinx / .pinhome look as before). Tapping one opens a bottom card.
   - 87-mappics + 88-distances still work unchanged: SJ.markers[id] is a tiny shim with getPopup().getContent/setContent,
     and the card renders whatever HTML they leave there.
   - Walks: live foot / car routes from routing.openstreetmap.de, cached in memory. If the server fails, the saved numbers
     from data/distances.json are shown with no line. "From me" asks for location only when tapped.
   - 5 / 10 / 15-minute walking rings around the house (~80 m per minute).
   - If WebGL, the library or the style fails, it tears itself down and hands over to the old Leaflet map (SJ.mapFallback). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS, reduce = SJ.reduce;
var $ = function (s, r) { return (r || document).querySelector(s) }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var VER = '4.7.1', CDN = 'https://unpkg.com/maplibre-gl@' + VER + '/dist/maplibre-gl';
var STYLE = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
var ROUTER = 'https://routing.openstreetmap.de/';
var CAT = { home: '#E8705A', activity: '#1B9AA0', food: '#E3638C', night: '#8E7CCB', travel: '#3F6E8F' };
var PLACES = T.places || [];
var BY = {}; PLACES.forEach(function (p) { BY[p.id] = p });
var HOUSE = PLACES.filter(function (p) { return p.cat === 'home' })[0] || { id: 'house', name: 'The house', lat: 18.44955, lng: -66.04692 };
var HOME = [HOUSE.lng, HOUSE.lat];
var M_PER_MIN = 80, RINGS = [5, 10, 15];
var PITCH = 50;

var S = {
  failed: false, map: null, ready: false, p: null, ui: false,
  filter: 'all', sat: !!LS.get('sjMapSat', false), d3: LS.get('sjMap3d', true) !== false, rings: false,
  from: 'house', me: null, open: null, route: null, pending: null, fs: false, userPitched: false
};
var markers = {}, popHTML = {}, shim = {}, cache = {}, ringLabels = [], meMarker = null;

function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function styleUrl() { return isDark() ? STYLE.dark : STYLE.light }
function webgl() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))) } catch (e) { return false } }
function km(a, b) { var R = 6371, r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r, x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2); return 2 * R * Math.asin(Math.sqrt(x)) }
function fmtMin(m) { return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min' }
function dayOf(p) { return p.day || '' }

/* ---------- library ---------- */
var libP = null;
function loadLib() {
  if (window.maplibregl && window.maplibregl.Map) return Promise.resolve();
  if (libP) return libP;
  libP = new Promise(function (res, rej) {
    var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = CDN + '.css'; c.crossOrigin = ''; document.head.appendChild(c);
    var j = document.createElement('script'); j.src = CDN + '.js'; j.crossOrigin = ''; j.onload = function () { window.maplibregl ? res() : rej(new Error('no maplibregl')) }; j.onerror = function () { libP = null; rej(new Error('maplibre failed to load')) };
    document.head.appendChild(j);
  });
  return libP;
}

/* ---------- UI shell (day chips, place chips, card, route pill) ---------- */
function buildUI() {
  if (S.ui) return; S.ui = true;
  var stage = $('#mapStage'), wrap = $('#mapWrap'); wrap.classList.add('ml');
  var days = $('#mapDays'); days.hidden = false;
  days.innerHTML = '<button class="tap on" data-mday="all" role="tab" aria-selected="true">Trip</button>' + T.days.map(function (d, i) {
    return '<button class="tap" data-mday="d' + i + '" role="tab" aria-selected="false"><b>' + esc(d.dow) + '</b>' + esc(d.chip) + '</button>';
  }).join('');
  days.addEventListener('click', function (e) { var b = e.target.closest('[data-mday]'); if (!b || S.failed) return; SJ.buzz(6); setFilter(b.dataset.mday, true) });
  var r = $('#mapRail'); r.dataset.built = '3d';
  r.innerHTML = PLACES.map(function (p) { return '<button class="tap" data-fly="' + p.id + '" data-mplace="' + esc(dayOf(p)) + '"><i style="background:' + (CAT[p.cat] || '#555') + '"></i>' + esc(p.short || p.name) + '</button>' }).join('');
  r.addEventListener('click', railClick);
  var ls = $('.layerswitch');
  if (ls && prOK() && !$('[data-layer="pr"]', ls)) { var pb = document.createElement('button'); pb.className = 'tap'; pb.dataset.layer = 'pr'; pb.title = 'Real 3D photo of the city (Google)'; pb.textContent = '3D photo'; ls.appendChild(pb) }
  $$('.layerswitch button').forEach(function (b) { b.addEventListener('click', layerClick) }); paintLayers();
  $('#mapCard').addEventListener('click', cardClick);
  $('#mapRoute').addEventListener('click', function (e) { if (e.target.closest('[data-r="clear"]')) { SJ.buzz(6); clearRoute() } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.fs) setFs(false) });
  document.addEventListener('sj:tab', function () { if (S.fs && SJ.cur() !== 'map-tab') setFs(false) });
  new MutationObserver(function () { if (S.ready) restyle() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  stage.dataset.on = '1';
}
function railClick(e) { var b = e.target.closest('[data-fly]'); if (!b || S.failed) return; SJ.buzz(6); fly(b.dataset.fly) }
function layerClick() { if (S.failed) return; SJ.buzz(8); if (this.dataset.layer === 'pr') return openPR(); if (PR.on) closePR(true); setSat(this.dataset.layer === 'sat') }

/* ---------- open / fail ---------- */
function open() {
  if (S.failed) return SJ.mapFallback();
  buildUI();
  if (S.map) { setTimeout(function () { S.map.resize() }, 60); return Promise.resolve(S.map) }
  if (S.p) return S.p;
  if (!webgl()) return fail(new Error('no WebGL'));
  S.p = loadLib().then(build).catch(fail);
  return S.p;
}
function fail(err) {
  if (S.failed) return; S.failed = true;
  try { console.warn('3D map unavailable, using the flat map:', err && err.message) } catch (e) { }
  try { if (S.map) S.map.remove() } catch (e) { }
  S.map = null; S.ready = false; clearTimeout(S.timer);
  closePR(false); var prb = $('.layerswitch [data-layer="pr"]'); if (prb) prb.remove();
  if (S.fs) setFs(false);
  var wrap = $('#mapWrap'); wrap.classList.remove('ml'); $('#map').innerHTML = ''; $('#map').className = '';
  $('#mapDays').hidden = true; $('#mapCard').hidden = true; $('#mapRoute').hidden = true;
  var r = $('#mapRail'); r.removeEventListener('click', railClick); r.innerHTML = ''; delete r.dataset.built;
  $$('.layerswitch button').forEach(function (b) { b.removeEventListener('click', layerClick) });
  if (window.SJ) { SJ.map = null; SJ.markers = null }
  return SJ.mapFallback ? SJ.mapFallback() : null;
}

/* ---------- build ---------- */
function build() {
  var ml = window.maplibregl;
  var m = new ml.Map({
    container: 'map', style: styleUrl(), center: [-66.08, 18.456], zoom: 12.2, pitch: 0,
    maxPitch: S.d3 ? 70 : 0, attributionControl: false, cooperativeGestures: true,
    fadeDuration: reduce ? 0 : 300, maxBounds: [[-67.6, 17.6], [-65.0, 18.9]]
  });
  S.map = m;
  S.timer = setTimeout(function () { if (!S.ready) fail(new Error('style timed out')) }, 15000);
  m.on('error', function (e) { if (!S.ready && e && !e.sourceId && !e.tile) fail(e.error || new Error('style error')) });
  m.on('style.load', decorate);
  /* the OpenFreeMap styles reference a few POI icons their sprite doesn't have; fill them with a blank pixel instead of console spam */
  m.on('styleimagemissing', function (e) { try { if (!m.hasImage(e.id)) m.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }) } catch (x) { } });
  m.addControl(new ml.NavigationControl({ visualizePitch: true, showCompass: true, showZoom: true }), 'top-right');
  m.addControl(new Ctl(), 'top-right');
  m.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right');
  return new Promise(function (res) {
    m.once('load', function () {
      if (S.failed) return;
      S.ready = true; clearTimeout(S.timer);
      addMarkers();
      m.on('click', function (e) { var t = e.originalEvent && e.originalEvent.target; if (t && t.closest && t.closest('.sjpin')) return; closeCard() });
      m.on('pitchend', function (e) { if (e.originalEvent) S.userPitched = true; paintCtl() });
      m.on('zoomend', autoPitch);
      frame('metro', true);
      SJ.map = m; SJ.markers = shim;
      document.dispatchEvent(new Event('sj:map'));
      if (S.pending) { var f = S.pending; S.pending = null; fly(f) }
      res(m);
    });
  });
}

/* custom control: 2D/3D, walk rings, full screen */
function Ctl() { }
Ctl.prototype.onAdd = function () {
  var d = document.createElement('div'); d.className = 'maplibregl-ctrl maplibregl-ctrl-group sj-ctl';
  d.innerHTML = '<button type="button" data-c="3d"></button><button type="button" data-c="rings" title="5, 10 and 15-minute walks from the house" aria-label="Walking rings around the house" aria-pressed="false">🚶</button><button type="button" data-c="fs" aria-label="Full screen" title="Full screen">⛶</button>';
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-c]'); if (!b) return; SJ.buzz(8);
    if (b.dataset.c === '3d') tap3d();
    else if (b.dataset.c === 'rings') setRings(!S.rings, true);
    else setFs(!S.fs);
  });
  this._d = d; setTimeout(paintCtl, 0); return d;
};
Ctl.prototype.onRemove = function () { if (this._d && this._d.parentNode) this._d.parentNode.removeChild(this._d) };
function paintCtl() {
  var b3 = $('.sj-ctl [data-c="3d"]'); if (b3) { var t = S.d3 && S.map && S.map.getPitch() > 5 && !S.sat; b3.textContent = '3D'; b3.classList.toggle('on', !!t); b3.title = t ? 'Back to a flat map' : (S.sat && prOK() ? 'See the satellite view in real 3D' : 'Tilt and show buildings in 3D'); b3.setAttribute('aria-label', b3.title); b3.setAttribute('aria-pressed', t ? 'true' : 'false') }
  var br = $('.sj-ctl [data-c="rings"]'); if (br) { br.classList.toggle('on', S.rings); br.setAttribute('aria-pressed', S.rings) }
  var bf = $('.sj-ctl [data-c="fs"]'); if (bf) { bf.textContent = S.fs ? '✕' : '⛶'; bf.title = S.fs ? 'Exit full screen' : 'Full screen'; bf.setAttribute('aria-label', bf.title) }
}

/* ---------- style layers (re-added after every setStyle) ---------- */
function firstSymbol(m) { var ls = m.getStyle().layers; for (var i = 0; i < ls.length; i++) if (ls[i].type === 'symbol') return ls[i].id; return undefined }
function decorate() {
  var m = S.map; if (!m) return; var dark = isDark();
  m.getStyle().layers.forEach(function (l) {
    if (l.type === 'fill-extrusion') m.removeLayer(l.id);
    else if (dark && l.type === 'background') m.setPaintProperty(l.id, 'background-color', '#06161F');
    else if (dark && l.type === 'fill' && /^water/.test(l.id)) m.setPaintProperty(l.id, 'fill-color', '#0B2E3B');
  });
  var before = firstSymbol(m);
  if (!m.getSource('sj-sat')) m.addSource('sj-sat', { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' });
  m.addLayer({ id: 'sj-sat', type: 'raster', source: 'sj-sat', layout: { visibility: S.sat ? 'visible' : 'none' }, paint: { 'raster-brightness-max': dark ? 0.85 : 1 } }, before);
  if (m.getSource('openmaptiles')) {
    m.addLayer({
      id: 'sj-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
      layout: { visibility: S.sat ? 'none' : 'visible' },
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, dark ? '#123544' : '#F3E6D3', 30, dark ? '#195063' : '#EBD3BD', 100, dark ? '#21707F' : '#E2B49B'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.2, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.2, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': dark ? 0.85 : 0.9
      }
    }, before);
  }
  var gold = dark ? '#FFD27A' : '#C98A1B';
  if (!m.getSource('sj-rings')) m.addSource('sj-rings', { type: 'geojson', data: ringsGeo() });
  var vis = S.rings ? 'visible' : 'none';
  m.addLayer({ id: 'sj-rings-fill', type: 'fill', source: 'sj-rings', layout: { visibility: vis }, paint: { 'fill-color': gold, 'fill-opacity': ['interpolate', ['linear'], ['get', 'min'], 5, 0.12, 15, 0.04] } });
  m.addLayer({ id: 'sj-rings-line', type: 'line', source: 'sj-rings', layout: { visibility: vis }, paint: { 'line-color': gold, 'line-width': 2, 'line-dasharray': [2, 2] } });
  if (!m.getSource('sj-route')) m.addSource('sj-route', { type: 'geojson', data: S.route ? S.route.feature : empty() });
  m.addLayer({ id: 'sj-route-case', type: 'line', source: 'sj-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#06161F' : '#ffffff', 'line-width': 9, 'line-opacity': 0.85 } });
  m.addLayer({ id: 'sj-route-drive', type: 'line', source: 'sj-route', filter: ['==', ['get', 'mode'], 'drive'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#E8705A', 'line-width': 5 } });
  m.addLayer({ id: 'sj-route-walk', type: 'line', source: 'sj-route', filter: ['==', ['get', 'mode'], 'walk'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#3EE6CF' : '#0F8A90', 'line-width': 6, 'line-dasharray': [0, 1.6] } });
  if (S.sat) baseVis(m, true);
}
function empty() { return { type: 'FeatureCollection', features: [] } }
function restyle() { var m = S.map; if (!m) return; m.setStyle(styleUrl(), { diff: false }) }

/* ---------- markers ---------- */
function baseHTML(p) {
  return '<b>' + esc(p.name) + '</b>' + (p.note ? '<p class="mc-note">' + esc(p.note) + '</p>' : '') +
    '<div class="mc-links">' + (p.day ? '<a class="lk tap" href="#' + p.day + '" data-go="' + p.day + '">See the day →</a>' : '') +
    '<a class="lk tap" href="https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lng + '" target="_blank" rel="noopener">Directions ↗</a></div>';
}
function addMarkers() {
  var ml = window.maplibregl;
  PLACES.forEach(function (p) {
    var home = p.cat === 'home';
    var el = document.createElement('button'); el.type = 'button'; el.className = 'sjpin' + (home ? ' home' : ''); el.setAttribute('aria-label', p.name);
    el.innerHTML = home ? '<div class="pinhome"><span class="ph-ring"></span><span class="ph-ring r2"></span><div class="pinx ph-pin"><b>🏠</b></div><span class="ph-label">The house</span></div>'
      : '<div class="pinx" style="background:' + (CAT[p.cat] || '#555') + '"><b>' + esc(p.letter || '•') + '</b></div>';
    el.addEventListener('click', function (e) { e.stopPropagation(); SJ.buzz(6); openCard(p.id, true) });
    markers[p.id] = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(S.map);
    el.setAttribute('aria-label', p.name); /* Marker overwrites it with 'Map marker' */
    popHTML[p.id] = baseHTML(p);
    var pop = {
      options: {},
      getContent: function () { return popHTML[p.id] },
      setContent: function (h) { popHTML[p.id] = h; if (S.open === p.id) paintBody(); return pop }
    };
    shim[p.id] = { getPopup: function () { return pop }, openPopup: function () { fly(p.id) }, getLatLng: function () { return { lat: p.lat, lng: p.lng } } };
  });
}

/* ---------- camera ---------- */
function cardPad() { var c = $('#mapCard'), w = $('#mapWrap'); if (!c || c.hidden) return 40; return Math.min(c.offsetHeight + 24, w.offsetHeight * 0.62) }
function pad() { return { top: 70, left: 40, right: 84, bottom: cardPad() } }
function off() { return [0, -Math.max(0, cardPad() - 40) / 2] }
function pitchFor(z) { return S.d3 && z >= 14 ? PITCH : 0 }
function move(cam) {
  var m = S.map; if (!m) return;
  if (cam.zoom != null) cam.pitch = pitchFor(cam.zoom);
  if (reduce) m.jumpTo(cam); else m.flyTo(Object.assign({ duration: 1200, essential: false }, cam));
}
function visiblePlaces() { return PLACES.filter(function (p) { return shown(p) }) }
function shown(p) {
  if (S.filter === 'all' || p.cat === 'home') return true;
  var list = PLACES.filter(function (q) { return q.day === S.filter });
  if (!list.length) return p.cat === 'travel'; /* a day with no places of its own (fly home) shows the airport */
  return p.day === S.filter;
}
function frame(which, instant) {
  var m = S.map; if (!m) return;
  var pts = which === 'metro' ? PLACES.filter(function (p) { return p.lng < -65.95 }) : visiblePlaces().filter(function (p) { return S.filter === 'all' || p.cat !== 'home' });
  if (!pts.length) pts = [HOUSE];
  if (pts.length === 1) { move({ center: [pts[0].lng, pts[0].lat], zoom: pts[0].zoom || 15, bearing: m.getBearing(), offset: off() }); return }
  var b = new window.maplibregl.LngLatBounds(); pts.forEach(function (p) { b.extend([p.lng, p.lat]) });
  var cam = m.cameraForBounds(b, { padding: pad(), maxZoom: 16.5 }); if (!cam) return;
  cam.bearing = 0; cam.padding = { top: 0, left: 0, right: 0, bottom: 0 };
  cam.pitch = pitchFor(cam.zoom);
  if (instant || reduce) m.jumpTo(cam); else m.flyTo(Object.assign({ duration: 1200, essential: false }, cam));
}
function autoPitch(e) {
  if (!e || !e.originalEvent || !S.d3) return; var m = S.map, z = m.getZoom(), p = m.getPitch();
  if (z < 12.5 && p > 5) m.easeTo({ pitch: 0, duration: reduce ? 0 : 500 });
  else if (z >= 14.5 && p < 5 && !S.userPitched) m.easeTo({ pitch: PITCH, duration: reduce ? 0 : 500 });
}
function setFilter(id, fit) {
  S.filter = id;
  $$('#mapDays [data-mday]').forEach(function (b) { var on = b.dataset.mday === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on) });
  PLACES.forEach(function (p) { var on = shown(p); if (markers[p.id]) markers[p.id].getElement().classList.toggle('off', !on); var c = $('#mapRail [data-fly="' + p.id + '"]'); if (c) c.hidden = !on });
  if (S.open && !shown(BY[S.open])) closeCard();
  if (fit) { closeCard(); frame(id === 'all' ? 'all' : 'day'); if (PR.on) prFrame() }
  if (PR.on) prSync();
  var on = $('#mapDays .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
}
function fly(id) {
  if (!S.ready) { S.pending = id; return }
  if (id === '__metro' || id === '__all') { setFilter('all', false); closeCard(); frame(id === '__all' ? 'all' : 'metro'); if (PR.on) prFrame(); return }
  var p = BY[id]; if (!p) return;
  if (!shown(p)) setFilter('all', false);
  openCard(id, false);
  move({ center: [p.lng, p.lat], zoom: p.zoom || 15, bearing: S.map.getBearing(), offset: off() });
  if (PR.on) prFly(p);
  var c = $('#mapRail [data-fly="' + id + '"]'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
}

/* ---------- card ---------- */
function openCard(id, nudge) {
  var p = BY[id]; if (!p) return;
  if (S.open && markers[S.open]) markers[S.open].getElement().classList.remove('on');
  S.open = id; if (markers[id]) markers[id].getElement().classList.add('on');
  var c = $('#mapCard'); c.hidden = false;
  c.innerHTML = '<button class="mc-x tap" data-r="close" aria-label="Close">×</button><div class="mc-body"></div><div class="mc-route"></div>';
  c.scrollTop = 0; paintBody(); paintRoute(); pill(); if (PR.on) prSync();
  if (nudge && S.map) { var pt = S.map.project([p.lng, p.lat]), h = $('#mapWrap').offsetHeight; if (pt.y > h - cardPad() || pt.y < 60) S.map.easeTo({ center: [p.lng, p.lat], offset: off(), duration: reduce ? 0 : 500 }) }
}
function closeCard() {
  if (S.open && markers[S.open]) markers[S.open].getElement().classList.remove('on');
  S.open = null; var c = $('#mapCard'); if (c) { c.hidden = true; c.innerHTML = '' }
  pill(); if (PR.on) prSync();
}
function paintBody() { var b = $('#mapCard .mc-body'); if (b && S.open) b.innerHTML = popHTML[S.open] || '' }
function paintRoute() {
  var box = $('#mapCard .mc-route'); if (!box || !S.open) return; var p = BY[S.open];
  if (p.cat === 'home') {
    box.innerHTML = '<button class="mbtn walk tap" data-r="rings">' + (S.rings ? 'Hide the walking rings' : '🚶 Show 5 / 10 / 15-min walks') + '</button>';
    return;
  }
  var me = S.from === 'me' && S.me;
  var r = S.route && S.route.id === p.id ? S.route : null;
  box.innerHTML = '<div class="mc-btns"><button class="mbtn walk tap' + (r && r.mode === 'walk' ? ' on' : '') + '" data-r="walk">🚶 Walk from ' + (me ? 'me' : 'the house') + '</button>' +
    '<button class="mbtn drive tap' + (r && r.mode === 'drive' ? ' on' : '') + '" data-r="drive">🚗 Drive</button></div>' +
    '<div class="mc-res" aria-live="polite">' + (r ? esc(r.text) : '') + '</div>' +
    '<button class="mc-from tap" data-r="' + (me ? 'from-house' : 'from-me') + '">' + (me ? '🏠 Route from the house instead' : '📍 Route from where I am') + '</button>';
}
function cardClick(e) {
  var b = e.target.closest('[data-r]'); if (!b) { if (e.target.closest('[data-go]') && S.fs) setFs(false); return }
  var a = b.dataset.r, p = BY[S.open]; SJ.buzz(6);
  if (a === 'close') return closeCard();
  if (a === 'rings') { setRings(!S.rings, true); return paintRoute() }
  if (a === 'walk' || a === 'drive') return route(a, p);
  if (a === 'from-house') { S.from = 'house'; if (meMarker) { meMarker.remove(); meMarker = null } paintRoute(); return }
  if (a === 'from-me') return locate(p);
}
function res(t) { var r = $('#mapCard .mc-res'); if (r) r.textContent = t }

/* ---------- routes ---------- */
function origin() { return S.from === 'me' && S.me ? S.me : HOME }
function fetchRoute(mode, o, d) {
  var url = ROUTER + (mode === 'walk' ? 'routed-foot' : 'routed-car') + '/route/v1/driving/' + o[0].toFixed(5) + ',' + o[1].toFixed(5) + ';' + d[0].toFixed(5) + ',' + d[1].toFixed(5) + '?overview=full&geometries=geojson';
  var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort() }, 9000);
  return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).then(function (j) {
    var x = j && j.routes && j.routes[0]; if (!x || !x.geometry) throw new Error('no route');
    return { geom: x.geometry, min: Math.max(1, Math.round(x.duration / 60)), km: Math.round(x.distance / 100) / 10 };
  }, function (e) { clearTimeout(t); throw e });
}
function route(mode, p) {
  var o = origin(), fromMe = o !== HOME, key = mode + '|' + o[0].toFixed(4) + ',' + o[1].toFixed(4) + '|' + p.id;
  res(mode === 'walk' ? 'Finding the walk…' : 'Finding the drive…');
  var pr = cache[key] || (cache[key] = fetchRoute(mode, o, [p.lng, p.lat]).catch(function (e) { delete cache[key]; throw e }));
  pr.then(function (r) {
    if (S.open !== p.id) return;
    var from = fromMe ? ' from you' : ' from the house';
    var text = mode === 'walk' ? '🚶 ' + fmtMin(r.min) + ' · ' + r.km + ' km' + from + (r.min > 45 ? '. Take an Uber.' : '')
      : '🚗 ' + fmtMin(r.min) + ' (Uber) · ' + r.km + ' km' + from;
    draw({ id: p.id, mode: mode, text: text, feature: { type: 'Feature', properties: { mode: mode }, geometry: r.geom } });
  }, function () {
    if (S.open !== p.id) return;
    var d = !fromMe && SJ.distFor ? SJ.distFor(p.name) : null;
    clearRoute();
    if (d) res('Route server didn\'t answer. Saved estimate: ' + (mode === 'walk' ? '🚶 ' + fmtMin(d.walk_min) + ' · ' + d.walk_km + ' km' : '🚗 ' + fmtMin(d.car_min) + ' (Uber) · ' + d.car_km + ' km') + ' from the house. No line.');
    else res('Route server didn\'t answer. Try again in a minute.');
  });
}
function draw(r) {
  var m = S.map; if (!m) return; S.route = r;
  var src = m.getSource('sj-route'); if (src) src.setData(r.feature);
  paintRoute(); pill();
  if (PR.on) { prLines(); prFlyPts(r.feature.geometry.coordinates, 400) }
  var b = new window.maplibregl.LngLatBounds(); r.feature.geometry.coordinates.forEach(function (c) { b.extend(c) });
  var cam = m.cameraForBounds(b, { padding: pad(), maxZoom: 17, bearing: m.getBearing() }); if (!cam) return;
  cam.padding = { top: 0, left: 0, right: 0, bottom: 0 }; cam.pitch = Math.min(m.getPitch(), pitchFor(cam.zoom));
  if (reduce) m.jumpTo(cam); else m.flyTo(Object.assign({ duration: 1000, essential: false }, cam));
}
function clearRoute() { S.route = null; var s = S.map && S.map.getSource('sj-route'); if (s) s.setData(empty()); pill(); if (PR.on) prLines(); var on = $$('#mapCard .mbtn.on'); on.forEach(function (b) { b.classList.remove('on') }) }
function pill() {
  var el = $('#mapRoute'); if (!S.route || S.open === S.route.id) { el.hidden = true; el.innerHTML = ''; return }
  el.hidden = false; el.innerHTML = '<span>' + esc(S.route.text.replace(/\. Take an Uber\.$/, '')) + ' · ' + esc((BY[S.route.id] || {}).short || '') + '</span><button class="tap" data-r="clear" aria-label="Clear the route">×</button>';
}

/* ---------- from me (location read only on this tap) ---------- */
function locate(p) {
  if (!navigator.geolocation) { res('This browser won\'t share your location.'); return }
  res('Asking for your location…');
  navigator.geolocation.getCurrentPosition(function (pos) {
    var me = [pos.coords.longitude, pos.coords.latitude];
    if (km(me, HOME) > 60) { S.from = 'house'; paintRoute(); res('You\'re not in Puerto Rico yet. Routing from the house.'); return }
    S.me = me; S.from = 'me';
    if (!meMarker) { var el = document.createElement('div'); el.className = 'sjme'; el.setAttribute('aria-label', 'You'); meMarker = new window.maplibregl.Marker({ element: el }).setLngLat(me).addTo(S.map) } else meMarker.setLngLat(me);
    paintRoute(); if (p) route('walk', p);
  }, function () { res('No location. Allow it in your browser settings, or route from the house.') }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
}

/* ---------- walking rings ---------- */
function circle(c, r, n) {
  var pts = [], lat = c[1] * Math.PI / 180, dLat = r / 111320, dLng = r / (111320 * Math.cos(lat));
  for (var i = 0; i <= n; i++) { var a = 2 * Math.PI * i / n; pts.push([c[0] + dLng * Math.sin(a), c[1] + dLat * Math.cos(a)]) }
  return pts;
}
function ringsGeo() { return { type: 'FeatureCollection', features: RINGS.slice().reverse().map(function (mn) { return { type: 'Feature', properties: { min: mn }, geometry: { type: 'Polygon', coordinates: [circle(HOME, mn * M_PER_MIN, 72)] } } }) } }
function setRings(on, fit) {
  var m = S.map; S.rings = on; paintCtl();
  if (!m) return;
  ['sj-rings-fill', 'sj-rings-line'].forEach(function (id) { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none') });
  ringLabels.forEach(function (x) { x.remove() }); ringLabels = [];
  if (on) {
    RINGS.forEach(function (mn) {
      var el = document.createElement('div'); el.className = 'sjring'; el.textContent = '🚶 ' + mn + ' min';
      var top = circle(HOME, mn * M_PER_MIN, 4)[0];
      ringLabels.push(new window.maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(top).addTo(m));
    });
    if (fit) { var b = new window.maplibregl.LngLatBounds(); circle(HOME, 15 * M_PER_MIN, 36).forEach(function (c) { b.extend(c) }); var cam = m.cameraForBounds(b, { padding: pad() }); if (cam) { cam.padding = { top: 0, left: 0, right: 0, bottom: 0 }; cam.bearing = m.getBearing(); cam.pitch = 0; if (reduce) m.jumpTo(cam); else m.flyTo(Object.assign({ duration: 1000, essential: false }, cam)) } }
    SJ.toast('Rings are straight-line, about 80 m a minute. Real walks are longer.');
  }
}

/* ---------- toggles ---------- */
/* The 3D button: if we're flat (zoomed out, 3D off, or on satellite), it always DOES something visible: turns 3D on,
   leaves satellite (buildings only draw on the Map view) and flies in to street level, tilted. Tapping it again while
   tilted goes back to flat. */
function tap3d() {
  var m = S.map; if (!m) { set3d(!S.d3); return }
  var tilted = S.d3 && m.getPitch() > 5 && !S.sat;
  if (tilted) { set3d(false); return }
  if (S.sat && prOK()) { openPR(); return }   /* satellite + 3D = the real 3D photo (Google tiles) */
  if (S.sat) { setSat(false); SJ.toast('3D buildings show on the Map view') }
  if (!S.d3) set3d(true);
  S.userPitched = false;
  var z = m.getZoom();
  m.easeTo({ center: z < 14 ? (S.lastPin || HOME) : m.getCenter(), zoom: Math.max(z, 15.6), pitch: PITCH, bearing: m.getBearing() || -20, duration: reduce ? 0 : 1200 });
}
function set3d(on) {
  var m = S.map; S.d3 = on; LS.set('sjMap3d', on); paintCtl(); if (!m) return;
  if (on) { m.setMaxPitch(70); S.userPitched = false; if (m.getZoom() >= 14) m.easeTo({ pitch: PITCH, duration: reduce ? 0 : 600 }) }
  else { if (reduce) { m.setPitch(0); m.setMaxPitch(0) } else { m.easeTo({ pitch: 0, duration: 500 }); m.once('moveend', function () { if (!S.d3) m.setMaxPitch(0) }) } }
}
/* In satellite, hide the vector style's own fills/lines (buildings, roads, land): in dark mode they're near-black and
   cover the imagery. Only labels (symbols) and our own sj-* layers stay on top. */
function baseVis(m, on) {
  m.getStyle().layers.forEach(function (l) {
    if (/^sj-/.test(l.id) || l.type === 'symbol' || l.type === 'raster') return;
    if (l.type === 'background' || l.type === 'fill' || l.type === 'line' || l.type === 'fill-extrusion') {
      try { m.setLayoutProperty(l.id, 'visibility', on ? 'none' : 'visible') } catch (e) { }
    }
  });
}
function setSat(on) {
  var m = S.map; S.sat = on; LS.set('sjMapSat', on);
  paintLayers();
  $('#mapWrap').classList.toggle('sat', on);
  if (!m) return;
  if (m.getLayer('sj-sat')) m.setLayoutProperty('sj-sat', 'visibility', on ? 'visible' : 'none');
  if (m.getLayer('sj-3d')) m.setLayoutProperty('sj-3d', 'visibility', on ? 'none' : 'visible');
  baseVis(m, on); paintCtl();
}
function setFs(on) {
  S.fs = on; var stage = $('#mapStage');
  stage.classList.toggle('fs', on); document.documentElement.classList.toggle('sj-mapfs', on);
  var m = S.map;
  if (m && m.cooperativeGestures) { try { on ? m.cooperativeGestures.disable() : m.cooperativeGestures.enable() } catch (e) { } }
  paintCtl(); var pf = $('.sjpr-fs'); if (pf) { pf.textContent = on ? '⤡' : '⛶'; pf.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen') }
  if (m) setTimeout(function () { m.resize() }, 40);
  if (!on) setTimeout(function () { var w = $('#mapWrap'); if (w && SJ.cur() === 'map-tab') w.scrollIntoView({ block: 'nearest', behavior: 'instant' }) }, 60);
}

/* ---------- Photoreal 3D ("3D photo"): Google Photorealistic 3D Tiles through CesiumJS ----------
   Same approach as the Aspen site. Cesium loads only when 3D photo is first opened, and sits OVER the MapLibre map
   (which stays alive underneath, so leaving is instant and the card / routes / day chips keep working).
   The ion token is restricted to griffinw1.github.io + 127.0.0.1:8791 (assets:read), so it is meant to be public.
   Heights: Google's tiles use WGS84 ellipsoid heights; around San Juan the geoid is ~42 m below the ellipsoid, so street level
   is roughly -38 m. Pins start there and are then snapped to the real surface with scene.sampleHeight as tiles load
   (El Yunque's tower is ~500 m up, so a constant alone would be wrong). Any failure → toast and stay on MapLibre. */
var CESIUM_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6ImV0RGVoeGVHb05TNWpYdS0iLCJqdGkiOiJlYWEwMTliNy03MzEyLTRjZTEtYWM5MS02ZjdhNThlMTIxZDYiLCJpZCI6NTUwNTEzLCJzdWIiOiJHV3JpZ2h0MSIsImlzcyI6Imh0dHBzOi8vYXBpLmNlc2l1bS5jb20iLCJhdWQiOiJBc3BlbiB0cmlwIiwiaWF0IjoxNzk0ODE0ODUzfQ.nkowh2NFsq4RjFKUE_bDMmIqbw2z3UsX6dkxY0USv2U";
var CS_CDN = 'https://cdn.jsdelivr.net/npm/cesium@1.121.0/Build/Cesium/';
var CS_SRI = { js: 'sha384-q9nNk8suPYjCO59e/4iaSYbUEDnj0FxTd2QoWXfFeF0+L5FSerVuCAjKXM/EYiD9', css: 'sha384-ghEeMdcWWzRv/BPeUcX835vcKDGrxvROXisl/Btpv3GeekBUXTSPVcFJpI1Tcrgp' };
var PR_BASE = -38;                       /* street level in San Juan as a WGS84 ellipsoid height (geoid ≈ -42 m + a few m of land) */
var ML_VFOV = 0.6435011087932844;        /* MapLibre's vertical field of view (36.87°) */
var COARSE = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
var csP = null, PR = { on: false, rec: null, failed: false, autoFs: false, hinted: false }, prH = {};
function prOK() { return !!CESIUM_TOKEN && !PR.failed && webgl() }
function loadCesium() {
  if (window.Cesium && window.Cesium.Viewer) return Promise.resolve(window.Cesium);
  if (csP) return csP;
  window.CESIUM_BASE_URL = CS_CDN;
  csP = new Promise(function (res, rej) {
    if (!document.querySelector('link[data-cs]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CS_CDN + 'Widgets/widgets.css'; l.integrity = CS_SRI.css; l.crossOrigin = 'anonymous'; l.setAttribute('data-cs', ''); document.head.appendChild(l) }
    var s = document.createElement('script'); s.src = CS_CDN + 'Cesium.js'; s.async = true; s.integrity = CS_SRI.js; s.crossOrigin = 'anonymous';
    s.onload = function () { window.Cesium ? res(window.Cesium) : rej(new Error('cesium missing')) };
    s.onerror = function () { csP = null; s.remove(); rej(new Error('cesium failed to load')) };
    document.head.appendChild(s);
  });
  return csP;
}
function prHeight(p) { return prH[p.id] != null ? prH[p.id] : PR_BASE }
function makePR(el) {
  return loadCesium().then(function (C) {
    C.Ion.defaultAccessToken = CESIUM_TOKEN;
    var credits = document.createElement('div'); credits.className = 'sjpr-cred'; el.appendChild(credits);
    var v = new C.Viewer(el, {
      globe: false, skyAtmosphere: new C.SkyAtmosphere(), timeline: false, animation: false, baseLayerPicker: false, geocoder: false,
      homeButton: false, sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
      creditContainer: credits, requestRenderMode: false, useBrowserRecommendedResolution: true, msaaSamples: 1
    });
    v.scene.skyBox.show = false;
    v.scene.backgroundColor = C.Color.fromCssColorString('#a9d3ea');
    v.scene.screenSpaceCameraController.enableCollisionDetection = false;   /* turned on after the first full load: Google's coarse root tile would shove the camera kilometres up */
    var rec = { C: C, v: v, el: el, failed: 0, destroyed: false, pins: {}, lines: [] };
    rec.ready = C.createGooglePhotorealistic3DTileset(undefined, {
      maximumScreenSpaceError: COARSE ? 28 : 14, showCreditsOnScreen: true, cacheBytes: (COARSE ? 256 : 768) * 1024 * 1024
    }).then(function (ts) {
      if (rec.destroyed) return null;
      rec.ts = ts; v.scene.primitives.add(ts);
      ts.tileFailed.addEventListener(function () { if (++rec.failed > 25) rec.bad = true });
      return ts;
    });
    rec.destroy = function () { rec.destroyed = true; try { v.destroy() } catch (e) { } };
    return rec;
  });
}
/* MapLibre camera → Cesium camera with the same framing. Padding (the bottom card) is reproduced by moving the look-at
   target on the ground, because an off-centre frustum breaks Cesium's tile culling. */
function prCam(rec, cam, pad) {
  var C = rec.C, v = rec.v, cv = v.scene.canvas, W = cv.clientWidth || 1, H = cv.clientHeight || 1;
  v.camera.frustum.fov = W > H ? 2 * Math.atan(Math.tan(ML_VFOV / 2) * W / H) : ML_VFOV;
  var lat = cam.c[1], mpp = 40075016.686 * Math.cos(lat * Math.PI / 180) / (512 * Math.pow(2, cam.z));
  var range = 0.5 * H / Math.tan(ML_VFOV / 2) * mpp, tlat = cam.c[1], tlng = cam.c[0];
  if (pad) {
    var dx = pad.left + (W - pad.left - pad.right) / 2 - W / 2, dy = pad.top + (H - pad.top - pad.bottom) / 2 - H / 2;
    var h = cam.b * Math.PI / 180, fwd = dy * mpp / Math.max(0.25, Math.cos(cam.p * Math.PI / 180)), rt = -dx * mpp;
    tlat += (fwd * Math.cos(h) - rt * Math.sin(h)) / 110540; tlng += (fwd * Math.sin(h) + rt * Math.cos(h)) / (111320 * Math.cos(lat * Math.PI / 180));
  }
  v.camera.lookAt(C.Cartesian3.fromDegrees(tlng, tlat, PR_BASE), new C.HeadingPitchRange(C.Math.toRadians(cam.b), -C.Math.toRadians(90 - cam.p), range));
  v.camera.lookAtTransform(C.Matrix4.IDENTITY);
}
/* Cesium camera → MapLibre (so "Flat map" lands where you were looking) */
function prBack() {
  var rec = PR.rec, m = S.map; if (!rec || !m) return;
  var C = rec.C, cam = rec.v.camera, c = cam.positionCartographic, H = rec.v.scene.canvas.clientHeight || 600;
  var pitch = Math.min(-0.12, cam.pitch), dh = Math.max(30, c.height - PR_BASE), d = dh / Math.tan(-pitch), hd = cam.heading;
  var lat = C.Math.toDegrees(c.latitude) + d * Math.cos(hd) / 110540, lng = C.Math.toDegrees(c.longitude) + d * Math.sin(hd) / (111320 * Math.cos(c.latitude));
  var range = Math.sqrt(d * d + dh * dh), mpp = range * 2 * Math.tan(ML_VFOV / 2) / H;
  var z = Math.max(9, Math.min(19, Math.log(40075016.686 * Math.cos(lat * Math.PI / 180) / (512 * mpp)) / Math.LN2));
  try { m.jumpTo({ center: [lng, lat], zoom: z, bearing: C.Math.toDegrees(hd), pitch: pitchFor(z) }) } catch (e) { }
}
function prPinHTML(p) {
  return p.cat === 'home' ? '<div class="pinhome"><span class="ph-ring"></span><span class="ph-ring r2"></span><div class="pinx ph-pin"><b>🏠</b></div><span class="ph-label">The house</span></div>'
    : '<div class="pinx" style="background:' + (CAT[p.cat] || '#555') + '"><b>' + esc(p.letter || '•') + '</b></div>';
}
function prPins(rec) {
  var layer = document.createElement('div'); layer.className = 'sjpr-pins'; rec.el.appendChild(layer);
  PLACES.forEach(function (p) {
    var el = document.createElement('button'); el.type = 'button'; el.className = 'sjpin' + (p.cat === 'home' ? ' home' : '') + (shown(p) ? '' : ' off') + (S.open === p.id ? ' on' : '');
    el.setAttribute('aria-label', p.name); el.innerHTML = prPinHTML(p);
    el.addEventListener('click', function (e) { e.stopPropagation(); SJ.buzz(6); openCard(p.id, false) });
    layer.appendChild(el);
    rec.pins[p.id] = { el: el, p: p, pos: rec.C.Cartesian3.fromDegrees(p.lng, p.lat, prHeight(p)) };
  });
  rec.v.scene.postRender.addEventListener(function () { prProject(rec) });
}
function prProject(rec) {
  if (rec.destroyed) return;
  var C = rec.C, sc = rec.v.scene, cam = rec.v.camera, W = sc.canvas.clientWidth, H = sc.canvas.clientHeight, tmp = rec._t || (rec._t = new C.Cartesian2()), d = rec._d || (rec._d = new C.Cartesian3());
  Object.keys(rec.pins).forEach(function (id) {
    var q = rec.pins[id]; if (q.el.classList.contains('off')) return;
    C.Cartesian3.subtract(q.pos, cam.positionWC, d);
    var s = C.Cartesian3.dot(d, cam.directionWC) > 0 ? sc.cartesianToCanvasCoordinates(q.pos, tmp) : null;
    if (!s || s.x < -60 || s.y < -60 || s.x > W + 60 || s.y > H + 80) { q.el.style.visibility = 'hidden'; return }
    q.el.style.visibility = '';
    q.el.style.transform = 'translate(' + Math.round(s.x - q.el.offsetWidth / 2) + 'px,' + Math.round(s.y - q.el.offsetHeight) + 'px)';
  });
}
/* snap pins to the real surface at whatever detail is loaded; re-run as the camera settles and tiles arrive */
function prSample() {
  var rec = PR.rec; if (!rec || rec.destroyed || !rec.ts) return;
  var C = rec.C, sc = rec.v.scene; if (!sc.sampleHeightSupported) return;
  Object.keys(rec.pins).forEach(function (id) {
    var q = rec.pins[id]; if (q.el.classList.contains('off')) return;
    var h; try { h = sc.sampleHeight(C.Cartographic.fromDegrees(q.p.lng, q.p.lat)) } catch (e) { }
    if (h == null || !isFinite(h) || h < -80 || h > 1400) return;
    prH[id] = h; q.pos = C.Cartesian3.fromDegrees(q.p.lng, q.p.lat, h);
  });
}
function prSampleSoon() { clearTimeout(PR.st); PR.st = setTimeout(prSample, 250) }
function prLines() {
  var rec = PR.rec; if (!rec || !rec.ts) return;
  var C = rec.C, v = rec.v;
  rec.lines.forEach(function (e) { v.entities.remove(e) }); rec.lines = [];
  if (!S.route) return;
  var walk = S.route.mode === 'walk', flat = [];
  S.route.feature.geometry.coordinates.forEach(function (c) { flat.push(c[0], c[1]) });
  if (flat.length < 4) return;
  rec.lines.push(v.entities.add({ polyline: { positions: C.Cartesian3.fromDegreesArray(flat), width: walk ? 7 : 6, clampToGround: true,
    material: walk ? new C.PolylineDashMaterialProperty({ color: C.Color.fromCssColorString('#3EE6CF'), gapColor: C.Color.fromCssColorString('#0b3a40').withAlpha(0.55), dashLength: 14 })
      : new C.PolylineOutlineMaterialProperty({ color: C.Color.fromCssColorString('#E8705A'), outlineColor: C.Color.WHITE, outlineWidth: 1.5 }) } }));
}
/* Cesium camera never looks above the horizon (no sky-only views) and stays 60 m–90 km from the surface. Collision with the
   mesh is Cesium's own (turned on after the first full load). No sampled-height clamp: mid-load samples hit coarse tiles. */
function prClamp(rec) {
  var C = rec.C, v = rec.v, sc = v.scene.screenSpaceCameraController, busy = false;
  sc.minimumZoomDistance = 60; sc.maximumZoomDistance = 90000; sc.inertiaZoom = 0.82; sc.inertiaSpin = 0.85; sc.inertiaTranslate = 0.85;
  v.scene.postRender.addEventListener(function () {
    if (busy || rec.destroyed) return;
    var cam = v.camera, c = cam.positionCartographic;
    if (cam.pitch <= -C.Math.toRadians(12) && c.height < 120000) return;
    busy = true; cam.setView({ destination: C.Cartesian3.fromRadians(c.longitude, c.latitude, Math.min(c.height, 120000)), orientation: { heading: cam.heading, pitch: Math.min(cam.pitch, -C.Math.toRadians(12)), roll: 0 } }); busy = false;
  });
}
/* fly so the target lands in the part of the map the card doesn't cover (same idea as prCam's padding) */
function prGo(lng, lat, h, radius, range, pitchDeg) {
  var rec = PR.rec, C = rec.C, cam = rec.v.camera, H = rec.v.scene.canvas.clientHeight || 600;
  var top = innerWidth <= 560 ? 124 : 70, bottom = cardPad(), free = Math.max(160, H - top - bottom);
  range = range * Math.min(2.2, Math.max(1, (H - 110) / free));
  var mpp = range * 2 * Math.tan(ML_VFOV / 2) / H, fwd = ((top - bottom) / 2) * mpp / Math.max(0.25, Math.sin(-pitchDeg * Math.PI / 180)), hd = cam.heading;
  lat += fwd * Math.cos(hd) / 110540; lng += fwd * Math.sin(hd) / (111320 * Math.cos(lat * Math.PI / 180));
  var bs = new C.BoundingSphere(C.Cartesian3.fromDegrees(lng, lat, h), radius), off = new C.HeadingPitchRange(hd, C.Math.toRadians(pitchDeg), range);
  if (reduce) cam.viewBoundingSphere(bs, off); else cam.flyToBoundingSphere(bs, { offset: off, duration: 1.6 });
  cam.lookAtTransform(C.Matrix4.IDENTITY);
}
function prFlyPts(pts, minR) {
  var rec = PR.rec; if (!rec || !rec.ts || !pts.length) return;
  var C = rec.C, bs = C.BoundingSphere.fromPoints(pts.map(function (c) { return C.Cartesian3.fromDegrees(c[0], c[1], PR_BASE) }));
  var cc = C.Cartographic.fromCartesian(bs.center);
  prGo(C.Math.toDegrees(cc.longitude), C.Math.toDegrees(cc.latitude), PR_BASE, bs.radius, Math.max(minR || 500, bs.radius * 2.6), -40);
}
function prFly(p) {
  var rec = PR.rec; if (!rec || !rec.ts) return;
  prGo(p.lng, p.lat, prHeight(p), 40, Math.max(450, 700 * Math.pow(2, 16 - (p.zoom || 15))), -35);
}
function prFrame() {
  var pts = visiblePlaces().filter(function (p) { return S.filter === 'all' ? p.lng < -65.95 : p.cat !== 'home' });
  if (!pts.length) pts = [HOUSE];
  if (pts.length === 1) return prFly(pts[0]);
  prFlyPts(pts.map(function (p) { return [p.lng, p.lat] }), 900);
}
function prSync() {
  var rec = PR.rec; if (!rec) return;
  Object.keys(rec.pins).forEach(function (id) { var q = rec.pins[id]; q.el.classList.toggle('off', !shown(q.p)); q.el.classList.toggle('on', S.open === id) });
  prSampleSoon();
}
function prEntry() {
  var m = S.map, z = m.getZoom(), c = m.getCenter(), p = S.open ? BY[S.open] : null;
  var ctr = p ? [p.lng, p.lat] : (z < 14 ? HOME : [c.lng, c.lat]);
  return { c: ctr, z: Math.max(z, 16.2), b: m.getBearing() || -20, p: 55 };
}
function paintLayers() {
  $$('.layerswitch button').forEach(function (b) { var l = b.dataset.layer; b.classList.toggle('on', PR.on ? l === 'pr' : l !== 'pr' && (l === 'sat') === S.sat) });
}
function openPR() {
  if (PR.on || !S.map || !S.ready) return;
  if (!prOK()) { SJ.toast('3D photo isn\'t available on this device.'); return }
  PR.on = true; paintLayers(); paintCtl();
  var wrap = $('#mapWrap'), el = document.createElement('div');
  el.id = 'sjpr'; el.className = 'sjpr'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '3D photo map');
  el.innerHTML = '<div class="sjpr-load"><span class="sp" aria-hidden="true"></span>Loading the 3D photo map…</div>';
  var bar = document.createElement('div'); bar.className = 'sjpr-bar';
  bar.innerHTML = '<button type="button" class="tap sjpr-exit" data-pr="exit" aria-label="Back to the flat map">✕ Flat map</button><button type="button" class="tap sjpr-fs" data-pr="fs" aria-label="Full screen">' + (S.fs ? '⤡' : '⛶') + '</button>';
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-pr]'); if (!b) return; SJ.buzz(8); if (b.dataset.pr === 'exit') closePR(true); else { PR.autoFs = false; setFs(!S.fs) } });
  wrap.insertBefore(el, $('#map').nextSibling); wrap.insertBefore(bar, el.nextSibling); wrap.classList.add('pr');
  if (COARSE && !S.fs) { PR.autoFs = true; setFs(true) }   /* phones: Cesium takes every touch, so give it the whole screen instead of trapping page scroll */
  var entry = prEntry(), t0 = Date.now();
  PR.timer = setTimeout(function () { if (PR.on && !(PR.rec && PR.rec.ts)) prFail(new Error('3D tiles timed out')) }, 25000);
  makePR(el).then(function (rec) {
    if (!PR.on) { rec.destroy(); return }
    PR.rec = rec; prClamp(rec);
    prCam(rec, entry, { top: 70, left: 40, right: 40, bottom: cardPad() });
    return rec.ready.then(function (ts) {
      if (!PR.on || !ts || PR.rec !== rec) return;
      clearTimeout(PR.timer);
      prCam(rec, entry, { top: 70, left: 40, right: 40, bottom: cardPad() });
      prPins(rec); prLines();
      var shown1 = false, hide = function () { if (shown1) return; shown1 = true; var ld = el.querySelector('.sjpr-load'); if (ld) ld.remove() };
      ts.allTilesLoaded.addEventListener(function () { hide(); prSampleSoon() });
      setTimeout(hide, 9000);
      rec.v.camera.moveEnd.addEventListener(prSampleSoon);
      PR.watch = setInterval(function () { if (rec.bad && !rec.loadedOnce) prFail(new Error('3D tiles keep failing')) }, 2000);
      ts.allTilesLoaded.addEventListener(function () { if (!rec.loadedOnce) { rec.loadedOnce = true; rec.v.scene.screenSpaceCameraController.enableCollisionDetection = true } });
      if (!PR.hinted) { PR.hinted = true; SJ.toast(COARSE ? 'Drag to move. Pinch to zoom. Two fingers up or down to tilt.' : 'Drag to move. Scroll to zoom. Ctrl + drag to tilt and turn.') }
    });
  }).catch(prFail);
}
function prFail(e) {
  try { console.warn('3D photo unavailable:', e && e.message) } catch (x) { }
  PR.failed = true; closePR(false);
  SJ.toast('3D photo couldn\'t load here. Showing the regular map.');
  var b = $('.layerswitch [data-layer="pr"]'); if (b) b.remove();
}
function closePR(back) {
  if (!PR.on && !PR.rec) return;
  if (back) prBack();
  PR.on = false; clearTimeout(PR.timer); clearTimeout(PR.st); clearInterval(PR.watch);
  if (PR.rec) { PR.rec.destroy(); PR.rec = null }
  ['#sjpr', '.sjpr-bar'].forEach(function (s) { var x = $(s); if (x) x.remove() });
  var w = $('#mapWrap'); if (w) w.classList.remove('pr');
  if (PR.autoFs && S.fs) setFs(false); PR.autoFs = false;
  paintLayers(); paintCtl();
  if (S.map) setTimeout(function () { S.map.resize() }, 40);
}
document.addEventListener('sj:tab', function () { if (PR.on && SJ.cur() !== 'map-tab') closePR(false) });

window.SJMap3D = {
  open: open, fly: fly, setFilter: function (id) { setFilter(id, true) }, fullscreen: setFs, rings: setRings,
  photo: function (on) { on === false ? closePR(true) : openPR() },
  get failed() { return S.failed }, get map() { return S.map }, _state: S, _pr: PR
};

/* ---------- "How to move" help: a small ? button on the map, content follows the device + mode ---------- */
(function () {
  var wrap = document.getElementById('mapWrap'); if (!wrap) return;
  var touch = matchMedia('(pointer: coarse)').matches, dev = touch ? 'phone' : 'computer';
  var ROWS = {
    flat: {
      computer: [['Move', 'Click and drag'], ['Zoom', 'Hold Ctrl/⌘ + scroll, or + / −'], ['Tilt', 'Right-click + drag up/down'], ['Rotate', 'Right-click + drag left/right'], ['Face north', 'Compass ▲'], ['3D', 'Tap 3D to fly in and tilt; again for flat']],
      phone: [['Move', 'Two fingers (or ⛶ full screen for one)'], ['Zoom', 'Pinch, or + / −'], ['Tilt', 'Two-finger drag up/down'], ['Rotate', 'Two-finger twist'], ['Face north', 'Compass ▲'], ['3D', 'Tap 3D to fly in and tilt; again for flat']]
    },
    photo: {
      computer: [['Move', 'Click and drag'], ['Zoom', 'Scroll wheel'], ['Tilt', 'Ctrl + drag up/down (or middle-click drag)'], ['Rotate', 'Ctrl + drag left/right (or right-click drag)'], ['Leave', '✕ Flat map, top right']],
      phone: [['Move', 'One finger'], ['Zoom', 'Pinch'], ['Tilt', 'Two-finger drag up/down'], ['Rotate', 'Two-finger twist'], ['Leave', '✕ Flat map, top right']]
    }
  };
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sj-help'; btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<b>?</b><span>Controls</span>';
  var pan = document.createElement('div'); pan.className = 'sj-helpp'; pan.hidden = true; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', 'Map controls');
  wrap.appendChild(btn); wrap.appendChild(pan);
  function mode() { return wrap.classList.contains('pr') ? 'photo' : 'flat' }
  function paint() {
    var m = mode();
    pan.innerHTML = '<div class="sjh-top"><b>' + (m === 'photo' ? '3D photo' : 'Map') + ' controls</b><button type="button" class="sjh-x" aria-label="Close">×</button></div>' +
      '<div class="sjh-seg">' + ['phone', 'computer'].map(function (d) { return '<button type="button" data-d="' + d + '" class="' + (d === dev ? 'on' : '') + '">' + (d === 'phone' ? '📱 Phone' : '💻 Computer') + '</button>' }).join('') + '</div>' +
      '<dl>' + ROWS[m][dev].map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>' }).join('') + '</dl>' +
      '<p class="sjh-tip">Tap a pin, then 🚶 for the walk from the house.' + (m === 'flat' ? ' <b>3D photo</b> (top left) shows the real city in 3D.' : '') + '</p>';
  }
  function show(on) { pan.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); btn.classList.remove('nudge'); if (on) { paint(); try { localStorage.setItem('sjMapHelpSeen', '1') } catch (e) { } } }
  btn.addEventListener('click', function (e) { e.stopPropagation(); SJ.buzz && SJ.buzz(6); show(pan.hidden) });
  pan.addEventListener('click', function (e) {
    e.stopPropagation();
    var d = e.target.closest('[data-d]'); if (d) { dev = d.dataset.d; paint(); return }
    if (e.target.closest('.sjh-x')) show(false);
  });
  /* repaint when switching between flat and 3D photo */
  new MutationObserver(function () { if (!pan.hidden) paint() }).observe(wrap, { attributes: true, attributeFilter: ['class'] });
  var seen = false; try { seen = !!localStorage.getItem('sjMapHelpSeen') } catch (e) { }
  if (!seen) btn.classList.add('nudge');
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pan.hidden) show(false) });
})();
