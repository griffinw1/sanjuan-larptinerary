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
  $$('.layerswitch button').forEach(function (b) { b.classList.toggle('on', (b.dataset.layer === 'sat') === S.sat); b.addEventListener('click', layerClick) });
  $('#mapCard').addEventListener('click', cardClick);
  $('#mapRoute').addEventListener('click', function (e) { if (e.target.closest('[data-r="clear"]')) { SJ.buzz(6); clearRoute() } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.fs) setFs(false) });
  document.addEventListener('sj:tab', function () { if (S.fs && SJ.cur() !== 'map-tab') setFs(false) });
  new MutationObserver(function () { if (S.ready) restyle() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  stage.dataset.on = '1';
}
function railClick(e) { var b = e.target.closest('[data-fly]'); if (!b || S.failed) return; SJ.buzz(6); fly(b.dataset.fly) }
function layerClick() { if (S.failed) return; SJ.buzz(8); setSat(this.dataset.layer === 'sat') }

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
  var b3 = $('.sj-ctl [data-c="3d"]'); if (b3) { var t = S.d3 && S.map && S.map.getPitch() > 5 && !S.sat; b3.textContent = '3D'; b3.classList.toggle('on', !!t); b3.title = t ? 'Back to a flat map' : 'Tilt and show buildings in 3D'; b3.setAttribute('aria-label', b3.title); b3.setAttribute('aria-pressed', t ? 'true' : 'false') }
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
  if (fit) { closeCard(); frame(id === 'all' ? 'all' : 'day') }
  var on = $('#mapDays .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
}
function fly(id) {
  if (!S.ready) { S.pending = id; return }
  if (id === '__metro' || id === '__all') { setFilter('all', false); closeCard(); frame(id === '__all' ? 'all' : 'metro'); return }
  var p = BY[id]; if (!p) return;
  if (!shown(p)) setFilter('all', false);
  openCard(id, false);
  move({ center: [p.lng, p.lat], zoom: p.zoom || 15, bearing: S.map.getBearing(), offset: off() });
  var c = $('#mapRail [data-fly="' + id + '"]'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
}

/* ---------- card ---------- */
function openCard(id, nudge) {
  var p = BY[id]; if (!p) return;
  if (S.open && markers[S.open]) markers[S.open].getElement().classList.remove('on');
  S.open = id; if (markers[id]) markers[id].getElement().classList.add('on');
  var c = $('#mapCard'); c.hidden = false;
  c.innerHTML = '<button class="mc-x tap" data-r="close" aria-label="Close">×</button><div class="mc-body"></div><div class="mc-route"></div>';
  c.scrollTop = 0; paintBody(); paintRoute(); pill();
  if (nudge && S.map) { var pt = S.map.project([p.lng, p.lat]), h = $('#mapWrap').offsetHeight; if (pt.y > h - cardPad() || pt.y < 60) S.map.easeTo({ center: [p.lng, p.lat], offset: off(), duration: reduce ? 0 : 500 }) }
}
function closeCard() {
  if (S.open && markers[S.open]) markers[S.open].getElement().classList.remove('on');
  S.open = null; var c = $('#mapCard'); if (c) { c.hidden = true; c.innerHTML = '' }
  pill();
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
  var b = new window.maplibregl.LngLatBounds(); r.feature.geometry.coordinates.forEach(function (c) { b.extend(c) });
  var cam = m.cameraForBounds(b, { padding: pad(), maxZoom: 17, bearing: m.getBearing() }); if (!cam) return;
  cam.padding = { top: 0, left: 0, right: 0, bottom: 0 }; cam.pitch = Math.min(m.getPitch(), pitchFor(cam.zoom));
  if (reduce) m.jumpTo(cam); else m.flyTo(Object.assign({ duration: 1000, essential: false }, cam));
}
function clearRoute() { S.route = null; var s = S.map && S.map.getSource('sj-route'); if (s) s.setData(empty()); pill(); var on = $$('#mapCard .mbtn.on'); on.forEach(function (b) { b.classList.remove('on') }) }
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
  $$('.layerswitch button').forEach(function (b) { b.classList.toggle('on', (b.dataset.layer === 'sat') === on) });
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
  paintCtl();
  if (m) setTimeout(function () { m.resize() }, 40);
  if (!on) setTimeout(function () { var w = $('#mapWrap'); if (w && SJ.cur() === 'map-tab') w.scrollIntoView({ block: 'nearest', behavior: 'instant' }) }, 60);
}

window.SJMap3D = {
  open: open, fly: fly, setFilter: function (id) { setFilter(id, true) }, fullscreen: setFs, rings: setRings,
  get failed() { return S.failed }, get map() { return S.map }, _state: S
};
