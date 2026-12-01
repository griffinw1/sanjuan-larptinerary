/* 70-floorplan: a hand-drawn SVG floor plan of the house (Upstairs / Downstairs / Outside), inserted in the House tab
   right before the "Who sleeps where" block. Best guess from the 28 listing photos + 2024 satellite (yard order); not to scale.

   How the layout was inferred (see FEATURES.md for the full note):
   - Front (exterior_1): two-storey, ochre left half + stone right half, white side gates on BOTH sides, no front door on
     the façade. Upstairs the stone half has an open loggia. => two side-gate entrances; upstairs balcony front-right.
   - Downstairs (f1_living_1/2): living room at the front (shuttered street window, round dining table), kitchen behind it
     through a wide opening with a 3-stool breakfast bar, a hallway off to the right running to the back.
   - Upstairs (f2_living_2): living room with sliding glass doors onto the front balcony; galley kitchen (f2_kitchen_2)
     with a door/window at the far end. Stairs (stairs_1): one straight enclosed flight = the separate upstairs entrance.
   - Yard (backyard_2, pool_1..4): concrete patio; turf pad + pergola at the far end with hedges and two big planters;
     a black mesh pool fence on the left; pool set in turf, peacock mural on the wall beside the pool's near end
     (it reflects in the water), a raised planter/fountain block mid-way along the far wall, loungers + a red umbrella at
     the end away from the mural, string lights over everything.
   Guesses: exact room order along the halls, which bedrooms share which bathroom, the washer/dryer spot, the back door,
   the BBQ spot. */
var SJ = window.SJ; if (!SJ) return;
var L = SJ.T && SJ.T.house_layout; if (!L || !L.floors) return;
var esc = SJ.esc, NS = 'http://www.w3.org/2000/svg';

/* ---------- data lookups ---------- */
var ROOM = {}, SPACE = {}, BATH = {};
L.floors.forEach(function (f) { f.rooms.forEach(function (r) { ROOM[r.id] = { r: r, floor: f.id, fname: f.name } }) });
(L.spaces || []).forEach(function (s) { SPACE[s.id] = s });
(L.bathrooms || []).forEach(function (b) { BATH[b.id] = b });
function whoText(r) {
  var w = r && r.who; if (!w) return '';
  if (Array.isArray(w)) w = w.map(function (x) { return (SJ.PBY && SJ.PBY[x] && SJ.PBY[x].name) || x }).join(', ');
  return String(w);
}

