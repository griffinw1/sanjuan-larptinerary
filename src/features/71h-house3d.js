/* 71h-house3d: the house in 3D, at real scale, in The House tab (above the flat floor plan).
   Three.js r160 (jsdelivr, SRI-pinned), loaded only when the block scrolls near the screen or you tap "Load".

   What's measured and what's guessed (full notes + numbers in _loop/HOUSE3D.md):
   - MEASURED from Google Photorealistic 3D Tiles (sampled heights on a 0.5 m grid around 2157 Calle Loíza, Dec 7 2026, then
     0.05 m transects across every wall): footprint (main body 8.45 x 12.75 m + a 4.75 x 1.65 m stone block at the front-right),
     the west side door's one-storey canopy, height 6.1 m (flat roof),
     the lots' 6° rotation (back of the house faces ~6° east of north, the street side ~186°), the gaps to both neighbours
     (~6.5 m each side), the front pad depth, where Calle Loíza runs, and every neighbouring building (boxes in NB, heights
     to 0.5 m). The tiles are older than the renovation: they show a grey house and a grass backyard, no pool.
   - FROM THE NEWEST SATELLITE VIEW (Griffin's top-down, Dec 2026, scaled to the measured 8.1 m roof): the backyard
     layout (M.yard). Patio across the full width behind the house, turf pad + pergola in its east half; a mesh fence
     across the yard; the pool zone across the back of the lot with the pool (long axis front-to-back) west of centre;
     loungers on the strip east of the pool against a light-blue back building; a driveway strip down the east side;
     the roof's dark disc + two units.
   - FROM THE LISTING PHOTOS: facade colours and windows (exterior_1), the blue back wall (backyard_2), the mural on the
     west wall (pool_1, pool_4), fountain planter on the back wall (pool_2), loungers + umbrella (pool_2, pool_3), hedges.
   - GOOGLE EARTH 3D (older imagery, shape cues only): the canopy is terracotta, the back building has a white roll-up
     garage door, east-facade upper windows at ~20/45/85% from the front, back-facade openings.
   - INTERIOR (round 5): rooms are the floor plan's metric layout (70-floorplan SV: 28 units = 1 m), placed from the photos;
     furniture is FURN (70-floorplan) at real sizes: king 1.93 x 2.03 m, queen 1.52 x 2.03 m, twin 0.97 x 1.91 m mattresses,
     counters 0.9 m, doors 0.8 m x 2.05 m, ceilings ~2.8 m. Walk-through: first person at 1.6 m, guided stops (STOPS) or
     free walk (WASD / pad), walls + furniture block you (rec.walls / rec.solid).
   - GUESSED (shown with "?"): the side doors' exact spots, whether the driveway is covered, room order along the halls,
     the stairs, washer/dryer, the closet, what the roof units are, BBQ.
   No per-frame canvas text, renders only when something changes, respects reduced motion. */
var SJ = window.SJ; if (!SJ) return;
var L = SJ.T && SJ.T.house_layout; if (!L || !L.floors) return;
var esc = SJ.esc;
var THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';
var THREE_SRI = 'sha384-qOkzR5Ke/XkQxuGVJ9hpFEpDlcoLtWwVYhnJf06cLIZa2vaIptSqaubivErzmD5O';
var MB = 'media/house3d/';
var DEG = Math.PI / 180;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var COARSE = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
try { var COARSE_MQ = matchMedia('(pointer:coarse)'); (COARSE_MQ.addEventListener ? COARSE_MQ.addEventListener('change', function (e) { COARSE = e.matches }) : COARSE_MQ.addListener(function (e) { COARSE = e.matches })) } catch (e) {}

/* ---------- measurements (metres, house frame: u = across the facade, west → east; v = front → back) ---------- */
var M = {
  rot: 6,                                   /* the back of the house faces 6° east of north */
  /* round 5: fine height transects through the Google 3D tiles (0.05 m steps, wall = first sample 3 m above the ground) */
  body: { u0: -4.25, u1: 4.2, v0: -5.55, v1: 7.2 },
  stone: { u0: -0.55, u1: 4.2, v0: -7.2, v1: -5.55 },
  canopy: { u0: -5.0, v0: 1.5, v1: 4.7, h: 3.3 },  /* one-storey terracotta lean-to over the west side door (tiles + Google Earth) */
  h: 6.1, f2: 3.1, wall: 2.8,
  lot: { u0: -5.3, u1: 7.3, v0: -13.5, v1: 24.0 },
  /* backyard, measured off the newest satellite view (Griffin's top-down, scaled to the 8.1 m roof): patio across the full
     width behind the house, pool zone across the back behind a mesh fence, driveway strip down the east side */
  yard: {
    u0: -4.25,                                 /* the yard's west wall (mural), in line with the house's west wall */
    drive: { u0: 4.1, v1: 14.6 }, hedge: { u0: 4.3, u1: 5.0 },
    fence: 15.0, gate: [2.5, 3.5],
    gazebo: { u0: 1.1, u1: 3.9, v0: 8.7, v1: 12.8 },
    pool: { u0: -2.1, u1: 1.6, v0: 16.0, v1: 23.0 },
    annex: { u0: 3.9, u1: 7.3, v0: 15.0, v1: 21.5 },
    loungers: [17.3, 18.3, 19.3], lu: 2.9
  },
  road: { v0: -25, v1: -15.5 }, walk: { v0: -15.5, v1: -13.5 },
  beach: { bearing: 342, m: 440 }           /* Parque Barbosa beach from trip.json places */
};
/* neighbour buildings sampled from the 3D tiles: [u0, v0, u1, v1, height] */
var NB = [[7,-13,12,-12,6.5],[12,-13,13,-12,5.0],[13,-13,14,-12,2.0],[-16,-13,-15,-11,7.5],[8,-12,9,-11,3.0],[12,-12,13,-11,2.5],[-19,-11,-16,-10,8.5],[-16,-11,-15,-9,6.0],[-20,-10,-18,-9,8.0],[-18,-10,-16,-9,7.0],[-22,-9,-20,-8,8.5],[-20,-9,-16,-8,7.0],[-16,-9,-15,-8,3.5],[-21,-8,-19,-7,2.5],[-19,-8,-15,-7,6.0],[-15,-8,-11,-7,3.5],[15,-8,16,-7,3.0],[18,-8,20,-7,3.0],[-19,-7,-18,-6,3.0],[-18,-7,-10,-6,6.0],[14,-7,20,-6,6.0],[24,-8,25,-5,3.0],[-10,-7,-9,-5,3.0],[20,-7,22,-5,2.5],[-20,-6,-19,-5,4.0],[11,-6,20,-5,6.0],[7,-6,11,-4,2.5],[-23,-5,-20,-4,2.0],[-20,-5,-19,-4,4.5],[19,-5,20,-4,4.0],[20,-5,25,-4,2.0],[25,-8,26,-3,6.0],[-11,-6,-10,-3,4.5],[-23,-4,-22,-3,2.0],[-21,-4,-19,-3,2.5],[7,-4,10,-3,2.0],[10,-4,11,-3,4.5],[-23,-3,-19,-2,2.5],[8,-3,10,-2,2.5],[25,-3,26,-2,5.0],[-11,-3,-10,-1,4.0],[10,-3,11,-1,4.0],[19,-3,20,-1,3.5],[-25,-2,-19,-1,2.5],[-19,-6,-11,0,6.0],[11,-5,19,0,6.0],[-25,-1,-20,0,2.5],[-20,-1,-19,0,4.5],[10,-1,11,0,3.5],[19,-1,20,0,5.0],[25,-2,26,1,4.0],[19,0,20,1,4.0],[22,-4,25,2,2.0],[-24,0,-20,2,3.0],[19,1,20,2,2.0],[10,0,19,3,6.0],[-11,1,-10,3,3.5],[25,1,26,3,5.5],[-21,2,-20,3,1.5],[-20,0,-11,4,6.0],[-11,3,-10,4,4.0],[10,3,11,4,3.5],[19,2,20,5,3.0],[25,3,26,5,3.0],[-20,4,-19,5,5.0],[-19,4,-11,5,6.0],[-20,5,-19,6,2.5],[10,5,11,6,4.5],[25,5,26,6,4.5],[11,3,19,7,6.0],[-19,5,-11,7,6.5],[10,6,11,7,2.0],[19,6,20,7,3.0],[-25,7,-24,8,6.5],[-24,7,-23,8,3.0],[-19,7,-18,8,3.0],[-18,7,-16,8,6.5],[-16,7,-14,8,3.0],[-14,7,-13,8,6.5],[-13,7,-11,8,3.0],[11,7,13,8,3.0],[16,7,17,8,2.5],[-24,8,-23,9,3.5],[-23,10,-22,12,8.5],[-22,11,-21,12,3.0],[-23,12,-22,13,7.5],[-24,13,-23,14,7.5],[-23,13,-22,14,6.5],[-25,14,-24,15,7.0],[23,14,25,15,1.5],[9,15,10,16,2.5],[16,15,26,16,2.0],[-25,17,-24,18,2.5],[-23,17,-18,18,2.0],[-10,17,-9,18,2.5],[-8,17,-7,18,1.5],[16,16,26,19,2.5],[-23,18,-17,19,2.5],[-11,18,-7,19,2.5],[7,16,13,20,2.5],[-25,18,-23,20,5.5],[-22,19,-17,20,2.5],[-11,19,-10,20,4.0],[-10,19,-8,20,3.0],[-14,18,-12,21,2.5],[-23,19,-22,21,4.0],[17,19,26,21,2.5],[-11,20,-9,21,4.5],[-9,20,-7,21,3.0],[-25,20,-23,22,6.0],[-22,20,-16,22,2.5],[7,20,12,22,2.5],[-23,21,-22,22,4.5],[-13,21,-12,22,2.5],[-11,21,-8,22,4.0],[-8,21,-7,22,2.5],[18,21,25,22,2.5],[-25,22,-16,23,3.0],[-15,22,-13,23,1.5],[-13,22,-12,23,4.0],[-11,22,-8,23,4.5],[-8,22,-7,23,3.0],[7,22,10,23,2.5],[22,22,24,23,2.5],[-25,23,-16,24,2.5],[-16,23,-13,24,4.0],[-12,23,-10,24,4.0],[-10,23,-8,24,3.0],[7,23,9,24,2.5],[9,23,10,24,1.5],[19,23,20,24,1.5],[21,23,26,24,3.0],[-17,24,-13,25,4.0],[-12,24,-11,25,3.5],[-11,24,-8,25,2.5],[7,24,10,25,3.5],[10,24,17,25,2.5],[17,24,21,25,3.5],[21,24,26,25,2.5],[-25,24,-17,26,2.5],[-17,25,-13,26,3.5],[-12,25,1,26,2.5],[4,25,6,26,3.0],[6,25,16,26,2.0],[16,25,17,26,3.5],[17,25,19,26,5.0],[19,25,26,26,2.5],[-25,26,-24,27,4.0],[-24,26,-13,27,2.5],[-12,26,0,27,2.5],[16,26,17,27,4.5],[17,26,19,27,5.5],[19,26,20,27,3.5],[-25,27,-23,28,3.5],[-23,27,-13,28,2.5],[-12,27,0,28,2.0],[16,27,18,28,4.0],[18,27,20,28,5.0],[5,26,16,29,2.5],[-25,28,-24,29,3.5],[-24,28,-13,29,2.5],[-12,28,-2,29,2.0],[16,28,19,29,3.5],[19,28,20,29,4.5],[20,26,26,30,2.5],[5,29,18,30,2.5],[18,29,20,30,3.5],[-25,29,-13,31,3.0],[-12,29,-2,31,2.5],[5,30,19,31,2.5],[19,30,20,31,3.5],[20,30,21,31,2.5],[22,30,26,32,2.5],[-25,31,-13,32,2.5],[-12,31,0,32,2.5],[-25,32,4,33,2.5],[22,32,26,33,2.0],[-25,33,-14,34,3.0],[-13,33,3,34,2.5],[23,33,26,34,2.5],[5,31,18,35,2.5],[-25,34,-24,35,3.5],[-24,34,-14,35,2.5],[22,34,26,35,2.5],[5,35,8,36,2.5],[8,35,13,36,4.0],[13,35,14,36,5.5],[14,35,15,36,4.0],[15,35,18,36,5.0],[23,35,26,36,2.5],[-13,34,3,37,3.0],[-25,35,-23,37,3.5],[-23,35,-14,37,2.5],[7,36,8,37,2.5],[8,36,18,37,5.5],[18,36,19,37,3.0],[23,36,26,37,3.0]];

/* ---------- the floor plan's geometry (70-floorplan), stretched onto the measured footprint ---------- */
var FP = window.SJFloorplan && window.SJFloorplan.FLOORS;
var SV = (window.SJFloorplan && window.SJFloorplan.SV) || { x0: 10, x1: 246.6, y0: 40, y1: 443.2 };
var FURN = (window.SJFloorplan && window.SJFloorplan.FURN) || {};
function U(x) { return M.body.u0 + (x - SV.x0) / (SV.x1 - SV.x0) * (M.body.u1 - M.body.u0) }
function V(y) { return M.stone.v0 + (y - SV.y0) / (SV.y1 - SV.y0) * (M.body.v1 - M.stone.v0) }
/* the west part of the front is set back (measured): anything left of the stone block starts at body.v0 */
function clampFront(u0, u1, v0) { return (u0 < M.stone.u0 - 0.05 && v0 < M.body.v0) ? M.body.v0 : v0 }

var ROOMS = {};
L.floors.forEach(function (f) { f.rooms.forEach(function (r) { ROOMS[r.id] = { r: r, floor: f.id } }) });
function whoOf(id) { var R = ROOMS[id]; var w = R && R.r.who; if (!w) return ''; if (Array.isArray(w)) w = w.map(function (x) { return (SJ.PBY && SJ.PBY[x] && SJ.PBY[x].name) || x }).join(', '); return String(w) }
function meIn(id) {
  var me = SJ.who && SJ.who(), p = me && SJ.PBY && SJ.PBY[me]; if (!p) return false;
  var w = whoOf(id).replace(/\(.*?\)/g, ''); if (!w) return false;
  return w.split(/\s*(?:,|\+|&| and )\s*/).some(function (n) { return n.trim().toLowerCase() === String(p.name).toLowerCase() });
}

/* ---------- colours (sampled from the listing photos) ---------- */
var COL = {
  ochre: '#D99A45', ochreShade: '#C48742', stone: '#D9C6AC', roof: '#CFCAC2', blueWall: '#1E86BD', turf: '#86A33A',
  water: '#3FB3D6', coping: '#EDE6DC', patio: '#E8E1DB', concrete: '#BDB4A8', road: '#5A6268', walk: '#C9C2B8',
  gate: '#F4F4F2', shutter: '#F6F6F3', glass: '#7FB8CF', hedge: '#4F7A3C', pergola: '#5B4A3F', umbrella: '#C8463A',
  lounger: '#F2F2F0', pot: '#EFEBE6', planter: '#D8D2C8', nb: '#F1EEE9', nbDark: '#1C3644', fence: '#1E2226'
};
function css(name, fb) { try { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb } catch (e) { return fb } }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }

/* ---------- load three ---------- */
var tP = null;
function loadThree() {
  if (window.THREE && window.THREE.WebGLRenderer) return Promise.resolve(window.THREE);
  if (tP) return tP;
  tP = new Promise(function (res, rej) {
    var s = document.createElement('script'); s.src = THREE_URL; s.async = true; s.integrity = THREE_SRI; s.crossOrigin = 'anonymous';
    s.onload = function () { window.THREE ? res(window.THREE) : rej(new Error('three missing')) };
    s.onerror = function () { tP = null; s.remove(); rej(new Error('three failed to load')) };
    document.head.appendChild(s);
  });
  return tP;
}
function webgl() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))) } catch (e) { return false } }

/* ---------- sun position (NOAA approximation) for San Juan, Mon Mar 8 2027 (AST = UTC-4) ---------- */
var SUN_LAT = 18.4496, SUN_LNG = -66.0470;
function sunAt(hourLocal) {
  var d = Date.UTC(2027, 2, 8, 0, 0, 0) / 864e5 + 2440587.5 + (hourLocal + 4) / 24, T = (d - 2451545) / 36525;
  var L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, Mn = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  var C = Math.sin(Mn * DEG) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mn * DEG) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mn * DEG) * 0.000289;
  var lam = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * DEG);
  var eps = 23 + (26 + ((21.448 - T * (46.815 + T * (0.00059 - T * 0.001813)))) / 60) / 60 + 0.00256 * Math.cos((125.04 - 1934.136 * T) * DEG);
  var dec = Math.asin(Math.sin(eps * DEG) * Math.sin(lam * DEG));
  var y = Math.pow(Math.tan(eps * DEG / 2), 2);
  var eqt = 4 / DEG * (y * Math.sin(2 * L0 * DEG) - 2 * e * Math.sin(Mn * DEG) + 4 * e * y * Math.sin(Mn * DEG) * Math.cos(2 * L0 * DEG) - 0.5 * y * y * Math.sin(4 * L0 * DEG) - 1.25 * e * e * Math.sin(2 * Mn * DEG));
  var tst = ((hourLocal + 4) * 60 + eqt + 4 * SUN_LNG) % 1440, ha = (tst / 4 < 0 ? tst / 4 + 180 : tst / 4 - 180) * DEG, la = SUN_LAT * DEG;
  var cz = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), zen = Math.acos(Math.max(-1, Math.min(1, cz)));
  var az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(la) * Math.cos(zen) - Math.sin(dec)) / (Math.cos(la) * Math.sin(zen))))) / DEG;
  az = ha > 0 ? (az + 180) % 360 : (540 - az) % 360;
  return { az: az, el: 90 - zen / DEG };
}
var SUNS = [[8, '8 AM'], [11, '11 AM'], [14, '2 PM'], [16, '4 PM'], [18, '6 PM']];
function compass(b) { return ['north', 'NNE', 'NE', 'ENE', 'east', 'ESE', 'SE', 'SSE', 'south', 'SSW', 'SW', 'WSW', 'west', 'WNW', 'NW', 'NNW'][Math.round(((b % 360) + 360) % 360 / 22.5) % 16] }

/* ---------- state ---------- */
var VIEWS = { out: 'Outside', lift: 'Lift floors', f2: 'Upstairs', f1: 'Downstairs' };
var S = { view: SJ.LS.get('sjH3View', 'out'), sel: null, sun: SJ.LS.get('sjH3Sun', 16), built: false, loading: false, failed: false, fs: false, ui: false, nolock: false, escT: -1e9, selfExit: false };   /* ui: something on screen needs the cursor; nolock: this browser won't lock the pointer → drag to look */
var FINE = !!(window.matchMedia && matchMedia('(pointer:fine)').matches) && !COARSE;
function gameMouse() { var W = R && R.walk; return !!(FINE && W && W.mode === 'free' && !W.over && !R.ginPanel && !S.ui) }   /* playing with a mouse: captured look, the dot aims, a click = E */
function aimOn() { return gameMouse() }
if (!VIEWS[S.view]) S.view = 'out';
if (!SUNS.some(function (s) { return s[0] === S.sun })) S.sun = 16;
var R = null; /* the live renderer record */

/* ---------- DOM ---------- */
function build() {
  var w = document.createElement('div'); w.id = 'sjHouse3d'; w.className = 'h3-wrap';
  w.innerHTML = '<div class="sec-head"><div class="eyebrow">Measured from Google\'s 3D map · real scale</div><h2>The house in 3D</h2>' +
    '<p>Footprint, height, the lot and the neighbours come from Google\'s 3D tiles. The yard layout comes from the newest satellite view, the rooms and furniture from the listing photos at real sizes. Tap <b>Walk through</b> to walk it at eye height. Anything with a <b class="fp-q">?</b> is a guess.</p></div>' +
    '<div class="h3-card card">' +
    '<div class="h3-seg" role="tablist" aria-label="What to show">' + Object.keys(VIEWS).map(function (k) {
      return '<button type="button" role="tab" class="h3-segb tap" data-h3v="' + k + '">' + VIEWS[k] + '</button>' }).join('') + '<i class="h3-thumb" aria-hidden="true"></i></div>' +
    '<div class="h3-body"><div class="h3-col">' +
    '<div class="h3-stage" tabindex="-1">' +
    '<div class="h3-poster"><div class="h3-ph" aria-hidden="true">' + posterSVG() + '</div><button type="button" class="btn tap h3-load">Load the 3D house</button><span class="h3-small">~170 KB, loads only when you scroll here</span></div>' +
    '<div class="h3-labels" aria-hidden="true"></div><i class="h3-dot" aria-hidden="true"></i><button type="button" class="h3-act tap" hidden><kbd>E</kbd><span></span></button>' +
    '<div class="h3-comp" aria-hidden="true"><svg viewBox="-30 -30 60 60" class="h3-rose"><g class="h3-needle"><path d="M0 -22 L6 0 L0 -4 L-6 0 Z" class="nn"/><path d="M0 22 L6 0 L0 4 L-6 0 Z" class="ns"/><text y="-9" x="0" class="nt" transform="translate(0 -15)">N</text></g><g class="h3-sea"><circle cx="0" cy="-25" r="3.2"/></g></svg></div><button type="button" class="h3-beach tap" data-h3c="beach" aria-label="Walk to the beach, 440 metres">Walk to the beach <small>440 m</small></button>' +
    '<div class="h3-tools">' +
    '<button type="button" class="h3-tb tap" data-h3t="in" aria-label="Zoom in">+</button>' +
    '<button type="button" class="h3-tb tap" data-h3t="out" aria-label="Zoom out">−</button>' +
    '<button type="button" class="h3-tb tap" data-h3t="left" aria-label="Turn left">⟲</button>' +
    '<button type="button" class="h3-tb tap" data-h3t="right" aria-label="Turn right">⟳</button>' +
    '<button type="button" class="h3-tb tap" data-h3t="fs" aria-label="Full screen">⛶</button></div>' +
    '<div class="h3-walk" hidden><div class="h3-wtop"><b class="h3-wt"></b><span class="h3-ws"></span><span class="h3-wd" hidden><i class="h3-wdbar"><i></i></i><span class="h3-wdt"></span></span></div>' +
    '<div class="h3-joy" aria-hidden="true"><i></i></div><button type="button" class="h3-jump tap" aria-label="Jump">⤒<span>Jump</span></button>' +
    '<div class="h3-wbar"><button type="button" class="h3-wb tap" data-h3w="back" aria-label="Previous stop">‹ Back</button><span class="h3-wn"></span>' +
    '<button type="button" class="h3-wb tap pri" data-h3w="next" aria-label="Next stop">Next ›</button><button type="button" class="h3-wb tap" data-h3w="free">End tour</button><button type="button" class="h3-wb tap pri h3-wstand" data-h3w="stand">Stand up</button><button type="button" class="h3-wb tap h3-wun" data-h3w="unstick" title="Get unstuck (U)" aria-label="Get unstuck (U)"><span class="h3-wunl">Get unstuck</span><span class="h3-wuns" aria-hidden="true">Unstuck</span></button><button type="button" class="h3-wb tap h3-wov" data-h3w="over" aria-pressed="false">Map</button>' +
    '<button type="button" class="h3-wb tap" data-h3w="exit" aria-label="Leave the walk-through">✕</button></div></div>' +
    '<div class="h3-cams"><button type="button" class="h3-cb tap h3-cbw" data-h3c="walk">Walk through</button><button type="button" class="h3-cb tap" data-h3c="front">Street</button><button type="button" class="h3-cb tap" data-h3c="yard">Yard</button><button type="button" class="h3-cb tap" data-h3c="top">Top</button></div>' +
    '<div class="h3-hint" aria-live="polite"></div>' +
    '<button type="button" class="h3-x tap" aria-label="Exit full screen">✕</button>' +
    '</div>' +
    '<div class="h3-sun" role="group" aria-label="Sun position"><span class="h3-sunlab">Sun on Mon Mar 8</span><div class="h3-sunb">' + SUNS.map(function (s) {
      return '<button type="button" class="h3-sb tap" data-h3s="' + s[0] + '">' + s[1] + '</button>' }).join('') + '</div><span class="h3-sunread"></span></div>' +
    '</div><div class="h3-info" aria-live="polite"></div></div>' +
    '<details class="h3-src"><summary class="tap">What\'s measured, what\'s a guess</summary>' + srcTable() + '</details>' +
    '</div>';
  return w;
}
function posterSVG() {
  return '<svg viewBox="0 0 320 200" class="h3-psvg"><path d="M40 150 L160 190 L290 140 L170 104 Z" class="pa"/><path d="M110 98 L170 118 L170 160 L110 140 Z" class="pb"/><path d="M170 118 L215 104 L215 146 L170 160 Z" class="pc"/><path d="M110 98 L155 84 L215 104 L170 118 Z" class="pd"/><path d="M196 128 L250 112 L270 120 L216 137 Z" class="pe"/></svg>';
}
function srcTable() {
  var rows = [
    ['Footprint: main body 8.45 × 12.75 m + a 4.75 × 1.65 m stone block at the front-right', 'Google 3D tiles, 0.05 m transects across each wall. About ±0.15 m', 'm'],
    ['Height 6.1 m, flat roof, 2 floors (ceilings ~2.8 m)', 'Google 3D tiles; ceilings from the photos (door tops, AC units)', 'm'],
    ['Faces the street at ~186° (back of the house ~6° east of north)', 'Google 3D tiles + OSM', 'm'],
    ['Neighbours and their heights', 'Google 3D tiles', 'm'],
    ['Street, front pad, gaps to both neighbours, the west canopy (~3.3 m)', 'Google 3D tiles + OSM + Google Earth', 'm'],
    ['Backyard layout: patio full width, pool zone across the back, gazebo east of the back door, driveway down the east side', 'Newest satellite view (top-down), scaled to the measured roof. About ±0.5 m', 'm'],
    ['Facade colours, windows, loggia, gates', 'Listing photo (front) + Google Earth', 'p'],
    ['Room sizes, beds, furniture, kitchens: real sizes, placed from the photos', 'Listing photos. Mattresses at US sizes (king 1.93 × 2.03 m, queen 1.52 × 2.03 m, twin 0.97 × 1.91 m)', 'p'],
    ['Mural, fence, loungers, fountain, hedges, gazebo chairs, back wall colour', 'Listing photos (yard + pool). The 3D tiles show grass here, so they predate the pool', 'p'],
    ['The back building is the garage', 'Google Earth (older imagery: a roll-up door) + the listing says garage', 'g'],
    ['Stairs: one enclosed straight flight, 0.94 m wide, 16 risers × 18.4 cm, 27 cm treads, wood handrail on the left, door on the left at the top', 'Listing photo (stairs_1) + standard step sizes', 'p'],
    ['Where the stairs are (east wall, door B off the driveway), room order along the halls, side door spots, bathrooms, closet', 'Guess (the floor plan below)', 'g'],
    ['What the roof units are, BBQ, washer/dryer, the downstairs fridge, back door', 'Guess (listed, never photographed)', 'g'],
    ['Walk to the beach: 438 m from the front gate, west on Calle Loíza, north up Avenida Las Américas, across the coast road to the water', 'OSM street lines (the same route as the trip\'s walking directions), on the east sidewalk', 'm'],
    ['Street buildings: outlines, heights, roof colours', 'OSM outlines; heights from Google 3D tiles (80th percentile over each roof); roof colour = median of the tiles seen from above', 'm'],
    ['Shoreline, sand width (about 20–30 m), palms behind the sand, park, courts, track', 'Tiles from above, sand vs water every 4 m; palms = tree peaks of 4 m+ in the tiles; park outlines from OSM', 'm'],
    ['Wall colours, windows, parked cars, street lights along the walk, crossings, the sea floor, waves', 'Stand-ins. Only one street light is mapped here; no lifeguard stand or beach chairs are mapped, so none are drawn', 'g']
  ];
  return '<table class="h3-tab"><tbody>' + rows.map(function (r) {
    return '<tr><td>' + esc(r[0]) + '</td><td><span class="h3-tag ' + r[2] + '">' + ({ m: 'Measured', p: 'Photos', g: 'Guess' })[r[2]] + '</span> ' + esc(r[1]) + '</td></tr>' }).join('') +
    '</tbody></table><p class="h3-foot">Google 3D tiles: sampled through Cesium on a 0.5 m grid, accurate to about ±0.5 m. Sun positions are computed for San Juan on Mar 8, 2027. Map data © OpenStreetMap contributors.</p>';
}

