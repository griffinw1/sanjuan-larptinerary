/* 70-floorplan: a hand-drawn SVG floor plan of the house (Upstairs / Downstairs / Outside), inserted in the House tab
   right before the "Who sleeps where" block. To scale since round 5 (Dec 2026): outer walls measured from Google 3D tiles, rooms estimated from the 28 listing photos.

   How the layout was inferred (see FEATURES.md for the full note):
   - Front (exterior_1): two-storey, ochre left half + stone right half, white side gates on BOTH sides, no front door on
     the façade. Upstairs the stone half has an open loggia. => two side-gate entrances; upstairs balcony front-right.
   - Downstairs (f1_living_1/2): living room at the front (shuttered street window, round dining table), kitchen behind it
     through a wide opening with a 3-stool breakfast bar, a hallway off to the right running to the back.
   - Upstairs (f2_living_2): living room with sliding glass doors onto the front balcony; galley kitchen (f2_kitchen_2)
     with a door/window at the far end. Stairs (stairs_1): one straight enclosed flight = the separate upstairs entrance.
   - Yard: layout from the newest satellite view (Griffin's top-down, Dec 2026), details from backyard_2 + pool_1..4.
     Concrete patio across the full width behind the house with the turf pad + pergola in its east half; a black mesh
     fence across the yard; behind it the pool zone across the back of the lot: pool (long axis front-to-back) west of
     centre, peacock mural along the west wall, fountain planter on the back wall, loungers + red umbrella east of the
     pool against a light-blue back building. A driveway strip runs down the east side. String lights over the patio.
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
    label: 'Downstairs', vb: '-22 0 290 512',
    items: [
      { id: 'f1liv', kind: 'living', space: 'f1living', x: 10.0, y: 86.2, w: 103.6, h: 163.8, name: 'Living', sub: 'TV · sofa · table' },
      { id: 'f1kit', kind: 'kitchen', space: 'f1living', x: 10.0, y: 250.0, w: 103.6, h: 64.4, name: 'Kitchen', sub: 'bar · 3 stools' },
      { id: 'f1hall', kind: 'hall', x: 113.6, y: 160.4, w: 28.0, h: 282.8, name: 'Hall' },
      { id: 'f1wd', kind: 'util', x: 141.6, y: 160.4, w: 74.2, h: 140.0, name: 'W/D?', sub: 'storage? guess', guess: 1 },
      { id: 'f1r1', kind: 'bed', room: 'f1r1', x: 113.6, y: 40.0, w: 133.0, h: 120.4 },
      { id: 'f1st', kind: 'stairs', space: 'stairs', x: 215.8, y: 160.4, w: 30.8, h: 140.0, name: 'Stairs', dir: 'up', f0: 187.0, f1: 300.4, guess: 1 },
      { id: 'f1r2', kind: 'bed', room: 'f1r2', x: 141.6, y: 300.4, w: 105.0, h: 75.6 },
      { id: 'f1r3', kind: 'bed', room: 'f1r3', x: 141.6, y: 376.0, w: 105.0, h: 67.2 },
      { id: 'f1r4', kind: 'bed', room: 'f1r4', x: 10.0, y: 364.8, w: 103.6, h: 78.4 },
      { id: 'f1bath', kind: 'bath', bath: 'f1bath', x: 10.0, y: 314.4, w: 103.6, h: 50.4, name: 'Full bath', sub: 'shower' }
    ],
    /* to scale (round 5): x = 10 + (u+4.25)*28, y = 40 + (v+7.2)*28; u/v in metres, see SV below */
    doors: [[113.6,180.0,113.6,205.2],[116.4,160.4,138.8,160.4],[141.6,188.4,141.6,210.8],[141.6,303.2,141.6,325.6],[141.6,381.6,141.6,404.0],[113.6,325.6,113.6,348.0],[113.6,381.6,113.6,405.4]],
    open: [[10.0,250.0,113.6,250.0]], /* open plan: breakfast bar between living and kitchen, walk-round at the west end */
    windows: [[51.7,86.2,91.2,86.2],[246.6,320.0,246.6,345.2],[246.6,392.8,246.6,418.0],[10.0,329.8,10.0,349.4],[36.6,443.2,67.4,443.2],[173.8,443.2,207.4,443.2]],
    entries: [{ x: 10, y1: 273.8, y2: 294.8, side: 'L', t: 'A', lab: 'Front door (downstairs)', q: 1, cap: 'Front door (downstairs) · west side, through the left gate' }, { x: 246.6, y1: 161.8, y2: 187.0, side: 'R', t: 'B', lab: 'Door B (upstairs)', q: 1, cap: 'Door B (upstairs) · right gate, down the driveway' }],
    back: { x1: 116.4, x2: 138.8, y: 443.2, cap: 'Back door → yard (guess)' }
  },
  f2: {
    label: 'Upstairs', vb: '-22 0 290 512',
    items: [
      { id: 'f2r1', kind: 'bed', room: 'f2r1', x: 10.0, y: 86.2, w: 103.6, h: 85.4 },
      { id: 'f2hallw', kind: 'hall', x: 10.0, y: 171.6, w: 103.6, h: 25.2, name: 'Hall', flat: 1 },
      { id: 'f2bal', kind: 'balcony', space: 'f2living', x: 113.6, y: 40.0, w: 133.0, h: 33.6, name: 'Balcony' },
      { id: 'f2liv', kind: 'living', space: 'f2living', x: 113.6, y: 73.6, w: 133.0, h: 86.8, name: 'Living room', sub: 'sectional · TV' },
      { id: 'f2st', kind: 'stairs', space: 'stairs', x: 215.8, y: 160.4, w: 30.8, h: 165.2, name: 'Stairs', dir: 'down', f0: 187.0, f1: 300.4, guess: 1 },
      { id: 'f2kit', kind: 'kitchen', space: 'f2kitchen', x: 10.0, y: 196.8, w: 65.8, h: 128.8, name: 'Kitchen', sub: 'galley' },
      { id: 'f2bath', kind: 'bath', bath: 'f2bath', x: 75.8, y: 196.8, w: 37.8, h: 84.0, name: 'Bath' },
      { id: 'f2hall', kind: 'hall', x: 113.6, y: 160.4, w: 30.8, h: 120.4, name: 'Hall' },
      { id: 'f2hall2', kind: 'hall', x: 75.8, y: 280.8, w: 68.6, h: 84.0, name: 'Hall', flat: 1 },
      { id: 'f2wd', kind: 'util', x: 10.0, y: 325.6, w: 65.8, h: 39.2, name: 'W/D?', sub: 'guess', guess: 1 },
      { id: 'f2clo', kind: 'util', x: 144.4, y: 160.4, w: 71.4, h: 134.4, name: 'Closet?', sub: 'guess', guess: 1 },
      { id: 'f2land', kind: 'hall', x: 144.4, y: 294.8, w: 71.4, h: 30.8, name: 'Landing', flat: 1 },
      { id: 'f2r3', kind: 'bed', room: 'f2r3', x: 144.4, y: 325.6, w: 102.2, h: 117.6 },
      { id: 'f2r2', kind: 'bed', room: 'f2r2', x: 10.0, y: 364.8, w: 134.4, h: 78.4 }
    ],
    doors: [[116.4,160.4,141.6,160.4],[15.6,171.6,38.0,171.6],[32.4,196.8,53.4,196.8],[113.6,224.8,113.6,247.2],[144.4,333.6,144.4,358.8],[101.0,364.8,123.4,364.8],[144.4,208.0,144.4,230.4],[32.4,325.6,53.4,325.6],[215.8,300.4,215.8,325.6]],
    open: [[113.6,280.8,144.4,280.8],[113.6,171.6,113.6,196.8],[144.4,294.8,144.4,325.6]],
    slider: [120.6,73.6,238.2,73.6],
    windows: [[56.2,86.2,92.9,86.2],[10.0,118.4,10.0,146.4],[246.6,107.2,246.6,135.2],[246.6,208.0,246.6,233.2],[246.6,367.6,246.6,395.6],[179.4,443.2,218.6,443.2],[112.2,443.2,137.4,443.2],[10.0,387.2,10.0,415.2]],
    entries: [{ x: 246.6, y1: 161.8, y2: 187.0, side: 'R', t: 'B', cap: 'door B is one floor down', mark: 1 }],
    back: null
  }
};