/* ---------- geometry (house-local units; house outline is x10..350, y40..440) ---------- */
var FLOORS = {
  f1: {
    label: 'Downstairs', vb: '-16 0 386 500',
    items: [
      { id: 'f1liv', kind: 'living', space: 'f1living', x: 10, y: 40, w: 180, h: 160, name: 'Living + dining', sub: 'TV · sofa · round table' },
      { id: 'f1kit', kind: 'kitchen', space: 'f1living', x: 10, y: 200, w: 180, h: 100, name: 'Kitchen', sub: 'breakfast bar · 3 stools' },
      { id: 'f1hall', kind: 'hall', x: 190, y: 170, w: 50, h: 270, name: 'Hall' },
      { id: 'f1wd', kind: 'util', x: 240, y: 170, w: 60, h: 80, name: 'W/D?', sub: 'guess', guess: 1 },
      { id: 'f1r1', kind: 'bed', room: 'f1r1', x: 190, y: 40, w: 110, h: 130 },
      { id: 'f1st', kind: 'stairs', space: 'stairs', x: 300, y: 40, w: 50, h: 210, name: 'Stairs', dir: 'up' },
      { id: 'f1r2', kind: 'bed', room: 'f1r2', x: 240, y: 250, w: 110, h: 95 },
      { id: 'f1r3', kind: 'bed', room: 'f1r3', x: 240, y: 345, w: 110, h: 95 },
      { id: 'f1r4', kind: 'bed', room: 'f1r4', x: 100, y: 300, w: 90, h: 140 },
      { id: 'f1bath', kind: 'bath', bath: 'f1bath', x: 10, y: 300, w: 90, h: 140, name: 'Full bath', sub: 'shower' }
    ],
    /* door gaps: [x1,y1,x2,y2] along a wall */
    doors: [[196, 170, 228, 170], [240, 185, 240, 215], [240, 280, 240, 310], [240, 375, 240, 405], [190, 330, 190, 360], [100, 320, 100, 350], [306, 250, 340, 250]],
    open: [[60, 200, 180, 200]], /* open wall = breakfast bar between living and kitchen */
    windows: [[40, 40, 110, 40], [210, 40, 240, 40], [255, 40, 285, 40], [350, 290, 350, 320], [350, 380, 350, 410], [130, 440, 160, 440], [10, 360, 10, 390]],
    entries: [{ x: 10, y1: 120, y2: 150, side: 'L', t: 'A', cap: 'Downstairs door · left gate' }, { x: 350, y1: 212, y2: 242, side: 'R', t: 'B', cap: 'Upstairs door · right gate' }],
    back: { x1: 196, x2: 234, y: 440, cap: 'Back door → yard (guess)' }
  },
  f2: {
    label: 'Upstairs', vb: '-16 0 386 500',
    items: [
      { id: 'f2r1', kind: 'bed', room: 'f2r1', x: 10, y: 40, w: 160, h: 120 },
      { id: 'f2bal', kind: 'balcony', space: 'f2living', x: 170, y: 40, w: 130, h: 34, name: 'Balcony' },
      { id: 'f2liv', kind: 'living', space: 'f2living', x: 170, y: 74, w: 130, h: 126, name: 'Living room', sub: 'sectional · TV' },
      { id: 'f2st', kind: 'stairs', space: 'stairs', x: 300, y: 40, w: 50, h: 210, name: 'Stairs', dir: 'down' },
      { id: 'f2kit', kind: 'kitchen', space: 'f2kitchen', x: 10, y: 160, w: 90, h: 140, name: 'Kitchen', sub: 'galley' },
      { id: 'f2bath', kind: 'bath', bath: 'f2bath', x: 100, y: 160, w: 70, h: 140, name: 'Bath', sub: 'shower' },
      { id: 'f2hall', kind: 'hall', x: 170, y: 200, w: 60, h: 240, name: 'Hall' },
      { id: 'f2wd', kind: 'util', x: 230, y: 200, w: 70, h: 50, name: 'W/D?', sub: 'guess', guess: 1 },
      { id: 'f2r3', kind: 'bed', room: 'f2r3', x: 230, y: 250, w: 120, h: 190 },
      { id: 'f2r2', kind: 'bed', room: 'f2r2', x: 10, y: 300, w: 160, h: 140 }
    ],
    doors: [[300, 84, 300, 120], [170, 110, 170, 140], [100, 205, 100, 235], [170, 225, 170, 255], [170, 340, 170, 370], [230, 300, 230, 330], [240, 200, 270, 200], [180, 200, 220, 200]],
    open: [],
    slider: [180, 74, 290, 74],
    windows: [[40, 40, 140, 40], [10, 80, 10, 120], [10, 200, 10, 250], [40, 440, 130, 440], [350, 300, 350, 330], [350, 380, 350, 410], [260, 440, 320, 440]],
    entries: [{ x: 350, y1: 212, y2: 242, side: 'R', t: 'B', cap: 'from the right gate (downstairs)' }],
    back: null
  }
};

/* ---------- svg helpers ---------- */
function A(o) { var s = ''; for (var k in o) if (o[k] != null) s += ' ' + k + '="' + o[k] + '"'; return s }
function rect(x, y, w, h, cls, extra) { return '<rect' + A({ x: x, y: y, width: w, height: h, 'class': cls }) + (extra || '') + '/>' }
function line(x1, y1, x2, y2, cls) { return '<line' + A({ x1: x1, y1: y1, x2: x2, y2: y2, 'class': cls }) + '/>' }
function text(x, y, s, cls, extra) { return '<text' + A({ x: x, y: y, 'class': cls }) + (extra || '') + '>' + esc(s) + '</text>' }
function fit(s, w, px) { var max = Math.max(3, Math.floor((w - 8) / (px * .56))); return s.length > max ? s.slice(0, max - 1) + '…' : s }