/* ---------- the scene ---------- */
function makeScene(T, stage) {
  var canvas = document.createElement('canvas'); canvas.className = 'h3-cv';
  stage.insertBefore(canvas, stage.firstChild);
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 2 : 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  var scene = new T.Scene();
  var cam = new T.PerspectiveCamera(38, 1, 0.5, 600);
  var world = new T.Group(); scene.add(world);
  var root = new T.Group(); root.rotation.y = -M.rot * DEG; world.add(root);   /* house frame → true north */
  var rec = { T: T, renderer: renderer, scene: scene, cam: cam, root: root, canvas: canvas, stage: stage, mats: {}, pick: [], occ: [], labels: [], night: [], groups: {}, anim: null, solid: {}, walls: { f1: [], f2: [] } };

  /* materials */
  function mat(key, col, o) { o = o || {}; var m = new T.MeshStandardMaterial({ color: col, roughness: o.r != null ? o.r : 0.92, metalness: 0, transparent: !!o.t, opacity: o.t || 1, emissive: o.em || 0x000000, side: o.ds ? T.DoubleSide : T.FrontSide, map: o.map || null }); if (o.t && o.ds) m.forceSinglePass = true; /* transparent+DoubleSide: one pass, no per-frame program re-check */ rec.mats[key] = m; return m }
  var tl = new T.TextureLoader();
  var stoneTex = tl.load(MB + 'stone.webp', function () { req(rec) }); stoneTex.wrapS = stoneTex.wrapT = T.MirroredRepeatWrapping; stoneTex.colorSpace = T.SRGBColorSpace; stoneTex.repeat.set(2.2, 1.6);
  var muralTex = tl.load(MB + 'mural.webp', function () { req(rec) }); muralTex.colorSpace = T.SRGBColorSpace;
  mat('ochre', COL.ochre); mat('stone', '#ffffff', { map: stoneTex }); mat('roof', COL.roof); mat('blue', COL.blueWall);
  mat('turf', COL.turf); mat('water', COL.water, { r: 0.15, t: 0.92, em: 0x000000 }); mat('coping', COL.coping); mat('patio', COL.patio);
  mat('concrete', COL.concrete); mat('ground', '#C7BBA6'); mat('road', COL.road); mat('walk', COL.walk); mat('gate', COL.gate); mat('shutter', COL.shutter);
  mat('glass', COL.glass, { r: 0.2, t: 0.55 }); mat('hedge', COL.hedge); mat('pergola', COL.pergola); mat('umbrella', COL.umbrella, { ds: 1 });
  mat('lounger', COL.lounger); mat('pot', COL.pot); mat('planter', COL.planter); mat('nb', COL.nb); mat('fence', COL.fence, { t: 0.55, ds: 1 });
  mat('post', '#2B2B2B'); mat('mural', '#ffffff', { map: muralTex, r: 0.85 }); mat('wallIn', '#F3EEE6'); mat('slab', '#E9E3DA');
  mat('bed', '#F7F5F0'); mat('pillow', '#E3DED6'); mat('sofa', '#8C8F93'); mat('wood', '#B08A62'); mat('counter', '#D9D2C6'); mat('tank', '#2F3B44');
  /* interior finishes, sampled from the listing photos */
  mat('bedframe', '#D9D5CE'); mat('duvetG', '#8B8694'); mat('plaid', '#F1F0EC'); mat('throw', '#2E2E30'); mat('plank', '#D8C19C'); mat('white', '#F4F3F0');
  mat('black', '#232325'); mat('sofaD', '#55585E'); mat('sofaB', '#CDBFA9'); mat('tufted', '#D6C9B3'); mat('yellow', '#E7B32E'); mat('marble', '#EFEDE8', { r: 0.35 });
  mat('honey', '#B8692A', { r: 0.6 }); mat('tan', '#C9A274', { r: 0.5 }); mat('tileW', '#F1F0EA', { r: 0.4 }); mat('steelDark', '#6E7377', { r: 0.4 }); mat('glassDark', '#2B3238', { r: 0.2 });
  mat('blackGlass', '#121314', { r: 0.15 }); mat('blacksteel', '#2E2F31', { r: 0.4 }); mat('vanity', '#3B3532'); mat('mirror', '#C7D2D8', { r: 0.1 }); mat('curtain', '#1E1E20', { ds: 1 });
  mat('navy', '#23395B', { ds: 1 }); mat('navyBed', '#2E3550'); mat('metalG', '#7E858C', { r: 0.5 }); mat('teal', '#3F8F8A'); mat('green', '#5E9A62'); mat('rug', '#D8CFC0');
  mat('steel', '#BCC0C4', { r: 0.35 }); mat('lime', '#A9C93B'); mat('shade', '#F3E7CC', { em: 0x000000 }); mat('wicker', '#6E5048'); mat('cushion', '#D9CFC2'); mat('fabric', '#7C5D58', { t: 0.9, ds: 1 }); mat('terracotta', '#B5603E');
  var mz = document.createElement('canvas'); mz.width = mz.height = 64; var mc = mz.getContext('2d'); mc.fillStyle = '#F2F1EC'; mc.fillRect(0, 0, 64, 64); mc.fillStyle = '#1C1C1C';
  for (var mi = 0; mi < 4; mi++) for (var mj = 0; mj < 4; mj++) { mc.beginPath(); mc.arc(mi * 16 + 8, mj * 16 + 8, 2.6, 0, 7); mc.fill() } /* b&w mosaic (f2_kitchen_2) */
  var mosT = new T.CanvasTexture(mz); mosT.wrapS = mosT.wrapT = T.RepeatWrapping; mosT.repeat.set(8, 16); mosT.colorSpace = T.SRGBColorSpace; mat('fl_mosaic', '#ffffff', { map: mosT, r: 0.5 });
  mat('backBlue', '#3E80CC'); mat('bulb', '#FFE6A8', { em: 0x000000 }); mat('palm', '#3F7A3A'); mat('step', '#D3CFC8'); mat('rail', '#5B3A28', { r: 0.6 }); mat('doorLeaf', '#7B5B42', { r: 0.7 });
  ['bed', 'living', 'kitchen', 'bath', 'stairs', 'hall', 'util', 'balcony'].forEach(function (k) { mat('fl_' + k, '#ffffff') });
  mat('sel', '#E8705A', { em: 0x5a1e14 }); mat('mine', '#E3638C', { em: 0x40101e });

  function box(w, h, d, m, x, y, z, parent, o) {
    var g = new T.BoxGeometry(Math.max(w, 0.01), Math.max(h, 0.01), Math.max(d, 0.01));
    var me = new T.Mesh(g, typeof m === 'string' ? rec.mats[m] : m); me.position.set(x, y, z);
    me.castShadow = !(o && o.noCast); me.receiveShadow = true;
    (parent || root).add(me); return me;
  }
  /* house-frame helpers: u,v → x,z  (x = u, z = -v) */
  function slab(u0, u1, v0, v1, y0, y1, m, parent, o) { return box(u1 - u0, y1 - y0, v1 - v0, m, (u0 + u1) / 2, (y0 + y1) / 2, -(v0 + v1) / 2, parent, o) }
  rec.slab = slab;

  /* ---- ground, street, lot ---- */
  var site = new T.Group(); root.add(site); rec.groups.site = site;
  var street = rec.street = [];   /* hidden while the beach walk's own street is showing */
  var gs = slab(-60, 60, -45, 60, -0.12, -0.02, 'ground', site, { noCast: 1 }); gs.name = 'ground'; street.push(gs);
  street.push(slab(-60, 60, M.road.v0, M.road.v1, -0.02, 0.0, 'road', site, { noCast: 1 }));
  for (var i = -58; i < 60; i += 6) street.push(slab(i, i + 3, -20.4, -20.2, 0.0, 0.01, 'coping', site, { noCast: 1 }));   /* centre line */
  street.push(slab(-60, 60, M.walk.v0, M.walk.v1, 0.0, 0.12, 'walk', site, { noCast: 1 }));
  var lot = M.lot, Y = M.yard;
  slab(lot.u0, Y.drive.u0, lot.v0, M.body.v1, 0.0, 0.06, 'concrete', site, { noCast: 1 });          /* front pad + west passage */
  var drv = slab(Y.drive.u0, lot.u1, lot.v0, M.body.v1, 0.0, 0.07, mat('drive', '#A7A29A'), site, { noCast: 1 }); drv.userData.fp = 'odrive';
  slab(Y.hedge.u1, lot.u1, M.body.v1, Y.drive.v1, 0.0, 0.07, 'drive', site, { noCast: 1 }).userData.fp = 'odrive';
  slab(Y.u0, Y.hedge.u0, M.body.v1, Y.fence, 0.0, 0.08, 'patio', site, { noCast: 1 });                /* patio, full width behind the house */
  var enc = slab(Y.u0, Y.annex.u0, Y.fence, lot.v1, 0.0, 0.07, 'turf', site, { noCast: 1 }); enc.userData.fp = 'opool';
  /* boundary walls (blue, 2.6 m): west passage, the yard's west wall (mural), the back wall, the east line */
  var bw = 0.2, SW = rec.walls.site = [];
  function solid(u0, u1, v0, v1) { SW.push([u0, u1, v0, v1]) }
  [[lot.u0 - bw, lot.u0, -5.6, M.body.v1 + bw], [lot.u0 - bw, Y.u0, M.body.v1, M.body.v1 + bw], [Y.u0 - bw, Y.u0, M.body.v1, lot.v1 + bw],
   [Y.u0 - bw, lot.u1 + bw, lot.v1, lot.v1 + bw], [lot.u1, lot.u1 + bw, -5.1, lot.v1 + bw]].forEach(function (b) {
    var m = slab(b[0], b[1], b[2], b[3], 0, 2.6, 'blue', site); rec.occ.push(m); solid(b[0], b[1], b[2], b[3]) });
  /* front: white gate on the west passage (A), grey gate on the east driveway (B), low ochre wall at the east line */
  /* Street View (Dec 2024) + listing photo: two white gates on the ochre front line, one each side of the house, no door
     on the street face. Drawn open (leaves swung in against the side walls) so the way in reads. */
  function gate(u0, u1, v, leaves) {
    slab(u0 - 0.08, u0 + 0.08, v - 0.08, v + 0.08, 0, 2.25, 'gate', site); slab(u1 - 0.08, u1 + 0.08, v - 0.08, v + 0.08, 0, 2.25, 'gate', site);
    var w = (u1 - u0 - 0.16) / leaves;
    [[u0 + 0.1, 1], [u1 - 0.1, -1]].slice(0, leaves).forEach(function (h) {
      slab(h[0] - 0.025, h[0] + 0.025, v + 0.1, v + 0.1 + w, 0.08, 1.95, 'gate', site);
      slab(h[0] - 0.035, h[0] + 0.035, v + 0.1 + w * 0.3, v + 0.1 + w * 0.7, 1.95, 2.08, 'gate', site);   /* the arched top, stepped */
    });
  }
  gate(lot.u0, M.body.u0 - 0.11, M.body.v0, 1);
  gate(M.body.u1 + 0.11, lot.u1, M.body.v0, 2);
  slab(lot.u0 + 0.05, M.body.u0 - 0.16, lot.v0, M.body.v0 + 0.3, 0.06, 0.075, mat('path', '#E4DDD0'), site, { noCast: 1 });   /* walk to the front gate */
  slab(lot.u1, lot.u1 + 0.2, lot.v0 + 2, -5.1, 0, 1.4, 'ochre', site);
  slab(lot.u0 - 0.2, lot.u0, lot.v0 + 2, -5.6, 0, 1.2, 'blue', site);
  /* utility pole + wire (front photo) */
  var pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 9, 8), rec.mats.wood); pole.position.set(6.6, 4.5, 14.3); pole.castShadow = true; site.add(pole);
  rec.labels.push({ id: 'street', p: [0, 0.4, 19.8], t: 'Calle Loíza', cls: 'st', views: 'out lift' });

  /* ---- yard: layout from the newest satellite view (Griffin's top-down), details from the listing photos ---- */
  var yard = new T.Group(); root.add(yard); rec.groups.yard = yard;
  /* pool: long axis front-to-back, west of centre at the back of the lot */
  var P = Y.pool;
  [slab(P.u0 - 0.3, P.u1 + 0.3, P.v0 - 0.3, P.v1 + 0.3, 0.07, 0.11, 'coping', yard, { noCast: 1 })].forEach(function (m) { m.userData.fp = 'opool' });
  var water = slab(P.u0, P.u1, P.v0, P.v1, 0.11, 0.115, 'water', yard, { noCast: 1 }); water.userData.fp = 'opool'; rec.water = water;
  rec.poolRect = P; solid(P.u0 - 0.3, P.u1 + 0.3, P.v0 - 0.3, P.v1 + 0.3);
  /* fountain planter: stepped block on the back wall, centred on the pool (pool_2) */
  var pc = (P.u0 + P.u1) / 2;
  slab(pc - 1.1, pc + 1.1, lot.v1 - 0.75, lot.v1, 0, 0.55, 'planter', yard).userData.fp = 'opool'; solid(pc - 1.1, pc + 1.1, lot.v1 - 0.75, lot.v1);
  slab(pc - 0.45, pc + 0.45, lot.v1 - 0.75, lot.v1, 0.55, 0.95, 'planter', yard).userData.fp = 'opool';
  [-0.85, -0.45, 0.45, 0.85].forEach(function (d, k) { var p = new T.Mesh(new T.ConeGeometry(0.22, 0.7 + (k % 2) * 0.25, 6), rec.mats.palm); p.position.set(pc + d, 0.95, -(lot.v1 - 0.38)); p.castShadow = true; yard.add(p) });
  /* the peacock mural on the yard's west wall, facing the pool (pool_1: looking west, the head is at the patio end) */
  var MW = { u: Y.u0, v0: Y.fence + 0.3, v1: lot.v1 - 0.3, h: 2.6 };
  var mp = new T.Mesh(new T.PlaneGeometry(MW.v1 - MW.v0, MW.h - 0.08), rec.mats.mural);
  mp.position.set(MW.u + 0.012, MW.h / 2, -(MW.v0 + MW.v1) / 2); mp.rotation.y = Math.PI / 2; mp.userData.fp = 'omural'; mp.receiveShadow = true; yard.add(mp);
  /* plants along the mural's base (pool_1) */
  for (var pv = MW.v0 + 0.6; pv < MW.v1; pv += 1.3) { var pl = new T.Mesh(new T.IcosahedronGeometry(0.28, 0), rec.mats.palm); pl.position.set(Y.u0 + 0.35, 0.25, -pv); pl.scale.y = 0.8; yard.add(pl) }
  /* black mesh pool fence across the yard, gate at the east end (pool_4) */
  [[Y.u0, Y.gate[0]], [Y.gate[1], Y.annex.u0]].forEach(function (s) {
    solid(s[0], s[1], Y.fence - 0.05, Y.fence + 0.05);
    var f = new T.Mesh(new T.PlaneGeometry(s[1] - s[0], 1.2), rec.mats.fence); f.position.set((s[0] + s[1]) / 2, 0.6, -Y.fence); yard.add(f);
    for (var u = s[0]; u <= s[1] + 0.01; u += 1.6) { var p = slab(u - 0.03, u + 0.03, Y.fence - 0.03, Y.fence + 0.03, 0, 1.25, 'post', yard); p.castShadow = false }
  });
  /* 3 loungers on the strip east of the pool, heads against the back building, feet to the pool (pool_2, pool_3) */
  Y.loungers.forEach(function (v) {
    var g = new T.Group(); g.position.set(Y.lu, 0, -v); g.rotation.y = -Math.PI / 2; yard.add(g);
    box(0.65, 0.08, 1.9, 'lounger', 0, 0.34, 0, g); box(0.65, 0.08, 0.7, 'lounger', 0, 0.62, -0.95, g).rotation.x = 0.85;
    [[-0.28, 0.8], [0.28, 0.8], [-0.28, -0.8], [0.28, -0.8]].forEach(function (q) { box(0.05, 0.32, 0.05, 'post', q[0], 0.16, q[1], g) });
    g.children.forEach(function (c) { c.userData.fp = 'opool' });
  });
  var um = new T.Group(); um.position.set(Y.annex.u0 - 0.6, 0, -(Y.loungers[Y.loungers.length - 1] + 1.4)); yard.add(um);
  var umC = new T.Mesh(new T.ConeGeometry(1.4, 0.55, 8, 1, true), rec.mats.umbrella); umC.position.y = 2.35; umC.castShadow = true; um.add(umC);
  box(0.06, 2.4, 0.06, 'post', 0, 1.2, 0, um); um.children.forEach(function (c) { c.userData.fp = 'opool' }); rec.occ.push(umC);
  pot(Y.u0 + 0.7, Y.fence - 0.8, 'palm', yard);
  /* the single-storey light-blue back building east of the pool: louvred window + rules signs face the loungers (pool_3, backyard_2) */
  var A = Y.annex;
  var ann = slab(A.u0, A.u1, A.v0, A.v1, 0, 2.9, rec.mats.annex || mat('annex', '#8FBCD8'), yard); rec.occ.push(ann); ann.userData.fp = 'oannex'; solid(A.u0, A.u1, A.v0, A.v1);
  /* white roll-up garage door on its south face, toward the driveway (Google Earth, older imagery) */
  slab(A.u0 + 1.55, A.u1 - 0.3, A.v0 - 0.06, A.v0 - 0.01, 0, 2.3, 'white', yard, { noCast: 1 }).userData.fp = 'oannex';
  for (var gr = 0; gr < 9; gr++) slab(A.u0 + 1.55, A.u1 - 0.3, A.v0 - 0.075, A.v0 - 0.06, 0.2 + gr * 0.24, 0.215 + gr * 0.24, 'steelDark', yard, { noCast: 1 });
  for (var lv = 0; lv < 8; lv++) slab(A.u0 - 0.06, A.u0 - 0.01, 18.0, 18.8, 0.9 + lv * 0.16, 0.98 + lv * 0.16, 'shutter', yard, { noCast: 1 });
  slab(A.u0 - 0.04, A.u0 - 0.01, 19.3, 19.8, 1.2, 1.7, 'umbrella', yard, { noCast: 1 });
  slab(A.u0 + 0.6, A.u0 + 1.5, A.v0 - 0.05, A.v0 - 0.01, 0, 2.1, 'shutter', yard, { noCast: 1 });
  /* patio: turf pad + pergola (gazebo) in the east half, close to the house (the framed square on the satellite) */
  var G = Y.gazebo;
  slab(G.u0, G.u1, G.v0, G.v1, 0.08, 0.11, 'turf', yard, { noCast: 1 }).userData.fp = 'oyard';
  var pg = new T.Group(); yard.add(pg);
  var q0 = G.u0 + 0.55, q1 = G.u1 - 0.5, w0 = G.v0 + 0.55, w1 = G.v1 - 0.55, qc = (q0 + q1) / 2, wc = (w0 + w1) / 2;
  [[q0, w0], [q1, w0], [q0, w1], [q1, w1]].forEach(function (q) { box(0.12, 2.6, 0.12, 'pergola', q[0], 1.3, -q[1], pg); solid(q[0] - 0.06, q[0] + 0.06, q[1] - 0.06, q[1] + 0.06) });
  /* seating under the pergola (backyard_1): 3 mauve-brown wicker tub chairs (~0.7 x 0.65 x 0.75 m) round a small square wicker
     table (~0.55 x 0.45 m), and a fabric shade panel hanging on the pergola's north side */
  var sc = new T.Group(); pg.add(sc);
  var tbl = box(0.55, 0.45, 0.55, 'wicker', qc, 0.08 + 0.225, -wc, sc); solid(qc - 0.3, qc + 0.3, wc - 0.3, wc + 0.3);
  [200, 320, 80].forEach(function (a) {
    var r = 0.85, cu = qc + Math.sin(a * DEG) * r, cv = wc + Math.cos(a * DEG) * r, ch = new T.Group(); ch.position.set(cu, 0.08, -cv); ch.rotation.y = -a * DEG; sc.add(ch);
    var base = new T.Mesh(new T.CylinderGeometry(0.33, 0.3, 0.4, 18), rec.mats.wicker); base.position.y = 0.2; ch.add(base);
    var back = new T.Mesh(new T.CylinderGeometry(0.36, 0.34, 0.36, 18, 1, true, Math.PI * 0.2, Math.PI * 1.6), rec.mats.wicker); back.position.y = 0.58; ch.add(back); back.material.side = T.DoubleSide;
    var cu2 = new T.Mesh(new T.CylinderGeometry(0.29, 0.29, 0.07, 18), rec.mats.cushion); cu2.position.y = 0.43; ch.add(cu2);
    ch.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } });
    solid(cu - 0.33, cu + 0.33, cv - 0.33, cv + 0.33);
  });
  box(q1 - q0 - 0.1, 1.5, 0.02, 'fabric', qc, 1.85, -(w1 - 0.02), pg);
  box(0.14, 0.1, w1 - w0 + 0.3, 'pergola', q0, 2.62, -wc, pg); box(0.14, 0.1, w1 - w0 + 0.3, 'pergola', q1, 2.62, -wc, pg);
  for (var s = 0; s < 7; s++) box(q1 - q0 + 0.2, 0.08, 0.08, 'pergola', qc, 2.72, -(w0 + 0.1 + s * (w1 - w0 - 0.2) / 6), pg);
  var canopy = box(q1 - q0 + 0.1, 0.02, w1 - w0 + 0.1, new T.MeshStandardMaterial({ color: '#E9E4D6', transparent: true, opacity: 0.55, roughness: 1 }), qc, 2.78, -wc, pg);
  canopy.castShadow = true; pg.children.forEach(function (c) { c.userData.fp = 'oyard' }); rec.occ.push(canopy);
  [[qc, G.v0 - 0.1], [qc, G.v1 + 0.1]].forEach(function (q) { pot(q[0], q[1], 'hedge', yard) });
  /* hedges: along the house's back wall east of the back door, and between the patio and the driveway */
  slab(Y.hedge.u0 - 2.6, Y.hedge.u0, M.body.v1, M.body.v1 + 0.6, 0, 1.0, 'hedge', yard); solid(Y.hedge.u0 - 2.6, Y.hedge.u0, M.body.v1, M.body.v1 + 0.6);
  slab(Y.hedge.u0, Y.hedge.u1, M.body.v1, Y.drive.v1, 0, 1.15, 'hedge', yard).userData.fp = 'odrive'; solid(Y.hedge.u0, Y.hedge.u1, M.body.v1, Y.drive.v1);
  /* the west side door's terracotta lean-to canopy (tiles: a ~3.3 m one-storey shape at u -5.0, v 1.5..4.7; Google Earth: terracotta) */
  var Cn = M.canopy;
  slab(Cn.u0, M.body.u0, Cn.v0, Cn.v1, Cn.h - 0.12, Cn.h, 'terracotta', yard).userData.fp = 'ohouse';
  [Cn.v0 + 0.1, Cn.v1 - 0.1].forEach(function (v) { slab(Cn.u0, Cn.u0 + 0.1, v - 0.05, v + 0.05, 0, Cn.h - 0.12, 'white', yard); solid(Cn.u0, Cn.u0 + 0.1, v - 0.05, v + 0.05) });
  /* string lights: three runs across the patio */
  var bulbs = new T.InstancedMesh(new T.SphereGeometry(0.06, 6, 4), rec.mats.bulb, 60), bi = 0, dm = new T.Object3D();
  var wireM = new T.LineBasicMaterial({ color: '#333333', transparent: true, opacity: 0.6 }), runs = [[[Y.u0, 7.6, 2.9], [Y.hedge.u0, 10.5, 3.0]], [[Y.hedge.u0, 10.5, 3.0], [Y.u0, 13.4, 2.9]], [[Y.u0, 13.4, 2.9], [Y.hedge.u0, 14.8, 2.8]]];
  runs.forEach(function (r) {
    var pts = []; for (var k = 0; k <= 20; k++) {
      var t = k / 20, u = r[0][0] + (r[1][0] - r[0][0]) * t, v = r[0][1] + (r[1][1] - r[0][1]) * t, y = r[0][2] + (r[1][2] - r[0][2]) * t - Math.sin(t * Math.PI) * 0.55;
      pts.push(new T.Vector3(u, y, -v)); if (bi < 60) { dm.position.set(u, y - 0.08, -v); dm.updateMatrix(); bulbs.setMatrixAt(bi++, dm.matrix) }
    }
    yard.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), wireM));
  });
  bulbs.count = bi; yard.add(bulbs); rec.bulbs = bulbs;
  /* BBQ: listed, never photographed (guess) */
  var bbq = slab(Y.u0 + 0.15, Y.u0 + 0.85, 9.0, 10.0, 0, 0.95, 'post', yard); bbq.userData.fp = 'obbq'; solid(Y.u0 + 0.15, Y.u0 + 0.85, 9.0, 10.0);
  function pot(u, v, top, parent) {
    var p = new T.Mesh(new T.CylinderGeometry(0.42, 0.3, 0.75, 14), rec.mats.pot); p.position.set(u, 0.38, -v); p.castShadow = true; parent.add(p);
    var t = new T.Mesh(new T.IcosahedronGeometry(top === 'palm' ? 0.75 : 0.6, 0), rec.mats[top]); t.position.set(u, top === 'palm' ? 1.55 : 1.15, -v); t.scale.y = top === 'palm' ? 1.2 : 0.9; t.castShadow = true; parent.add(t);
  }

  /* ---- neighbours (3D tiles) ---- */
  var nbG = new T.BufferGeometry(), pos = [], nor = [], idx = [];
  var flags = [];
  function addBox(x0, x1, y0, y1, z0, z1) {
    var b = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    var o = pos.length / 3; pos.push.apply(pos, b.attributes.position.array); nor.push.apply(nor, b.attributes.normal.array);
    var blue = 0;
    for (var k = 0; k < b.attributes.position.count; k++) flags.push(blue);
    for (var k = 0; k < b.index.count; k++) idx.push(b.index.array[k] + o); b.dispose();
  }
  NB.forEach(function (b) { var cu = (b[0] + b[2]) / 2, cv = (b[1] + b[3]) / 2; if (Math.hypot(cu, (cv - 6) * 0.8) > 26) return; addBox(b[0], b[2], 0, b[4], -b[3], -b[1]) });
  nbG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); nbG.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); nbG.setIndex(idx);
  nbG.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(flags.length * 3), 3)); rec.nbFlags = flags;
  rec.mats.nb.vertexColors = true; rec.mats.nb.color.set('#ffffff');
  var nb = new T.Mesh(nbG, rec.mats.nb); nb.castShadow = true; nb.receiveShadow = true; root.add(nb); rec.occ.push(nb); rec.nb = nb;

  /* ---- the house ---- */
  buildHouse(T, rec, box, slab);

  /* ---- lights ---- */
  var hemi = new T.HemisphereLight(0xdff1ff, 0xb7a58a, 0.85); scene.add(hemi); rec.hemi = hemi;
  var amb = new T.AmbientLight(0xfff4e6, 0); scene.add(amb); rec.amb = amb;   /* indoor fill, only on in walk mode */
  var sun = new T.DirectionalLight(0xfff1dc, 2.4); sun.castShadow = true;
  sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  var sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
  sun.target.position.set(0, 0, -6); scene.add(sun); scene.add(sun.target); rec.sun = sun;
  var poolLight = new T.PointLight(0x7fe9ff, 0, 9, 1.6); poolLight.position.set((P.u0 + P.u1) / 2, 0.4, -(P.v0 + P.v1) / 2); root.add(poolLight); rec.poolLight = poolLight;
  var patioLight = new T.PointLight(0xffc56b, 0, 16, 1.4); patioLight.position.set(0.2, 2.6, -11); root.add(patioLight); rec.patioLight = patioLight;

  /* site labels */
  rec.labels.push({ id: 'opool', p: [(P.u0 + P.u1) / 2, 0.6, -(P.v0 + P.v1) / 2], t: 'Pool', views: 'out lift' });
  rec.labels.push({ id: 'omural', p: [M.yard.u0 + 0.3, 3.1, -19.5], t: 'Peacock mural', views: 'out lift' });
  rec.labels.push({ id: 'oyard', p: [2.5, 3.2, -10.75], t: 'Gazebo', views: 'out lift' });
  rec.labels.push({ id: 'odrive', p: [5.7, 1.2, -6], t: 'Driveway', q: 1, views: 'out', cls: 'minor' });
  rec.labels.push({ id: 'oannex', p: [5.6, 3.4, -18.2], t: 'Garage', q: 1, views: 'out', cls: 'minor' });
  rec.labels.push({ id: 'obbq', p: [M.yard.u0 + 0.5, 1.4, -9.5], t: 'BBQ', q: 1, views: 'out' });
  rec.labels.push({ id: 'tanks', p: [0.1, 7.6, 4.1], t: 'Water tank', q: 1, views: 'out' });
  rec.labels.push({ id: 'gateA', p: [-4.8, 2.4, 5.8], t: 'A', cls: 'en', views: 'out lift f1' });
  rec.labels.push({ id: 'gateAt', p: [-4.8, 3.2, 6.2], t: 'Front gate', views: 'out', cls: 'minor', occ: false });
  rec.labels.push({ id: 'gateB', p: [5.75, 2.4, 5.8], t: 'B', cls: 'en', views: 'out lift f1 f2' });
  rec.labels.push({ id: 'gateBt', p: [5.75, 3.2, 6.2], t: 'Driveway gate', views: 'out', cls: 'minor', occ: false });
  return rec;
}