/* to scale since round 5: 28 svg units = 1 m on both axes. House frame: u -4.25..4.2 (west → east), v -7.2..7.2 (front of
   the stone block → back wall); the ochre part of the front is set back to v -5.55. Shared with 71h-house3d (SV). */
var SV = { x0: 10, x1: 246.6, y0: 40, y1: 443.2, ppm: 28 }, CX = 128.3;
var OUTLINE = 'M10 86.2 H113.6 V40 H246.6 V443.2 H10 Z';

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
/* furniture at real size, in metres (house frame: u west → east, v front → back; centre + extents along u/v).
   Shared with 71h-house3d, which builds the same pieces in 3D. Sizes: king mattress 1.93 x 2.03 m, queen 1.52 x 2.03,
   twin 0.97 x 1.91, + 0.07 m frame and a 0.05 m headboard. Placement from the listing photos (see _loop/HOUSE3D.md). */
var FURN = {"f1r1":[{"t":"bed","s":"king","hb":"N","st":"slat","u":2.2,"v":-3.975,"w":2.0,"d":2.15},{"t":"shelf","u":0.9,"v":-3.05,"w":0.4,"d":0.3},{"t":"shelf","u":3.5,"v":-3.05,"w":0.4,"d":0.3},{"t":"futon","u":-0.12,"v":-5.2,"w":0.85,"d":1.9,"f":"E"},{"t":"otable","u":1.7,"v":-5.85,"r":0.36,"h":0.5},{"t":"stable","u":-0.3,"v":-6.45,"w":0.4,"d":0.4,"h":0.55}],"f1r2":[{"t":"bed","s":"queen","hb":"N","st":"slat","u":2.6,"v":3.725,"w":1.59,"d":2.15},{"t":"shelf","u":1.505,"v":4.65,"w":0.4,"d":0.3},{"t":"shelf","u":3.695,"v":4.65,"w":0.4,"d":0.3},{"t":"curtain","u":4.1,"v":2.62,"w":0.06,"d":0.4},{"t":"curtain","u":4.1,"v":3.88,"w":0.06,"d":0.4}],"f1r3":[{"t":"bed","s":"queen","hb":"E","st":"slat","u":3.125,"v":6.0,"w":2.15,"d":1.59},{"t":"shelf","u":4.05,"v":4.905,"w":0.3,"d":0.4},{"t":"shelf","u":4.05,"v":7.095,"w":0.3,"d":0.4}],"f1r4":[{"t":"bed","s":"queen","hb":"W","st":"plank","u":-3.175,"v":5.8,"w":2.15,"d":1.59},{"t":"shelf","u":-4.1,"v":4.705,"w":0.3,"d":0.4,"lamp":1},{"t":"shelf","u":-4.1,"v":6.895,"w":0.3,"d":0.4,"lamp":1}],"f1liv":[{"t":"tv","u":-4.2,"v":-3.35,"w":0.06,"d":1.25,"y":1.35,"h":0.72},{"t":"console","u":-4.08,"v":-3.35,"w":0.34,"d":1.9,"y":0.3,"h":0.28},{"t":"sofa","u":-1.05,"v":-3.35,"w":0.92,"d":2.1,"f":"W","c":"sofaD"},{"t":"rug","u":-2.6,"v":-3.35,"w":2.0,"d":2.6},{"t":"rtable","u":-2.75,"v":-4.5,"r":0.45,"h":0.75},{"t":"chair","u":-2.75,"v":-5.12,"w":0.46,"d":0.46,"f":"N"},{"t":"chair","u":-2.75,"v":-3.88,"w":0.46,"d":0.46,"f":"S"},{"t":"chair","u":-3.37,"v":-4.5,"w":0.46,"d":0.46,"f":"E"},{"t":"chair","u":-2.13,"v":-4.5,"w":0.46,"d":0.46,"f":"W"},{"t":"plant","u":-3.9,"v":-5.15},{"t":"plant","u":-3.95,"v":-1.4}],"f1kit":[{"t":"counter","u":-2.575,"v":2.3,"w":2.45,"d":0.6,"c":"white","top":"white"},{"t":"fridge","u":-0.94,"v":2.23,"w":0.76,"d":0.72,"q":1,"c":"steel"},{"t":"counter","u":-1.775,"v":0.6,"w":2.45,"d":0.6,"c":"white","top":"white"},{"t":"bartop","u":-1.775,"v":0.45,"w":2.5,"d":0.9,"y":1.04},{"t":"stool","u":-2.55,"v":-0.15},{"t":"stool","u":-1.8,"v":-0.15},{"t":"stool","u":-1.05,"v":-0.15},{"t":"shelf2","u":-2.6,"v":2.53,"w":1.2,"d":0.14,"y":1.55,"c":"lime"},{"t":"micro","u":-3.3,"v":2.35,"w":0.5,"d":0.38,"y":0.92},{"t":"sink","u":-2.3,"v":2.3,"w":0.8,"d":0.45}],"f1bath":[{"t":"shower","u":-3.7,"v":3.5,"w":1.1,"d":1.8,"cs":"E"},{"t":"toilet","u":-2.6,"v":4.07,"f":"S"},{"t":"vanity","u":-1.6,"v":4.17,"w":0.6,"d":0.45}],"f1wd":[{"t":"washer","u":2.6,"v":-2.55},{"t":"washer","u":2.6,"v":-1.9,"dry":1},{"t":"shelves","u":2.75,"v":0.6,"w":0.4,"d":2.2,"q":1}],"f2r1":[{"t":"bed","s":"king","hb":"E","st":"slat","u":-1.625,"v":-4.0,"w":2.15,"d":2.0},{"t":"shelf","u":-0.7,"v":-5.3,"w":0.3,"d":0.4},{"t":"shelf","u":-0.7,"v":-2.7,"w":0.3,"d":0.4}],"f2r2":[{"t":"bed","s":"queen","hb":"N","st":"slat","u":-2.4,"v":6.125,"w":1.59,"d":2.15},{"t":"shelf","u":-3.495,"v":7.05,"w":0.4,"d":0.3},{"t":"shelf","u":-1.305,"v":7.05,"w":0.4,"d":0.3}],"f2r3":[{"t":"bunk","u":1.1,"v":5.95,"ax":"v"},{"t":"bunk","u":3.08,"v":6.7,"ax":"u"},{"t":"dresser","u":3.97,"v":3.55,"w":0.45,"d":1.0,"h":0.8,"c":"teal"}],"f2liv":[{"t":"sofa","u":1.8,"v":-3.37,"w":2.1,"d":0.9,"f":"S","c":"sofaB"},{"t":"sofa","u":2.55,"v":-5.35,"w":0.9,"d":0.9,"f":"N","c":"sofaB"},{"t":"ottoman","u":1.95,"v":-4.4,"w":0.9,"d":0.9},{"t":"console","u":3.95,"v":-4.3,"w":0.42,"d":1.5,"y":0,"h":0.55,"c":"wood"},{"t":"tv","u":3.97,"v":-4.3,"w":0.05,"d":1.0,"y":0.9,"h":0.6},{"t":"rug","u":2.05,"v":-4.4,"w":2.4,"d":1.9},{"t":"lamp","u":0.0,"v":-5.6},{"t":"rtable","u":3.1,"v":-3.3,"r":0.24,"h":0.55,"c":"green"}],"f2kit":[{"t":"counter","u":-3.95,"v":-1.27,"w":0.6,"d":0.66,"c":"honey","top":"tan"},{"t":"range","u":-3.93,"v":-0.56,"w":0.64,"d":0.76},{"t":"fridge","u":-3.88,"v":0.33,"w":0.74,"d":0.9,"c":"blacksteel"},{"t":"counter","u":-2.2,"v":0.65,"w":0.6,"d":4.5,"c":"honey","top":"tan"},{"t":"upper","u":-2.07,"v":0.65,"w":0.35,"d":4.5,"c":"honey"},{"t":"splash","u":-1.92,"v":0.65,"w":0.02,"d":4.5},{"t":"micro","u":-2.2,"v":-1.05,"w":0.38,"d":0.5,"y":0.92},{"t":"sink","u":-2.2,"v":0.45,"w":0.45,"d":0.8},{"t":"coffee","u":-2.25,"v":1.55},{"t":"leaf","u":-3.075,"v":3.0,"w":0.75,"d":0.04}],"f2bath":[{"t":"shower","u":-1.225,"v":-1.1,"w":1.35,"d":1.0,"cs":"N"},{"t":"vanity","u":-1.67,"v":0.05,"w":0.45,"d":0.6},{"t":"toilet","u":-1.6,"v":0.95,"f":"E"}],"f2wd":[{"t":"washer","u":-3.9,"v":3.4,"f":"E"},{"t":"washer","u":-3.9,"v":4.05,"f":"E","dry":1}]};
function mx(u) { return SV.x0 + (u + 4.25) * SV.ppm }
function my(v) { return SV.y0 + (v + 7.2) * SV.ppm }
function furniture(it) {
  var L2 = FURN[it.id]; if (!L2) return '';
  var s = '<g class="fp-furn">', k = SV.ppm;
  L2.forEach(function (p) {
    var w = (p.w || 0) * k, h = (p.d || 0) * k, x = mx(p.u) - w / 2, y = my(p.v) - h / 2, cx = mx(p.u), cy = my(p.v);
    switch (p.t) {
      case 'bed': s += rect(x, y, w, h, 'fp-bed', ' rx="2"');
        var pw = (p.hb === 'N' || p.hb === 'S' ? w : h) * 0.38, n = p.s === 'twin' ? 1 : 2;
        for (var i = 0; i < n; i++) {
          var o = n === 1 ? 0.5 : (i ? 0.73 : 0.27);
          if (p.hb === 'N') s += rect(x + w * o - pw / 2, y + h - 17, pw, 11, 'fp-pil', ' rx="2"');
          if (p.hb === 'S') s += rect(x + w * o - pw / 2, y + 6, pw, 11, 'fp-pil', ' rx="2"');
          if (p.hb === 'E') s += rect(x + w - 17, y + h * o - pw / 2, 11, pw, 'fp-pil', ' rx="2"');
          if (p.hb === 'W') s += rect(x + 6, y + h * o - pw / 2, 11, pw, 'fp-pil', ' rx="2"');
        } break;
      case 'bunk': var bw = (p.ax === 'v' ? 1.04 : 1.98) * k, bh = (p.ax === 'v' ? 1.98 : 1.04) * k;
        s += rect(cx - bw / 2, cy - bh / 2, bw, bh, 'fp-bed', ' rx="1"') + line(cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2, 'fp-step') + line(cx + bw / 2, cy - bh / 2, cx - bw / 2, cy + bh / 2, 'fp-step'); break;
      case 'sofa': case 'futon': case 'ottoman': s += rect(x, y, w, h, 'fp-sofa', ' rx="4"'); break;
      case 'rtable': case 'otable': s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (p.r * k) + '" class="fp-tbl"/>'; break;
      case 'chair': case 'stool': s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (p.t === 'stool' ? 5 : 6) + '" class="fp-tbl"/>'; break;
      case 'counter': case 'range': case 'fridge': case 'washer': case 'dresser': case 'console': case 'vanity': case 'shelves': s += rect(x || cx - 9, y || cy - 9, w || 18, h || 18, p.t === 'counter' ? 'fp-ctr' : 'fp-tbl'); break;
      case 'bartop': s += rect(x, y, w, h * 0.35, 'fp-bar', ' rx="2"'); break;
      case 'shower': s += rect(x, y, w, h, 'fp-shower'); break;
      case 'toilet': s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="6" ry="8" class="fp-tbl"/>'; break;
      case 'tv': s += line(x + w / 2, y, x + w / 2, y + h, 'fp-tv'); break;
      case 'rug': s += rect(x, y, w, h, 'fp-rug', ' rx="2"'); break;
      case 'shelf': s += rect(x, y, w, h, 'fp-tbl', ' rx="1"'); break;
    }
  });
  return s + '</g>';
}
function stairs(it) { /* treads between f0 (foot) and f1 (top); arrow points up the flight */
  var s = '<g class="fp-furn">', n = 15, a = it.f0 != null ? it.f0 : it.y + 6, b = it.f1 != null ? it.f1 : it.y + it.h - 6, step = (b - a) / n, cx = it.x + it.w / 2, dir = b > a ? 1 : -1;
  for (var i = 0; i <= n; i++) s += line(it.x + 4, a + i * step, it.x + it.w - 4, a + i * step, 'fp-step');
  s += line(cx, a + dir * 4, cx, b - dir * 4, 'fp-arrow') + '<path d="M' + (cx - 6) + ' ' + (b - dir * 14) + ' L' + cx + ' ' + (b - dir * 4) + ' L' + (cx + 6) + ' ' + (b - dir * 14) + '" class="fp-arrow"/>';
  s += line(it.x + 3, a + 2, it.x + 3, b, 'fp-rail');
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
    return '<text class="fp-minor" transform="translate(' + (it.x + 4) + ',' + (it.dir === 'up' ? (it.f0 || it.y + 20) - 5 : it.y + it.h - 8) + ')">' + (it.dir === 'up' ? 'UP' : 'DN') + '</text>';
  }
  if (it.kind === 'hall') return it.flat || it.w > it.h ? text(cx, cy + 4, it.name || 'Hall', 'fp-minor', ' text-anchor="middle"') : '<text class="fp-minor" transform="translate(' + (cx + 4) + ',' + (cy + 40) + ') rotate(-90)" text-anchor="middle">Hall</text>';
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