function bedIcon(x, y, w, h) { /* bed outline with pillows, top = headboard */
  var p = Math.min(w / 2 - 3, 12);
  return '<g class="fp-furn">' + rect(x, y, w, h, 'fp-bed', ' rx="3"') +
    rect(x + 3, y + 3, p, 6, 'fp-pil', ' rx="2"') + (w > 24 ? rect(x + w - 3 - p, y + 3, p, 6, 'fp-pil', ' rx="2"') : '') + '</g>';
}
function furniture(it) {
  var x = it.x, y = it.y, w = it.w, h = it.h, s = '';
  switch (it.id) {
    case 'f1r1': s = bedIcon(x + w - 46, y + 8, 38, 40) + rect(x + 8, y + h - 20, 40, 13, 'fp-sofa', ' rx="4"'); break; /* king + futon */
    case 'f1r2': case 'f1r3': s = bedIcon(x + w - 38, y + 6, 30, 34); break;
    case 'f1r4': s = bedIcon(x + 6, y + h - 44, 30, 36); break;
    case 'f2r1': s = bedIcon(x + 8, y + 8, 38, 40); break;
    case 'f2r2': s = bedIcon(x + 8, y + h - 46, 32, 38); break;
    case 'f2r3': s = bedIcon(x + 6, y + h - 40, 16, 34) + bedIcon(x + 26, y + h - 40, 16, 34); break; /* two bunks */
    case 'f1liv': s = '<g class="fp-furn">' + rect(x + 6, y + h - 30, 70, 16, 'fp-sofa', ' rx="5"') + line(x + 6, y + 18, x + 6, y + 70, 'fp-tv') +
      '<circle cx="' + (x + w - 34) + '" cy="' + (y + 34) + '" r="13" class="fp-tbl"/></g>' +
      /* stools on the living side of the bar */
      '<g class="fp-furn">' + [80, 110, 140].map(function (sx) { return '<circle cx="' + sx + '" cy="' + (y + h - 8) + '" r="4.5" class="fp-tbl"/>' }).join('') + '</g>'; break;
    case 'f1kit': s = '<g class="fp-furn">' + rect(x + 2, y + 2, 14, h - 4, 'fp-ctr') + rect(x + 16, y + h - 16, w - 60, 14, 'fp-ctr') + rect(60, y - 4, 120, 8, 'fp-bar', ' rx="2"') + '</g>'; break;
    case 'f2kit': s = '<g class="fp-furn">' + rect(x + 2, y + 2, 14, h - 4, 'fp-ctr') + rect(x + w - 16, y + 2, 14, h - 4, 'fp-ctr') + '</g>'; break;
    case 'f2liv': s = '<g class="fp-furn">' + rect(x + 6, y + 30, 16, 66, 'fp-sofa', ' rx="5"') + rect(x + w - 24, y + 50, 16, 30, 'fp-sofa', ' rx="5"') + line(x + w / 2 - 22, y + h - 4, x + w / 2 + 22, y + h - 4, 'fp-tv') + '</g>'; break;
    case 'f1bath': case 'f2bath':
      s = '<g class="fp-furn">' + rect(x + 4, y + 4, w - 8, 36, 'fp-shower') + '<ellipse cx="' + (x + w - 16) + '" cy="' + (y + h - 16) + '" rx="7" ry="9" class="fp-tbl"/>' +
        rect(x + 4, y + h - 26, 20, 16, 'fp-tbl', ' rx="3"') + '</g>'; break;
  }
  return s;
}
function stairs(it) {
  var s = '<g class="fp-furn">', n = 12, top = it.y + 30, bot = it.y + it.h - 6, step = (bot - top) / n;
  for (var i = 0; i <= n; i++) s += line(it.x + 6, top + i * step, it.x + it.w - 6, top + i * step, 'fp-step');
  var cx = it.x + it.w / 2;
  s += line(cx, bot - 4, cx, top + 6, 'fp-arrow') + '<path d="M' + (cx - 6) + ' ' + (top + 14) + ' L' + cx + ' ' + (top + 4) + ' L' + (cx + 6) + ' ' + (top + 14) + '" class="fp-arrow"/>';
  return s + '</g>';
}

/* label block centred in the item; returns svg */
function labels(it) {
  var cx = it.x + it.w / 2, cy = it.y + it.h / 2, out = '', lines = [];
  if (it.room) {
    var r = ROOM[it.room].r, who = whoText(r);
    lines.push([r.name, 'fp-name']);
    lines.push([shortBeds(r.beds), 'fp-beds']);
    lines.push(['sleeps ' + r.sleeps, 'fp-sleeps']);
    if (who) lines.push([who, 'fp-who']);
  } else {
    if (it.name) lines.push([it.name, it.kind === 'hall' || it.kind === 'util' || it.kind === 'balcony' ? 'fp-minor' : 'fp-name sm']);
    if (it.sub && it.h > 60) lines.push([it.sub, 'fp-sleeps']);
  }
  if (it.kind === 'stairs') { /* vertical label along the flight */
    return '<text class="fp-minor" transform="translate(' + (it.x + it.w / 2 + 4) + ',' + (it.y + 22) + ')" text-anchor="middle">' + (it.dir === 'up' ? 'UP' : 'DOWN') + '</text>';
  }
  if (it.kind === 'hall') return '<text class="fp-minor" transform="translate(' + cx + ',' + (cy + 40) + ') rotate(-90)" text-anchor="middle">Hall</text>';
  var LH = { 'fp-name': 15, 'fp-name sm': 14, 'fp-beds': 13, 'fp-sleeps': 12, 'fp-who': 13, 'fp-minor': 11 };
  var PX = { 'fp-name': 13.5, 'fp-name sm': 12.5, 'fp-beds': 11, 'fp-sleeps': 10.5, 'fp-who': 11, 'fp-minor': 10 };
  var total = lines.reduce(function (a, l) { return a + LH[l[1]] }, 0), y = cy - total / 2 + 10;
  lines.forEach(function (l) { out += text(cx, y, fit(l[0], it.w, PX[l[1]]), l[1], ' text-anchor="middle"'); y += LH[l[1]] });
  return out;
}
function shortBeds(b) {
  b = String(b || '');
  if (/bunk/i.test(b)) return '2 bunks (4 twins)';
  if (/futon/i.test(b)) return 'King + futon';
  return b.replace(/^1 /, '').replace(/^\w/, function (c) { return c.toUpperCase() });
}