/* the house: two floors + roof, the floor plan's rooms on the measured footprint */
function buildHouse(T, rec, box, slab) {
  var root = rec.root, B = M.body, St = M.stone;
  var f1 = new T.Group(), f2 = new T.Group(), roof = new T.Group();
  f1.position.y = 0.15; f2.position.y = M.f2;
  root.add(f1); root.add(f2); root.add(roof);
  rec.groups.f1 = f1; rec.groups.f2 = f2; rec.groups.roof = roof;
  var H = M.wall, T_EXT = 0.22, T_IN = 0.1;
  var fl = {};
  ['f1', 'f2'].forEach(function (fid) {
    var G = fid === 'f1' ? f1 : f2, F = FP && FP[fid];
    var walls = new T.Group(), deco = new T.Group(); G.add(walls); G.add(deco); fl[fid] = { G: G, walls: walls, deco: deco };
    G.userData.walls = walls; G.userData.deco = deco;
    /* floor slab (footprint) */
    var hole = fid === 'f2' && F && F.items.filter(function (i) { return i.kind === 'stairs' })[0];
    if (hole) { /* the stairwell is open from below */
      var hu0 = U(hole.x), hv0 = V(hole.y), hv1 = Math.min(V(hole.y + hole.h), STAIR.hi);
      slab(B.u0, hu0, B.v0, B.v1, -0.15, 0, 'slab', G, { noCast: 1 });
      slab(hu0, B.u1, B.v0, hv0, -0.15, 0, 'slab', G, { noCast: 1 });
      slab(hu0, B.u1, hv1, B.v1, -0.15, 0, 'slab', G, { noCast: 1 });
    } else slab(B.u0, B.u1, B.v0, B.v1, -0.15, 0, 'slab', G, { noCast: 1 });
    slab(St.u0, St.u1, St.v0, St.v1, -0.15, 0, 'slab', G, { noCast: 1 });
    if (!F) return;
    /* room floors */
    F.items.forEach(function (it) {
      var u0 = U(it.x), u1 = U(it.x + it.w), v0 = V(it.y), v1 = V(it.y + it.h);
      v0 = clampFront(u0, u1, v0);
      var m = it.id === 'f2kit' ? rec.mats.fl_mosaic : rec.mats['fl_' + it.kind] || rec.mats.fl_hall;
      it._m = { u0: u0, u1: u1, v0: v0, v1: v1 };
      if (it.kind === 'stairs' && fid === 'f2') { slab(u0 + 0.02, u1 - 0.02, STAIR.hi, v1 - 0.02, 0.0, 0.025, m, G, { noCast: 1 }); var lb = labelFor(it, fid); if (lb) rec.labels.push(lb); return }
      var t = slab(u0 + 0.02, u1 - 0.02, v0 + 0.02, v1 - 0.02, 0.0, 0.025, m, G, { noCast: 1 });
      var tap = it.room || it.space || it.bath || it.kind === 'util';
      if (tap) { t.userData.fp = it.id; t.userData.tile = 1; t.userData.kind = it.kind; rec.pick.push(t) }
      it._m = { u0: u0, u1: u1, v0: v0, v1: v1 };
      if (it.kind === 'stairs' && fid === 'f1') stairs(it._m);
      furniture(it, G, fid);
      var lab = labelFor(it, fid);
      if (lab) rec.labels.push(lab);
    });
    /* interior walls: every room edge that isn't the outline, minus door gaps and the open bar */
    var H2 = {}, V2 = {};
    function addSeg(map, k, a, b) { (map[k] = map[k] || []).push([Math.min(a, b), Math.max(a, b)]) }
    F.items.forEach(function (it) {
      if (it.kind === 'balcony') return;
      var x0 = it.x, x1 = it.x + it.w, y0 = it.y, y1 = it.y + it.h;
      if (y0 > SV.y0) addSeg(H2, y0, x0, x1); if (y1 < SV.y1) addSeg(H2, y1, x0, x1);
      if (x0 > SV.x0) addSeg(V2, x0, y0, y1); if (x1 < SV.x1) addSeg(V2, x1, y0, y1);
    });
    var gaps = (F.doors || []).concat(F.open || []);
    if (F.slider) gaps.push(F.slider);
    function cut(list, k, horiz) {
      list.sort(function (a, b) { return a[0] - b[0] });
      var merged = []; list.forEach(function (s) { var l = merged[merged.length - 1]; if (l && s[0] <= l[1] + 0.5) l[1] = Math.max(l[1], s[1]); else merged.push(s.slice()) });
      gaps.forEach(function (d) {
        var on = horiz ? (Math.abs(d[1] - k) < 1 && Math.abs(d[3] - k) < 1) : (Math.abs(d[0] - k) < 1 && Math.abs(d[2] - k) < 1);
        if (!on) return; var a = horiz ? Math.min(d[0], d[2]) : Math.min(d[1], d[3]), b = horiz ? Math.max(d[0], d[2]) : Math.max(d[1], d[3]);
        var out = []; merged.forEach(function (s) { if (b <= s[0] || a >= s[1]) out.push(s); else { if (a > s[0]) out.push([s[0], a]); if (b < s[1]) out.push([b, s[1]]) } }); merged = out;
      });
      return merged;
    }
    Object.keys(H2).forEach(function (k) {
      k = +k; cut(H2[k], k, true).forEach(function (s) {
        var v = V(k), u0 = U(s[0]), u1 = U(s[1]); if (u1 - u0 < 0.15) return;
        if (v < B.v0 + 0.05 && u1 <= St.u0 + 0.05) return; /* lies outside the set-back front */
        slab(u0, u1, v - T_IN / 2, v + T_IN / 2, 0, H, 'wallIn', walls).userData.nopick = 1; rec.walls[fid].push([u0, u1, v - T_IN / 2, v + T_IN / 2]);
      });
    });
    Object.keys(V2).forEach(function (k) {
      k = +k; cut(V2[k], k, false).forEach(function (s) {
        var u = U(k), v0 = V(s[0]), v1 = V(s[1]); v0 = clampFront(u - 0.01, u, v0); if (v1 - v0 < 0.15) return;
        slab(u - T_IN / 2, u + T_IN / 2, v0, v1, 0, H, 'wallIn', walls).userData.nopick = 1; rec.walls[fid].push([u - T_IN / 2, u + T_IN / 2, v0, v1]);
      });
    });
    /* door heads: interior doors are 2.05 m high (photos: door tops sit about 3/4 up the wall) */
    (F.doors || []).forEach(function (d) {
      if (d[1] === d[3]) slab(U(Math.min(d[0], d[2])), U(Math.max(d[0], d[2])), V(d[1]) - T_IN / 2, V(d[1]) + T_IN / 2, 2.05, H, 'wallIn', walls).userData.nopick = 1;
      else slab(U(d[0]) - T_IN / 2, U(d[0]) + T_IN / 2, V(Math.min(d[1], d[3])), V(Math.max(d[1], d[3])), 2.05, H, 'wallIn', walls).userData.nopick = 1;
    });
    /* slider = glass wall onto the loggia */
    if (F.slider) { var g = slab(U(F.slider[0]), U(F.slider[2]), V(F.slider[1]) - 0.03, V(F.slider[1]) + 0.03, 0, 2.3, 'glass', deco, { noCast: 1 }); g.userData.nopick = 1 }
    /* exterior walls with windows (front windows measured on the photo; sides/back from the floor plan, guessed) */
    extWalls(fid, F, walls, deco);
    if (fid === 'f1') entryDecor(F, G);
  });

  function extWalls(fid, F, walls, deco) {
    var up = fid === 'f2';
    /* each edge: [u0,v0,u1,v1, material, openings[[a,b,sill,head,kind]]] ; a/b measured along the edge from its first point */
    var front = (up ? [[-2.6, -1.29, 0.95, 2.2, 's']] : [[-2.76, -1.35, 1.0, 2.45, 's']]).map(function (o) { return [o[0] - B.u0, o[1] - B.u0, o[2], o[3], o[4]] });
    /* stone openings measured on the front photo as fractions of the block, re-applied to the 4.75 m measured width */
    var stoneOpen = up ? [[0.91, 2.18, 0.3, 2.55, 'loggia'], [2.54, 3.7, 0.3, 2.55, 'loggia']] : [[0.95, 2.41, 1.1, 2.75, 's'], [2.79, 4.13, 1.1, 2.75, 's']];
    var side = function (side) { /* windows from the floor plan lying on x = 10 / x = 350 / y = 440 */
      return (F.windows || []).filter(function (w) { return side === 'W' ? (w[0] === SV.x0 && w[2] === SV.x0) : side === 'E' ? (w[0] === SV.x1 && w[2] === SV.x1) : (w[1] === SV.y1 && w[3] === SV.y1) }).map(function (w) {
        if (side === 'N') return [U(Math.min(w[0], w[2])) - B.u0, U(Math.max(w[0], w[2])) - B.u0, 1.0, 2.3, 'g'];
        return [V(Math.min(w[1], w[3])) - B.v0, V(Math.max(w[1], w[3])) - B.v0, 1.0, 2.3, 'g'];
      }).filter(function (o) { return o[0] > 0.1 });
    };
    var doors = function (side) {
      return (F.entries || []).filter(function (e) { return e.side === side }).map(function (e) {
        var a = V(Math.min(e.y1, e.y2)), b = V(Math.max(e.y1, e.y2)); return [a - (side === 'L' ? B.v0 : B.v0), b - B.v0, 0, 2.15, 'd'] });
    };
    var Wd = up ? [] : doors('L'), Ed = up ? [] : doors('R');
    var edges = [
      [B.u0, B.v0, St.u0, B.v0, 'ochre', front],                         /* front, ochre half (set back) */
      [St.u0, St.v0, St.u1, St.v0, 'stone', stoneOpen],                    /* front, stone block */
      [St.u0, St.v0, St.u0, St.v1, 'stone', []],                           /* stone block's west face */
      [B.u0, B.v0, B.u0, B.v1, 'ochre', side('W').concat(Wd.map(function (d) { return [d[0], d[1], 0, 2.15, 'd'] }))],
      [St.u1, St.v0, St.u1, B.v1, 'ochre', side('E').map(function (o) { return [o[0] + (B.v0 - St.v0), o[1] + (B.v0 - St.v0), o[2], o[3], o[4]] }).concat(Ed.map(function (d) { return [d[0] + (B.v0 - St.v0), d[1] + (B.v0 - St.v0), 0, 2.15, 'd'] }))],
      [B.u0, B.v1, St.u1, B.v1, 'backBlue', side('N').concat(F.back ? [[U(F.back.x1) - B.u0, U(F.back.x2) - B.u0, 0, 2.15, 'd']] : [])]
    ];
    edges.forEach(function (e) {
      var horiz = e[1] === e[3], len = horiz ? e[2] - e[0] : e[3] - e[1], m = e[4];
      var ops = e[5].slice().sort(function (a, b) { return a[0] - b[0] }), at = 0, Hh = M.wall + (up ? 0 : 0.15);
      function piece(a, b, y0, y1, mm, par) {
        if (b - a < 0.02 || y1 - y0 < 0.02) return null;
        var mm2 = mm || m, p;
        if (horiz) p = slab(e[0] + a, e[0] + b, e[1] - T_EXT / 2, e[1] + T_EXT / 2, y0, y1, mm2, par || walls);
        else p = slab(e[0] - T_EXT / 2, e[0] + T_EXT / 2, e[1] + a, e[1] + b, y0, y1, mm2, par || walls);
        p.userData.nopick = 1; p.userData.ext = 1; rec.occ.push(p);
        if (!par) { /* white plaster on the inside face (photos: every room is painted white) */
          var sg = horiz ? (e[1] < 0 ? 1 : -1) : (e[0] < (B.u0 + St.u1) / 2 || (e[0] === St.u0 && e[1] === St.v0) ? 1 : -1), o0 = T_EXT / 2, sk;
          if (horiz) sk = slab(e[0] + a, e[0] + b, e[1] + sg * o0 - (sg < 0 ? 0.012 : 0), e[1] + sg * o0 + (sg > 0 ? 0.012 : 0), y0, y1, 'wallIn', walls);
          else sk = slab(e[0] + sg * o0 - (sg < 0 ? 0.012 : 0), e[0] + sg * o0 + (sg > 0 ? 0.012 : 0), e[1] + a, e[1] + b, y0, y1, 'wallIn', walls);
          sk.castShadow = false; sk.userData.nopick = 1;
        }
        if (y0 < 0.5 && !par) rec.walls[fid].push(horiz ? [e[0] + a, e[0] + b, e[1] - T_EXT / 2, e[1] + T_EXT / 2] : [e[0] - T_EXT / 2, e[0] + T_EXT / 2, e[1] + a, e[1] + b]);
        return p;
      }
      ops.forEach(function (o) {
        piece(at, o[0], 0, Hh); piece(o[0], o[1], 0, o[2]); piece(o[0], o[1], o[3], Hh); at = o[1];
        if (o[4] === 'd') return;
        if (o[4] === 'loggia') { /* open loggia: glass railing + recess */
          var r = piece(o[0] + 0.03, o[1] - 0.03, o[2], o[2] + 0.75, 'glass', deco); if (r) r.castShadow = false; return;
        }
        var gl = piece(o[0] + 0.04, o[1] - 0.04, o[2], o[3], 'glass', deco); if (gl) { gl.castShadow = false; gl.userData.win = 1; rec.night.push(gl) }
        if (o[4] === 's') { /* white louvred shutters (front photo) */
          var mid = (o[0] + o[1]) / 2, out = 0.14;
          [[o[0], mid - 0.02], [mid + 0.02, o[1]]].forEach(function (h) {
            var sh = horiz ? slab(e[0] + h[0], e[0] + h[1], e[1] - out - 0.03, e[1] - out + 0.03, o[2], o[3], 'shutter', deco) : null;
            if (sh) { sh.userData.nopick = 1; sh.castShadow = false }
          });
        }
      });
      piece(at, len, 0, Hh);
    });
    /* floor-edge band between floors + parapet on the roof (front) */
  }

  function stairs(m) { /* one straight enclosed flight rising toward the back (stairs_1: tiled treads, wall handrail on the left
                           going up, wall ahead at the top, door on the left). 16 risers ~0.184 m, 15 treads 0.27 m, 0.94 m clear */
    var n = 16, lo = STAIR.lo, hi = STAIR.hi, run = (hi - lo) / (n - 1), rise = (M.f2 - 0.15) / n, sg = new T.Group(), a = m.u0 + 0.05, b = M.body.u1 - 0.11;
    f1.add(sg);
    for (var k = 0; k < n - 1; k++) {
      slab(a, b, lo + k * run, lo + (k + 1) * run, 0, (k + 1) * rise, 'step', sg).userData.fp = 'f1st';
      slab(a, b, lo + k * run - 0.012, lo + k * run + 0.004, (k + 1) * rise - 0.03, (k + 1) * rise + 0.004, 'tileW', sg, { noCast: 1 }).userData.fp = 'f1st';
    }
    slab(a, b, hi - 0.02, hi, (n - 1) * rise, n * rise, 'step', sg).userData.fp = 'f1st';
    /* handrail: dark wood on the west wall, 0.9 m above the nosings, on 4 brackets */
    var slope = rise / run, L = (hi - lo) * Math.sqrt(1 + slope * slope) + 0.35, yMid = rise + (hi - lo) / 2 * slope + 0.9;
    var rl = box(0.045, 0.045, L, 'rail', a + 0.075, yMid, -(lo + hi) / 2, sg); rl.rotation.x = Math.atan(slope); rl.userData.fp = 'f1st';
    [0.1, 0.37, 0.63, 0.9].forEach(function (f) { var vv = lo + f * (hi - lo); box(0.07, 0.03, 0.03, 'metalG', a + 0.035, rise + (vv - lo) * slope + 0.86, -vv, sg, { noCast: 1 }) });
  }

  /* outside doors (floor plan entries): step, white frame, the leaf swung open inside, a wall lantern, a label.
     Street View (Dec 2024) + the listing photo: no door on the street face; both doors are on the sides, behind the gates. */
  function entryDecor(F, G) {
    (F.entries || []).forEach(function (e) {
      if (e.mark) return;
      var s = e.side === 'L' ? -1 : 1, W = s < 0 ? B.u0 : B.u1, a = V(Math.min(e.y1, e.y2)), b = V(Math.max(e.y1, e.y2)), o = W + s * 0.11, n = W - s * 0.11;
      function uu(x0, x1) { return [Math.min(x0, x1), Math.max(x0, x1)] }
      var st = uu(o, o + s * 0.6); slab(st[0], st[1], a - 0.15, b + 0.15, -0.15, -0.02, 'walk', G, { noCast: 1 });   /* step */
      var fr = uu(o, o + s * 0.04);
      slab(fr[0], fr[1], a - 0.07, a, -0.02, 2.2, 'white', G, { noCast: 1 }); slab(fr[0], fr[1], b, b + 0.07, -0.02, 2.2, 'white', G, { noCast: 1 });
      slab(fr[0], fr[1], a - 0.07, b + 0.07, 2.12, 2.24, 'white', G, { noCast: 1 });
      var lf = uu(o + s * 0.05, o + s * 0.1); slab(lf[0], lf[1], a - 0.07 - (b - a), a - 0.08, 0.02, 2.1, 'doorLeaf', G, { noCast: 1 });   /* swung right open, flat on the outside wall */
      slab(lf[0] + s * 0.02, lf[1] + s * 0.02, a - 0.2, a - 0.16, 0.95, 1.1, 'metalG', G, { noCast: 1 });
      var lu = o + s * 0.08; box(0.12, 0.22, 0.12, 'black', lu, 2.35, -(b + 0.28), G, { noCast: 1 }); box(0.13, 0.12, 0.08, 'bulb', lu, 2.33, -(b + 0.28), G, { noCast: 1 });
      rec.labels.push({ id: 'door' + e.t, p: [W + s * 0.9, 2.75, -(a + b) / 2], t: e.lab || e.t, views: 'out lift f1', cls: 'minor', q: e.q ? 1 : 0, occ: false });
    });
  }

  /* furniture: FURN (70-floorplan) in metres; centre u/v + extents w (along u) / d (along v); y up from the finished floor */
  function furniture(it, G, fid) {
    var BEDCOL = { f2r1: 'duvetG', f2r2: 'duvetG', f1r1: 'plaid', f1r4: 'plaid' };
    var L2 = FURN[it.id]; if (!L2) return;
    var m = it._m, g = new T.Group(); G.add(g);
    function bx(w, h, d, mm, u, y, v) { return box(w, h, d, mm, u, y, -v, g) }
    function cyl(r0, r1, h, mm, u, y, v, seg, open, t0, tl) { var c = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg || 16, 1, !!open, t0 || 0, tl || Math.PI * 2), typeof mm === 'string' ? rec.mats[mm] : mm); c.position.set(u, y, -v); g.add(c); return c }
    /* nearest wall of the room to a piece → its back; the front faces the other way */
    function near(p) { var d = { W: p.u - m.u0, E: m.u1 - p.u, S: p.v - m.v0, N: m.v1 - p.v }, k = 'W'; for (var q in d) if (d[q] < d[k]) k = q; return k }
    var OPP = { N: 'S', S: 'N', E: 'W', W: 'E' }, DIR = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] };
    function backSlab(p, side, th, y0, y1, mm, inset) { /* a slab on one side of the piece's footprint */
      var u0 = p.u - p.w / 2, u1 = p.u + p.w / 2, v0 = p.v - p.d / 2, v1 = p.v + p.d / 2; inset = inset || 0;
      if (side === 'N') return slab(u0 + inset, u1 - inset, v1 - th, v1, y0, y1, mm, g);
      if (side === 'S') return slab(u0 + inset, u1 - inset, v0, v0 + th, y0, y1, mm, g);
      if (side === 'E') return slab(u1 - th, u1, v0 + inset, v1 - inset, y0, y1, mm, g);
      return slab(u0, u0 + th, v0 + inset, v1 - inset, y0, y1, mm, g);
    }
    L2.forEach(function (p) {
      var w = p.w, d = p.d;
      switch (p.t) {
        case 'bed': {
          var hb = p.hb, along = hb === 'N' || hb === 'S', BS = { king: [1.93, 2.03], queen: [1.52, 2.03] }[p.s], mw = BS[0], ml = BS[1];
          var sh = DIR[OPP[hb]], cu = p.u + sh[0] * 0.025, cv = p.v + sh[1] * 0.025;   /* mattress sits off the headboard */
          bx(along ? mw + 0.07 : ml + 0.07, 0.3, along ? ml + 0.07 : mw + 0.07, 'bedframe', cu, 0.15, cv);
          bx(along ? mw : ml, 0.3, along ? ml : mw, BEDCOL[it.id] || 'bed', cu, 0.45, cv);
          /* pillows along the headboard, a folded throw at the foot */
          var hd = DIR[hb], ph = (ml / 2 - 0.25);
          [-0.25, 0.25].forEach(function (o) { var pu = cu + hd[0] * ph + (along ? o * mw * 1.2 : 0), pv = cv + hd[1] * ph + (along ? 0 : o * mw * 1.2); bx(along ? mw * 0.36 : 0.32, 0.14, along ? 0.32 : mw * 0.36, 'pillow', pu, 0.67, pv) });
          var fu = cu - hd[0] * (ml / 2 - 0.3), fv = cv - hd[1] * (ml / 2 - 0.3); bx(along ? mw + 0.02 : 0.45, 0.04, along ? 0.45 : mw + 0.02, it.id === 'f1r1' ? 'throw' : 'pillow', fu, 0.62, fv);
          /* headboard: white horizontal slats (f1_room1/2, f2_room1/2) or light vertical planks (f1_room4) */
          var hw = p.st === 'plank' ? 1.9 : (p.s === 'king' ? 2.6 : 2.3), wu = hb === 'E' ? p.u + p.w / 2 - 0.02 : hb === 'W' ? p.u - p.w / 2 + 0.02 : p.u, wv = hb === 'N' ? p.v + p.d / 2 - 0.02 : hb === 'S' ? p.v - p.d / 2 + 0.02 : p.v;
          if (p.st === 'plank') for (var k = 0; k < 9; k++) { var o2 = -hw / 2 + (k + 0.5) * hw / 9; bx(along ? hw / 9 - 0.015 : 0.04, 1.05, along ? 0.04 : hw / 9 - 0.015, 'plank', wu + (along ? o2 : 0), 0.83, wv + (along ? 0 : o2)) }
          else { /* slats stand off a darker backing so the gaps read (photos) */
            bx(along ? hw - 0.1 : 0.015, 0.8, along ? 0.015 : hw - 0.1, 'bedframe', wu + (hb === 'E' ? 0.01 : hb === 'W' ? -0.01 : 0), 0.98, wv + (hb === 'N' ? 0.01 : hb === 'S' ? -0.01 : 0));
            [0.72, 0.98, 1.24].forEach(function (y) { bx(along ? hw : 0.035, 0.19, along ? 0.035 : hw, 'white', wu - (hb === 'E' ? 0.02 : hb === 'W' ? -0.02 : 0), y, wv - (hb === 'N' ? 0.02 : hb === 'S' ? -0.02 : 0)) }) }
          break;
        }
        case 'shelf': bx(w, 0.035, d, p.lamp ? 'plank' : 'white', p.u, 0.55, p.v); if (p.lamp) { bx(w, 0.3, d, 'plank', p.u, 0.4, p.v); cyl(0.05, 0.07, 0.28, 'steel', p.u, 0.71, p.v, 10); var sh2 = cyl(0.11, 0.15, 0.2, 'shade', p.u, 0.94, p.v, 14, true); sh2.material.side = T.DoubleSide } break;
        case 'futon': case 'sofa': {
          var bk = OPP[p.f], mm2 = p.t === 'futon' ? 'black' : (p.c || 'sofaD'), long = (bk === 'N' || bk === 'S') ? w : d;
          bx(w, 0.42, d, mm2, p.u, 0.21, p.v);
          backSlab(p, bk, 0.22, 0.42, p.t === 'futon' ? 0.8 : 0.85, mm2);
          if (p.t === 'sofa' && long > 1.3) { var a1 = bk === 'N' || bk === 'S' ? 'W' : 'S', a2 = OPP[a1]; backSlab(p, a1, 0.16, 0.42, 0.62, mm2); backSlab(p, a2, 0.16, 0.42, 0.62, mm2) }
          break;
        }
        case 'ottoman': bx(w, 0.42, d, 'tufted', p.u, 0.21, p.v); break;
        case 'otable': cyl(p.r, p.r, 0.05, 'wood', p.u, p.h, p.v, 8); cyl(0.02, 0.02, p.h, 'black', p.u, p.h / 2, p.v, 6); plant(p.u, p.v, p.h + 0.025, 0.16); break;
        case 'stable': bx(w, p.h, d, 'black', p.u, p.h / 2, p.v); break;
        case 'rtable': cyl(p.r, p.r, 0.03, p.c || 'white', p.u, p.h, p.v, 24); cyl(0.035, 0.035, p.h, p.c ? p.c : 'white', p.u, p.h / 2, p.v, 8); cyl(p.r * 0.5, p.r * 0.55, 0.02, p.c || 'white', p.u, 0.01, p.v, 16); break;
        case 'chair': { bx(0.46, 0.05, 0.44, 'black', p.u, 0.45, p.v); backSlab({ u: p.u, v: p.v, w: 0.46, d: 0.46 }, OPP[p.f], 0.04, 0.5, 0.82, 'black', 0.02);
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.025, 0.43, 0.025, 'wood', p.u + q[0] * 0.17, 0.215, p.v + q[1] * 0.17) }); break; }
        case 'stool': cyl(0.19, 0.19, 0.05, 'yellow', p.u, 0.76, p.v, 16); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.025, 0.74, 0.025, 'black', p.u + q[0] * 0.13, 0.37, p.v + q[1] * 0.13) }); bx(0.3, 0.02, 0.02, 'black', p.u, 0.3, p.v - 0.13); break;
        case 'counter': bx(w, 0.86, d, p.c || 'white', p.u, 0.43, p.v); bx(w + 0.02, 0.04, d + 0.03, p.top || 'white', p.u, 0.88, p.v); break;
        case 'bartop': bx(w, 0.04, d, 'marble', p.u, p.y, p.v); bx(w, p.y - 0.9, 0.1, 'white', p.u, 0.9 + (p.y - 0.9) / 2, p.v + d / 2 - 0.35); break;
        case 'upper': bx(w, 0.75, d, p.c || 'white', p.u, 1.825, p.v); break;
        case 'splash': { var sp = bx(w, 0.53, d, 'tileW', p.u, 1.165, p.v); bx(w + 0.005, 0.03, d, 'black', p.u, 1.43, p.v); break; }
        case 'shelf2': bx(w, 0.04, d, p.c || 'white', p.u, p.y, p.v); break;
        case 'fridge': { bx(w, 1.78, d, p.c || 'steel', p.u, 0.89, p.v); var fr = OPP[near(p)], fd = DIR[fr];
          [0.65, 1.35].forEach(function (y) { bx(fd[0] ? 0.03 : 0.025, y < 1 ? 0.5 : 0.7, fd[1] ? 0.03 : 0.025, 'steel', p.u + fd[0] * (w / 2 + 0.02) + (fd[1] ? w * 0.3 : 0), y, p.v + fd[1] * (d / 2 + 0.02) + (fd[0] ? d * 0.3 : 0)) }); break; }
        case 'range': bx(w, 0.9, d, 'steel', p.u, 0.45, p.v); bx(w - 0.04, 0.012, d - 0.04, 'blackGlass', p.u, 0.906, p.v); break;
        case 'micro': bx(w, 0.3, d, 'steel', p.u, p.y + 0.15, p.v); break;
        case 'coffee': bx(0.2, 0.34, 0.24, 'black', p.u, 0.9 + 0.17, p.v); break;
        case 'sink': bx(w * 0.9, 0.012, d * 0.85, 'steelDark', p.u, 0.905, p.v); { var sd = DIR[near(p)]; cyl(0.015, 0.015, 0.3, 'steel', p.u + sd[0] * (w / 2 - 0.06), 1.05, p.v + sd[1] * (d / 2 - 0.06), 8) } break;
        case 'leaf': /* louvred door + glass transom (f2_kitchen_2); swung open against the west jamb so the walk-through doesn't pass through it */
          var hu = p.u - w / 2 + 0.03, cv = p.v + w / 2 + 0.03;
          bx(0.04, 2.05, w, 'white', hu, 1.025, cv); for (var lv = 0; lv < 9; lv++) bx(0.06, 0.02, w * 0.6, 'steelDark', hu, 1.1 + lv * 0.08, cv);
          bx(w, 0.35, 0.05, 'glass', p.u, 2.3, p.v); break;
        case 'shower': { bx(w, 0.05, d, 'white', p.u, 0.025, p.v); var cs = p.cs || 'E'; backSlab(p, cs, 0.02, 0.15, 2.0, 'curtain', 0.05); break; }
        case 'toilet': { var tb = OPP[p.f], td = DIR[tb]; bx(0.38, 0.4, 0.38, 'white', p.u, 0.2, p.v); bx(td[0] ? 0.18 : 0.4, 0.38, td[1] ? 0.18 : 0.4, 'white', p.u + td[0] * 0.27, 0.6, p.v + td[1] * 0.27); break; }
        case 'vanity': { bx(w, 0.8, d, 'vanity', p.u, 0.4, p.v); cyl(0.2, 0.15, 0.14, 'white', p.u, 0.87, p.v, 18); var vb = near(p);
          if (vb === 'E' || vb === 'W') bx(0.03, 0.75, 0.55, 'mirror', vb === 'E' ? m.u1 - 0.03 : m.u0 + 0.03, 1.45, p.v); else bx(0.55, 0.75, 0.03, 'mirror', p.u, 1.45, vb === 'N' ? m.v1 - 0.03 : m.v0 + 0.03); break; }
        case 'washer': { var ww = 0.6, wd = 0.62, wf = OPP[near(p)], wq = DIR[wf], wa = wf === 'N' || wf === 'S';
          bx(wa ? ww : wd, 0.85, wa ? wd : ww, 'white', p.u, 0.425, p.v); var dc = cyl(0.19, 0.19, 0.02, p.dry ? 'steelDark' : 'glassDark', p.u + wq[0] * (wa ? 0 : wd / 2 + 0.01), 0.45, p.v + wq[1] * (wa ? wd / 2 + 0.01 : 0), 20); if (wa) dc.rotation.x = Math.PI / 2; else dc.rotation.z = Math.PI / 2; break; }
        case 'shelves': bx(w, 1.9, d, 'white', p.u, 0.95, p.v); break;
        case 'dresser': bx(w, p.h, d, p.c || 'wood', p.u, p.h / 2, p.v); [0.2, 0.45, 0.7].forEach(function (y) { var df = DIR[OPP[near(p)]]; bx(df[0] ? 0.02 : w * 0.9, 0.015, df[1] ? 0.02 : d * 0.9, 'black', p.u + df[0] * w / 2, y * p.h / 0.8, p.v + df[1] * d / 2) }); break;
        case 'console': bx(w, p.h, d, p.c || 'white', p.u, (p.y || 0) + p.h / 2, p.v); break;
        case 'tv': bx(w, p.h, d, 'blackGlass', p.u, p.y, p.v); break;
        case 'rug': slab(p.u - w / 2, p.u + w / 2, p.v - d / 2, p.v + d / 2, 0.025, 0.04, 'rug', g, { noCast: 1 }); break;
        case 'plant': cyl(0.16, 0.12, 0.32, 'white', p.u, 0.16, p.v, 12); plant(p.u, p.v, 0.32, 0.3); break;
        case 'lamp': cyl(0.13, 0.15, 0.03, 'black', p.u, 0.015, p.v, 12); cyl(0.012, 0.012, 1.45, 'black', p.u, 0.73, p.v, 6); { var ls = cyl(0.16, 0.22, 0.28, 'shade', p.u, 1.5, p.v, 16, true); ls.material.side = T.DoubleSide } break;
        case 'curtain': bx(w, 2.2, d, 'navy', p.u, 1.2, p.v); break;
        case 'bunk': {
          var bl = 1.98, bw2 = 1.04, av = p.ax === 'v', W2 = av ? bw2 : bl, D2 = av ? bl : bw2;
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.045, 1.78, 0.045, 'metalG', p.u + q[0] * (W2 / 2 - 0.03), 0.89, p.v + q[1] * (D2 / 2 - 0.03)) });
          [0.28, 1.36].forEach(function (y) { bx(W2, 0.05, D2, 'metalG', p.u, y, p.v); bx(av ? 0.97 : 1.91, 0.17, av ? 1.91 : 0.97, 'navyBed', p.u, y + 0.11, p.v) });
          bx(av ? 0.03 : W2, 0.04, av ? D2 : 0.03, 'metalG', p.u + (av ? W2 / 2 - 0.03 : 0), 1.72, p.v + (av ? 0 : -(D2 / 2 - 0.03)));
          /* ladder on the room side */
          var lu = p.u + (av ? W2 / 2 : 0.55), lvv = p.v + (av ? 0.55 : -D2 / 2);
          [-0.2, 0.2].forEach(function (o) { bx(0.03, 1.6, 0.03, 'metalG', lu + (av ? 0 : o), 0.8, lvv + (av ? o : 0)) });
          [0.45, 0.75, 1.05].forEach(function (y) { bx(av ? 0.03 : 0.4, 0.025, av ? 0.4 : 0.03, 'metalG', lu, y, lvv) });
          break;
        }
      }
    });
    function plant(u, v, y, r) { var t = new T.Mesh(new T.IcosahedronGeometry(r, 0), rec.mats.palm); t.position.set(u, y + r * 0.8, -v); t.scale.y = 0.9; g.add(t) }
    g.traverse(function (c) { if (c.isMesh) { c.userData.fp = it.id; c.castShadow = false } });
    /* walk-mode obstacles: anything you can't walk through */
    var SOFT = { rug: 1, shelf: 1, tv: 1, upper: 1, splash: 1, bartop: 1, curtain: 1, shelf2: 1, micro: 1, sink: 1, coffee: 1, leaf: 1, plant: 0, lamp: 0 };
    L2.forEach(function (p) {
      if (SOFT[p.t]) return;
      var ww = p.w || (p.r ? p.r * 2 : 0.4), dd = p.d || (p.r ? p.r * 2 : 0.4);
      if (p.t === 'bunk') { ww = p.ax === 'v' ? 1.04 : 1.98; dd = p.ax === 'v' ? 1.98 : 1.04 }
      if (p.t === 'toilet' || p.t === 'washer') { ww = 0.6; dd = 0.6 }
      if (p.t === 'shower') return; /* you can step into the shower */
      (rec.solid[fid] = rec.solid[fid] || []).push([p.u - ww / 2, p.u + ww / 2, p.v - dd / 2, p.v + dd / 2]);
    });
  }

  function labelFor(it, fid) {
    var m = it._m, c = [(m.u0 + m.u1) / 2, 1.2, -(m.v0 + m.v1) / 2];
    if (it.room) {
      var r = ROOMS[it.room] && ROOMS[it.room].r; if (!r) return null;
      return { id: it.id, p: c, t: r.name, sub: shortBeds(r.beds), who: it.room, views: fid + ' lift', floor: fid, occ: false };
    }
    var nm = { living: it.space === 'f1living' ? 'Living' : 'Living', kitchen: 'Kitchen', bath: 'Bath', stairs: 'Stairs', util: 'W/D', balcony: 'Loggia' }[it.kind];
    if (!nm) return null;
    return { id: it.id, p: c, t: nm, q: it.guess || it.kind === 'stairs' ? 1 : 0, views: fid, floor: fid, cls: 'minor', occ: false };
  }

  /* roof: slab + parapet (measured 6.1 m), stone block a touch higher (photo), water tanks (guess) */
  var top = M.h - 0.2;
  slab(B.u0, St.u1, B.v0, B.v1, top - 0.15, top, 'roof', roof).userData.fp = 'ohouse';
  slab(St.u0, St.u1, St.v0, St.v1, top - 0.15, top, 'roof', roof).userData.fp = 'ohouse';
  [[B.u0, B.v0, St.u0, B.v0 + 0.15], [B.u0, B.v0, B.u0 + 0.15, B.v1], [St.u1 - 0.15, B.v0, St.u1, B.v1], [B.u0, B.v1 - 0.15, St.u1, B.v1]].forEach(function (p, k) { slab(p[0], p[2], p[1], p[3], top, M.h, k === 3 ? 'backBlue' : 'ochre', roof).userData.fp = 'ohouse' });
  [[St.u0, St.v0, St.u1, St.v0 + 0.15], [St.u0, St.v0, St.u0 + 0.15, St.v1], [St.u1 - 0.15, St.v0, St.u1, St.v1]].forEach(function (p) { slab(p[0], p[2], p[1], p[3], top, M.h + 0.15, 'stone', roof).userData.fp = 'ohouse' });
  [[-2.0, 1.2, 1.4, 0.5], [-0.5, 0.7, 1.4, 0.5]].forEach(function (q) { slab(q[0] - q[3] / 2, q[0] + q[3] / 2, q[1] - q[2] / 2, q[1] + q[2] / 2, top, top + 0.7, 'tank', roof).userData.fp = 'otanks' });
  [[0.1, 4.1]].forEach(function (q) { var t = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1.3, 18), rec.mats.tank); t.position.set(q[0], top + 0.6, -q[1]); t.castShadow = true; t.userData.fp = 'otanks'; roof.add(t) });
  /* f1 shell is also "the house" when seen from outside */
  rec.fl = fl;
}
function shortBeds(b) { b = String(b || ''); if (/bunk/i.test(b)) return '2 bunks'; if (/futon/i.test(b)) return 'King + futon'; return b.replace(/^1 /, '').replace(/^\w/, function (c) { return c.toUpperCase() }) }