function grid() { /* faint 1 m grid, clipped to the house */
  var d = '';
  for (var x = SV.x0 + SV.ppm; x < SV.x1 - 1; x += SV.ppm) d += 'M' + x.toFixed(1) + ' ' + (x < 113.6 ? 86.2 : 40) + ' V' + SV.y1;
  for (var y = SV.y0 + SV.ppm; y < SV.y1 - 1; y += SV.ppm) d += 'M' + (y < 86.2 ? 113.6 : SV.x0) + ' ' + y.toFixed(1) + ' H' + SV.x1;
  return '<path class="fp-grid" d="' + d + '"/>';
}
function guessBadge(x, y) { return '<g class="fp-guess"><circle cx="' + x + '" cy="' + y + '" r="7"/><text x="' + x + '" y="' + (y + 3.5) + '" text-anchor="middle">?</text></g>' }

function floorSVG(fid) {
  var F = FLOORS[fid], s = '<svg class="fp-svg" viewBox="' + F.vb + '" role="group" aria-label="' + F.label + ' floor plan">';
  /* street + yard captions */
  s += text(CX, 18, '↑ Street side (front)', 'fp-edge', ' text-anchor="middle"');
  s += '<path class="fp-floor" d="' + OUTLINE + '"/>' + grid();
  F.items.forEach(function (it) {
    var tap = it.room || it.space || it.bath || it.kind === 'util';
    var lab = it.room ? (ROOM[it.room].fname + ' ' + ROOM[it.room].r.name) : (it.name || '');
    s += '<g class="fp-item k-' + it.kind + (tap ? ' fp-tap' : '') + '" data-fp="' + it.id + '"' + (tap ? ' tabindex="0" role="button" aria-label="' + esc(lab) + '"' : '') + '>' +
      rect(it.x, it.y, it.w, it.h, 'fp-room') + (it.kind === 'stairs' ? stairs(it) : furniture(it)) + labels(it) + (it.guess ? guessBadge(it.x + it.w - 9, it.y + 9) : '') + '</g>';
  });
  s += '<path class="fp-outer" d="' + OUTLINE + '"/>';
  (F.open || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-openwall') });
  (F.doors || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-gap') });
  (F.windows || []).forEach(function (d) { s += line(d[0], d[1], d[2], d[3], 'fp-win') + line(d[0], d[1], d[2], d[3], 'fp-win2') });
  if (F.slider) s += line(F.slider[0], F.slider[1], F.slider[2], F.slider[3], 'fp-slider');
  if (fid === 'f2') s += line(115.6, 40, 244.6, 40, 'fp-rail');
  (F.entries || []).forEach(function (e) {
    s += line(e.x, e.y1, e.x, e.y2, 'fp-gap ext');
    var bx = e.side === 'L' ? e.x - 12 : e.x + 12, by = (e.y1 + e.y2) / 2;
    s += '<g class="fp-entry"><circle cx="' + bx + '" cy="' + by + '" r="10"/><text x="' + bx + '" y="' + (by + 4) + '" text-anchor="middle">' + e.t + '</text></g>';
  });
  if (F.back) {
    s += line(F.back.x1, F.back.y, F.back.x2, F.back.y, 'fp-gap ext');
    var ax = (F.back.x1 + F.back.x2) / 2;
    s += '<path class="fp-arrow" d="M' + ax + ' 447 L' + ax + ' 461 M' + (ax - 6) + ' 455 L' + ax + ' 462 L' + (ax + 6) + ' 455"/>';
  }
  s += text(CX, 480, F.back ? F.back.cap : '↓ Back (yard side)', 'fp-edge', ' text-anchor="middle"');
  s += '<g class="fp-key">' + (fid === 'f1' ?
    text(CX, 496, 'A = front door (downstairs) · B = door B (upstairs)', 'fp-edge sm', ' text-anchor="middle"') :
    text(CX, 496, 'B = door B (upstairs): its own stairs from the driveway', 'fp-edge sm', ' text-anchor="middle"')) + text(CX, 509, 'To scale: grid squares are 1 m', 'fp-edge sm', ' text-anchor="middle"') + '</g>';
  return s + '</svg>';
}

function outsideSVG() {
  /* Layout from the newest satellite view (Griffin's top-down, Dec 2026): patio across the full width behind the house,
     the pool zone across the back of the lot behind a mesh fence, the driveway strip down the east side. Not to scale. */
  var s = '<svg class="fp-svg" viewBox="-16 0 386 560" role="group" aria-label="Outside plan">';
  s += '<defs><linearGradient id="fpMural" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="st-pink"/><stop offset=".35" class="st-turq"/><stop offset=".7" class="st-mango"/><stop offset="1" class="st-lilac"/></linearGradient></defs>';
  /* street + front pad */
  s += rect(-16, 0, 386, 26, 'fp-street') + text(180, 17, 'Street', 'fp-edge inv', ' text-anchor="middle"');
  s += rect(10, 26, 252, 52, 'fp-concrete') + text(136, 56, 'Front pad / parking', 'fp-minor', ' text-anchor="middle"');
  /* driveway down the east side (grey strip on the satellite) */
  s += '<g class="fp-item k-drive fp-tap" data-fp="odrive" tabindex="0" role="button" aria-label="Driveway">' + rect(262, 26, 88, 354, 'fp-drive') +
    text(306, 203, 'Driveway / garage?', 'fp-minor', ' transform="rotate(90 306 203)" text-anchor="middle"') + '</g>';
  /* west passage + gates */
  s += rect(10, 78, 12, 154, 'fp-concrete') + rect(10, 160, 12, 40, 'fp-canopy');
  s += line(10, 80, 22, 80, 'fp-gate') + line(262, 80, 350, 80, 'fp-gate');
  /* house block (tappable → exterior) */
  s += '<g class="fp-item k-house fp-tap" data-fp="ohouse" tabindex="0" role="button" aria-label="The house">' +
    rect(22, 78, 114, 154, 'fp-room ochre') + rect(136, 78, 114, 154, 'fp-room stone') +
    text(136, 146, 'The house', 'fp-name', ' text-anchor="middle"') + text(136, 162, '2 floors · 7 bedrooms', 'fp-sleeps', ' text-anchor="middle"') + '</g>';
  s += '<g class="fp-entry"><circle cx="16" cy="180" r="10"/><text x="16" y="184" text-anchor="middle">A</text></g>';
  s += '<g class="fp-entry"><circle cx="262" cy="129" r="10"/><text x="262" y="133" text-anchor="middle">B</text></g>';
  /* the way in: no door on the street face (Street View Dec 2024, listing photo); walk through a side gate */
  s += '<path class="fp-arrow" d="M16 30 V160 M10 152 L16 160 L22 152"/><path class="fp-arrow" d="M300 30 V118 L272 128 M279 121 L272 128 L281 131"/>';
  s += text(26, 72, 'Front gate → front door', 'fp-minor', '') + text(296, 72, 'Gate → door B', 'fp-minor', ' text-anchor="end"');
  /* patio: full width behind the house */
  s += rect(22, 232, 228, 148, 'fp-concrete');
  s += text(90, 336, 'Patio', 'fp-name sm', ' text-anchor="middle"') + text(90, 350, 'concrete', 'fp-sleeps', ' text-anchor="middle"');
  /* back door */
  s += line(145, 232, 170, 232, 'fp-gap ext') + '<path class="fp-arrow" d="M157 236 L157 250 M151 244 L157 251 L163 244"/>';
  s += text(150, 249, 'back door?', 'fp-minor', ' text-anchor="end"');
  /* hedges: along the house's back wall (east part) and between the patio and the driveway */
  s += rect(176, 234, 74, 12, 'fp-hedge', ' rx="6"') + rect(250, 232, 12, 148, 'fp-hedge', ' rx="6"');
  /* BBQ (listed; spot unknown) */
  s += '<g class="fp-item k-bbq fp-tap" data-fp="obbq" tabindex="0" role="button" aria-label="BBQ grill (spot unknown)">' + rect(28, 258, 64, 42, 'fp-room dashed', ' rx="8"') +
    text(60, 276, 'BBQ', 'fp-name sm', ' text-anchor="middle"') + text(60, 290, 'spot unknown', 'fp-sleeps', ' text-anchor="middle"') + '</g>';
  /* turf + pergola: the framed square on the satellite, east half of the patio */
  s += '<g class="fp-item k-yard fp-tap" data-fp="oyard" tabindex="0" role="button" aria-label="Gazebo and turf">' +
    rect(160, 258, 82, 112, 'fp-turf', ' rx="3"') +
    rect(172, 274, 58, 80, 'fp-pergola') + [0, 1, 2, 3, 4, 5].map(function (i) { return line(172, 280 + i * 14, 230, 280 + i * 14, 'fp-slat') }).join('') +
    [[172, 274], [230, 274], [172, 354], [230, 354]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" class="fp-post"/>' }).join('') +
    text(201, 296, 'Gazebo', 'fp-name sm', ' text-anchor="middle"') +
    [[188, 318], [214, 318], [201, 340]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6.5" class="fp-wicker"/>' }).join('') + rect(196, 322, 10, 10, 'fp-wicker') + '</g>';
  s += '<circle cx="201" cy="264" r="7" class="fp-pot"/>';
  s += '<circle cx="36" cy="366" r="8" class="fp-pot"/>';
  /* pool zone across the back: turf, pool (long axis front-to-back), fountain on the back wall, loungers east of the pool */
  s += '<g class="fp-item k-pool fp-tap" data-fp="opool" tabindex="0" role="button" aria-label="Private pool">' +
    rect(22, 380, 218, 160, 'fp-turf') +
    rect(58, 392, 118, 128, 'fp-coping', ' rx="4"') + rect(64, 398, 106, 116, 'fp-water', ' rx="3"') +
    '<path class="fp-ripple" d="M76 420 q8 -5 16 0 t16 0 t16 0 t16 0 M76 490 q8 -5 16 0 t16 0 t16 0 t16 0"/>' +
    text(117, 452, 'Pool', 'fp-name inv', ' text-anchor="middle"') + text(117, 466, 'no diving', 'fp-sleeps inv', ' text-anchor="middle"') +
    rect(94, 524, 46, 14, 'fp-fountain', ' rx="3"') + '<circle cx="104" cy="531" r="4" class="fp-plant"/><circle cx="117" cy="531" r="4" class="fp-plant"/><circle cx="130" cy="531" r="4" class="fp-plant"/>' +
    [400, 424, 448].map(function (ly) { return rect(184, ly, 50, 18, 'fp-lounger', ' rx="4"') + rect(219, ly + 3, 12, 12, 'fp-pil', ' rx="2"') }).join('') +
    '<circle cx="212" cy="490" r="14" class="fp-umbrella"/><circle cx="212" cy="490" r="2.5" class="fp-post"/>' +
    '</g>';
  /* the back building east of the pool (louvred window + pool rules face the loungers) */
  s += '<g class="fp-item k-annex fp-tap" data-fp="oannex" tabindex="0" role="button" aria-label="Garage (back building)">' + rect(240, 380, 110, 112, 'fp-room annex') +
    text(295, 432, 'Garage?', 'fp-name sm', ' text-anchor="middle"') + text(295, 446, 'roll-up door', 'fp-sleeps', ' text-anchor="middle"') + line(262, 381, 342, 381, 'fp-gate') + '</g>';
  /* mural along the yard's west wall (pool_1: looking west, the peacock's head is at the patio end) */
  s += '<g class="fp-item k-mural fp-tap" data-fp="omural" tabindex="0" role="button" aria-label="Peacock mural wall">' + rect(10, 384, 12, 156, 'fp-mural') +
    [400, 428, 456, 484, 512].map(function (my, i) { return '<circle cx="16" cy="' + my + '" r="3.6" class="fp-eye e' + (i % 3) + '"/>' }).join('') + '</g>';
  /* boundary walls */
  s += line(10, 540, 350, 540, 'fp-bwall') + line(350, 492, 350, 540, 'fp-bwall');
  /* black mesh pool fence across the yard, gate at the east end */
  s += line(22, 380, 200, 380, 'fp-fence') + line(228, 380, 240, 380, 'fp-fence') + '<path class="fp-gatearc" d="M228 380 A28 28 0 0 1 200 352"/>';
  /* string lights over the patio */
  s += '<path class="fp-lights" d="M24 300 Q130 352 248 292"/>';
  [[50, 315], [80, 325], [110, 330], [140, 330], [170, 324], [200, 313], [228, 300]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.2" class="fp-bulb"/>' });
  /* labels outside the tappables */
  s += text(-6, 462, 'Peacock mural', 'fp-minor', ' transform="rotate(-90 -6 462)" text-anchor="middle"');
  s += text(209, 520, 'Loungers', 'fp-minor', ' text-anchor="middle"');
  s += text(160, 536, 'fountain', 'fp-minor', '');
  s += text(214, 376, 'gate', 'fp-minor', ' text-anchor="middle"');
  s += text(180, 556, 'From the newest satellite view · not to scale', 'fp-edge sm', ' text-anchor="middle"');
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
  if (it && it.id === 'f2clo') return { title: 'Closet / storage', lines: ['The east side of the upstairs between the living room and the bunk room has no photo. A closet or storage is a guess; it may be part of a bedroom.'], guess: 1 };
  if (it && it.kind === 'util') return { title: 'Washer + dryer', lines: ['The listing has a free washer and dryer "in unit". Where exactly is a guess.'], guess: 1 };
  if (it && it.space) {
    var sp = SPACE[it.space] || {};
    var extra = { f1liv: 'Open plan into the kitchen. Breakfast bar with 3 stools.', f1kit: 'Kitchen #1. Opens onto the living room over the bar.', f2liv: 'Sliding glass doors onto the front balcony.', f2bal: 'The open loggia on the stone half of the front.', f2kit: 'Kitchen #2. A full galley: fridge, range, microwave, coffee maker.', f1st: 'Entrance B: through the right-hand gate, down the driveway, door on the east wall. One straight enclosed flight up to the upstairs; it does not connect to the downstairs rooms. Exact spot is a guess.', f2st: 'Top landing: wall ahead, door on the left into the upstairs hall (stairs_1). Down to door B on the driveway.' }[it.id];
    return { title: sp.name || it.name, photo: sp.photos && sp.photos[0], lines: [extra || ''], open: { space: it.space } };
  }
  var O = {
    ohouse: { title: 'The house', photo: SPACE.exterior && SPACE.exterior.photos[0], lines: ['Ochre + stone front. No door on the street side (Street View, Dec 2024, and the listing photo agree): two white gates. Left gate → the front door (A, downstairs) halfway down the west side. Right gate → the driveway and door B (upstairs, its own stairs).', 'Garage with 6 spaces is listed but not photographed.'], open: { space: 'exterior' } },
    opool: { title: 'Private pool', photo: SPACE.pool && SPACE.pool.photos[1], lines: ['At the back of the lot, long side running away from the house, set in turf behind a mesh fence (gate at the east end). Fountain planter on the back wall, peacock mural along the west wall.', '3 loungers + a red umbrella on the strip east of the pool, against the back building (louvred window, house rules).', 'No diving. Quiet after 6:30 PM weekdays / 9:30 PM weekends.'], open: { space: 'pool' } },
    omural: { title: 'Peacock mural', photo: SPACE.pool && SPACE.pool.photos[0], lines: ['Big peacock along the west wall of the pool zone, head at the patio end. It reflects in the water.'], open: { space: 'pool' } },
    oyard: { title: 'Gazebo + turf', photo: SPACE.backyard && SPACE.backyard.photos[0], lines: ['Pergola on a turf pad in the east half of the patio, just behind the house. Under it: 3 wicker tub chairs round a small wicker table, a fabric shade on the north side.', 'Hedges around it, two big planters.'], open: { space: 'backyard' } },
    odrive: { title: 'Driveway', lines: ['Grey strip down the east side, from the street gate (B) to the back of the patio. The listing says garage; from above it can\'t be told whether it\'s covered.'], guess: 1 },
    oannex: { title: 'Garage (back building)', photo: SPACE.pool && SPACE.pool.photos[2], lines: ['Single-storey, light blue, east of the pool, at the end of the driveway. Older Google Earth imagery shows a white roll-up garage door on its front, and the listing says garage.', 'The loungers sit against its west side, under the louvred window and the pool rules.'], guess: 1, open: { space: 'pool' } },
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
  wrap.innerHTML = '<div class="sec-head"><div class="eyebrow">To scale · outer walls measured, rooms from the photos</div><h2>The floor plan</h2>' +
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
    '<p class="fp-note">Floors are to scale (1 m grid). The outer walls are measured from Google\'s 3D map; the rooms are sized and placed from the listing photos. Room order along the halls, the bathroom sharing, the washer/dryer, the back door and the BBQ spot are guesses. The listing only says 2 full baths, one per floor.</p></div>';
  return wrap;
}

function paintInfo(wrap) {
  var box = wrap.querySelector('.fp-info'), d = state.sel && info(state.sel);
  if (!d) {
    box.innerHTML = '<div class="fp-empty"><span class="fp-hand" aria-hidden="true">👆</span><div><b>Tap a room.</b><span>' +
      (state.floor === 'out' ? 'Pool, mural, gazebo, the house.' : 'Bedrooms show beds, who\'s in them and which bath they (probably) use.') + '</span></div></div>';
    return;
  }
  box.innerHTML = cardHTML(d);
}
/* the room card markup, shared with 71h-house3d (SJFloorplan.card) */
function cardHTML(d) {
  var openAttr = d.open ? (d.open.room ? ' data-room="' + esc(d.open.room) + '"' : ' data-space="' + esc(d.open.space) + '"') : '';
  return '<div class="fp-pick">' +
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
window.SJFloorplan = { SV: SV, FURN: FURN, FLOORS: FLOORS, info: info, card: function (id) { var d = info(id); return d ? cardHTML(d) : '' }, refresh: function () { var w = document.getElementById('sjFloorplan'); if (w) w.remove(); insert() } };