function guessBadge(x, y) { return '<g class="fp-guess"><circle cx="' + x + '" cy="' + y + '" r="7"/><text x="' + x + '" y="' + (y + 3.5) + '" text-anchor="middle">?</text></g>' }

function floorSVG(fid) {
  var F = FLOORS[fid], s = '<svg class="fp-svg" viewBox="' + F.vb + '" role="group" aria-label="' + F.label + ' floor plan">';
  /* street + yard captions */
  s += text(180, 18, '↑ Street side (front)', 'fp-edge', ' text-anchor="middle"');
  s += rect(10, 40, 340, 400, 'fp-floor');
  F.items.forEach(function (it) {
    var tap = it.room || it.space || it.bath || it.kind === 'util';
    var lab = it.room ? (ROOM[it.room].fname + ' ' + ROOM[it.room].r.name) : (it.name || '');
    s += '<g class="fp-item k-' + it.kind + (tap ? ' fp-tap' : '') + '" data-fp="' + it.id + '"' + (tap ? ' tabindex="0" role="button" aria-label="' + esc(lab) + '"' : '') + '>' +
      rect(it.x, it.y, it.w, it.h, 'fp-room') + (it.kind === 'stairs' ? stairs(it) : furniture(it)) + labels(it) + (it.guess ? guessBadge(it.x + it.w - 9, it.y + 9) : '') + '</g>';
  });
  s += rect(10, 40, 340, 400, 'fp-outer');
  (F.open || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-openwall') });
  (F.doors || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-gap') });
  (F.windows || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-win') + line(d[0], d[1], d[2], d[3], 'fp-win2') });
  if (F.slider) s += line(F.slider[0], F.slider[1], F.slider[2], F.slider[3], 'fp-slider');
  if (fid === 'f2') s += line(172, 40, 298, 40, 'fp-rail');
  (F.entries || []).forEach(function (e) {
    s += line(e.x, e.y1, e.x, e.y2, 'fp-gap ext');
    var bx = e.side === 'L' ? e.x - 12 : e.x + 12, by = (e.y1 + e.y2) / 2;
    s += '<g class="fp-entry"><circle cx="' + bx + '" cy="' + by + '" r="10"/><text x="' + bx + '" y="' + (by + 4) + '" text-anchor="middle">' + e.t + '</text></g>';
  });
  if (F.back) {
    s += line(F.back.x1, F.back.y, F.back.x2, F.back.y, 'fp-gap ext');
    s += '<path class="fp-arrow" d="M215 444 L215 458 M209 452 L215 459 L221 452"/>';
  }
  s += text(180, 478, F.back ? F.back.cap : '↓ Back (yard side)', 'fp-edge', ' text-anchor="middle"');
  s += '<g class="fp-key">' + (fid === 'f1' ?
    text(180, 494, 'A = downstairs entrance · B = upstairs entrance', 'fp-edge sm', ' text-anchor="middle"') :
    text(180, 494, 'B = the separate upstairs entrance (stairs)', 'fp-edge sm', ' text-anchor="middle"')) + '</g>';
  return s + '</svg>';
}

function outsideSVG() {
  var s = '<svg class="fp-svg" viewBox="-16 0 386 560" role="group" aria-label="Outside plan">';
  s += '<defs><linearGradient id="fpMural" x1="0" x2="1"><stop offset="0" class="st-pink"/><stop offset=".35" class="st-turq"/><stop offset=".7" class="st-mango"/><stop offset="1" class="st-lilac"/></linearGradient></defs>';
  /* street + driveway */
  s += rect(-16, 0, 386, 26, 'fp-street') + text(180, 17, 'Street', 'fp-edge inv', ' text-anchor="middle"');
  s += rect(10, 26, 340, 52, 'fp-concrete') + text(180, 56, 'Driveway / parking', 'fp-minor', ' text-anchor="middle"');
  /* side passages + gates */
  s += rect(10, 78, 12, 154, 'fp-concrete') + rect(338, 78, 12, 154, 'fp-concrete');
  s += line(10, 80, 22, 80, 'fp-gate') + line(338, 80, 350, 80, 'fp-gate');
  /* house block (tappable → exterior) */
  s += '<g class="fp-item k-house fp-tap" data-fp="ohouse" tabindex="0" role="button" aria-label="The house">' +
    rect(22, 78, 158, 154, 'fp-room ochre') + rect(180, 78, 158, 154, 'fp-room stone') +
    text(180, 146, 'The house', 'fp-name', ' text-anchor="middle"') + text(180, 162, '2 floors · 7 bedrooms', 'fp-sleeps', ' text-anchor="middle"') + '</g>';
  s += '<g class="fp-entry"><circle cx="16" cy="100" r="10"/><text x="16" y="104" text-anchor="middle">A</text></g>';
  s += '<g class="fp-entry"><circle cx="344" cy="100" r="10"/><text x="344" y="104" text-anchor="middle">B</text></g>';
  /* Yard layout from satellite (2024) + the listing photos: house → patio with the gazebo just behind the house →
     fenced pool enclosure across the back of the lot, pool on the right-hand side (seen from the street), long axis
     front-to-back. Mural on the right boundary wall beside the pool (best guess: it's on a wall, so not visible from above). */
  s += rect(10, 232, 340, 318, 'fp-concrete');
  /* back door */
  s += line(192, 232, 222, 232, 'fp-gap ext') + '<path class="fp-arrow" d="M207 236 L207 252 M201 246 L207 253 L213 246"/>';
  s += text(250, 246, 'back door?', 'fp-minor', ' text-anchor="middle"');
  /* hedges: left boundary + far boundary (left of the pool) */
  s += rect(10, 240, 14, 310, 'fp-hedge', ' rx="7"') + rect(10, 536, 130, 14, 'fp-hedge', ' rx="7"');
  /* turf + pergola, right behind the house */
  s += '<g class="fp-item k-yard fp-tap" data-fp="oyard" tabindex="0" role="button" aria-label="Gazebo and turf">' +
    rect(92, 262, 128, 96, 'fp-turf', ' rx="3"') +
    rect(110, 270, 92, 80, 'fp-pergola') + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return line(110, 276 + i * 11, 202, 276 + i * 11, 'fp-slat') }).join('') +
    [[110, 270], [202, 270], [110, 350], [202, 350]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" class="fp-post"/>' }).join('') +
    text(156, 306, 'Gazebo', 'fp-name sm', ' text-anchor="middle"') + text(156, 320, 'on turf', 'fp-sleeps', ' text-anchor="middle"') + '</g>';
  s += '<circle cx="100" cy="350" r="9" class="fp-pot"/><circle cx="212" cy="350" r="9" class="fp-pot"/>';
  /* BBQ (listed; spot unknown) */
  s += '<g class="fp-item k-bbq fp-tap" data-fp="obbq" tabindex="0" role="button" aria-label="BBQ grill (spot unknown)">' + rect(250, 262, 80, 46, 'fp-room dashed', ' rx="8"') +
    text(290, 282, 'BBQ', 'fp-name sm', ' text-anchor="middle"') + text(290, 297, 'spot unknown', 'fp-sleeps', ' text-anchor="middle"') + '</g>';
  /* patio label (left of the pool enclosure) */
  s += text(82, 444, 'Patio', 'fp-name sm', ' text-anchor="middle"') + text(82, 458, 'concrete', 'fp-sleeps', ' text-anchor="middle"');
  /* pool enclosure across the back: turf, pool, fountain block, loungers, umbrella */
  s += '<g class="fp-item k-pool fp-tap" data-fp="opool" tabindex="0" role="button" aria-label="Private pool">' +
    rect(140, 372, 198, 168, 'fp-turf') +
    rect(204, 384, 76, 146, 'fp-coping', ' rx="4"') + rect(209, 389, 66, 136, 'fp-water', ' rx="3"') +
    '<path class="fp-ripple" d="M215 420 q8 -5 16 0 t16 0 t16 0 M215 490 q8 -5 16 0 t16 0 t16 0 M215 510 q8 -5 16 0 t16 0 t16 0"/>' +
    text(242, 450, 'Pool', 'fp-name inv', ' text-anchor="middle"') + text(242, 464, 'no diving', 'fp-sleeps inv', ' text-anchor="middle"') +
    rect(296, 428, 22, 56, 'fp-fountain', ' rx="3"') + '<circle cx="307" cy="440" r="4" class="fp-plant"/><circle cx="307" cy="456" r="4" class="fp-plant"/><circle cx="307" cy="472" r="4" class="fp-plant"/>' +
    [392, 420, 448].map(function (ly) { return rect(148, ly, 46, 22, 'fp-lounger', ' rx="4"') + rect(151, ly + 3, 12, 16, 'fp-pil', ' rx="2"') }).join('') +
    '<circle cx="172" cy="500" r="14" class="fp-umbrella"/><circle cx="172" cy="500" r="2.5" class="fp-post"/>' +
    '<circle cx="326" cy="384" r="7" class="fp-pot"/>' +
    '</g>';
  /* mural on the right boundary wall beside the pool (it reflects in the water) */
  s += '<g class="fp-item k-mural fp-tap" data-fp="omural" tabindex="0" role="button" aria-label="Peacock mural wall">' + rect(338, 372, 12, 168, 'fp-mural') +
    [392, 422, 452, 482, 512].map(function (my, i) { return '<circle cx="344" cy="' + my + '" r="3.6" class="fp-eye e' + (i % 3) + '"/>' }).join('') + '</g>';
  /* far wall */
  s += line(140, 540, 350, 540, 'fp-bwall');
  /* black mesh pool fence on the enclosure's patio sides, with a gate */
  s += line(140, 372, 230, 372, 'fp-fence') + line(256, 372, 338, 372, 'fp-fence') + line(140, 372, 140, 540, 'fp-fence') + '<path class="fp-gatearc" d="M230 372 A26 26 0 0 0 256 372"/>';
  /* string lights over the patio */
  s += '<path class="fp-lights" d="M24 360 Q80 300 136 360"/>';
  [[46, 341], [69, 331], [91, 331], [114, 341]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.2" class="fp-bulb"/>' });
  /* labels outside the tappables */
  s += text(362, 456, 'Peacock mural', 'fp-minor', ' transform="rotate(90 362 456)" text-anchor="middle"');
  s += text(243, 366, 'gate', 'fp-minor', ' text-anchor="middle"');
  s += text(-8, 400, 'hedge', 'fp-minor', ' transform="rotate(-90 -8 400)" text-anchor="middle"');
  s += text(180, 556, 'Neighbours on all sides · string lights everywhere', 'fp-edge sm', ' text-anchor="middle"');
  return s + '</svg>';
}

/* ---------- info for the card ---------- */
var SHARE = { f1: 'Shares the downstairs full bath with the other 3 downstairs rooms (guess).', f2: 'Shares the upstairs full bath with the other 2 upstairs rooms (guess).' };
function info(id) {
  var it = null; ['f1', 'f2'].forEach(function (f) { FLOORS[f].items.forEach(function (x) { if (x.id === id) it = x }) });
  if (it && it.room) {
    var R = ROOM[it.room], r = R.r, who = whoText(r);
    return { title: R.fname + ' · ' + r.name, photo: r.photos && r.photos[0], lines: ['🛏️ ' + r.beds + ' · sleeps ' + r.sleeps, '🚿 ' + SHARE[R.floor]], who: who || 'Unassigned', open: { room: it.room } };
  }
  if (it && it.bath) {
    var b = BATH[it.bath] || {};
    return { title: (it.bath === 'f1bath' ? 'Downstairs' : 'Upstairs') + ' · Full bath', photo: b.photos && b.photos[0], lines: ['🚿 Walk-in shower, vessel sink.', it.bath === 'f1bath' ? 'Guess: Rooms 1–4 share it. That\'s 9 people. Shower in shifts.' : 'Guess: Rooms 1–3 share it (8 people). The listing photo may actually be the downstairs one again.'], guess: 1 };
  }
  if (it && it.kind === 'util') return { title: 'Washer + dryer', lines: ['The listing has a free washer and dryer "in unit". Where exactly is a guess.'], guess: 1 };
  if (it && it.space) {
    var sp = SPACE[it.space] || {};
    var extra = { f1liv: 'Open plan into the kitchen. Breakfast bar with 3 stools.', f1kit: 'Kitchen #1. Opens onto the living room over the bar.', f2liv: 'Sliding glass doors onto the front balcony.', f2bal: 'The open loggia on the stone half of the front.', f2kit: 'Kitchen #2. A full galley: fridge, range, microwave, coffee maker.', f1st: 'Its own door off the right-hand gate. This is entrance B.', f2st: 'Down to entrance B (the right-hand gate).' }[it.id];
    return { title: sp.name || it.name, photo: sp.photos && sp.photos[0], lines: [extra || ''], open: { space: it.space } };
  }
  var O = {
    ohouse: { title: 'The house', photo: SPACE.exterior && SPACE.exterior.photos[0], lines: ['Ochre + stone front. No front door on the façade: you go in through a side gate. Left gate (A) = downstairs, right gate (B) = stairs up.', 'Garage with 6 spaces is listed but not photographed.'], open: { space: 'exterior' } },
    opool: { title: 'Private pool', photo: SPACE.pool && SPACE.pool.photos[1], lines: ['Pool set in turf, fenced, raised planter/fountain block on the far wall, 3 loungers + a red umbrella.', 'No diving. Quiet after 6:30 PM weekdays / 9:30 PM weekends.'], open: { space: 'pool' } },
    omural: { title: 'Peacock mural', photo: SPACE.pool && SPACE.pool.photos[0], lines: ['Big peacock on the wall along the pool. It reflects in the water, so it\'s right at the edge.'], open: { space: 'pool' } },
    oyard: { title: 'Gazebo + turf', photo: SPACE.backyard && SPACE.backyard.photos[1], lines: ['Pergola on a turf pad just behind the house, with two big planters. The pool is past it at the back.'], open: { space: 'backyard' } },
    obbq: { title: 'BBQ grill', lines: ['Listed as an amenity, never photographed. Its spot on this plan is made up.'], guess: 1 }
  };
  return O[id] || null;
}

/* ---------- build ---------- */
var state = { floor: SJ.LS.get('sjFloor', 'f1'), sel: null };
if (['f1', 'f2', 'out'].indexOf(state.floor) < 0) state.floor = 'f1';
var ORDER = { f2: 0, f1: 1, out: 2 };

function build() {
  var wrap = document.createElement('div');
  wrap.id = 'sjFloorplan'; wrap.className = 'fp-wrap';
  wrap.innerHTML = '<div class="sec-head"><div class="eyebrow">Best guess from the listing photos · not to scale</div><h2>The floor plan</h2>' +
    '<p>Pieced together from 28 Airbnb photos. Tap a room for its photo and beds. Anything marked <b class="fp-q">?</b> is a guess.</p></div>' +
    '<div class="fp-card card"><div class="fp-seg" role="tablist" aria-label="Floor">' +
    [['f2', 'Upstairs', '3 rooms'], ['f1', 'Downstairs', '4 rooms'], ['out', 'Outside', 'pool + yard']].map(function (b) {
      return '<button type="button" role="tab" class="fp-segb tap" data-fpf="' + b[0] + '"><b>' + b[1] + '</b><span>' + b[2] + '</span></button>'
    }).join('') + '<i class="fp-thumb" aria-hidden="true"></i></div>' +
    '<div class="fp-body"><div class="fp-stage">' +
    '<div class="fp-panel" data-fpp="f2">' + floorSVG('f2') + '</div>' +
    '<div class="fp-panel" data-fpp="f1">' + floorSVG('f1') + '</div>' +
    '<div class="fp-panel" data-fpp="out">' + outsideSVG() + '</div>' +
    '</div><div class="fp-info" aria-live="polite"></div></div>' +
    '<p class="fp-note">Best guess from the listing photos; yard layout checked against satellite. Not to scale. Room order along the halls, the bathroom sharing, the washer/dryer, the back door and the BBQ spot are guesses. The listing only says 2 full baths, one per floor.</p></div>';
  return wrap;
}

function paintInfo(wrap) {
  var box = wrap.querySelector('.fp-info'), d = state.sel && info(state.sel);
  if (!d) {
    box.innerHTML = '<div class="fp-empty"><span class="fp-hand" aria-hidden="true">👆</span><div><b>Tap a room.</b><span>' +
      (state.floor === 'out' ? 'Pool, mural, gazebo, the house.' : 'Bedrooms show beds, who\'s in them and which bath they (probably) use.') + '</span></div></div>';
    return;
  }
  var openAttr = d.open ? (d.open.room ? ' data-room="' + esc(d.open.room) + '"' : ' data-space="' + esc(d.open.space) + '"') : '';
  box.innerHTML = '<div class="fp-pick">' +
    (d.photo ? '<figure class="fp-ph tap" data-lb="' + esc(d.photo) + '" data-cap="' + esc(d.title) + '"><img src="' + esc(d.photo) + '" alt="' + esc(d.title) + '"></figure>' : '<div class="fp-ph none" aria-hidden="true">' + (d.guess ? '?' : '🏠') + '</div>') +
    '<div class="fp-txt"><b>' + esc(d.title) + (d.guess ? ' <span class="fp-q">?</span>' : '') + '</b>' +
    d.lines.filter(Boolean).map(function (l) { return '<span>' + esc(l) + '</span>' }).join('') +
    (d.who ? '<span class="fp-whoL">' + (d.who === 'Unassigned' ? 'Unassigned. Fight about it in the chat.' : 'Sleeping here: ' + esc(d.who)) + '</span>' : '') +
    '</div></div>' + (openAttr ? '<button type="button" class="btn ghost tap fp-open"' + openAttr + '>Open the room →</button>' : '');
}

function setFloor(wrap, f, anim) {
  var prev = state.floor; state.floor = f; SJ.LS.set('sjFloor', f);
  var seg = wrap.querySelector('.fp-seg');
  seg.style.setProperty('--i', ORDER[f]);
  wrap.querySelectorAll('.fp-segb').forEach(function (b) { var on = b.dataset.fpf === f; b.classList.toggle('on', on); b.setAttribute('aria-selected', on) });
  var dir = ORDER[f] > ORDER[prev] ? 1 : -1;
  wrap.querySelectorAll('.fp-panel').forEach(function (p) {
    var on = p.dataset.fpp === f, was = p.dataset.fpp === prev;
    p.classList.remove('in', 'out', 'up', 'down');
    if (anim && !SJ.reduce && prev !== f) {
      if (on) { p.classList.add('in', dir > 0 ? 'down' : 'up') }
      else if (was) { p.classList.add('out', dir > 0 ? 'up' : 'down') }
    }
    p.classList.toggle('on', on); p.setAttribute('aria-hidden', !on);
  });
  if (state.sel && !wrap.querySelector('.fp-panel.on [data-fp="' + state.sel + '"]')) state.sel = null;
  mark(wrap); paintInfo(wrap);
}
function mark(wrap) { wrap.querySelectorAll('.fp-item').forEach(function (g) { g.classList.toggle('sel', g.dataset.fp === state.sel) }) }

function pick(wrap, g) {
  if (!g) return;
  var id = g.dataset.fp;
  if (state.sel === id) { /* second tap on the same room opens it */
    var o = wrap.querySelector('.fp-open'); if (o) { o.click(); return }
  }
  state.sel = id; SJ.buzz(8);
  mark(wrap); paintInfo(wrap);
  if (!SJ.reduce) { g.classList.remove('pop'); void g.getBoundingClientRect(); g.classList.add('pop') }
}

function wire(wrap) {
  wrap.addEventListener('click', function (e) {
    var b = e.target.closest('.fp-segb');
    if (b) { if (b.dataset.fpf !== state.floor) { SJ.buzz(6); setFloor(wrap, b.dataset.fpf, true) } return }
    var g = e.target.closest('.fp-tap'); if (g && wrap.contains(g)) pick(wrap, g);
  });
  wrap.addEventListener('keydown', function (e) {
    var g = e.target.closest && e.target.closest('.fp-tap');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(wrap, g) }
    var seg = e.target.closest && e.target.closest('.fp-seg');
    if (seg && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); e.stopPropagation();
      var ks = ['f2', 'f1', 'out'], i = ks.indexOf(state.floor) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < ks.length) { setFloor(wrap, ks[i], true); wrap.querySelector('.fp-segb.on').focus() }
    }
  });
  /* press state for SVG groups (CSS :active is unreliable on SVG in iOS) */
  wrap.addEventListener('pointerdown', function (e) { var g = e.target.closest('.fp-tap'); if (g) g.classList.add('press') });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { wrap.addEventListener(t, function () { wrap.querySelectorAll('.fp-tap.press').forEach(function (g) { g.classList.remove('press') }) }, true) });
  wrap.addEventListener('animationend', function (e) { if (e.target.classList) e.target.classList.remove('pop', 'in', 'out', 'up', 'down') });
}