/* ---------- theme ---------- */
function paintTheme(rec) {
  var T = rec.T, dk = dark(), M_ = rec.mats;
  var tint = { bed: css('--coral', '#E8705A'), living: css('--turq', '#1B9AA0'), kitchen: css('--mango', '#F2B544'), bath: css('--sea', '#0F6F8A'), stairs: css('--adoq', '#3F6E8F'), hall: '#999999', util: '#999999', balcony: css('--turq', '#1B9AA0') };
  var base = new T.Color(dk ? '#22323a' : '#F6F1EA');
  Object.keys(tint).forEach(function (k) { var c = base.clone().lerp(new T.Color(tint[k]), k === 'hall' || k === 'util' ? 0.12 : dk ? 0.38 : 0.26); M_['fl_' + k].color.copy(c) });
  rec.scene.background = new T.Color(dk ? '#0A1C27' : '#CFE6EE');
  rec.scene.fog = new T.Fog(dk ? '#0A1C27' : '#CFE6EE', 70, 170);
  var ca = new T.Color(dk ? COL.nbDark : COL.nb), cb = new T.Color(dk ? '#1E4E70' : '#3D8FCB'), at = rec.nb.geometry.attributes.color;
  rec.nbFlags.forEach(function (f, i) { var c = f ? cb : ca; at.setXYZ(i, c.r, c.g, c.b) }); at.needsUpdate = true;
  M_.walk.color.set(dk ? '#2a3a42' : COL.walk); M_.ground.color.set(dk ? '#16262e' : '#C7BBA6'); M_.road.color.set(dk ? '#1a2328' : COL.road);
  var night = dk;
  rec.hemi.intensity = night ? 0.32 : 0.85; rec.hemi.color.set(night ? 0x6d8fb3 : 0xdff1ff); rec.hemi.groundColor.set(night ? 0x0b1a22 : 0xb7a58a);
  rec.poolLight.intensity = night ? 9 : 0; rec.patioLight.intensity = night ? 14 : 0;
  M_.water.emissive.set(night ? 0x0a6f86 : 0x000000);
  M_.bulb.emissive.set(night ? 0xffcf6a : 0x000000); M_.bulb.emissiveIntensity = night ? 2.2 : 0;
  M_.glass.emissive.set(night ? 0x8a5a18 : 0x000000);
  M_.mural.color.set(night ? '#c9b9e8' : '#ffffff');
  if (rec.beach) { rec.beach.night(night); if (rec.walk && rec.walk.beach) beachFog(rec) }
  setSun(rec, S.sun);
}
function setSun(rec, hour) {
  var T = rec.T, dk = dark(), s = dk ? { az: 300, el: 38 } : sunAt(hour);
  var el = Math.max(s.el, 2), r = 60, a = s.az * DEG, e = el * DEG;
  rec.sun.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r - 6);
  rec.sun.intensity = dk ? 0.35 : (s.el < 0 ? 0.15 : 0.6 + Math.min(1, s.el / 25) * 2.0);
  rec.sun.color.set(dk ? 0x9fb8ff : (s.el < 12 ? 0xffc996 : 0xfff1dc));
  rec.sunInfo = s;
  req(rec);
  /* readout: how much of the pool is in sun */
  var out = '';
  if (dk) out = 'Night: pool light and string lights on. Switch to light mode for the sun.';
  else if (s.el <= 0) out = 'Sun\'s down.';
  else { var p = poolSun(rec, s); out = 'Sun from the ' + compass(s.az) + ', ' + Math.round(s.el) + '° up. Pool: ' + p + '% in sun.' }
  var rd = rec.stage.closest('.h3-wrap').querySelector('.h3-sunread'); if (rd) rd.textContent = out;
}
function poolSun(rec, s) {
  var T = rec.T, P = rec.poolRect, dir = new T.Vector3(Math.sin(s.az * DEG) * Math.cos(s.el * DEG), Math.sin(s.el * DEG), -Math.cos(s.az * DEG) * Math.cos(s.el * DEG)).normalize();
  var rc = new T.Raycaster(), hit = 0, n = 0; rec.root.updateMatrixWorld(true);
  var occ = rec.occ.filter(function (m) { var o = m; while (o) { if (!o.visible) return false; o = o.parent } return true });
  for (var i = 0; i < 5; i++) for (var j = 0; j < 10; j++) {
    var p = new T.Vector3(P.u0 + (i + 0.5) * (P.u1 - P.u0) / 5, 0.12, -(P.v0 + (j + 0.5) * (P.v1 - P.v0) / 10)).applyMatrix4(rec.root.matrixWorld);
    rc.set(p, dir); rc.far = 200; n++; if (!rc.intersectObjects(occ, false).length) hit++;
  }
  return Math.round(hit / n * 100);
}

/* ---------- camera ---------- */
var CAMS = {
  front: { az: 30, pol: 60, r: 36, t: [0, 2, -4] }, yard: { az: 200, pol: 56, r: 34, t: [0.5, 1, -14] }, top: { az: 0, pol: 3, r: 58, t: [0, 0, -5.5] },
  lift: { az: 34, pol: 66, r: 30, t: [0, 4.5, -1] }, f2: { az: 18, pol: 36, r: 24, t: [0.2, 3, -0.5] }, f1: { az: 18, pol: 36, r: 23, t: [0.2, 0.5, -0.5] }
};
function phone() { return window.innerWidth < 700 }
function camApply(rec) {
  var c = rec.c, T = rec.T, a = c.az * DEG, p = c.pol * DEG;
  var tw = new T.Vector3(c.t[0], c.t[1], c.t[2]).applyAxisAngle(new T.Vector3(0, 1, 0), -M.rot * DEG);
  var wa = a - M.rot * DEG;
  rec.cam.position.set(tw.x + Math.sin(wa) * Math.sin(p) * c.r, tw.y + Math.cos(p) * c.r, tw.z + Math.cos(wa) * Math.sin(p) * c.r);
  rec.cam.lookAt(tw);
  if (rec.needle) { var deg = wa / DEG; rec.needle.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; rec.sea.style.transform = 'rotate(' + (deg + M.beach.bearing).toFixed(1) + 'deg)' }
}
function camGo(rec, key, instant) {
  var to = CAMS[key]; if (!to) return; var k = phone() ? 1.28 : 1;
  var tgt = { az: to.az, pol: to.pol, r: to.r * k, t: to.t.slice() };
  /* take the short way round */
  var d = ((tgt.az - rec.c.az) % 360 + 540) % 360 - 180; tgt.az = rec.c.az + d;
  tween(rec, 'cam', rec.c, tgt, instant || REDUCE ? 0 : 750);
}

/* ---------- views (floors) ---------- */
var VT = {
  out: { roof: 0, f2: 0, cut1: 1, cut2: 1 }, lift: { roof: 6.5, f2: 3.6, cut1: 1, cut2: 1 },
  f2: { roof: 12, f2: 0, cut1: 1, cut2: 0.42 }, f1: { roof: 14, f2: 11, cut1: 0.42, cut2: 1 }
};
function applyView(rec) {
  var v = rec.v, g = rec.groups;
  g.roof.position.y = v.roof; g.roof.visible = v.roof < 9;
  g.f2.position.y = M.f2 + v.f2; g.f2.visible = v.f2 < 9;
  g.f1.userData.walls.scale.y = v.cut1; g.f1.userData.deco.visible = v.cut1 > 0.95;
  g.f2.userData.walls.scale.y = v.cut2; g.f2.userData.deco.visible = v.cut2 > 0.95;
}
function setView(wrap, key, anim) {
  if (R && R.walk) walkExit(wrap);
  S.view = key; SJ.LS.set('sjH3View', key);
  var seg = wrap.querySelector('.h3-seg'), keys = Object.keys(VIEWS);
  seg.style.setProperty('--i', keys.indexOf(key));
  wrap.querySelectorAll('.h3-segb').forEach(function (b) { var on = b.dataset.h3v === key; b.classList.toggle('on', on); b.setAttribute('aria-selected', on) });
  if (S.sel && !selVisible(S.sel)) S.sel = null;
  if (R) {
    tween(R, 'view', R.v, VT[key], anim && !REDUCE ? 650 : 0);
    camGo(R, key === 'out' ? 'front' : key, !anim);
    paintSel(R);
  }
  paintInfo(wrap);
}
function selVisible(id) {
  if (S.view === 'out') return /^o/.test(id);
  if (S.view === 'lift') return !/^o/.test(id);
  return id.indexOf(S.view) === 0;
}

/* ---------- tween + render loop (on demand) ---------- */
function tween(rec, name, obj, to, ms) {
  var from = {}; Object.keys(to).forEach(function (k) { from[k] = Array.isArray(obj[k]) ? obj[k].slice() : obj[k] });
  rec.tw = rec.tw || {};
  if (!ms) { Object.keys(to).forEach(function (k) { obj[k] = Array.isArray(to[k]) ? to[k].slice() : to[k] }); delete rec.tw[name]; req(rec); return }
  rec.tw[name] = { obj: obj, from: from, to: to, t0: performance.now(), ms: ms };
  req(rec);
}
function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
var HOOKS = [], AFTER = [];   /* AFTER: fn(rec) right after the main render (97h-sys-hand draws the held item on top) */
/* ---------- add-on API (party pieces, 97g-*): one shared action pill, key hooks, extra solids, seats ----------
   SJHouse3D.act(provider): provider(rec, W, ctx) → null | { id, label, d, run(), down?(), up?() }; polled ~6×/s in the
   house walk (not beach / map). The nearest offer gets ONE pill (bottom centre, ≥44 px, "E" on a keyboard); tap / E runs
   it, or down()/up() for hold actions. ctx.aim = crosshair mode; ctx.hit() = what's under the centre dot (memoised).
   While a pill shows, E acts instead of turning. In crosshair mode a click on the view does the same as the pill. */
var ACTS = [], KEYS = [], ACT = { cur: null, t: 0, held: null }, SOLQ = [];
function actPoll(rec, now) {
  var W = rec.walk, el = rec.actEl;
  if (!el) { var w0 = rec.stage; el = rec.actEl = w0.querySelector('.h3-act') }
  var cur = null;
  if (W && !W.over && !W.glide && ACTS.length) {
    if (now - ACT.t < 160) { if (!ACT.pend) ACT.pend = setTimeout(function () { ACT.pend = 0; req(rec) }, 170); return } ACT.t = now;
    var memo, ctx = { aim: aimOn(), hit: function () { if (memo !== undefined) return memo; var rc = window.SJHouse3D.ray(); var all = []; rec.root.traverseVisible(function (o) { if (o.isMesh && o.layers.test(rec.cam.layers)) all.push(o) }); memo = (rc && rc.intersectObjects(all, false)[0]) || null; return memo } };
    for (var i = 0; i < ACTS.length; i++) { var o = null; if (W.beach && !ACTS[i].beach) continue; try { o = ACTS[i](rec, W, ctx) } catch (e) { if (!ACTS['e' + i]) { ACTS['e' + i] = 1; console.warn('house3d act', e) } } if (o && (!cur || (o.d || 0) < (cur.d || 0))) cur = o }
  }
  if (ACT.held && (!cur || cur.id !== ACT.held.id)) { var hd = ACT.held; ACT.held = null; try { hd.up && hd.up(true) } catch (e) { } }
  ACT.cur = cur; var wr = rec.stage.parentNode && rec.stage.closest('.h3-wrap'); if (wr && wr.classList.contains('wseat') !== !!(W && W.seat)) wr.classList.toggle('wseat', !!(W && W.seat));
  if (wr && wr.classList.contains('wown') !== ownPhys(rec)) wr.classList.toggle('wown', ownPhys(rec));   /* parkour shows its own Jump button */
  if (wr && W && W.seat) { var sb = wr.querySelector('.h3-wstand'), sl = W.seat.label || 'Stand up'; if (sb && sb.textContent !== sl) sb.textContent = sl }   /* W.seat.label: 'Get out' (pool), 'Get up' … */
  if (!el) return;
  var lab = cur ? cur.label : '';
  if (el._l !== lab) { el._l = lab; el.hidden = !cur; if (cur) { el.querySelector('span').textContent = lab; el.setAttribute('aria-label', lab) } }
}
function actDown(src) { var c = ACT.cur; if (!c) return false; if (c.down) { if (ACT.held) return true; ACT.held = c; try { c.down(src) } catch (e) { console.warn(e) } } return true }
function actUp(src) { if (ACT.held || ACT.cur) try { document.dispatchEvent(new CustomEvent('sj:h3act')) } catch (e) { } var c = ACT.held; if (c) { ACT.held = null; try { c.up && c.up(false, src) } catch (e) { console.warn(e) } return true } if (ACT.cur && !ACT.cur.down) { try { ACT.cur.run && ACT.cur.run(src) } catch (e) { console.warn(e) } ACT.t = 0; if (R) req(R); return true } return false }
function standUp(W) { if (W && W.seat) { var st = W.seat; W.seat = null; try { st.off && st.off() } catch (e) { } } }
function addSolid(rec, b) { b.party = 1; var l = b[4] === 'f2' ? 'f2' : 'f1', L = l === 'f2' ? (rec.solid.f2 = rec.solid.f2 || []) : rec.walls.site; L.push(b); rec.wl = rec.wl || {}; delete rec.wl[l]; return b }
function req(rec) { if (!rec || rec.raf || rec.dead) return; rec.raf = requestAnimationFrame(function (ts) { rec.raf = 0; rec.ts = ts; frame(rec) }) }
/* auto-unstick: shortly after a station sheet closes, you stand up, or the walk (re)starts, a walker left inside a solid
   is moved to the nearest free spot (the station's own step-back runs first). Never while a sheet is open or you're seated. */
function autoUnstick(rec, now) {
  var W = rec.walk, k = (rec.ginPanel ? 'p' : '') + (W.seat ? 's' : '') + (W.beach ? 'b' : '');
  if (k !== W._uk) { if (W._uk != null && !rec.ginPanel && !W.seat) W._ut = now + 600; W._uk = k }
  if (W._ut && now >= W._ut) { if (rec.ginPanel || W.seat || W.glide || (rec.tw && rec.tw.walk)) { W._ut = now + 300; return } W._ut = 0; if (stuck(rec)) unstick(rec) }
  if (W._ut) req(rec);
}
function frame(rec) {
  var now = performance.now(), more = false;
  Object.keys(rec.tw || {}).forEach(function (n) {
    var tw = rec.tw[n], t = Math.min(1, (now - tw.t0) / tw.ms), e = ease(t);
    Object.keys(tw.to).forEach(function (k) {
      if (Array.isArray(tw.to[k])) tw.obj[k] = tw.to[k].map(function (x, i) { return tw.from[k][i] + (x - tw.from[k][i]) * e });
      else tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
    });
    if (t >= 1) delete rec.tw[n]; else more = true;
  });
  if (rec.spin && !REDUCE) { rec.c.az += rec.spin; rec.spin *= 0.93; if (Math.abs(rec.spin) < 0.02) rec.spin = 0; else more = true }
  applyView(rec);
  if (rec.walk) { autoUnstick(rec, now); if (walkStep(rec, now)) more = true; walkApply(rec); if (rec.walk && rec.walk.beach && beachTick(rec, now)) more = true } else camApply(rec);
  if (rec.walk || ACT.cur) actPoll(rec, now);
  for (var hk = 0; hk < HOOKS.length; hk++) { try { if (HOOKS[hk](rec, now)) more = true } catch (e) { if (!HOOKS['e' + hk]) { HOOKS['e' + hk] = 1; console.warn('house3d hook', e) } } }   /* add-ons (97f-finds): per-frame, no extra frames unless they ask */
  rec.renderer.render(rec.scene, rec.cam);
  for (var ak = 0; ak < AFTER.length; ak++) { try { AFTER[ak](rec) } catch (e) { if (!AFTER['e' + ak]) { AFTER['e' + ak] = 1; console.warn('house3d after', e) } } }
  placeLabels(rec);
  rec.still = false;
  if (more) req(rec);
  else if (!rec._settle) { rec._settle = setTimeout(function () { rec._settle = 0; rec.still = !rec.dragging; placeLabels(rec) }, 120) }
}

/* ---------- DOM labels, projected after each render ---------- */
function paintLabels(rec) {
  var box = rec.stage.querySelector('.h3-labels');
  box.innerHTML = rec.labels.map(function (l, i) {
    var who = l.who ? whoOf(l.who) : '', mine = l.who && meIn(l.who);
    return '<span class="h3-l ' + (l.cls || '') + (mine ? ' me' : '') + '" data-li="' + i + '">' + (l.cls === 'en' ? esc(l.t) : '<b>' + esc(l.t) + (l.q ? ' <i class="h3-q">?</i>' : '') + '</b>') +
      (l.sub ? '<small>' + esc(l.sub) + '</small>' : '') + (who ? '<em>' + esc(mine ? 'You' : who.replace(/\s*\(tentative\)/, '')) + '</em>' : '') + '</span>';
  }).join('');
  rec.labelEls = Array.prototype.slice.call(box.children);
}
function placeLabels(rec) {
  if (!rec.labelEls) return;
  var T = rec.T, W = rec.canvas.clientWidth, H = rec.canvas.clientHeight, v = new T.Vector3(), view = S.view, g = rec.groups;
  rec.root.updateMatrixWorld();
  var placed = [];
  rec.labels.forEach(function (l, i) {
    var el = rec.labelEls[i]; if (!el) return;
    if (rec.walk) { el.style.visibility = 'hidden'; return }
    var show = (' ' + l.views + ' ').indexOf(' ' + view + ' ') > -1;
    if (show && view === 'lift' && l.floor) show = true;
    if (show && l.floor === 'f2' && !g.f2.visible) show = false;
    if (show && phone() && view === 'lift' && l.floor && !l.who) show = false;   /* phones: only bedrooms in the exploded view */
    if (!show) { el.style.visibility = 'hidden'; return }
    v.set(l.p[0], l.p[1], l.p[2]);
    if (l.floor) v.y = (l.floor === 'f2' ? g.f2 : g.f1).position.y + (view === 'lift' ? 1.6 : 1.0);
    v.applyMatrix4(rec.root.matrixWorld); l._w3 = l._w3 || new T.Vector3(); l._w3.copy(v); v.project(rec.cam);
    if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) { el.style.visibility = 'hidden'; return }
    if (rec.still && l.occ !== false && occluded(rec, l, v)) { el.style.visibility = 'hidden'; return }
    var x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    /* skip labels that would overlap an earlier one (priority = list order: bedrooms first) */
    var r = { x: x - (el._w || 60) / 2, y: y - (el._h || 26) / 2, w: el._w || 60, h: el._h || 26 };
    var clash = placed.some(function (q) { return r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y });
    if (clash && !el.classList.contains('sel')) { el.style.visibility = 'hidden'; return }
    placed.push(r);
    el.style.visibility = 'visible'; el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
    if (!el._w) { el._w = el.offsetWidth; el._h = el.offsetHeight }
  });
}

var _rc = null;
function occluded(rec, l) {
  var T = rec.T; _rc = _rc || new T.Raycaster();
  var o = rec.cam.position, d = l._w3.clone().sub(o), dist = d.length(); d.normalize();
  _rc.set(o, d); _rc.far = dist - 0.6;
  var occ = rec.occ.filter(function (m) { var x = m; while (x) { if (!x.visible) return false; x = x.parent } return true });
  return _rc.intersectObjects(occ, false).length > 0;
}
/* ---------- selection ---------- */
function paintSel(rec) {
  rec.pick.forEach(function (m) {
    if (!m.userData._mat) m.userData._mat = m.material;
    var id = m.userData.fp, mine = /^f\dr\d$/.test(id) && meIn(id);
    m.material = rec.walk ? m.userData._mat : id === S.sel ? rec.mats.sel : mine ? rec.mats.mine : m.userData._mat;
  });
  rec.water.material.emissive && rec.water.material.emissive.set(S.sel === 'opool' ? 0x2a6a7a : dark() ? 0x0a6f86 : 0x000000);
  (rec.labelEls || []).forEach(function (el, i) { el.classList.toggle('sel', rec.labels[i].id === S.sel) });
  req(rec);
}
var EXTRA = {
  otanks: { title: 'Water tank', lines: ['The newest satellite view shows one dark round disc and two dark units on the roof, placed where they show. The listing mentions a generator and water tanks; which one is which is a guess.'], guess: 1 },
  street: null
};
function paintInfo(wrap) {
  var box = wrap.querySelector('.h3-info'), id = S.sel, html = '';
  if (id && window.SJFloorplan && SJFloorplan.card) html = SJFloorplan.card(id);
  if (!html && id && EXTRA[id]) { var d = EXTRA[id]; html = '<div class="fp-pick"><div class="fp-ph none" aria-hidden="true">?</div><div class="fp-txt"><b>' + esc(d.title) + ' <span class="fp-q">?</span></b>' + d.lines.map(function (l) { return '<span>' + esc(l) + '</span>' }).join('') + '</div></div>' }
  if (!html) {
    var hint = S.view === 'out' ? 'Tap the pool, the mural, the gazebo, the driveway or the house.' : S.view === 'lift' ? 'Tap a room on either floor.' : 'Tap a room. Your room is pink.';
    html = '<div class="fp-empty"><span class="fp-hand" aria-hidden="true">👆</span><div><b>Tap something.</b><span>' + hint + (COARSE ? ' Drag sideways to turn, pinch to zoom.' : ' Drag to turn, right-drag to move, ⌘/Ctrl + scroll to zoom.') + '</span></div></div>';
  }
  box.innerHTML = html;
}
function pickAt(rec, cx, cy, wrap) {
  var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam);
  var objs = []; rec.scene.traverseVisible(function (o) { if (o.isMesh) objs.push(o) });
  var hits = rc.intersectObjects(objs, false), id = null;
  for (var i = 0; i < hits.length; i++) {
    var o = hits[i].object; if (o.userData.nopick) continue;
    var f = null; while (o && !f) { f = o.userData && o.userData.fp; o = o.parent }
    if (f) { id = f; break }
    if (S.view === 'out' && isHouse(hits[i].object)) { id = 'ohouse'; break }
    if (hits[i].object === rec.nb) break;
  }
  if (S.view === 'out' && id && /^f\d/.test(id)) id = 'ohouse';
  if (!id) return;
  if (id === S.sel) { var o2 = wrap.querySelector('.h3-info .fp-open'); if (o2) { o2.click(); return } }
  S.sel = id; SJ.buzz && SJ.buzz(8); paintSel(rec); paintInfo(wrap);
}
function isHouse(o) { while (o) { if (o === R.groups.f1 || o === R.groups.f2 || o === R.groups.roof) return true; o = o.parent } return false }

/* ---------- input: drag to orbit, pinch to zoom, two-finger twist/tilt ---------- */
function wireInput(rec, wrap) {
  var cv = rec.canvas, st = rec.stage, pts = {}, start = null, moved = 0, lastX = 0, lastY = 0, lastT = 0, vel = 0, mode = null;
  function clampC() { rec.c.pol = Math.max(3, Math.min(84, rec.c.pol)); rec.c.r = Math.max(10, Math.min(110, rec.c.r)) }
  cv.addEventListener('contextmenu', function (e) { e.preventDefault() });
  /* crosshair mode: every mouse press / click on the canvas is retargeted to the centre dot (plus any drag), before any
     other handler sees it (wrap capture runs first), so add-ons' own raycasts aim at the dot without knowing about it */
  var aimD = null, relock = false;
  function retarget(e) {
    /* playing but the mouse isn't captured yet (just hit Play, or back from Esc): this click only captures it */
    if (e.target === cv && (!e.pointerType || e.pointerType === 'mouse')) {
      if (e.type === 'pointerdown') { relock = false; if (gameMouse() && document.pointerLockElement !== cv) { aimLock(rec, true); if (!S.nolock) relock = true; try { st.focus({ preventScroll: true }) } catch (x) { } } }
      if (relock && e.type !== 'pointermove') { e.preventDefault(); e.stopPropagation(); return }
    }
    if (e.target !== cv || !aimOn() || (e.pointerType && e.pointerType !== 'mouse')) return;
    if (e.type === 'pointermove' && !e.buttons) return;
    var r = cv.getBoundingClientRect(), lock = document.pointerLockElement === cv;
    if (e.type === 'pointerdown') aimD = [e.clientX, e.clientY];
    var dx = aimD && !lock ? e.clientX - aimD[0] : 0, dy = aimD && !lock ? e.clientY - aimD[1] : 0;
    try { Object.defineProperty(e, 'clientX', { value: r.left + r.width / 2 + dx }); Object.defineProperty(e, 'clientY', { value: r.top + r.height / 2 + dy }) } catch (x) { }
  }
  ['pointerdown', 'pointermove', 'pointerup', 'click'].forEach(function (t) { wrap.addEventListener(t, retarget, true) });
  cv.addEventListener('pointerdown', function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (rec.walk) { if (aimOn() && e.pointerType === 'mouse' && ACT.cur && ACT.cur.down) actDown('aim'); start = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; rec.dragging = true; try { cv.setPointerCapture(e.pointerId) } catch (x) { } return }
    var ids = Object.keys(pts);
    rec.dragging = true;
    if (ids.length === 1) { start = { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey, t: performance.now() }; moved = 0; mode = null; lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); rec.spin = 0; delete (rec.tw || {}).cam }
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; rec.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2 }; mode = 'pinch' }
    if (e.pointerType === 'mouse' || S.fs) { try { cv.setPointerCapture(e.pointerId) } catch (x) { } }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    var p = pts[e.pointerId], dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (rec.walk) {
      if (e.pointerType === 'mouse' && gameMouse()) return;   /* the mousemove above does it */
      if (!start) return; moved = Math.max(moved, Math.hypot(e.clientX - start.x, e.clientY - start.y)); if (moved < 4) return;
      var kk = e.pointerType === 'touch' ? 0.32 : 0.22; delete (rec.tw || {}).walk;
      rec.walk.yaw -= dx * kk; rec.walk.pitch = Math.max(-PMAX, Math.min(PMAX, rec.walk.pitch + dy * kk * 0.8)); req(rec); e.preventDefault(); return;
    }
    var ids = Object.keys(pts);
    if (ids.length >= 2 && rec.pinch) {
      var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), my = (a.y + b.y) / 2;
      rec.c.r *= rec.pinch.d / Math.max(20, d); rec.c.az -= (ang - rec.pinch.ang) / DEG; rec.c.pol -= (my - rec.pinch.my) * 0.25;
      rec.pinch.d = d; rec.pinch.ang = ang; rec.pinch.my = my; clampC(); moved = 99; req(rec); e.preventDefault(); return;
    }
    if (!start) return;
    var tx = e.clientX - start.x, ty = e.clientY - start.y; moved = Math.max(moved, Math.hypot(tx, ty));
    if (!mode && moved > 6) mode = (e.pointerType === 'touch' && !S.fs) ? (Math.abs(tx) > Math.abs(ty) * 1.2 ? 'turn' : 'scroll') : (start.b === 2 || start.sh ? 'pan' : 'orbit');
    if (mode === 'scroll') return;
    if (mode === 'turn' || mode === 'orbit') {
      rec.c.az -= dx * 0.35; if (mode === 'orbit') rec.c.pol -= dy * 0.25;
      var now = performance.now(); vel = -dx * 0.35 / Math.max(8, now - lastT) * 16; lastT = now;
    } else if (mode === 'pan') {
      var k = rec.c.r * 0.0016, a2 = rec.c.az * DEG;
      rec.c.t[0] -= (Math.cos(a2) * dx - Math.sin(a2) * dy) * k; rec.c.t[2] -= (-Math.sin(a2) * dx - Math.cos(a2) * dy) * k;
      rec.c.t[0] = Math.max(-25, Math.min(25, rec.c.t[0])); rec.c.t[2] = Math.max(-35, Math.min(20, rec.c.t[2]));
    }
    clampC(); req(rec);
  });
  function up(e) {
    if (!pts[e.pointerId]) return; delete pts[e.pointerId];
    if (rec.walk) { rec.dragging = false; if (ACT.held && e.pointerType === 'mouse') { actUp('aim'); eatTap(rec); start = null; return } if (start && moved < 7 && e.type === 'pointerup') { if (aimOn() && e.pointerType === 'mouse' && ACT.cur && !rec.noTap) { actUp('aim'); eatTap(rec) } else if (!(e.pointerType === 'mouse' && gameMouse())) walkTap(rec, e.clientX, e.clientY) } start = null; req(rec); return }
    if (Object.keys(pts).length < 2) rec.pinch = null;
    if (Object.keys(pts).length) return;
    rec.dragging = false; req(rec);
    if (start && moved < 7 && performance.now() - start.t < 600 && e.type === 'pointerup') pickAt(rec, e.clientX, e.clientY, wrap);
    else if ((mode === 'turn' || mode === 'orbit') && Math.abs(vel) > 0.6 && !REDUCE) { rec.spin = Math.max(-6, Math.min(6, vel)); req(rec) }
    start = null; mode = null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', function (e) { if (pts[e.pointerId] && e.pointerType === 'mouse') up(e) });
  /* wheel: page scroll stays normal; pinch-on-trackpad (ctrlKey) or ⌘/Ctrl + wheel zooms. In full screen, plain wheel zooms. */
  cv.addEventListener('wheel', function (e) {
    if (rec.walk) return;
    if (!(e.ctrlKey || e.metaKey || S.fs)) { hint(wrap, 'Pinch or hold ⌘/Ctrl and scroll to zoom'); return }
    e.preventDefault(); rec.c.r *= Math.exp(e.deltaY * (e.ctrlKey && !e.metaKey ? 0.01 : 0.0015)); clampC(); delete (rec.tw || {}).cam; req(rec);
  }, { passive: false });
  st.addEventListener('keyup', function (e) { for (var kh = 0; kh < KEYS.length; kh++) { try { if (KEYS[kh](e, false)) { e.preventDefault(); return } } catch (x) { } } if ((e.key === 'e' || e.key === 'E') && ACT.held) { actUp('key'); e.preventDefault(); return } if (walkKeys(wrap, e, false)) e.preventDefault() });
  /* the action pill: tap = run; hold actions get down/up */
  var ae = st.querySelector('.h3-act');
  if (ae) { ae.addEventListener('pointerdown', function (e) { e.stopPropagation(); if (ACT.cur && ACT.cur.down) { actDown('tap'); try { ae.setPointerCapture(e.pointerId) } catch (x) { } } });
    ae.addEventListener('pointerup', function (e) { e.stopPropagation(); if (ACT.held) actUp('tap') });
    ae.addEventListener('pointercancel', function () { if (ACT.held) actUp('tap') });
    ae.addEventListener('click', function (e) { e.stopPropagation(); if (ACT.cur && !ACT.cur.down) { SJ.buzz && SJ.buzz(6); actUp('tap') } }) }
  /* the mouse has two states. PLAY (gameMouse): moving it looks around, captured or not yet; a click or key captures it.
     MENU (a panel, the pause menu, the map): the cursor is yours and the view holds still. Nothing else moves the view. */
  var skip = 0, skipT = 0, fresh = true;
  function settle() { skip = 1; skipT = performance.now() }   /* the browser can report one big jump when the mouse is captured / let go / comes back */
  /* two fingers on the trackpad do nothing in the walk: no page bounce, no swipe back, and no look jitter from the fingers (a list in a panel still scrolls) */
  var whT = -1e9;
  wrap.addEventListener('wheel', function (e) {
    if (!rec.walk || !(S.fs || document.pointerLockElement === cv)) return;
    for (var n = e.target; n && n !== st && n.nodeType === 1; n = n.parentNode) { var o = getComputedStyle(n); if ((/auto|scroll/.test(o.overflowY) && n.scrollHeight > n.clientHeight + 1) || (/auto|scroll/.test(o.overflowX) && n.scrollWidth > n.clientWidth + 1)) return }
    e.preventDefault(); whT = performance.now();
  }, { passive: false, capture: true });
  document.addEventListener('mousemove', function (e) {
    if (!gameMouse() || performance.now() - whT < 160) return; var lk = document.pointerLockElement === cv; if (!lk && e.target !== cv) return;
    if (fresh) { fresh = false; if (!lk) aimLock(rec) }
    if (skip) { skip = 0; return } if (performance.now() - skipT < 60) return;
    var mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 400 || Math.abs(my) > 400) return;
    mx = Math.max(-160, Math.min(160, mx)); my = Math.max(-160, Math.min(160, my)); if (!mx && !my) return;
    var W = rec.walk; delete (rec.tw || {}).walk; W.lookT = performance.now(); W.yaw += mx * 0.11; W.pitch = Math.max(-PMAX, Math.min(PMAX, W.pitch - my * 0.11)); req(rec);
  });
  document.addEventListener('pointerlockchange', function () {
    var on = document.pointerLockElement === cv, was = wrap.classList.contains('wlock'); wrap.classList.toggle('wlock', on); settle();
    if (on) { S.nolock = false; S.selfExit = false; if (!gameMouse()) unlock() }   /* a panel opened while the browser was still capturing */
    else if (was) {
      var self = S.selfExit; S.selfExit = false; rec.dragging = false; pts = {}; start = null; relock = false;
      if (!self && gameMouse()) setTimeout(function () {   /* Esc → pause. Switched windows → nothing: the next click or key picks it back up */
        if (!document.hasFocus() || document.hidden || !gameMouse() || document.pointerLockElement === cv) return; S.escT = performance.now(); pauseAsk() }, 120);
    }
    paintAim(wrap) });
  window.addEventListener('focus', function () { fresh = true; S.nolock = false; settle(); aimLock(rec) });
  cv.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && document.pointerLockElement !== cv) { settle(); aimLock(rec) } });
  function letGo() { if (rec.walk) { rec.walk.keys = {}; rec.walk.joy = null } if (ACT.held) actUp('key') }
  window.addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo);   /* no keys stuck down after switching windows */
  cv.addEventListener('wheel', function (e) {
    var W = rec.walk; if (!W || !S.fs || e.ctrlKey || W.glide) return;
    e.preventDefault(); e.stopImmediatePropagation();   /* the page never scrolls under the game */
  }, { passive: false, capture: true });
  st.addEventListener('blur', function () { if (rec.walk) { rec.walk.keys = {}; rec.walk.joy = null } }, true);
  st.addEventListener('keydown', function (e) {
    if (rec.walk && !e.repeat && e.key !== 'Escape' && gameMouse() && document.pointerLockElement !== cv && !S.nolock) aimLock(rec);
    if (rec.walk) { for (var kh = 0; kh < KEYS.length; kh++) { try { if (KEYS[kh](e, true)) { e.preventDefault(); e.stopPropagation(); return } } catch (x) { } }
      if ((e.key === 'e' || e.key === 'E') && !e.repeat && ACT.cur && !(e.target.closest && e.target.closest('input,textarea'))) { actDown('key'); if (!ACT.cur.down) actUp('key'); delete rec.walk.keys.e; e.preventDefault(); e.stopPropagation(); return }
      if ((e.key === 'e' || e.key === 'E') && ACT.held) { e.preventDefault(); return }
      if (e.key === 'Escape') { if (document.pointerLockElement === cv) { document.exitPointerLock(); e.stopPropagation(); return } pauseAsk(); e.stopPropagation(); return } if (walkKeys(wrap, e, true)) { e.preventDefault(); e.stopPropagation() } return }
    var k = e.key, h = { ArrowLeft: ['az', 8], ArrowRight: ['az', -8], ArrowUp: ['pol', -5], ArrowDown: ['pol', 5], '+': ['r', 0.85], '=': ['r', 0.85], '-': ['r', 1.18] }[k];
    if (!h || e.target.closest('button')) return; e.preventDefault(); e.stopPropagation();
    if (h[0] === 'r') rec.c.r *= h[1]; else rec.c[h[0]] += h[1]; clampC(); req(rec);
  });
  /* focus can fall off the stage (a panel rebuilds its chips under your click, a click on the page): keep the walk keys
     working by handing keys that land on <body> to the stage while you're walking and the view is on screen */
  ['keydown', 'keyup'].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (!rec.walk || (e.target !== document.body && e.target !== document.documentElement) || !st.isConnected) return;
      var b = st.getBoundingClientRect(); if (!S.fs && (b.bottom < 80 || b.top > innerHeight - 80)) return;
      if (t === 'keydown') try { st.focus({ preventScroll: true }) } catch (x) { }
      if (!st.dispatchEvent(new KeyboardEvent(t, { key: e.key, code: e.code, shiftKey: e.shiftKey, repeat: e.repeat, cancelable: true }))) e.preventDefault();
    });
  });
  rec.clampC = clampC;
  /* on-screen pad for phones: up/down walks, left/right turns */
  var jb = wrap.querySelector('.h3-jump'); if (jb) jb.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); SJ.buzz && SJ.buzz(5); jump(rec) });
  var joy = wrap.querySelector('.h3-joy'), knob = joy && joy.firstElementChild, jid = null;
  function jset(e) {
    var r = joy.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d }
    knob.style.transform = 'translate(' + (x * 34).toFixed(0) + 'px,' + (y * 34).toFixed(0) + 'px)';
    if (rec.walk) { rec.walk.joy = Math.hypot(x, y) < 0.15 ? null : { x: x, y: y }; if (rec.walk.mode !== 'free') { rec.walk.mode = 'free'; paintWalk(wrap) } rec.walk.last = performance.now(); req(rec) }
  }
  if (joy) {
    joy.addEventListener('pointerdown', function (e) { jid = e.pointerId; try { joy.setPointerCapture(jid) } catch (x) { } jset(e); e.preventDefault() });
    joy.addEventListener('pointermove', function (e) { if (e.pointerId === jid) { jset(e); e.preventDefault() } });
    var jup = function (e) { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; if (rec.walk) rec.walk.joy = null };
    joy.addEventListener('pointerup', jup); joy.addEventListener('pointercancel', jup);
  }
}
var hintT = 0;
function hint(wrap, msg) { var h = wrap.querySelector('.h3-hint'); if (!h) return; h.textContent = msg; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(function () { h.classList.remove('on') }, 1600) }