function insert() {
  var lod = document.getElementById('lodging'); if (!lod) return;
  var plan = lod.querySelector('.hplan'); if (!plan) return;
  var existing = document.getElementById('sjFloorplan');
  if (existing && !existing._fp) { existing.remove(); existing = null } /* a dead copy (e.g. re-rendered HTML): rebuild */
  var anchor = plan.previousElementSibling && plan.previousElementSibling.classList.contains('sec-head') ? plan.previousElementSibling : plan;
  if (existing && existing.nextElementSibling === anchor) return; /* already in place */
  var wrap = existing && lod.contains(existing) ? existing : build();
  if (wrap !== existing) { if (existing) existing.remove(); wire(wrap); wrap._fp = 1 }
  anchor.parentNode.insertBefore(wrap, anchor);
  setFloor(wrap, state.floor, false);
}

insert();
document.addEventListener('sj:ready', insert);
document.addEventListener('sj:tab', function () { setTimeout(insert, 0) });
var lod = document.getElementById('lodging');
if (lod && window.MutationObserver) {
  var q = 0;
  new MutationObserver(function () { if (q) return; q = 1; setTimeout(function () { q = 0; insert() }, 30) }).observe(lod, { childList: true, subtree: true });
}
window.SJFloorplan = { refresh: function () { var w = document.getElementById('sjFloorplan'); if (w) w.remove(); insert() } };