/* ---------- walk through: first person at 1.6 m eye height, guided stops or free walk, walls block you ---------- */
var EYE = 1.6, PMAX = 80, STAIR = { u0: 3.1, u1: 4.2, v0: -2.9, lo: -1.95, hi: 2.1 };   /* stairwell rect; flight foot (lo) → top (hi), rising toward the back */
var STOPS = [
  { id: 'street', l: 'f1', u: 0.2, v: -14.6, yaw: -8, pitch: 6, t: 'The street', s: 'Calle Loíza. No door on the street side: Street View (Dec 2024) and the listing photo both show only windows and two white gates. Left gate = front door (downstairs). Right gate = driveway to door B (upstairs).' },
  { id: 'gateA', l: 'f1', u: -4.8, v: -7.4, yaw: 0, pitch: 0, t: 'Front gate', s: 'The white gate left of the house opens onto a 1 m side passage. The front door is about 7 m down it, on the right, by the little canopy. Gate width is a guess (Street View makes it look wider).' },
  { id: 'door', l: 'f1', u: -5.0, v: -0.9, yaw: 20, pitch: -2, t: 'Front door (downstairs)', s: 'The downstairs door: on the house\'s west wall, opening into the kitchen, a step up, lantern beside it. Google Earth shows a side door under this canopy; the exact spot is a guess.' },
  { id: 'living', l: 'f1', u: -1.9, v: 1.45, yaw: 180, pitch: -9, t: 'Inside · living + dining, downstairs', s: 'Just inside the front door, in the kitchen, looking over the marble bar: grey sofa, TV on the west wall (it shows your next plan), round table by the front window.' },
  { id: 'f1r1', l: 'f1', u: 2.45, v: -6.8, yaw: -10, pitch: -8, t: 'Downstairs Room 1 · king + futon', s: 'King against the back wall, octagonal wood table in front of it, black futon on the left wall.' },
  { id: 'f1r2', l: 'f1', u: 1.0, v: 2.45, yaw: 40, pitch: -10, t: 'Downstairs Room 2 · queen', s: 'Queen on a slatted headboard, window with blue curtains on the right.' },
  { id: 'gateB', l: 'f1', u: 5.75, v: -4.9, yaw: -32, pitch: 2, t: 'Door B (upstairs) · the driveway', s: 'Upstairs has its own door: through the right-hand gate, down the driveway, door on the house\'s east wall. Spot is a guess (east windows on Google Earth + the stairs photo).' },
  { id: 'stairs', l: 'f1', u: 3.62, v: -2.5, yaw: 0, pitch: 16, t: 'Stairs · up to the second floor', s: 'One straight enclosed flight, tiled, 0.94 m wide (16 risers of ~18 cm), wood handrail on the left. At the top: wall ahead, door on the left into the upstairs hall. It does not connect to the downstairs rooms.' },
  { id: 'kitchen', l: 'f2', u: -3.075, v: -2.05, yaw: 0, pitch: -7, t: 'Kitchen · upstairs galley', s: 'Honey wood cabinets, tile counters, white tile splash. Range and fridge on the left; microwave, double sink and coffee maker on the right; louvred door at the end, shown open.' },
  { id: 'f2r1', l: 'f2', u: -3.75, v: -2.78, yaw: 150, pitch: -10, t: 'Upstairs Room 1 · king', s: 'King on a white slatted headboard with floating shelves, the street window ahead.' },
  { id: 'f2r3', l: 'f2', u: 2.4, v: 3.45, yaw: -18, pitch: -2, t: 'Upstairs Room 3 · 2 bunks', s: 'Two grey metal twin-over-twin bunks (4 twins), teal dresser.' },
  { id: 'patio', l: 'f1', u: -0.05, v: 8.1, yaw: -28, pitch: -8, t: 'Patio', s: 'Out the back door: the grill on the wall, a cooler of Medallas by the table. Beer pong on the left: Team 21 (3 v 3) or Solo 10. Dominoes at the gazebo table. Patty\'s out here.' },
  { id: 'gazebo', l: 'f1', u: 3.95, v: 9.0, yaw: -58, pitch: -9, t: 'Gazebo', s: 'Pergola on a turf pad: 3 wicker tub chairs round a small table, a fabric shade on its north side.' },
  { id: 'pool', l: 'f1', u: 3.0, v: 15.7, yaw: -52, pitch: -10, t: 'Pool', s: 'Through the fence gate: the pool and the peacock mural. Get in at the edge for pool pong on the float, or face the float to toss a ring. Loungers on the right.' }
];
function inStair(u, v) { return u > STAIR.u0 && u < STAIR.u1 && v > STAIR.v0 && v < STAIR.hi }
function stairY(v) { return 0.175 + Math.max(0, Math.min(1, (v - STAIR.lo) / (STAIR.hi - STAIR.lo))) * (M.f2 - 0.15) }
function areaAt(u, v, lvl) { /* free-walk readout: which room / place you're standing in */
  if (inStair(u, v)) return 'Stairs' + (v < STAIR.lo ? ' · door B' : ' · ' + (lvl === 'f2' ? 'near the top' : 'going up'));
  if (!inHouse(u, v)) {
    var B = M.body;
    if (u > B.u1 && v < B.v1) return v < STAIR.v0 - 0.4 || v > STAIR.lo + 0.4 ? 'Driveway · door B is on the left' : 'Door B (upstairs) · stairs up';
    if (u < B.u0 && v > B.v0 && v < B.v1) return v > 0.6 && v < 2.5 ? 'Front door (downstairs)' : 'West passage · front door ahead on the right';
    if (u < B.u0 + 0.1 && v > B.v0 - 1.2 && v <= B.v0) return 'Front gate';
    return v < M.stone.v0 ? 'Front' : v < M.yard.fence ? 'Patio' : 'Pool';
  }
  var F = FP && FP[lvl]; if (!F) return '';
  for (var i = 0; i < F.items.length; i++) {
    var it = F.items[i];
    if (u >= U(it.x) && u <= U(it.x + it.w) && v >= V(it.y) && v <= V(it.y + it.h)) {
      if (it.kind === 'stairs') return 'Stairs · top landing, door on the left';
      var nm = it.room && ROOMS[it.room] ? ROOMS[it.room].r.name + ' · ' + ROOMS[it.room].r.beds : it.name;
      return (lvl === 'f2' ? 'Upstairs · ' : 'Downstairs · ') + (nm || '').replace('?', '');
    }
  }
  return lvl === 'f2' ? 'Upstairs' : 'Downstairs';
}
function inLot(u, v) { var l = M.lot; return u > l.u0 && u < l.u1 && v > l.v0 && v < l.v1 }
function inHouse2(u, v, r) { var B = M.body, St = M.stone; return (u > B.u0 - r && u < B.u1 + r && v > B.v0 - r && v < B.v1 + r) || (u > St.u0 - r && u < St.u1 + r && v > St.v0 - r && v < St.v1 + r) }
function walkGround(rec, W) { return W.beach && rec.beach && !inLot(W.u, W.v) ? rec.beach.ground(W.u, W.v) : groundY(W.u, W.v, W.lvl) }
function inHouse(u, v) { var B = M.body, St = M.stone; return (u > B.u0 && u < B.u1 && v > B.v0 && v < B.v1) || (u > St.u0 && u < St.u1 && v > St.v0 && v < St.v1) }
function groundY(u, v, lvl) { if (inStair(u, v)) return stairY(v); if (lvl === 'f2') return M.f2 + 0.025; return inHouse(u, v) ? 0.175 : 0.08 }
function walkList(rec, lvl) {
  rec.wl = rec.wl || {};
  if (!rec.wl[lvl]) {
    [rec.walls[lvl] || [], lvl === 'f1' ? rec.walls.site || [] : []].forEach(function (L) { L.forEach(function (b) { if (b.top == null && !b.party) b.top = 99 }) });   /* walls, boundary walls, annex, fence, hedges: never jumped over */
    rec.wl[lvl] = lvl === 'f2' ? rec.walls.f2.concat(rec.solid.f2 || []) : rec.walls.f1.concat(rec.solid.f1 || [], rec.walls.site || []);
  }
  return rec.wl[lvl];
}
function pen(list, u, v, r) { var s = 0; for (var i = 0; i < list.length; i++) { var b = list[i]; if (u > b[0] - r && u < b[1] + r && v > b[2] - r && v < b[3] + r) s += Math.min(u - b[0] + r, b[1] + r - u, v - b[2] + r, b[3] + r - v) } return s }   /* how deep (m) you sit inside solids */
/* ---------- get unstuck: the nearest free spot on your level (spiral, 5 cm steps, ≤2 m, never through a wall), else the nearest tour stop ---------- */
function walkFree(rec, lvl, u, v) { var lot = M.lot; return u > lot.u0 + 0.05 && u < lot.u1 - 0.05 && v > M.walk.v0 && v < lot.v1 - 0.05 && !hits(walkList(rec, lvl), u, v, 0.22) }
function wallBetween(rec, lvl, u0, v0, u1, v1) { var L = lvl === 'f2' ? rec.walls.f2 : rec.walls.f1, d = Math.hypot(u1 - u0, v1 - v0); for (var s = 0; s <= d; s += 0.04) { if (hits(L, u0 + (u1 - u0) * s / d, v0 + (v1 - v0) * s / d, 0.01)) return true } return false }
function freeNear(rec, lvl, u, v, max) {
  if (walkFree(rec, lvl, u, v)) return [u, v];
  for (var rr = 0.05; rr <= (max || 2) + 1e-6; rr += 0.05) {
    var n = Math.max(8, Math.ceil(2 * Math.PI * rr / 0.05)), a0 = Math.random() * 0.01;
    for (var i = 0; i < n; i++) { var a = a0 + i / n * 2 * Math.PI, uu = u + Math.sin(a) * rr, vv = v + Math.cos(a) * rr; if (walkFree(rec, lvl, uu, vv) && !wallBetween(rec, lvl, u, v, uu, vv)) return [uu, vv] }
  }
  return null;
}
function stuck(rec) { var W = rec && rec.walk; return !!(W && !W.beach && !W.over && !W.seat && !W.glide && !W.air && !(rec.tw && rec.tw.walk) && blockedBy(rec, walkList(rec, W.lvl), W.u, W.v, 0.22, W.y, W.lvl)) }
function unstick(rec, loud) {
  var W = rec && rec.walk; if (!W || W.over) return false;
  if (W.beach) {   /* beach walk + Island areas: back onto the path, at the point nearest you (the rooftops have their own resets) */
    var Bc = rec.beach; if (!Bc || ownPhys(rec)) return false;
    if (W.seat || Bc.ok(W.u, W.v, 0.25)) { if (loud) sayLine('Not stuck.'); return false }
    var pr = Bc.project(W.u, W.v), q = Bc.at(pr.s), x, ok = false;
    for (var si = 0; si <= 20 && !ok; si++) [si, -si].forEach(function (k) { if (ok) return; x = Bc.at(Math.max(0, Math.min(Bc.total, pr.s + k))); if (Bc.ok(x[0], x[1], 0.25)) { q = [x[0], x[1]]; ok = true } });
    W.u = q[0]; W.v = q[1]; W.vu = W.vv = 0; W.glide = null; W.target = null; W.keys = {}; W.joy = null; delete (rec.tw || {}).walk; if (W.mode !== 'free') W.mode = 'free';
    if (loud) sayLine('Unstuck.'); W.last = performance.now(); req(rec); return true;
  }
  if (W.seat) { standUp(W); }
  delete (rec.tw || {}).walk; W.glide = null; W.target = null; W.keys = {}; W.joy = null;
  W.air = false; W.vy = 0; W.carry = 0;
  if (!blockedBy(rec, walkList(rec, W.lvl), W.u, W.v, 0.22, W.y, W.lvl)) { if (loud) sayLine('Not stuck.'); return false }
  var p = freeNear(rec, W.lvl, W.u, W.v, 2);
  if (p) { W.u = p[0]; W.v = p[1] }
  else {   /* nothing free nearby: the nearest tour stop (same level first) */
    var best = null, bd = 1e9; STOPS.forEach(function (st) { var d = Math.hypot(st.u - W.u, st.v - W.v) + (st.l === W.lvl ? 0 : 50); if (d < bd) { bd = d; best = st } });
    W.u = best.u; W.v = best.v; W.lvl = best.l;
  }
  W.y = groundY(W.u, W.v, W.lvl);
  if (W.mode !== 'free') W.mode = 'free';
  var wr = rec.stage.closest('.h3-wrap'); if (wr) paintWalk(wr);
  if (loud) sayLine('Unstuck.');
  W.last = performance.now(); req(rec); return true;
}
/* ---------- jumping: box tops (house frame y, lazily raycast once per box), feet-aware collision, support height ---------- */
var JUMP = { g: 10, v0: 3.0, step: 0.08, mantle: 0.25, coyote: 100, buffer: 100, carry: 0.9 }, PHYS = { ground: null, surf: null, respawn: null }, rayDn = null, meshL = null, meshT = 0;
function meshList(rec) {   /* everything solid-looking in the house, both floors (the other floor's group may be hidden in walk mode) */
  var t = performance.now(); if (meshL && t - meshT < 1500) return meshL; meshL = []; meshT = t;
  (function walkT(o) { if (!o.visible && o !== rec.groups.f1 && o !== rec.groups.f2) return; if (rec.beach && o === rec.beach.group) return; if (o.isMesh && !o.isInstancedMesh) meshL.push(o); for (var i = 0; i < o.children.length; i++) walkT(o.children[i]) })(rec.root);
  return meshL;
}
function boxTop(rec, b, lvl) {
  if (b.top != null) return b.top;
  var T = rec.T, y0 = (lvl === 'f2' ? M.f2 : 0) + 2.2, best = -1, ys = [], L = meshList(rec), pts = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]];
  rayDn = rayDn || new T.Raycaster(); rec.root.updateMatrixWorld();
  var o = new T.Vector3(), d = new T.Vector3(0, -1, 0).transformDirection(rec.root.matrixWorld);
  for (var i = 0; i < pts.length; i++) {
    var u = b[0] + (b[1] - b[0]) * pts[i][0], v = b[2] + (b[3] - b[2]) * pts[i][1];
    o.set(u, y0, -v).applyMatrix4(rec.root.matrixWorld); rayDn.set(o, d); rayDn.far = 2.6;
    var h = rayDn.intersectObjects(L, false)[0]; ys.push(h ? rec.root.worldToLocal(h.point.clone()).y : -1);
  }
  ys.sort(function (a, c) { return a - c }); best = ys[2];   /* median of 5: the mattress, not the headboard; the seat, not the chair back */
  var fl = lvl === 'f2' ? M.f2 : 0.175;
  b.top = best < fl + 0.03 ? 99 : best > y0 - 0.05 ? 99 : best;   /* nothing but floor under a solid (the ray started inside something tall) or touching the start: treat as tall */
  return b.top;
}
function feetY(W) { return W.y }
function blockedBy(rec, list, u, v, r, fy, lvl) {   /* a box blocks you unless your feet are above its top */
  for (var i = 0; i < list.length; i++) { var b = list[i]; if (u > b[0] - r && u < b[1] + r && v > b[2] - r && v < b[3] + r && boxTop(rec, b, lvl) > fy + JUMP.step) return true }
  if (PHYS.surf) for (var j = 0; j < PHYS.surf.length; j++) { var q = PHYS.surf[j]; if (u > q.u0 - r && u < q.u1 + r && v > q.v0 - r && v < q.v1 + r && q.top > fy + JUMP.step) return true }
  return false;
}
function supportY(rec, W, u, v) {   /* highest thing under your feet you could be standing on */
  var g = W.beach && rec.beach && !inLot(u, v) ? rec.beach.ground(u, v) : groundY(u, v, W.lvl), fy = W.y + (W.air ? JUMP.mantle - JUMP.step : 0), r = 0.18;
  if (!W.beach || inLot(u, v)) { var list = walkList(rec, W.lvl); for (var i = 0; i < list.length; i++) { var b = list[i]; if (u > b[0] - r && u < b[1] + r && v > b[2] - r && v < b[3] + r) { var t = boxTop(rec, b, W.lvl); if (t < 90 && t <= fy + JUMP.step && t > g) g = t } } }
  if (PHYS.surf) for (var j = 0; j < PHYS.surf.length; j++) { var q = PHYS.surf[j]; if (u > q.u0 - r && u < q.u1 + r && v > q.v0 - r && v < q.v1 + r && q.top <= fy + JUMP.step && q.top > g) g = q.top }
  if (PHYS.ground) { try { var cg = PHYS.ground(u, v, fy); if (cg != null && cg <= fy + JUMP.step && cg > g) g = cg } catch (e) { } }
  return g;
}
function canJump(rec) { var W = rec.walk; return !!(W && !ownPhys(rec) && !W.seat && !W.over && !W.glide && !rec.ginPanel && !ACT.held && !(rec.tw && rec.tw.walk) && !rec.inGame && !(window.SJIn && SJIn.panel && SJIn.panel.id) && !(rec.stage.closest('.h3-wrap') || { classList: { contains: function () { } } }).classList.contains('hx-game') && !(window.SJPoolPong && SJPoolPong.on && SJPoolPong.on())) }   /* hx-game: a pong game at the table (97h-sys) */
function jump(rec) {
  var W = rec && rec.walk; if (!W) return false;
  var now = performance.now();
  if (!canJump(rec)) return false;
  if (W.air && !(W.coyote && now - W.coyote < JUMP.coyote)) { W.jbuf = now; return false }   /* pressed a touch early: jump on landing */
  if (W.mode !== 'free') { W.mode = 'free'; var wr = rec.stage.closest('.h3-wrap'); if (wr) paintWalk(wr) }
  W.target = null; W.air = true; W.vy = JUMP.v0; W.coyote = 0; W.jbuf = 0;
  var k = W.keys, f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) + (W.joy ? -W.joy.y : 0);
  W.carry = 0;   /* parkour-build: no fixed carry any more; the walk velocity (W.vu, W.vv) carries into the jump, so a run goes farther (f kept for readers) */
  W.last = now; req(rec); return true;
}
function sayLine(m) { if (window.SJIn && SJIn.say) SJIn.say(m, 1600); else if (SJ.toast) SJ.toast(m) }
function hits(list, u, v, r) { for (var i = 0; i < list.length; i++) { var b = list[i]; if (u > b[0] - r && u < b[1] + r && v > b[2] - r && v < b[3] + r) return true } return false }
function walkMove(rec, du, dv) {
  var W = rec.walk, list = walkList(rec, W.lvl), r = 0.22, lot = M.lot, B = W.beach && rec.beach;
  function ok(u, v) {
    if (B) return !hits(rec.walls.site, u, v, r) && !inHouse2(u, v, r) && (inLot(u, v) || B.ok(u, v, r));
    return u > lot.u0 + 0.05 && u < lot.u1 - 0.05 && v > M.walk.v0 && v < lot.v1 - 0.05 && !blockedBy(rec, list, u, v, r, W.y + (W.air ? JUMP.mantle - JUMP.step : 0), W.lvl);   /* in the air you can pull yourself up onto a ledge ~25 cm above your feet */
  }
  var moved = false;
  /* already inside something (a station stepped you in close, a solid was added under you, a stand-up put you in a chair):
     let any move that digs you less deep go through, so you can always walk back out the way you came (bughunt) */
  if (!B && !ok(W.u, W.v)) {
    var bl = list.filter(function (b) { return boxTop(rec, b, W.lvl) > W.y + JUMP.step }), p0 = pen(bl, W.u, W.v, r);
    function out(a, b) { var u = W.u + a, v = W.v + b; return p0 > 0 && pen(bl, u, v, r) <= p0 + 1e-6 && u > lot.u0 && u < lot.u1 && v > M.walk.v0 && v < lot.v1 }
    if (out(du, dv)) { W.u += du; W.v += dv; moved = true } else if (du && out(du, 0)) { W.u += du; moved = true } else if (dv && out(0, dv)) { W.v += dv; moved = true }
    if (!B && inStair(W.u, W.v)) W.lvl = stairY(W.v) > 1.65 ? 'f2' : 'f1';
    return moved;
  }
  if (ok(W.u + du, W.v + dv)) { W.u += du; W.v += dv; moved = true }
  else if (du && ok(W.u + du, W.v)) { W.u += du; moved = true }
  else if (dv && ok(W.u, W.v + dv)) { W.v += dv; moved = true }
  if (!B && inStair(W.u, W.v)) W.lvl = stairY(W.v) > 1.65 ? 'f2' : 'f1';
  return moved;
}
function walkStep(rec, now) {
  var W = rec.walk, ts = rec.ts || now, gap = ts - (W.ts || 0);
  var dt = gap > 120 || gap < 0 ? 1 / 60 : Math.min(0.06, gap / 1000); W.ts = ts; W.last = now;   /* the frame clock, so key repeats and taps can't make you stutter */
  if (W.glide) { W.vu = W.vv = 0; return glideStep(rec, now, dt) }
  if (W.mode !== 'free' || rec.tw && rec.tw.walk) { W.vu = W.vv = 0; return false }
  var k = W.keys, f = 0, st = 0, tn = 0;
  if (k.w || k.arrowup) f += 1; if (k.s || k.arrowdown) f -= 1;
  if (k.d) st += 1; if (k.a) st -= 1; if (k.arrowright) tn += 1; if (k.arrowleft) tn -= 1;
  var lk = (k.r || k.pageup ? 1 : 0) - (k.f || k.pagedown ? 1 : 0);
  if (W.joy) { f += -W.joy.y; tn += W.joy.x * 0.9 }
  if (W.seat) { if ((f || st) && W.seat.stand) { W.seat.stand(); return true } f = 0; st = 0; W.target = null; W.vu = W.vv = 0 }
  var sp = (W.beach ? (k.shift ? 10 : 5) : (k.shift ? 4.5 : 2.6)) * dt, active = !!(f || st || tn || lk);
  W.yaw += tn * 95 * dt; W.pitch = Math.max(-PMAX, Math.min(PMAX, W.pitch + lk * 70 * dt));   /* movement below stays level whatever the pitch */
  var sy = Math.sin(W.yaw * DEG), cy = Math.cos(W.yaw * DEG);
  if (f || st || (W.vu || W.vv)) { if (f || st) W.target = null; if (momentum(rec, W, k, f, st, sy, cy, dt)) active = true }
  else if (W.target) {
    var du = W.target[0] - W.u, dv = W.target[1] - W.v, dd = Math.hypot(du, dv);
    if (dd < 0.12 || !walkMove(rec, du / dd * Math.min(sp, dd), dv / dd * Math.min(sp, dd))) {
      W.target = null;
      if (W.face) { var fy = Math.atan2(W.face[0] - W.u, W.face[1] - W.v) / DEG; W.face = null; tween(rec, 'walk', W, { yaw: W.yaw + (((fy - W.yaw) % 360 + 540) % 360 - 180), pitch: Math.min(W.pitch, -12) }, REDUCE ? 0 : 280) }   /* arrived at a station: face it */
    } else active = true;
  }
  var ar = W.beach && rec.beach ? (inLot(W.u, W.v) ? 'Front gate' : rec.beach.area(W.u, W.v)) : areaAt(W.u, W.v, W.lvl); if (ar !== W.area) { W.area = ar; paintWalk(rec.stage.closest('.h3-wrap')) }
  return vert(rec, W, dt, now) || active;
}
/* momentum (parkour-build): the walk velocity (W.vu, W.vv, m/s, house frame) eases toward what the keys / pad ask for.
   Indoors it's near-instant (accel 30, brake 40: no slipping); outside it builds, and in the air you only steer a little,
   so a run carries into a jump. Shift = sprint (pong's Shift bounce is pong's own key hook, which runs first). An area
   can pass its own profile as rec.beach.move (the rooftops do) and its own air state as rec.beach.air(). No head bob
   (Griffin: no bob or sway from movement); only the landing dip. */
var MOVE = { house: { walk: 2.6, run: 4.5, acc: 30, dec: 40, air: 6 }, beach: { walk: 5, run: 10, acc: 16, dec: 22, air: 5 } };
function momentum(rec, W, k, f, st, sy, cy, dt) {
  var B = W.beach && rec.beach, P = (B && B.move) || (B ? MOVE.beach : MOVE.house);
  var air = B && B.physics === 'own' ? !!(B.air && B.air()) : !!W.air;
  var mag = Math.min(1, Math.hypot(f, st)), du = sy * f + cy * st, dv = cy * f - sy * st, dl = Math.hypot(du, dv) || 1;
  var wr = rec.stage.closest('.h3-wrap'), inG = rec.inGame || !!(wr && wr.classList.contains('hx-game'));   /* at the pong table Shift is pong's bounce, not a sprint */
  var runK = k.shift && !inG ? 1 : P.joyRun && W.joy && -W.joy.y > 0.3 ? Math.max(0, Math.min(1, (Math.hypot(W.joy.x, W.joy.y) - 0.8) / 0.15)) : 0;   /* phones: push the pad to the rim (forward-ish, even while steering) to run */
  var tsp = (P.walk + (P.run - P.walk) * runK) * mag, tu = du / dl * tsp, tv = dv / dl * tsp;
  var vu = W.vu || 0, vv = W.vv || 0, sp = Math.hypot(vu, vv);
  var rate = air ? P.air : tsp < 0.01 || vu * tu + vv * tv < 0 ? P.dec : sp > P.walk * 0.95 ? (P.accHi || P.acc) : P.acc;
  var eu = tu - vu, ev = tv - vv, el = Math.hypot(eu, ev), stp = rate * dt;
  if (el <= stp) { vu = tu; vv = tv } else { vu += eu / el * stp; vv += ev / el * stp }
  if (Math.hypot(vu, vv) < 0.02 && tsp < 0.01) { vu = vv = 0 }
  var u0 = W.u, v0 = W.v, mu = vu * dt, mv = vv * dt;
  if (mu || mv) {
    walkMove(rec, mu, mv);
    if (Math.abs(W.u - u0) < Math.abs(mu) * 0.5) vu = 0;   /* blocked on that axis: lose that part of the speed, slide along the wall */
    if (Math.abs(W.v - v0) < Math.abs(mv) * 0.5) vv = 0;
  }
  W.vu = vu; W.vv = vv; sp = Math.hypot(vu, vv);
  return !!(vu || vv);
}
/* feet: gravity while in the air (jump or walking off a table), smooth follow of floor / stairs on the ground */
function ownPhys(rec) { var W = rec.walk; return !!(W && W.beach && rec.beach && rec.beach.physics === 'own') }   /* r3-world's parkour runs its own jump + gravity inside ground() */
function vert(rec, W, dt, now) {
  if (ownPhys(rec)) { W.air = false; var og = walkGround(rec, W); W.y += (og - W.y) * Math.min(1, dt * 12); return Math.abs(og - W.y) > 0.003 }
  if (W.seat) { W.air = false; return false }
  if (W.air) {
    if (W.carry) { var sy = Math.sin(W.yaw * DEG), cy = Math.cos(W.yaw * DEG); walkMove(rec, sy * W.carry * dt, cy * W.carry * dt) }
    W.y += W.vy * dt - 0.5 * JUMP.g * dt * dt; W.vy -= JUMP.g * dt;   /* exact under constant gravity, so the apex holds at any frame rate */
    var gs = supportY(rec, W, W.u, W.v);
    if (W.vy <= 0 && W.y <= gs) {   /* land */
      W.y = gs; W.air = false; W.vy = 0; W.carry = 0; W.coyote = 0;
      if (!REDUCE) W.dip = { t0: now, a: 0.07 };
      if (W.jbuf && now - W.jbuf < JUMP.buffer) { W.jbuf = 0; jump(rec) }
    }
    if (W.y < -8) physRespawn(rec);
    return true;
  }
  var gy = supportY(rec, W, W.u, W.v);
  if (gy < W.y - 0.2 && !inStair(W.u, W.v)) { W.air = true; W.vy = 0; W.carry = 0; W.coyote = now; return true }   /* walked off something: fall (and a moment to still jump) */
  W.y += (gy - W.y) * Math.min(1, dt * 12);
  return Math.abs(gy - W.y) > 0.003 || !!W.dip;
}
function physRespawn(rec, p) {
  var W = rec.walk; if (!W) return; p = p || PHYS.respawn;
  W.air = false; W.vy = 0; W.carry = 0; W.vu = W.vv = 0;
  if (p) { W.u = p.u; W.v = p.v; if (p.yaw != null) W.yaw = p.yaw; W.y = p.y != null ? p.y : supportY(rec, W, p.u, p.v) }
  else { W.y = groundY(W.u, W.v, W.lvl); unstick(rec) }
  req(rec);
}
/* beach tour: glide along the real route (streets, not through buildings), turning with the path, then face the stop */
function glideStep(rec, now, dt) {
  var W = rec.walk, B = rec.beach, g = W.glide; if (!B) { W.glide = null; return false }
  var t = Math.min(1, (now - g.t0) / g.ms), e = ease(t), s = g.s0 + (g.s1 - g.s0) * e, p = B.at(s), dir = g.s1 >= g.s0 ? 1 : -1;
  W.u = p[0]; W.v = p[1]; W.s = s;
  var want;
  if (t < 1) { var a = B.at(s + dir * 7); want = Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]) > 0.2 ? Math.atan2(a[0] - p[0], a[1] - p[1]) / DEG : W.yaw; if (t > 0.82) want = angLerp(want, g.yaw1, (t - 0.82) / 0.18) }
  else want = g.yaw1;
  W.yaw = angLerp(W.yaw, want, Math.min(1, dt * (t < 1 ? 5 : 7)));
  W.pitch += ((t < 1 ? Math.min(0, g.pitch1) * 0.3 : g.pitch1) - W.pitch) * Math.min(1, dt * 5);
  var gy = walkGround(rec, W); W.y += (gy - W.y) * Math.min(1, dt * 12);
  if (t >= 1 && Math.abs(angDiff(W.yaw, g.yaw1)) < 0.4 && Math.abs(W.pitch - g.pitch1) < 0.3) { W.yaw = g.yaw1; W.pitch = g.pitch1; W.glide = null; return false }
  return true;
}
function angDiff(a, b) { return ((b - a) % 360 + 540) % 360 - 180 }
function angLerp(a, b, k) { return a + angDiff(a, b) * k }
var BEACH_V = 9, bP = null;
function loadBeach(rec) {
  if (rec.beach) return Promise.resolve(rec.beach);
  if (bP) return bP;
  var js = window.SJBeach3D ? Promise.resolve() : new Promise(function (res, rej) {
    var sc = document.createElement('script'); sc.src = MB + 'beach3d.js?v=' + BEACH_V; sc.async = true;
    sc.onload = function () { window.SJBeach3D ? res() : rej(new Error('beach script missing')) }; sc.onerror = function () { sc.remove(); rej(new Error('street model failed to load')) };
    document.head.appendChild(sc);
  });
  var data = fetch(MB + 'beach3d.json?v=' + BEACH_V).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() });
  bP = Promise.all([js, data]).then(function (a) {
    var B = window.SJBeach3D(rec.T, rec, a[1], { phone: phone() || COARSE, dark: dark(), M: M });
    B.group.visible = false; rec.beach = B; return B;
  }).catch(function (e) { bP = null; throw e });
  return bP;
}
function beachFog(rec) { var dk = dark(); rec.scene.fog = new rec.T.Fog(dk ? '#1C3A4E' : '#D6EAF0', 140, 1250); rec.scene.background = new rec.T.Color(dk ? '#1C3A4E' : '#D6EAF0') }
function beachOn(rec, on) {
  var B = rec.beach; if (!B) return;
  B.group.visible = on; rec.street.forEach(function (m) { m.visible = !on }); rec.nb.visible = !on;
  rec.cam.near = on ? 0.15 : 0.05; rec.cam.far = on ? 1700 : 600; rec.cam.updateProjectionMatrix();
  if (on) { beachFog(rec); rec.amb.intensity = dark() ? 0.45 : 0.3; B.night(dark()) }
  else { houseShow(rec, true); B.proxy.visible = false; rec.bFar = false }
}
function houseShow(rec, on) {
  var B = rec.beach;
  rec.root.children.forEach(function (c) {
    if (B && c === B.group) return;
    if (!on && c.visible) { c.visible = false; c.userData.bh = 1 } else if (on && c.userData.bh) { c.visible = true; delete c.userData.bh }
  });
}
function beachTick(rec, now) {
  var B = rec.beach, W = rec.walk; if (!B) return false;
  var far = Math.hypot(W.u, W.v - 1) > 55;   /* far from the house: draw a plain box instead of the furnished model */
  if (far) houseShow(rec, false); else if (rec.bFar) houseShow(rec, true);
  rec.bFar = far; B.proxy.visible = far;
  rec._sd = (rec._sd || new rec.T.Vector3()).copy(rec.sun.position).sub(rec.sun.target.position);
  B.tick(now / 1000, rec._sd);
  if (now - (rec._bdT || 0) > 180) { rec._bdT = now; paintDist(rec) }
  return !REDUCE && rec.vis !== false;
}
function paintDist(rec) {
  var W = rec.walk, B = rec.beach, wrap = rec.stage.closest('.h3-wrap'), el = wrap && wrap.querySelector('.h3-wd'); if (!el || !W || !B) return;
  var s = W.glide || W.mode !== 'free' ? (W.s != null ? W.s : 0) : B.project(W.u, W.v).s;
  if (W.mode === 'free') { var pr = B.project(W.u, W.v); s = pr.s; if (pr.d > 30) s = W.s || s }
  var left = Math.max(0, B.total - s), mins = Math.ceil(left / 80), k = Math.round(s / 5) * 5 + '|' + mins;
  if (el._k === k) return; el._k = k;
  el.querySelector('.h3-wdbar i').style.width = (s / B.total * 100).toFixed(1) + '%';
  el.querySelector('.h3-wdt').textContent = left < 3 ? 'At the water · ' + Math.round(B.total) + ' m from the gate' : Math.round(s) + ' m walked · ' + Math.round(left) + ' m to the water · ' + (mins <= 1 ? 'about 1 min' : 'about ' + mins + ' min') + ' at a stroll';
}
var OVER = { t: [-42, 0, -175], c: [-34, 280, 60] };   /* beach overview: the whole walk from above the south end */
function walkApply(rec) {
  var W = rec.walk, T = rec.T, yw = W.yaw * DEG, pt = W.pitch * DEG;
  rec.root.updateMatrixWorld();
  if (W.beach && rec.beach) {
    var pin = rec.beach.pin; pin.visible = !!W.over; pin.userData.ribbon.visible = !!W.over;
    if (W.over) {
      pin.position.set(W.u, walkGround(rec, W), -W.v);
      var k = phone() ? 1.25 : 1;
      rec.cam.position.copy(new T.Vector3(OVER.t[0] + (OVER.c[0] - OVER.t[0]) * k, OVER.c[1] * k, OVER.t[2] + (OVER.c[2] - OVER.t[2]) * k).applyMatrix4(rec.root.matrixWorld));
      rec.cam.lookAt(new T.Vector3(OVER.t[0], OVER.t[1], OVER.t[2]).applyMatrix4(rec.root.matrixWorld));
      if (rec.needle) { var d0 = -M.rot; rec.needle.style.transform = 'rotate(' + d0.toFixed(1) + 'deg)'; rec.sea.style.transform = 'rotate(' + (d0 + M.beach.bearing).toFixed(1) + 'deg)' }
      return;
    }
  }
  var ey = W.seat ? W.seat.eye : W.y + EYE;   /* seated: eye at the seat's height (97g-in-sit) */
  if (W.dip && !W.seat) { var dk = (performance.now() - W.dip.t0) / 260; if (dk >= 1) W.dip = null; else ey -= W.dip.a * Math.sin(dk * Math.PI) }   /* soft landing dip */
  var p = new T.Vector3(W.u, ey, -W.v).applyMatrix4(rec.root.matrixWorld);
  var q = new T.Vector3(W.u + Math.sin(yw) * Math.cos(pt), ey + Math.sin(pt), -(W.v + Math.cos(yw) * Math.cos(pt))).applyMatrix4(rec.root.matrixWorld);
  rec.cam.position.copy(p); rec.cam.lookAt(q);
  if (rec.needle) { var deg = -W.yaw - M.rot; rec.needle.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; rec.sea.style.transform = 'rotate(' + (deg + M.beach.bearing).toFixed(1) + 'deg)' }
}
function walkFloors(rec, on) { /* realistic tile in walk mode (photos: beige ceramic tile, f2 kitchen b&w mosaic); tinted plan colours otherwise */
  var T = rec.T;
  if (on) { var c = new T.Color(dark() ? '#8C8372' : '#E6DAC6'); ['bed', 'living', 'kitchen', 'bath', 'stairs', 'hall', 'util', 'balcony'].forEach(function (k) { rec.mats['fl_' + k].color.copy(c) }); rec.amb.intensity = dark() ? 0.7 : 1.5 }
  else { rec.amb.intensity = 0; paintTheme(rec) }
}
function walkEnter(wrap, beach) {
  if (!R) return; var rec = R;
  if (rec.walk && !!rec.walk.beach !== !!beach) { if (rec.walk.beach) beachOn(rec, false); rec.walk = null; wrap.classList.remove('wbeach', 'wover') }
  if (!rec.walk) {
    rec.walk = { u: 0, v: -14.6, y: 0.08, yaw: 0, pitch: 0, lvl: 'f1', mode: 'tour', i: 0, keys: {}, joy: null, target: null, beach: !!beach };
    wrap.classList.toggle('wbeach', !!beach);
    rec.cam.near = 0.05; rec.cam.fov = phone() ? 72 : 64; rec.cam.updateProjectionMatrix();
    rec.v = JSON.parse(JSON.stringify(VT.out)); delete (rec.tw || {}).view; delete (rec.tw || {}).cam;
    walkFloors(rec, true);
    wrap.classList.add('walking'); S.sel = null; paintSel(rec); paintInfo(wrap);
    if (!S.fs) { rec.walkFs = true; setFs(wrap, true) }   /* the game fills the window */
    S.ui = false;
    if (beach) beachOn(rec, true);
    walkGo(wrap, 0, true);
  }
  try { wrap.querySelector('.h3-stage').focus({ preventScroll: true }) } catch (e) { }
  aimLock(R);
  R.walk._ut = performance.now() + 700; req(R);   /* auto-unstick check once the entry tween lands */
}
function freeNow(wrap) { var W = R && R.walk; if (!W) return; W.mode = 'free'; W.glide = null; paintWalk(wrap); paintAim(wrap); aimLock(R); req(R) }
function walkGo(wrap, i, first) {
  var rec = R, W = rec && rec.walk; if (!W) return;
  if (W.beach && rec.beach) {
    var BS = rec.beach.stops, wasFree = W.mode === 'free'; i = Math.max(0, Math.min(BS.length - 1, i)); W.i = i; W.mode = 'tour'; W.target = null; W.keys = {}; W.lvl = 'f1';
    var bs = BS[i], s0 = W.s != null ? W.s : 0;
    if (wasFree || W.s == null) s0 = rec.beach.project(W.u, W.v).s;
    delete (rec.tw || {}).walk;
    if (first || REDUCE || Math.abs(bs.s - s0) < 0.5) {
      var p = rec.beach.at(bs.s); W.u = p[0]; W.v = p[1]; W.s = bs.s; W.yaw = bs.yaw; W.pitch = bs.pitch; W.y = walkGround(rec, W); W.glide = null;
    } else W.glide = { s0: s0, s1: bs.s, t0: performance.now(), ms: Math.max(700, Math.min(4500, Math.abs(bs.s - s0) / 18 * 1000)), yaw1: bs.yaw, pitch1: bs.pitch };
    W.last = performance.now(); paintWalk(wrap); req(rec); return;
  }
  standUp(W); W.air = false; W.vy = 0; W.carry = 0;
  i = Math.max(0, Math.min(STOPS.length - 1, i)); W.i = i; W.mode = 'tour'; W.target = null; W.keys = {};
  var s = STOPS[i], to = { u: s.u, v: s.v, y: groundY(s.u, s.v, s.l), yaw: s.yaw, pitch: s.pitch };
  var d = ((to.yaw - W.yaw) % 360 + 540) % 360 - 180; to.yaw = W.yaw + d;
  W.lvl = s.l;
  var far = Math.hypot(to.u - W.u, to.v - W.v);
  tween(rec, 'walk', W, to, first || REDUCE ? 0 : Math.min(1500, 600 + far * 70));
  paintWalk(wrap);
}
function walkExit(wrap) {
  var rec = R; if (!rec || !rec.walk) return;
  standUp(rec.walk); delete (rec.tw || {}).walk; if (rec.walk.beach) beachOn(rec, false); rec.walk = null; wrap.classList.remove('walking', 'wfree', 'wbeach', 'wover');
  var ov = wrap.querySelector('[data-h3w=over]'); if (ov) { ov.textContent = 'Map'; ov.setAttribute('aria-pressed', 'false') }
  unlock(); S.ui = false; wrap.classList.remove('waim', 'wnolock', 'wwait');
  rec.cam.near = 0.5; rec.cam.far = 600; rec.cam.fov = 38; rec.cam.updateProjectionMatrix();
  walkFloors(rec, false);
  if (rec.walkFs) { rec.walkFs = false; if (S.fs) setFs(wrap, false) }
  rec.v = JSON.parse(JSON.stringify(VT[S.view])); camGo(rec, S.view === 'out' ? 'front' : S.view, true);
  paintWalk(wrap); req(rec);
}
function paintWalk(wrap) {
  var W = R && R.walk, hud = wrap.querySelector('.h3-walk'); if (!hud) return;
  if (wrap.classList.contains('waim') !== aimOn()) paintAim(wrap);
  hud.hidden = !W; if (!W) return;
  var free = W.mode === 'free', B = W.beach && R.beach, SL = B ? B.stops : STOPS, s = SL[W.i];
  wrap.classList.toggle('wfree', free);
  hud.querySelector('.h3-wt').textContent = free ? (W.area || (B ? '' : areaAt(W.u, W.v, W.lvl)) || 'Walking freely') : s.t;
  hud.querySelector('.h3-ws').textContent = free ? '' : (B ? s.x : s.s);
  hud.querySelector('.h3-wn').textContent = free ? '' : (W.i + 1) + ' / ' + SL.length;
  hud.querySelector('[data-h3w=back]').disabled = !free && W.i === 0;
  hud.querySelector('[data-h3w=next]').disabled = !free && W.i === SL.length - 1;
  var wd = hud.querySelector('.h3-wd'); wd.hidden = !B; if (B) { wd._k = ''; paintDist(R) }
  hud.querySelector('[data-h3w=free]').textContent = free ? 'Tour' : 'End tour';
}
function walkKeys(wrap, e, down) {
  var W = R && R.walk; if (!W) return false;
  var k = e.key.toLowerCase();
  if (k === ' ') { if (e.target.closest && e.target.closest('button,input,textarea,select')) return false; if (down && !e.repeat) return jump(R) || canJump(R) || !!W.air; return !!(R && canJump(R)) }   /* Space = jump; in a game / sheet it's left alone */
  if (k === 'e' || k === 'q') return true;   /* E is interact, nothing else; neither turns you */
  if (k === 'home' && down) { W.pitch = 0; W.last = performance.now(); req(R); return true }
  if (k === '?' || (k === '/' && e.shiftKey)) { if (down && !e.repeat) capWake(wrap, true); return true }
  if (k === 'u' && !ownPhys(R)) { if (down && !e.repeat && W.mode === 'free' && !R.ginPanel) unstick(R, true); return true }
  if (['w', 'a', 's', 'd', 'pageup', 'pagedown', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].indexOf(k) < 0) return false;
  if (e.target.closest && e.target.closest('button') && k.indexOf('arrow') === 0) return false;
  if (down && W.mode !== 'free' && k !== 'shift') { W.mode = 'free'; W.glide = null; paintWalk(wrap); aimLock(R) }
  if (down) W.keys[k] = 1; else delete W.keys[k];
  req(R); return true;
}
function eatTap(rec) { rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 0) }   /* the pill used this click: 97f finds (stage pointerup, later in the same dispatch) skip it */
function walkTap(rec, cx, cy) { /* tap / click the floor → walk there */
  if (rec.noTap) { rec.noTap = 0; return }   /* an add-on (97f-finds) already used this tap */
  if (rec.walk && rec.walk.seat) return;
  var W = rec.walk, T = rec.T, r = rec.canvas.getBoundingClientRect();
  var nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam);
  var hit = rc.intersectObject(rec.root, true).filter(function (h) { return h.object.visible && h.object.isMesh })[0]; if (!hit) return;
  var p = rec.root.worldToLocal(hit.point.clone());
  if (p.y > W.y + 0.6 || p.y < W.y - 0.6) return;
  if (W.mode !== 'free') { W.mode = 'free'; W.glide = null; paintWalk(rec.stage.closest('.h3-wrap')) }
  var tu = p.x, tv = -p.z, du = tu - W.u, dv = tv - W.v, dd = Math.hypot(du, dv), list = walkList(rec, W.lvl).filter(function (b) { return b.party }), face = null;
  for (var s = 0.1; s < dd; s += 0.1) {   /* the ray can slip past a table top to the floor behind it: stop 0.5 m before the first thing in the way */
    var su = W.u + du / dd * s, sv = W.v + dv / dd * s;
    if (hits(list, su, sv, 0.22)) { var back = Math.max(0, s - 0.5); tu = W.u + du / dd * back; tv = W.v + dv / dd * back; face = [su, sv]; break }
  }
  W.target = [tu, tv]; W.face = face; W.last = performance.now(); req(rec);
}

/* dev check (SJHouse3D.reach()): flood-fill the walk grid from the street with the walker's rules (radius 0.22 m, stairs switch
   floors) → every floor-plan space on both floors must be reachable; every door needs a 0.9 m deep clear box (door width,
   at least 0.9 m) on both sides, free of furniture */
function reach(rec) {
  var h = 0.1, lot = M.lot, r = 0.22, seen = {}, q = [], reached = { f1: {}, f2: {} };
  function key(i, j, l) { return l + ':' + i + ':' + j }
  function uv(i, j) { return [lot.u0 + i * h, lot.v0 + j * h] }
  function ok(u, v, l) { return u > lot.u0 + 0.05 && u < lot.u1 - 0.05 && v > M.walk.v0 && v < lot.v1 - 0.05 && !hits(walkList(rec, l), u, v, r) }
  var s0 = STOPS[0], i0 = Math.round((s0.u - lot.u0) / h), j0 = Math.round((s0.v - lot.v0) / h);
  q.push([i0, j0, 'f1']); seen[key(i0, j0, 'f1')] = 1;
  while (q.length) {
    var c = q.pop(), p = uv(c[0], c[1]);
    reached[c[2]][c[0] + ':' + c[1]] = 1;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      var ni = c[0] + d[0], nj = c[1] + d[1], np = uv(ni, nj);
      if (!ok(np[0], np[1], c[2])) return;
      var nl = inStair(np[0], np[1]) ? (stairY(np[1]) > 1.65 ? 'f2' : 'f1') : c[2], k = key(ni, nj, nl);
      if (seen[k]) return; seen[k] = 1; q.push([ni, nj, nl]);
    });
  }
  var spaces = [], doors = [];
  ['f1', 'f2'].forEach(function (l) {
    var F = FP[l];
    F.items.forEach(function (it) {
      var u0 = U(it.x), u1 = U(it.x + it.w), v0 = V(it.y), v1 = V(it.y + it.h), n = 0;
      for (var i = Math.ceil((u0 - lot.u0) / h); lot.u0 + i * h < u1; i++) for (var j = Math.ceil((v0 - lot.v0) / h); lot.v0 + j * h < v1; j++) if (reached[l][i + ':' + j] || (it.kind === 'stairs' && (reached.f1[i + ':' + j] || reached.f2[i + ':' + j]))) n++;
      spaces.push({ id: it.id, floor: l, ok: n > 0, cells: n });
    });
    var sol = rec.solid[l] || [];
    (F.doors || []).concat((F.entries || []).filter(function (e) { return !e.mark }).map(function (e) { return [e.x, e.y1, e.x, e.y2] }), F.back ? [[F.back.x1, F.back.y, F.back.x2, F.back.y]] : []).forEach(function (d) {
      var vert = d[0] === d[2], a = vert ? V(Math.min(d[1], d[3])) : U(Math.min(d[0], d[2])), b = vert ? V(Math.max(d[1], d[3])) : U(Math.max(d[0], d[2])), at = vert ? U(d[0]) : V(d[1]);
      var w = Math.max(0.9, b - a), m = (a + b) / 2, bad = [];
      [-1, 1].forEach(function (sd) {
        var o0 = Math.min(at, at + sd * 0.9), o1 = Math.max(at, at + sd * 0.9), bx = vert ? [o0, o1, m - w / 2, m + w / 2] : [m - w / 2, m + w / 2, o0, o1];
        sol.forEach(function (s) { if (s[0] < bx[1] - 0.01 && s[1] > bx[0] + 0.01 && s[2] < bx[3] - 0.01 && s[3] > bx[2] + 0.01) bad.push(s.map(function (x) { return +x.toFixed(2) })) });
      });
      doors.push({ floor: l, at: vert ? 'u ' + at.toFixed(2) + ', v ' + a.toFixed(2) + '..' + b.toFixed(2) : 'v ' + at.toFixed(2) + ', u ' + a.toFixed(2) + '..' + b.toFixed(2), width: +(b - a).toFixed(2), ok: !bad.length, blocked: bad });
    });
  });
  var stops = STOPS.map(function (s) { return { id: s.id, ok: !hits(walkList(rec, s.l), s.u, s.v, r) && !!reached[s.l][Math.round((s.u - lot.u0) / h) + ':' + Math.round((s.v - lot.v0) / h)] } });
  var fail = spaces.filter(function (x) { return !x.ok }).length + doors.filter(function (x) { return !x.ok }).length + stops.filter(function (x) { return !x.ok }).length;
  return { ok: !fail, fail: fail, spaces: spaces, doors: doors, stops: stops, cells: Object.keys(reached.f1).length + Object.keys(reached.f2).length };
}

/* ---------- boot ---------- */
function start(wrap) {
  if (S.built || S.loading || S.failed) return;
  if (!webgl()) return failMsg(wrap, '3D needs WebGL and this browser has it off. The floor plan below has the same rooms.');
  S.loading = true; wrap.classList.add('loading');
  var btn = wrap.querySelector('.h3-load'); if (btn) btn.textContent = 'Loading…';
  loadThree().then(function (T) {
    var stage = wrap.querySelector('.h3-stage');
    var rec = makeScene(T, stage); R = rec; SOLQ.forEach(function (b) { addSolid(rec, b) }); SOLQ = [];
    rec.v = JSON.parse(JSON.stringify(VT[S.view]));
    var ck = S.view === 'out' ? 'front' : S.view, c0 = CAMS[ck];
    rec.c = { az: c0.az - (REDUCE ? 0 : 40), pol: c0.pol, r: c0.r * (phone() ? 1.28 : 1) * (REDUCE ? 1 : 1.25), t: c0.t.slice() };
    rec.needle = wrap.querySelector('.h3-needle'); rec.sea = wrap.querySelector('.h3-sea');
    paintTheme(rec); paintLabels(rec); wireInput(rec, wrap); resize(rec);
    S.built = true; S.loading = false; wrap.classList.remove('loading'); wrap.classList.add('ready');
    paintSel(rec); camGo(rec, ck, false);
    if (window.ResizeObserver) new ResizeObserver(function () { resize(rec) }).observe(stage);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { rec.vis = es[es.length - 1].isIntersecting; if (rec.vis) req(rec) }).observe(stage);
    new MutationObserver(function () { paintTheme(rec); paintSun(wrap) }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    paintSun(wrap);
  }).catch(function (err) {
    S.loading = false; S.failed = true; failMsg(wrap, 'The 3D model couldn\'t load here (' + (err && err.message || 'network') + '). The floor plan below has the same rooms.');
  });
}
function beachGo(wrap) {
  function go() {
    var rec = R; hint(wrap, 'Loading the street…'); wrap.classList.add('bload');
    loadBeach(rec).then(function () { wrap.classList.remove('bload'); var h = wrap.querySelector('.h3-hint'); if (h) h.classList.remove('on'); walkEnter(wrap, true); freeNow(wrap) })
      .catch(function (err) { wrap.classList.remove('bload'); hint(wrap, 'The street model couldn\'t load (' + (err && err.message || 'network') + ').') });
  }
  if (R) return go();
  start(wrap); var tries = 0, iv = setInterval(function () { if (R || ++tries > 80) { clearInterval(iv); if (R) go() } }, 150);
}
function failMsg(wrap, msg) { var p = wrap.querySelector('.h3-poster'); if (p) p.innerHTML = '<span class="h3-fail">' + esc(msg) + '</span>'; wrap.classList.add('failed') }
function resize(rec) {
  var w = rec.stage.clientWidth, h = rec.stage.clientHeight; if (!w || !h) return;
  rec.renderer.setSize(w, h, false); rec.cam.aspect = w / h; rec.cam.updateProjectionMatrix();
  (rec.labelEls || []).forEach(function (el) { el._w = 0 });
  req(rec);
}
function paintSun(wrap) {
  wrap.querySelectorAll('.h3-sb').forEach(function (b) { var on = +b.dataset.h3s === S.sun; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) });
  wrap.classList.toggle('h3-night', dark());
}
/* one mode: while you're playing with a mouse the pointer is captured. Anything that needs the cursor calls SJHouse3D.ui(true)
   and gets it back; closing it captures again. Chrome refuses for ~1.3 s after you press Esc, so a refused try repeats once. */
var lockT = 0, lockFrom = 0;
function unlock() { if (R && document.pointerLockElement === R.canvas) { S.selfExit = true; try { document.exitPointerLock() } catch (e) { } } }
function pauseAsk() { try { document.dispatchEvent(new CustomEvent('sj:h3pause')) } catch (e) { } }
function aimLock(rec, tapped) {
  if (!rec || !gameMouse() || document.pointerLockElement === rec.canvas || !rec.canvas.requestPointerLock) { if (rec && rec.canvas && !rec.canvas.requestPointerLock) S.nolock = true; return }
  var now = performance.now(); if (now - lockFrom < 300 && !tapped) return; lockFrom = now;
  try { var pl = rec.canvas.requestPointerLock(); if (pl && pl.catch) pl.catch(function () { }) } catch (e) { }
  clearTimeout(lockT); var soon = now - S.escT < 1500;
  lockT = setTimeout(function () {
    if (!gameMouse() || document.pointerLockElement === rec.canvas) return;
    if (soon) { lockFrom = 0; S.escT = -1e9; aimLock(rec, tapped); return }
    if (tapped) S.nolock = true;   /* you clicked and it still wouldn't: no capture here, drag to look instead */
    paintAim(rec.stage.closest('.h3-wrap'));
  }, soon ? Math.max(200, 1450 - (now - S.escT)) : 700);
}
function paintAim(wrap) {
  if (!wrap) return; var on = aimOn(), lk = !!(R && document.pointerLockElement === R.canvas); wrap.classList.toggle('waim', on);
  wrap.classList.toggle('wnolock', on && !lk && S.nolock); wrap.classList.toggle('wwait', on && !lk && !S.nolock);
  try { document.dispatchEvent(new CustomEvent('sj:h3aim', { detail: { on: on } })) } catch (e) { }
}
function setFs(wrap, on) {
  S.fs = on; var st = wrap.querySelector('.h3-stage'); st.classList.toggle('fs', on); document.documentElement.classList.toggle('sj-h3fs', on);
  if (on && R && R.walk) aimLock(R);
  if (!on) unlock();
  if (on) { try { st.focus({ preventScroll: true }) } catch (e) { } }
  if (R) setTimeout(function () { resize(R) }, 30);
}

/* the walk caption is one line of help: it fades after 5 s, back on hover, on ? and whenever its text changes
   (a new stop, a knock, a bed tag) */
function capWake(wrap, toggle) {
  var top = wrap.querySelector('.h3-wtop'); if (!top) return;
  if (toggle && !top.classList.contains('quiet')) { clearTimeout(top._qt); top.classList.add('quiet'); return }
  top.classList.remove('quiet'); clearTimeout(top._qt);
  top._qt = setTimeout(function () { if (!top.matches(':hover')) top.classList.add('quiet') }, 5000);
}
function capWire(wrap) {
  var top = wrap.querySelector('.h3-wtop'), ws = wrap.querySelector('.h3-ws'); if (!top || !ws) return;
  var last = '';
  new MutationObserver(function () { if (ws.textContent !== last) { last = ws.textContent; capWake(wrap) } }).observe(ws, { childList: true, characterData: true, subtree: true });
  top.addEventListener('mouseenter', function () { capWake(wrap) });
  top.addEventListener('mouseleave', function () { clearTimeout(top._qt); top._qt = setTimeout(function () { top.classList.add('quiet') }, 1500) });
}
function wire(wrap) {
  capWire(wrap);
  wrap.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('.h3-load'))) { SJ.buzz && SJ.buzz(6); start(wrap); return }
    if ((t = e.target.closest('.h3-segb'))) { if (t.dataset.h3v !== S.view) { SJ.buzz && SJ.buzz(6); if (!S.built) start(wrap); setView(wrap, t.dataset.h3v, true) } return }
    if ((t = e.target.closest('.h3-sb'))) { S.sun = +t.dataset.h3s; SJ.LS.set('sjH3Sun', S.sun); SJ.buzz && SJ.buzz(5); paintSun(wrap); if (R) setSun(R, S.sun); return }
    if ((t = e.target.closest('.h3-x'))) { setFs(wrap, false); if (R && R.walkFs) { R.walkFs = false; walkExit(wrap) } return }
    if ((t = e.target.closest('[data-h3c=beach]'))) { SJ.buzz && SJ.buzz(6); beachGo(wrap); return }
    if ((t = e.target.closest('[data-h3c=walk]'))) { SJ.buzz && SJ.buzz(6); if (!R) { start(wrap); var tries = 0, iv = setInterval(function () { if (R || ++tries > 80) { clearInterval(iv); if (R) { walkEnter(wrap); freeNow(wrap) } } }, 150) } else { walkEnter(wrap); freeNow(wrap) } return }
    if ((t = e.target.closest('.h3-wb'))) {
      SJ.buzz && SJ.buzz(5); var W = R && R.walk; if (!W) return; var a2 = t.dataset.h3w;
      if (W.over && (a2 === 'next' || a2 === 'back' || a2 === 'free')) { W.over = false; wrap.classList.remove('wover'); var ob = wrap.querySelector('[data-h3w=over]'); ob.textContent = 'Map'; ob.setAttribute('aria-pressed', 'false') }
      if (a2 === 'exit') { walkExit(wrap); return }
      if (a2 === 'over') { W.over = !W.over; t.setAttribute('aria-pressed', W.over); t.textContent = W.over ? 'Street view' : 'Map'; wrap.classList.toggle('wover', W.over); paintAim(wrap); if (W.over) unlock(); else aimLock(R); req(R); return }
      if (a2 === 'unstick') { unstick(R, true); try { wrap.querySelector('.h3-stage').focus({ preventScroll: true }) } catch (x) { } return }
      if (a2 === 'stand') { if (W.seat && W.seat.stand) W.seat.stand(); else standUp(W); req(R); return }
      if (a2 === 'free') { if (W.mode === 'free') walkGo(wrap, W.i); else { delete (R.tw || {}).walk; freeNow(wrap); try { wrap.querySelector('.h3-stage').focus({ preventScroll: true }) } catch (x) { } } return }
      if (W.mode === 'free' && W.beach && R.beach) { /* beach: the stop at or before where you are along the route, then on */
        var ps = R.beach.project(W.u, W.v).s, BS = R.beach.stops, bj = 0; BS.forEach(function (s2, i) { if (s2.s <= ps + 1.5) bj = i });
        walkGo(wrap, a2 === 'next' ? bj + 1 : (Math.abs(BS[bj].s - ps) < 2 ? bj - 1 : bj)); return;
      }
      if (W.mode === 'free') { /* from a free walk, Next/Back go to the nearest stop and on */
        var bi = 0, bd = 1e9; STOPS.forEach(function (s2, i) { var dd = Math.hypot(s2.u - W.u, s2.v - W.v) + (s2.l !== W.lvl ? 30 : 0); if (dd < bd) { bd = dd; bi = i } });
        walkGo(wrap, a2 === 'next' ? (bd < 1 ? bi + 1 : bi) : (bd < 1 ? bi - 1 : bi)); return;
      }
      walkGo(wrap, W.i + (a2 === 'next' ? 1 : -1)); return;
    }
    if (!R) return;
    if (R.walk && e.target.closest('.h3-tb:not([data-h3t=fs]),.h3-cb')) walkExit(wrap);
    if ((t = e.target.closest('.h3-tb'))) {
      SJ.buzz && SJ.buzz(5); var a = t.dataset.h3t, c = R.c, to = { az: c.az, pol: c.pol, r: c.r, t: c.t.slice() };
      if (a === 'in') to.r = Math.max(10, c.r * 0.72); if (a === 'out') to.r = Math.min(110, c.r * 1.38);
      if (a === 'left') to.az = c.az + 45; if (a === 'right') to.az = c.az - 45;
      if (a === 'fs') { setFs(wrap, !S.fs); return }
      tween(R, 'cam', R.c, to, REDUCE ? 0 : 420); return;
    }
    if ((t = e.target.closest('.h3-cb'))) { SJ.buzz && SJ.buzz(5); if (t.dataset.h3c !== 'top' && S.view !== 'out' && t.dataset.h3c !== 'front') { } camGo(R, t.dataset.h3c); return }
  });
  wrap.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape' && S.fs) { if (R && R.walk) pauseAsk(); else setFs(wrap, false); return }
    var seg = e.target.closest && e.target.closest('.h3-seg');
    if (seg && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); e.stopPropagation(); var ks = Object.keys(VIEWS), i = ks.indexOf(S.view) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < ks.length) { if (!S.built) start(wrap); setView(wrap, ks[i], true); wrap.querySelector('.h3-segb.on').focus() }
    }
  });
  /* lazy: start when the stage comes within a screen of the viewport (and the House tab is showing) */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting && !(navigator.connection && navigator.connection.saveData)) { start(wrap); io.disconnect() } }) }, { rootMargin: '300px 0px' });
    io.observe(wrap.querySelector('.h3-stage'));
  }
  document.addEventListener('sj:who', function () { if (R) { paintLabels(R); paintSel(R) } paintInfo(wrap) });
  document.addEventListener('sj:tab', function () { if (S.fs && SJ.cur && SJ.cur() !== 'lodging') setFs(wrap, false); if (R) setTimeout(function () { resize(R) }, 40) });
  /* back on Lodging mid-walk: SJ.go opens every tab at the top, so the walk sat off screen and keys fell on <body>
     (the body→stage key relay only works with the view on screen). Once SJ.go's scroll is done, bring the view back. */
  document.addEventListener('sj:tab', function () {
    if (!R || !R.walk || !SJ.cur || SJ.cur() !== 'lodging') return;
    function show() {
      var st = wrap.querySelector('.h3-stage'); if (!st || !R.walk || SJ.cur() !== 'lodging') return;
      var b = st.getBoundingClientRect(), tb = document.querySelector('.topbar'), off = tb ? tb.getBoundingClientRect().bottom : 0;
      if (b.height && (b.top < off - 2 || b.bottom > innerHeight + 2)) window.scrollTo({ top: Math.max(0, scrollY + b.top - off - 8), behavior: 'instant' });
      var a = document.activeElement; if (!a || a === document.body || a === document.documentElement) try { st.focus({ preventScroll: true }) } catch (x) { }
    }
    var you = false, mine = function () { you = true };   /* you scrolled yourself: hands off */
    window.addEventListener('wheel', mine, { once: true, passive: true }); window.addEventListener('touchmove', mine, { once: true, passive: true });
    [300, 900, 1600].forEach(function (ms) { setTimeout(function () { if (!you) show() }, ms) });   /* the tab's lower blocks settle late and shift the view */
  });
}

function whoSig() { return L.floors.map(function (f) { return f.rooms.map(function (r) { return r.who || '' }).join('|') }).join('/') }
var lastSig = whoSig();
function insert() {
  if (R && R.labelEls && whoSig() !== lastSig) { lastSig = whoSig(); paintLabels(R); paintSel(R); req(R) }
  var lod = document.getElementById('lodging'); if (!lod) return;
  var fp = document.getElementById('sjFloorplan'); if (!fp) return;
  var ex = document.getElementById('sjHouse3d');
  if (ex && !ex._h3) { ex.remove(); ex = null }
  if (ex && ex.nextElementSibling === fp) return;
  var w = ex || build();
  if (!ex) { wire(w); w._h3 = 1; setTimeout(function () { setView(w, S.view, false); paintSun(w) }, 0) }
  fp.parentNode.insertBefore(w, fp);
  if (R && R.stage !== w.querySelector('.h3-stage')) { /* stage was rebuilt; old renderer is gone */ }
}
insert();
document.addEventListener('sj:ready', insert);
document.addEventListener('sj:tab', function () { setTimeout(insert, 5) });
var lod0 = document.getElementById('lodging');
if (lod0 && window.MutationObserver) { var q = 0; new MutationObserver(function () { if (q) return; q = 1; setTimeout(function () { q = 0; insert() }, 60) }).observe(lod0, { childList: true, subtree: true }) }
window.SJHouse3D = {
  start: function () { var w = document.getElementById('sjHouse3d'); if (w) start(w) },
  view: function (k) { var w = document.getElementById('sjHouse3d'); if (w && VIEWS[k]) setView(w, k, true) },
  pick: function (id) { var w = document.getElementById('sjHouse3d'); S.sel = id; if (R) paintSel(R); if (w) paintInfo(w) },
  cam: function (k) { if (R) camGo(R, k) }, look: function (c, ms) { if (R) tween(R, 'cam', R.c, c, ms || 0) }, sun: function (h) { S.sun = h; if (R) setSun(R, h) },
  walk: function (i) { var w = document.getElementById('sjHouse3d'); if (!w || !R) return; walkEnter(w); if (i != null) walkGo(w, i, true); freeNow(w) },
  tour: function (i) { var w = document.getElementById('sjHouse3d'); if (!w || !R || !R.walk) return; unlock(); walkGo(w, i || 0); paintAim(w) },
  beachMap: function (on) { var w = document.getElementById('sjHouse3d'), b = w && w.querySelector('[data-h3w=over]'); if (R && R.walk && R.walk.beach && !!R.walk.over !== !!on) b.click() },
  beach: function (i) { var w = document.getElementById('sjHouse3d'); if (!w || !R) return Promise.resolve(null); return loadBeach(R).then(function () { walkEnter(w, true); if (i != null) walkGo(w, i, true); freeNow(w); return R.beach.stats }) }, walkExit: function () { var w = document.getElementById('sjHouse3d'); if (w) walkExit(w) }, STOPS: STOPS,
  reach: function () { return R ? reach(R) : null },
  hook: function (fn) { HOOKS.push(fn); if (R) req(R) },
  after: function (fn) { AFTER.push(fn); if (R) req(R) },   /* fn(rec) after each frame's render (overlay passes) */
  aim: function () { return aimOn() },
  /* a mini-game panel (burger, bar, fridge, TV…) opened/closed: free the cursor while it's open, take it back after */
  ui: function (on) {
    var w = document.getElementById('sjHouse3d'); if (!R || !w) return;
    S.ui = !!on; if (R.walk) R.walk.keys = {};
    if (on) unlock();
    paintAim(w);
    if (!on) setTimeout(function () { aimLock(R) }, 0);   /* not if another panel opened right after (fridge → mix): gameMouse() says */
  },
  act: function (fn, o) { if (o && o.beach) fn.beach = 1; ACTS.push(fn); if (R) req(R) },   /* o.beach: also polled on the beach walk / other areas */
  walkTo: function (u, v, yaw, pitch) {   /* jump the walker (house or beach mode) to (u, v), facing yaw; free mode */
    var W = R && R.walk; if (!W) return; delete (R.tw || {}).walk; W.glide = null; W.target = null; W.mode = 'free'; W.u = u; W.v = v; if (yaw != null) W.yaw = yaw; if (pitch != null) W.pitch = pitch;
    W.air = false; W.vy = 0; W.carry = 0; W.vu = W.vv = 0; W.y = walkGround(R, W);   /* a jump never carries across a teleport (no 3 m fall after a walkTo) */
    var wr = R.stage.closest('.h3-wrap'); if (wr) paintWalk(wr); req(R) },
  key: function (fn) { KEYS.push(fn) },   /* fn(e, down) → true consumes the key (walk mode only) */
  solid: function (u0, u1, v0, v1, lvl) { var b = [Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), lvl || 'f1']; if (R) addSolid(R, b); else SOLQ.push(b); return b },
  unsolid: function (b) { if (!R || !b) return; [R.walls.site, R.solid.f2 || []].forEach(function (L) { var i = L.indexOf(b); if (i >= 0) L.splice(i, 1) }); R.wl = {} },
  stand: function () { if (R && R.walk) { standUp(R.walk); req(R) } },
  lookAt: function (u, y, v, ms) {   /* ease the walk view to look at (u, y, v), house frame (y absolute); a drag or key takes over */
    var W = R && R.walk; if (!W) return; var eye = W.seat ? W.seat.eye : W.y + EYE, yaw = Math.atan2(u - W.u, v - W.v) / DEG;
    var to = { yaw: W.yaw + (((yaw - W.yaw) % 360 + 540) % 360 - 180), pitch: Math.max(-PMAX, Math.min(PMAX, Math.atan2(y - eye, Math.hypot(u - W.u, v - W.v)) / DEG)) };
    tween(R, 'walk', W, to, REDUCE ? 0 : (ms == null ? 300 : ms)) },
  facing: function (W, u, v) { var a = Math.atan2(u - W.u, v - W.v) / DEG; return Math.abs(((a - W.yaw) % 360 + 540) % 360 - 180) },   /* degrees between where you look and (u, v) */   /* crosshair mode on (walk, mouse)? */
  aimXY: function (e) { var c = R && R.canvas, r = c && c.getBoundingClientRect(); return aimOn() && r ? [r.left + r.width / 2, r.top + r.height / 2] : e ? [e.clientX, e.clientY] : null },
  ray: function (e) { /* shared centre raycast: a Raycaster from the dot in crosshair mode, else from the event's point */
    if (!R) return null; var T = R.T, r = R.canvas.getBoundingClientRect(), p = window.SJHouse3D.aimXY(e) || [r.left + r.width / 2, r.top + r.height / 2], rc = new T.Raycaster();
    rc.setFromCamera(new T.Vector2((p[0] - r.left) / r.width * 2 - 1, -((p[1] - r.top) / r.height) * 2 + 1), R.cam); return rc }, req: function () { if (R) req(R) },
  /* jumping (bughunt): r3-world's parkour area can add surfaces / a ground callback / a respawn point */
  physics: {
    jump: function () { return R ? jump(R) : false }, onGround: function () { var W = R && R.walk; return !!(W && !W.air) },
    setSurfaces: function (list) { PHYS.surf = list && list.length ? list : null },   /* [{u0,u1,v0,v1,top}] house frame, top = absolute y; stand on them, and taller ones block */
    setGround: function (fn) { PHYS.ground = fn || null },   /* fn(u, v, feetY) → surface height under you or null */
    respawn: function (p) { if (p && p.set) { PHYS.respawn = p.set === true ? { u: p.u, v: p.v, y: p.y, yaw: p.yaw } : null; return } if (R) physRespawn(R, p) },   /* respawn({u,v,y,yaw}) now; respawn({set:true,u,v,…}) = where a fall sends you */
    setInGame: function (on) { if (R) R.inGame = !!on }, JUMP: JUMP
  },
  unstick: function () { return R ? unstick(R, true) : false }, stuck: function () { return stuck(R) },
  free: function (u, v, lvl) { return R ? walkFree(R, lvl || (R.walk && R.walk.lvl) || 'f1', u, v) : true },   /* is (u, v) a spot the walker can stand on? */
  freeNear: function (u, v, lvl, max) { return R ? freeNear(R, lvl || (R.walk && R.walk.lvl) || 'f1', u, v, max || 2) : [u, v] },
  _tops: function (lvl) { if (!R) return []; var L = walkList(R, lvl || 'f1'); return L.map(function (b) { return [b[0], b[1], b[2], b[3], boxTop(R, b, lvl || 'f1')] }) },
  _clear: function () { var W = R && R.walk; if (!W || W.beach) return null; var L = walkList(R, W.lvl); return { hit: hits(L, W.u, W.v, 0.22), pen: +pen(L, W.u, W.v, 0.22).toFixed(3) } },   /* test hook: is the walker inside a solid? */
  sunAt: sunAt, M: M, _S: S, get _R() { return R }
};
