/* 97k-area-morro (areas-build): El Morro + Calle del Cristo, the trip's Sun Mar 7 morning (data/trip.json day 1:
   "Castillo San Felipe del Morro" at 9, then "The walk: Calle del Cristo, Fortaleza, La Perla" at 11).
   What's real: the fort sits on the north-west tip of the islet with the big lawn running east from it to the city;
   stepped sandstone walls down to the water, a lighthouse on the top level, round sentry boxes (garitas) with domed
   caps on the bastion corners, kites over the lawn (the vendors sell them; here they're chiringas), and Calle del
   Cristo running downhill on blue adoquines between pastel two- and three-storey façades with iron balconies, ending at
   the small Capilla del Cristo. What's simplified: one ramp from the lawn up to the top level instead of the real gate
   and inner ramps, the levels in between, the cemetery below the walls, and the street is shortened. No business names.
   Things to do: buy a chiringa at the cart and fly it on the lawn, look out from the three garitas, read the fee sign,
   walk Calle del Cristo down to the chapel. Quests: k_morro_kite, k_morro_garitas, k_morro_cristo.
   Get there: the Island chooser (SJArea.go('morro')). Back: "Uber home" at the drop-off or at the chapel. */
var SJ = window.SJ, I = window.SJIn, A = window.SJArea; if (!SJ || !window.SJHouse3D || !I || !A) return;
var H = A.H, REDUCE = H.REDUCE, PH = H.PH, OU = 0, OV = 3200;

/* ---------- layout (local metres: x east, y north, z up; the lawn is ~0.5–2 m, the fort top 10 m, the sea -8 m) ---------- */
var F = [[-62, -36], [-122, -46], [-172, 2], [-122, 50], [-62, 40]];            /* the upper fort's footprint, a bastion pointing west at the sea */
var F2 = [[-128, -42], [-160, -38], [-192, 2], [-160, 44], [-128, 50]];         /* the lower battery, a step down toward the water */
var TOP = H.offset(F, 2.5), PAR = H.offset(F, 2.95), TI = H.offset(F, 3.75), TIS = H.offset(F, 4.0), GAR = H.offset(F, 2.0);
var RAMP = { x0: -67, x1: -22, y0: -2.9, y1: 2.9, top: 10 };
var STREET = { x0: 141.3, x1: 150.7, y0: -166, y1: -57 }, ROAD = { y0: -62, y1: -57.5 };
var CART = [98, -49], SIGN = [152, -56], WIND = [-0.93, -0.37];
var GI = [1, 2, 3];                                                               /* garitas on F's SW, tip and NW corners */
var GLINE = ['Bay mouth. Cataño\'s across the water.', 'Just ocean.', 'Ocean, and the cemetery down below.'];
var GNAME = ['South-west garita', 'The tip garita', 'North-west garita'];
function lawnH(x, y) { var k = Math.max(0, Math.min(1, (60 - x) / 110)); return 0.55 + 1.15 * k * k * (3 - 2 * k) + 0.3 * Math.sin(x * 0.045 + 0.7) * Math.cos(y * 0.05) }
var RZ0 = lawnH(RAMP.x1, 0);
function rampZ(x) { if (x <= -64.5) return RAMP.top; if (x >= RAMP.x1) return RZ0; return RAMP.top + (RZ0 - RAMP.top) * (x + 64.5) / (RAMP.x1 + 64.5) }
function inRamp(x, y) { return x > RAMP.x0 && x < RAMP.x1 && y > RAMP.y0 && y < RAMP.y1 }
function inTop(x, y) { return H.inPoly(TIS, x, y) }
function inLawn(x, y) { return x > -50 && x < 170 && y > -58 && y < 69 }
function inRoad(x, y) { return x > -45 && x < 200 && y >= ROAD.y0 && y <= ROAD.y1 }
function inStreet(x, y) { return x > STREET.x0 && x < STREET.x1 && y > STREET.y0 && y < STREET.y1 }

var ROUTE = H.Route([[146, -60], [100, -40], [40, -18], [-20, 0], [-66, 0], [-100, 0], [-164, 2], [-100, 0], [-66, 0], [-20, 0], [40, -18], [100, -40], [146, -60], [146, -118], [146, -160]]);
var STOPS = [
  { id: 'drop', i: 0, yaw: -75, pitch: 2, t: 'El Morro · drop-off', x: 'Uber XL drop at the top of the lawn. Sunday has four cruise ships in port, so be here at 9 when it opens. $10 covers both forts for 24 hours, card only.' },
  { id: 'lawn', i: 2, yaw: -110, pitch: 14, t: 'The lawn', x: 'The big lawn in front of the fort. People fly kites here all day; the cart by the path sells them (chiringas).' },
  { id: 'ramp', i: 3, yaw: -90, pitch: 8, t: 'Up to the fort', x: 'Over the dry moat and up. The real way in has a gate and inner ramps; this is the short version.' },
  { id: 'top', i: 5, yaw: -63, pitch: 16, t: 'Top of El Morro', x: 'The lighthouse is on the top level. Stepped walls go down to the water from here.' },
  { id: 'garita', i: 6, yaw: -90, pitch: -4, t: 'The garita', x: 'Sentry box on the tip of the bastion. There are three, one on each corner.' },
  { id: 'cristo', i: 13, yaw: 180, pitch: -2, t: 'Calle del Cristo', x: 'The 11:00 walk, downhill on the blue adoquines. The story: cast from furnace slag, shipped over as ballast.' },
  { id: 'capilla', i: 14, yaw: 180, pitch: 4, t: 'Capilla del Cristo', x: 'The small chapel at the bottom of the street. From here: Fortaleza, the La Perla overlook, lunch.' }
];

/* ---------- the scene ---------- */
function build(rec) {
  var T = rec.T, G = new T.Group(); G.name = 'area-morro'; G.position.set(OU, 0, -OV); rec.root.add(G);
  var mats = [], solids = [], R = H.rnd(41), K = H.Kit(T);
  function lam(c, o) { var m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); mats.push(m); return m }
  function solid(x0, x1, y0, y1) { solids.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]) }

  /* sea + sparkle */
  var sea = new T.Mesh(new T.PlaneGeometry(3400, 3400), lam('#2A7CA6')); sea.rotation.x = -Math.PI / 2; sea.position.y = -8; G.add(sea);
  var spk = H.sparkleTex(T, [160, 160], 0.4), spM = lam('#ffffff', { map: spk, transparent: true, opacity: 0.55, depthWrite: false }), spP = new T.Mesh(new T.PlaneGeometry(3400, 3400), spM); spP.rotation.x = -Math.PI / 2; spP.position.y = -7.96; G.add(spP);
  var foamS = new T.Shape(H.offset(F2, -3).map(function (p) { return new T.Vector2(p[0], p[1]) })), foam = new T.Mesh(new T.ShapeGeometry(foamS), lam('#F4FBFF', { transparent: true, opacity: 0.45, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.y = -7.92; G.add(foam);

  /* the lawn, the moat, the cliff down to the water: one coloured grid */
  var tc = new T.Color(), g1 = new T.Color('#6FA64B'), g2 = new T.Color('#86B85A'), dirt = new T.Color('#B9A47C'), moat = new T.Color('#5E8F42');
  function hL(x, y) {
    var z = lawnH(x, y);
    if (x < -50) { var k = Math.min(1, (-50 - x) / 4); z = z + (-5 - z) * k }
    if (y > 70) { var c = Math.min(1, (y - 70) / 22); z = z + (-9 - z) * c * c * (3 - 2 * c) }
    if (y < -58) z = 0.5;
    return z;
  }
  var lawnG = H.grid(T, -62, 176, -62, 104, PH ? 48 : 66, PH ? 34 : 46, hL, function (x, y, z, c) {
    var n = 0.5 + 0.5 * Math.sin(x * 0.11 + y * 0.07) * Math.cos(x * 0.05 - y * 0.13);
    if (y > 71) c.copy(dirt).lerp(tc.set('#8C7A5C'), Math.min(1, (y - 71) / 20)); else if (x < -50) c.copy(moat); else c.copy(g1).lerp(g2, n);
  });
  var lawn = new T.Mesh(lawnG, lam('#ffffff', { vertexColors: true })); G.add(lawn);
  /* the path across the lawn, the road along the top of the city, low wall above the cliff */
  var PATH = [[146, -58], [100, -40], [40, -18], [-22, 0]];
  for (var pi = 1; pi < PATH.length; pi++) {
    var a = PATH[pi - 1], b = PATH[pi], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 4), nx = -(b[1] - a[1]) / L * 1.6, ny = (b[0] - a[0]) / L * 1.6;
    for (var s = 0; s < n; s++) { var f0 = s / n, f1 = (s + 1) / n, x0 = a[0] + (b[0] - a[0]) * f0, y0 = a[1] + (b[1] - a[1]) * f0, x1 = a[0] + (b[0] - a[0]) * f1, y1 = a[1] + (b[1] - a[1]) * f1;
      K.quad([x0 - nx, y0 - ny, lawnH(x0 - nx, y0 - ny) + 0.06], [x1 - nx, y1 - ny, lawnH(x1 - nx, y1 - ny) + 0.06], [x1 + nx, y1 + ny, lawnH(x1 + nx, y1 + ny) + 0.06], [x0 + nx, y0 + ny, lawnH(x0 + nx, y0 + ny) + 0.06], '#D8C49A', null) }
  }
  K.box(-50, 200, ROAD.y0, ROAD.y1, 0.3, 0.52, '#5B5F66');
  for (var wx = -50; wx < 170; wx += 10) K.box(wx, wx + 10, 69.4, 70.2, lawnH(wx + 5, 70) - 0.3, lawnH(wx + 5, 70) + 0.75, '#D9C9A6');

  /* the fort: lower battery, upper walls with a cordon, parapets, the ramp, the lighthouse, cannons, three garitas */
  K.prism(F2, -8.5, 2, '#B99B6E', 1.6, '#B8A27C');
  K.prism(F, -8.5, 10, '#C8AB7E', 2.5, '#BFA67F');
  K.prism(H.offset(F, 2.25), 9.2, 9.6, '#DCC49A', 0, '#DCC49A');
  for (var e = 0; e < PAR.length; e++) {
    var p0 = PAR[e], p1 = PAR[(e + 1) % PAR.length];
    if (e === PAR.length - 1) { K.wall(p0[0], p0[1], p0[0], 3.3, 0.9, 9.9, 11.1, '#D2B88C'); K.wall(p1[0], -3.3, p1[0], p1[1], 0.9, 9.9, 11.1, '#D2B88C') }
    else K.wall(p0[0], p0[1], p1[0], p1[1], 0.9, 9.9, 11.1, '#D2B88C');
  }
  /* parapet solids: thin boxes along each top edge (the terrace polygon already keeps you off the edge) */
  K.slab(-64.5, RAMP.x1, -2.9, 2.9, RAMP.top, RZ0, -5.5, '#CDB48A');
  K.slab(-64.5, RAMP.x1, 2.9, 3.5, RAMP.top + 1.05, RZ0 + 1.05, -5.5, '#D7BE92'); K.slab(-64.5, RAMP.x1, -3.5, -2.9, RAMP.top + 1.05, RZ0 + 1.05, -5.5, '#D7BE92');
  solid(-64.5, RAMP.x1, 2.9, 3.6); solid(-64.5, RAMP.x1, -3.6, -2.9);
  K.box(-65.6, -64.2, 3.3, 4.6, 9.9, 14.2, '#D9C094'); K.box(-65.6, -64.2, -4.6, -3.3, 9.9, 14.2, '#D9C094'); K.box(-65.8, -64.0, -4.8, 4.8, 13.4, 14.6, '#CDB285');
  /* lighthouse */
  var LH = [-112, 6]; K.box(LH[0] - 2.2, LH[0] + 2.2, LH[1] - 2.2, LH[1] + 2.2, 10, 21, '#E8D6B0'); K.box(LH[0] - 2.5, LH[0] + 2.5, LH[1] - 2.5, LH[1] + 2.5, 20.6, 21.2, '#CDB285');
  K.box(LH[0] - 1.6, LH[0] + 1.6, LH[1] - 1.6, LH[1] + 1.6, 21.2, 23.6, '#E8D6B0'); K.geo(new T.CylinderGeometry(1.2, 1.2, 1.8, 8), '#33424C', LH[0], LH[1], 24.5); K.geo(new T.ConeGeometry(1.45, 1.1, 8), '#4A4F55', LH[0], LH[1], 25.95);
  for (var wi = 0; wi < 4; wi++) { var ang = wi * Math.PI / 2; K.geo(new T.BoxGeometry(0.7, 1.4, 0.12), '#3B3330', LH[0] + Math.sin(ang) * 2.22, LH[1] + Math.cos(ang) * 2.22, 15.5, ang) }
  solid(LH[0] - 2.6, LH[0] + 2.6, LH[1] - 2.6, LH[1] + 2.6);
  /* cannons along the seaward parapets */
  [[-140, 30, -0.9], [-130, 37, -0.6], [-150, -22, -2.3], [-138, -32, -2.6], [-155, 14, -1.4]].forEach(function (c) {
    K.geo(new T.BoxGeometry(1.0, 0.5, 1.5), '#5A4632', c[0], c[1], 10.25, c[2]);
    var bg = new T.CylinderGeometry(0.17, 0.24, 2.3, 8); bg.rotateX(Math.PI / 2); K.geo(bg, '#2C2F33', c[0], c[1], 10.75, c[2]);
    solid(c[0] - 1.1, c[0] + 1.1, c[1] - 1.1, c[1] + 1.1);
  });
  /* garitas */
  var GSPOT = [];
  GI.forEach(function (gi, k) {
    var gp = GAR[gi], ti = TI[gi], dx = gp[0] - ti[0], dy = gp[1] - ti[1], dl = Math.hypot(dx, dy), ox = dx / dl, oy = dy / dl, gx = gp[0] + ox * 0.5, gy = gp[1] + oy * 0.5, yaw = Math.atan2(ox, oy);
    K.geo(new T.CylinderGeometry(1.15, 0.35, 1.3, 10), '#C9AD80', gx, gy, 9.4);
    K.geo(new T.CylinderGeometry(1.05, 1.05, 2.4, 10), '#D6B88C', gx, gy, 11.2);
    K.geo(new T.CylinderGeometry(1.2, 1.2, 0.18, 10), '#E2CCA2', gx, gy, 12.46);
    K.geo(new T.SphereGeometry(1.08, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#E2CCA2', gx, gy, 12.55);
    K.geo(new T.SphereGeometry(0.18, 6, 4), '#D6B88C', gx, gy, 13.72);
    [-0.7, 0, 0.7].forEach(function (da) { var aa = Math.atan2(ox, oy) + da; K.geo(new T.BoxGeometry(0.14, 0.7, 0.12), '#2E2A26', gx + Math.sin(aa) * 1.03, gy + Math.cos(aa) * 1.03, 11.5, -aa) });
    K.geo(new T.BoxGeometry(0.7, 1.7, 0.1), '#3A332C', gx - ox * 1.02, gy - oy * 1.02, 10.95, -Math.atan2(-ox, -oy));
    GSPOT.push({ x: ti[0] + ox * 0.4, y: ti[1] + oy * 0.4, ox: ox, oy: oy, gx: gx, gy: gy, k: k });
  });

  /* the city: the row along the top of the lawn, Calle del Cristo's façades, blocks behind, the chapel */
  var PAL = ['#F2C6B4', '#9FD0C8', '#F4DE8E', '#B9A6D6', '#E58F6C', '#8CC0DE', '#F0B36A', '#A9CFC1', '#E7735E', '#F4F0E8', '#C9E3A6', '#F7B7C5'];
  var doors = [[], [], []], wins = [[], []], R2 = H.rnd(77);
  function facade(x0, x1, y0, y1, h, col, face) {   /* face: 'e' | 'w' | 'n' */
    K.box(x0, x1, y0, y1, 0.3, h, col); K.box(x0, x1, y0, y1, h, h + 0.5, '#F4EFE6');
    var fx, w0, w1, ry; if (face === 'e') { fx = x1; w0 = y0; w1 = y1; ry = Math.PI / 2 } else if (face === 'w') { fx = x0; w0 = y0; w1 = y1; ry = -Math.PI / 2 } else { fx = y1; w0 = x0; w1 = x1; ry = Math.PI }
    var sgn = face === 'w' ? -1 : 1;
    if (face === 'n') K.box(x0 - 0.15, x1 + 0.15, y1, y1 + 0.3, h - 0.6, h, '#F4EFE6'); else K.box(fx - (face === 'w' ? 0.3 : 0), fx + (face === 'e' ? 0.3 : 0), y0 - 0.1, y1 + 0.1, h - 0.6, h, '#F4EFE6');
    var wl = w1 - w0, nb = Math.max(1, Math.floor(wl / 3.3)), st = wl / nb;
    for (var i = 0; i < nb; i++) {
      var c = w0 + st * (i + 0.5), dk = Math.floor(R2() * 3), fl;
      doors[dk].push([face, fx, c, 1.75, ry]);
      for (fl = 1; fl * 3.6 + 2.6 < h; fl++) {
        wins[(i + fl) % 2].push([face, fx, c, fl * 3.6 + 1.5, ry]);
        if (fl === 1 && R2() < 0.75) {   /* an iron balcony */
          if (face === 'n') { K.box(c - 0.95, c + 0.95, fx, fx + 0.8, 3.55, 3.7, '#E9E2D2'); K.box(c - 0.95, c + 0.95, fx + 0.74, fx + 0.8, 3.7, 4.65, '#23282C') }
          else { var bx = fx + sgn * 0.8; K.box(Math.min(fx, bx), Math.max(fx, bx), c - 0.95, c + 0.95, 3.55, 3.7, '#E9E2D2'); K.box(bx - 0.03, bx + 0.03, c - 0.95, c + 0.95, 3.7, 4.65, '#23282C'); K.box(bx - 0.04, bx + 0.04, c - 0.95, c + 0.95, 4.6, 4.7, '#23282C') }
        }
      }
    }
  }
  /* Calle del Cristo: west row faces east, east row faces west */
  [[129, 141, 'e'], [151, 163, 'w']].forEach(function (row, ri) {
    var y = -64;
    while (y > -166) { var l = 7.5 + R2() * 5.5, y1 = Math.max(-166, y - l); facade(row[0], row[1], y1, y, 7.6 + Math.floor(R2() * 2) * 3.6, PAL[Math.floor(R2() * PAL.length)], row[2]); solid(row[0], row[1], y1, y); y = y1 - 0.02 }
  });
  /* the row facing the lawn across the road (gap at Calle del Cristo) */
  [[-44, 141], [151, 200]].forEach(function (seg) { var x = seg[0]; while (x < seg[1] - 4) { var l = 8 + R2() * 6, x1 = Math.min(seg[1], x + l); facade(x, x1, -76, ROAD.y0, 7.6 + Math.floor(R2() * 2) * 3.6, PAL[Math.floor(R2() * PAL.length)], 'n'); solid(x, x1, -76, ROAD.y0); x = x1 + 0.02 } });
  /* blocks behind, seen from the walls */
  for (var bx2 = -40; bx2 < 260; bx2 += 14) for (var by = -90; by > -230; by -= 16) {
    if (bx2 > 115 && bx2 < 168 && by > -175) continue;
    var hh = 6 + R2() * 8, x0b = bx2 + R2() * 2, y0b = by - R2() * 2; K.box(x0b, x0b + 11 + R2() * 2, y0b - 13, y0b, 0, hh, PAL[Math.floor(R2() * PAL.length)]); K.box(x0b + 0.3, x0b + 10.7, y0b - 12.7, y0b - 0.3, hh, hh + 0.4, '#F1EDE4');
    if (R2() < 0.35) K.geo(new T.CylinderGeometry(0.7, 0.7, 1.3, 8), '#2B2E33', x0b + 3, y0b - 4, hh + 1.05);
  }
  /* the street: blue adoquines, sidewalks */
  var adq = H.canvasTex(T, 256, 256, function (x) {
    x.fillStyle = '#2B4256'; x.fillRect(0, 0, 256, 256); var Rr = H.rnd(5), cols = ['#3F6E8F', '#4A7896', '#36607E', '#557F99', '#3A6886'];
    for (var r = 0; r < 16; r++) for (var c = -1; c < 9; c++) { var px = c * 32 + (r % 2) * 16 + 2, py = r * 16 + 2; x.fillStyle = cols[Math.floor(Rr() * cols.length)]; x.beginPath(); if (x.roundRect) x.roundRect(px, py, 28, 12, 4); else x.rect(px, py, 28, 12); x.fill(); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(px + 3, py + 2, 18, 2) }
  }, [3, 46]);
  var road = new T.Mesh(new T.PlaneGeometry(STREET.x1 - STREET.x0 - 2.4, 110), lam('#ffffff', { map: adq })); road.rotation.x = -Math.PI / 2; road.position.set((STREET.x0 + STREET.x1) / 2, 0.53, (62 + 172) / 2 - 2); G.add(road);
  K.box(141, 142.3, -170, ROAD.y0, 0.3, 0.7, '#C9C2B4'); K.box(149.7, 151, -170, ROAD.y0, 0.3, 0.7, '#C9C2B4');
  /* the chapel at the bottom */
  K.box(137, 155, -182, -170, 0.3, 7.5, '#F3ECDD'); K.box(136.6, 155.4, -170.4, -170, 6.8, 7.8, '#E8C25A'); K.box(143.5, 148.5, -171, -170, 7.8, 11, '#F3ECDD'); K.box(143.3, 148.7, -170.9, -170, 10.8, 11.3, '#E8C25A');
  K.box(145.4, 146.6, -170.0, -169.85, 8.7, 10.0, '#3A3532'); K.box(144.2, 147.8, -170.0, -169.9, 0.3, 3.4, '#5B3A24'); K.box(139, 153, -170.0, -169.9, 5.2, 5.5, '#E8C25A');
  solid(137, 155, -182, -169.5);
  /* the sign at the drop-off */
  K.box(SIGN[0] - 0.05, SIGN[0] + 0.05, SIGN[1] - 1.6, SIGN[1] - 1.5, 0.5, 2.2, '#3A3D42'); K.box(SIGN[0] - 0.05, SIGN[0] + 0.05, SIGN[1] + 1.5, SIGN[1] + 1.6, 0.5, 2.2, '#3A3D42'); solid(SIGN[0] - 0.4, SIGN[0] + 0.4, SIGN[1] - 1.8, SIGN[1] + 1.8);
  var sgM = lam('#ffffff', { map: H.signTex(T, 'CASTILLO SAN FELIPE DEL MORRO', '#5A3A28', '#F4EFE6', 768, 72) }), sg = new T.Mesh(new T.PlaneGeometry(3.4, 0.62), sgM); sg.position.set(SIGN[0] - 0.08, 1.9, -SIGN[1]); sg.rotation.y = -Math.PI / 2; G.add(sg);
  var sgB = new T.Mesh(new T.PlaneGeometry(3.4, 0.62), sgM); sgB.position.set(SIGN[0] + 0.08, 1.9, -SIGN[1]); sgB.rotation.y = Math.PI / 2; G.add(sgB);
  /* the kite cart */
  var cz = lawnH(CART[0], CART[1]);
  K.box(CART[0] - 1, CART[0] + 1, CART[1] - 0.55, CART[1] + 0.55, cz + 0.3, cz + 1.1, '#F3F1EA'); K.box(CART[0] - 0.04, CART[0] + 0.04, CART[1] - 0.04, CART[1] + 0.04, cz + 1.1, cz + 3.2, '#9CA3A8');
  ['#E8705A', '#F2B544', '#1B9AA0', '#8E7CCB', '#E3638C'].forEach(function (c, i) { var ky = CART[1] - 0.9 + i * 0.45, kz = cz + 2.2 + (i % 2) * 0.5; K.tri([CART[0], ky, kz + 0.45], [CART[0], ky + 0.3, kz], [CART[0], ky, kz - 0.4], c, [CART[0] + 1, ky, kz]); K.tri([CART[0], ky, kz + 0.45], [CART[0], ky - 0.3, kz], [CART[0], ky, kz - 0.4], c, [CART[0] + 1, ky, kz]) });
  K.geo(new T.ConeGeometry(1.5, 0.55, 8, 1, true), '#F2D9A0', CART[0], CART[1], cz + 3.35);
  var cs = new T.Mesh(new T.PlaneGeometry(1.6, 0.4), lam('#ffffff', { map: H.signTex(T, 'CHIRINGAS', '#2E6F9E', '#FFFFFF', 256, 64) })); cs.position.set(CART[0], cz + 0.72, -(CART[1] - 0.57)); G.add(cs);
  solid(CART[0] - 1.1, CART[0] + 1.1, CART[1] - 0.65, CART[1] + 0.65);
  /* palms along the road */
  for (var px2 = -30; px2 < 140; px2 += 22) { var pxx = px2 + R() * 4; H.palm(T, K, pxx, -56.5, 0.5, 7 + R() * 3, 31 + px2); solid(pxx - 0.3, pxx + 0.3, -56.8, -56.2) }
  /* Cataño across the bay, a haze strip */
  K.prism([[-1200, -900], [-200, -700], [-120, -560], [-600, -520], [-1200, -560]], -8, 2, '#7E9A72', 0, '#86A27A');
  for (var cb = 0; cb < 26; cb++) { var cx = -1050 + cb * 34 + R() * 10, cy = -600 - R() * 60; K.box(cx, cx + 14, cy - 10, cy, 2, 5 + R() * 10, ['#E9E2D2', '#D9D2C2', '#C9D6DE'][cb % 3]) }

  var mason = K.mesh(lam('#ffffff', { vertexColors: true })); G.add(mason);
  /* doors + windows: instanced decals per texture */
  var dT = [['#2F6F5E', '#F4EFE6'], ['#2E5A8C', '#F4EFE6'], ['#7A3B2C', '#F4EFE6']].map(function (c) { return H.canvasTex(T, 64, 128, function (x) { x.fillStyle = c[1]; x.fillRect(0, 0, 64, 128); x.fillStyle = c[0]; x.beginPath(); x.moveTo(8, 128); x.lineTo(8, 36); x.arc(32, 36, 24, Math.PI, 0); x.lineTo(56, 128); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 18); x.lineTo(32, 128); x.stroke(); for (var i = 0; i < 4; i++) { x.strokeRect(12, 44 + i * 20, 16, 15); x.strokeRect(36, 44 + i * 20, 16, 15) } }) });
  var wT = [['#2F6F5E'], ['#2E5A8C']].map(function (c) { return H.canvasTex(T, 64, 96, function (x) { x.fillStyle = '#F4EFE6'; x.fillRect(0, 0, 64, 96); x.fillStyle = c[0]; x.fillRect(8, 8, 48, 84); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; for (var i = 12; i < 92; i += 5) { x.beginPath(); x.moveTo(10, i); x.lineTo(30, i); x.moveTo(34, i); x.lineTo(54, i); x.stroke() } x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(31, 8, 2, 84) }) });
  var dm = new T.Object3D();
  function decals(list, tex, w, h) {
    if (!list.length) return; var m = lam('#ffffff', { map: tex }), im = new T.InstancedMesh(new T.PlaneGeometry(w, h), m, list.length);
    list.forEach(function (d, i) { var off = 0.04; if (d[0] === 'e') dm.position.set(d[1] + off, d[3], -d[2]); else if (d[0] === 'w') dm.position.set(d[1] - off, d[3], -d[2]); else dm.position.set(d[2], d[3], -(d[1] + off)); dm.rotation.set(0, d[4], 0); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix) });
    G.add(im);
  }
  doors.forEach(function (l, i) { decals(l, dT[i], 1.5, 2.6) }); wins.forEach(function (l, i) { decals(l, wT[i], 1.25, 2.1) });

  /* people: on the lawn in groups, on the walls, on the street (static) */
  var ppl = [], R3 = H.rnd(9), NP = PH ? 60 : 120, kiteA = [[60, 10], [20, 30], [90, 40], [-5, -22], [112, -8], [36, 52], [132, 26]];
  function free(x, y) { if (H.hitAny(solids, x, y, 0.5)) return false; if (Math.abs(x - CART[0]) < 3 && Math.abs(y - CART[1]) < 3) return false; for (var i = 0; i < ppl.length; i++) if (Math.abs(ppl[i][0] - x) < 0.45 && Math.abs(ppl[i][1] - y) < 0.45) return false; return true }
  function addP(x, y, yaw, z) { if (free(x, y)) { ppl.push([x, y, yaw, z]); solids.push([x - 0.22, x + 0.22, y - 0.22, y + 0.22]); return true } return false }
  kiteA.forEach(function (k) { addP(k[0], k[1], Math.atan2(WIND[0], WIND[1]), lawnH(k[0], k[1])) });
  var tries = 0;
  while (ppl.length < NP && tries++ < 2000) {
    var z = R3(), cx2, cy2, cz2, nn = 2 + Math.floor(R3() * 4);
    if (z < 0.5) { cx2 = -40 + R3() * 200; cy2 = -52 + R3() * 118; if (inRamp(cx2, cy2) || Math.abs(cx2 + 30) < 10 && Math.abs(cy2) < 6) continue; cz2 = lawnH(cx2, cy2) }
    else if (z < 0.8) { var tp = TI[Math.floor(R3() * TI.length)], tq = TI[Math.floor(R3() * TI.length)], f = R3(); cx2 = tp[0] + (tq[0] - tp[0]) * f; cy2 = tp[1] + (tq[1] - tp[1]) * f; cx2 += (-112 - cx2) * (0.1 + R3() * 0.4); cy2 += (6 - cy2) * (0.1 + R3() * 0.4); if (!inTop(cx2, cy2)) continue; cz2 = RAMP.top }
    else { cx2 = 142.5 + R3() * 7; cy2 = -70 - R3() * 90; cz2 = 0.55; nn = 1 + Math.floor(R3() * 3) }
    var a0 = R3() * 6.28, rad = 0.5 + nn * 0.1;
    for (var m = 0; m < nn; m++) { var an = a0 + m * 6.28 / nn, x = cx2 + Math.sin(an) * rad, y = cy2 + Math.cos(an) * rad; if (z < 0.8 && !(z < 0.5 ? inLawn(x, y) && !inRamp(x, y) : inTop(x, y))) continue; addP(x, y, an + Math.PI, z < 0.5 ? lawnH(x, y) : cz2) }
  }
  H.crowd(T, G, ppl, mats, 2);

  /* kites: 7 on strings + yours (#7, hidden until you fly it); one instanced diamond + line segments */
  var kg = new T.BufferGeometry(); kg.setAttribute('position', new T.Float32BufferAttribute([0, 0.75, 0, 0.5, 0.1, 0, 0, -0.65, 0, 0, 0.75, 0, 0, -0.65, 0, -0.5, 0.1, 0], 3)); kg.computeVertexNormals();
  var km = lam('#ffffff', { side: T.DoubleSide }), kites = new T.InstancedMesh(kg, km, 8), KC = ['#E8705A', '#F2B544', '#1B9AA0', '#E3638C', '#8E7CCB', '#F08A4B', '#3F6E8F', '#E8705A'];
  kites.instanceMatrix.setUsage(T.DynamicDrawUsage); var kc = new T.Color(); KC.forEach(function (c, i) { kc.set(c); kites.setColorAt(i, kc) }); kites.frustumCulled = false; G.add(kites);
  var sPos = new Float32Array(8 * 6), sg2 = new T.BufferGeometry(); sg2.setAttribute('position', new T.BufferAttribute(sPos, 3)); sg2.attributes.position.setUsage(T.DynamicDrawUsage);
  var strings = new T.LineSegments(sg2, new T.LineBasicMaterial({ color: '#F4F1EA', transparent: true, opacity: 0.55 })); mats.push(strings.material); strings.frustumCulled = false; G.add(strings);
  var KS = kiteA.map(function (k, i) { var L2 = 28 + (i * 7) % 15; return { ax: k[0], ay: k[1], az: lawnH(k[0], k[1]) + 1.3, x: k[0] + WIND[0] * L2, y: k[1] + WIND[1] * L2, z: lawnH(k[0], k[1]) + 22 + (i * 5) % 14, ph: i * 1.7 } });
  var mine = { on: false, t0: 0, ax: 0, ay: 0, az: 0 };
  var KY = Math.atan2(-WIND[0], WIND[1]);   /* kites face back into the wind, toward their flyers */
  function poseKites(t) {
    for (var i = 0; i < 8; i++) {
      var k = i < 7 ? KS[i] : null, x, y, z, ax, ay, az, sc = 1.5;
      var tb = REDUCE ? 0 : t;
      if (k) { x = k.x + Math.sin(tb * 0.7 + k.ph) * 1.4; y = k.y + Math.cos(tb * 0.5 + k.ph) * 0.8; z = k.z + Math.sin(tb * 1.1 + k.ph) * 0.9; ax = k.ax; ay = k.ay; az = k.az }
      else if (mine.on) { var u = REDUCE ? 1 : Math.max(0, Math.min(1, (t - mine.t0) / 4)), e = u * u * (3 - 2 * u), Lk = 4 + 28 * e; ax = mine.ax; ay = mine.ay; az = mine.az; x = ax + WIND[0] * Lk + Math.sin(t * 0.8) * 1.2 * e; y = ay + WIND[1] * Lk; z = az + 1.5 + 24 * e + Math.sin(t * 1.3) * 0.8 * e }
      else { sc = 0; x = y = z = ax = ay = az = 0 }
      dm.position.set(x, z, -y); dm.rotation.set(0.25, KY, Math.sin(tb * 1.6 + i) * 0.35); dm.scale.set(sc, sc, sc); dm.updateMatrix(); kites.setMatrixAt(i, dm.matrix);
      var o = i * 6; sPos[o] = ax; sPos[o + 1] = az; sPos[o + 2] = -ay; sPos[o + 3] = x; sPos[o + 4] = z - 0.6 * sc; sPos[o + 5] = -y;
    }
    kites.instanceMatrix.needsUpdate = true; sg2.attributes.position.needsUpdate = true;
  }
  poseKites(0);

  G.add(H.sky(T, '#3E95CF', '#D3ECF4')); mats.push(G.children[G.children.length - 1].material);
  var fog = new T.Fog('#D3ECF4', 240, 1550), bg = new T.Color('#D3ECF4');

  function okL(x, y, r) {
    if (!(inLawn(x, y) || inRoad(x, y) || inStreet(x, y) || inRamp(x, y) || inTop(x, y))) return false;
    if (inLawn(x, y) && x < -48 && !inRamp(x, y)) return false;
    return !H.hitAny(solids, x, y, r);
  }
  function groundL(x, y) {
    if (inRamp(x, y)) return rampZ(x) + 0.02;
    if (inTop(x, y)) return RAMP.top + 0.02;
    if (inStreet(x, y) && y < ROAD.y0) return (x < 142.3 || x > 149.7) ? 0.72 : 0.55;
    if (inRoad(x, y)) return 0.53;
    return lawnH(x, y) + 0.02;
  }
  function areaL(x, y) {
    if (inTop(x, y)) { for (var i = 0; i < GSPOT.length; i++) if (Math.hypot(x - GSPOT[i].x, y - GSPOT[i].y) < 4) return GNAME[i]; return 'Top of El Morro' }
    if (inRamp(x, y)) return 'The ramp';
    if (inStreet(x, y) && y < ROAD.y0) return y < -158 ? 'Capilla del Cristo' : 'Calle del Cristo';
    if (inRoad(x, y)) return 'Calle Norzagaray';
    if (Math.hypot(x - CART[0], y - CART[1]) < 4) return 'Kite cart';
    return 'The lawn';
  }
  var last = -1;
  var B = H.scene(rec, {
    id: 'morro', G: G, OU: OU, OV: OV, route: ROUTE, stops: STOPS, name: 'El Morro', mats: mats, fog: fog, bg: bg,
    ok: okL, ground: groundL, area: areaL,
    tick: function (t) { if (t - last < 0.033) return; last = t; if (!REDUCE) { spk.offset.set(t * 0.004, t * 0.0025); poseKites(t) } }
  });
  B.gspot = GSPOT; B.mine = mine; B.pose = poseKites;
  return B;
}

/* ---------- things to do ---------- */
var D = {
  id: 'morro', short: 'El Morro', build: build,
  how: ['Uber XL · about 15 min', 'West on Calle Loíza, over the bridge into Old San Juan, up Calle Norzagaray to the lawn.'],
  bye: ['Uber XL home · about 15 min', 'Back to Calle Loíza.'],
  hello: 'El Morro. Sunday, 9 AM.',
  light: { sun: [70, 48, 28], sunCol: '#FFF0D8', sunI: 2.2, amb: 0.42, hemi: ['#CFE8FF', '#7A8A5A', 0.35] },
  leave: function () { var B = D.B; if (B && B.mine.on) { B.mine.on = false; B.pose(0) } }
};
A.add(D);
function here(r, W) { return D.B && r.beach === D.B && W && W.beach && !W.over }
function loc(W) { return [W.u - OU, W.v - OV] }
function hasKite() { try { if (window.SJInv && SJInv.get && SJInv.get('chiringa')) return SJInv.count('chiringa') > 0 } catch (e) { } return !!D._kite }
var lookSeen = {};
SJHouse3D.act(function (r, W) {
  if (!here(r, W) || I.panel.id) return null;
  var l = loc(W), x = l[0], y = l[1], B = D.B, best = null;
  function offer(o) { if (!best || o.d < best.d) best = o }
  if ((inRoad(x, y) && x > 128 && x < 165) || (inStreet(x, y) && y < -158)) offer({ id: 'mo-home', label: 'Uber home', d: 1.8, run: function () { A.back() } });
  if (Math.hypot(x - SIGN[0], y - SIGN[1]) < 3) offer({ id: 'mo-sign', label: 'Read the sign', d: 1.2, run: function () { I.say('Castillo San Felipe del Morro. $10 gets you into both forts for 24 hours. Card or contactless, no cash. 9 to 5.', 4200) } });
  var dc = Math.hypot(x - CART[0], y - CART[1]); if (dc < 2.8) offer({ id: 'mo-buy', label: hasKite() ? 'Another chiringa' : 'Buy a chiringa', d: dc, run: buyKite });
  if (B.mine.on) offer({ id: 'mo-reel', label: 'Reel it in', d: 0.4, run: reel });
  else if (hasKite() && inLawn(x, y) && !inRamp(x, y) && dc > 4) offer({ id: 'mo-fly', label: 'Fly the chiringa', d: 3.5, run: fly });
  B.gspot.forEach(function (g, i) { var dg = Math.hypot(x - g.x, y - g.y); if (dg < 3 && W.y > 8) offer({ id: 'mo-gar' + i, label: 'Look out from the garita', d: dg, run: function () { lookOut(g) } }) });
  return best;
}, { beach: true });
function buyKite() {
  var kept = false; try { if (window.SJInv && SJInv.get && SJInv.get('chiringa')) kept = SJInv.add('chiringa') > 0 } catch (e) { }
  D._kite = 1; I.snd('click'); SJ.buzz && SJ.buzz(6);
  I.say(kept ? 'Got a chiringa. It\'s in your bag.' : 'Got a chiringa.', 2200);
}
function fly() {
  var r = SJHouse3D._R, W = r && r.walk, B = D.B; if (!W || !B) return;
  var l = loc(W); B.mine.on = true; B.mine.t0 = performance.now() / 1000; B.mine.ax = l[0]; B.mine.ay = l[1]; B.mine.az = W.y + 1.3; B.mine.u = W.u; B.mine.v = W.v;
  B.pose(performance.now() / 1000); SJHouse3D.req();
  I.say('Letting the string out.', 2000); I.snd('plop');
  SJHouse3D.lookAt(W.u + WIND[0] * 30, W.y + 22, W.v + WIND[1] * 30, REDUCE ? 0 : 1400);
  setTimeout(function () { if (B.mine.on) { try { window.SJQuest && SJQuest.done('k_morro_kite') } catch (e) { } I.say('Okay it\'s actually up.', 2200) } }, 4200);
  A.emit('morro', 'kite');
}
function reel() { var B = D.B; if (!B) return; B.mine.on = false; B.pose(0); I.say('Reeled in.', 1600) }
SJHouse3D.hook(function (r) {   /* walking off lets the string go */
  var B = D.B; if (!B || !B.mine.on) return false; var W = r.walk;
  if (!W || r.beach !== B || Math.hypot(W.u - B.mine.u, W.v - B.mine.v) > 2.5) { B.mine.on = false; B.pose(0); if (W && r.beach === B) I.say('Shit. Let go of it.', 2000) }
  return false;
});
function lookOut(g) {
  var r = SJHouse3D._R, W = r && r.walk; if (!W) return;
  SJHouse3D.lookAt(g.gx + g.ox * 200 + OU, 6, g.gy + g.oy * 200 + OV, REDUCE ? 0 : 700);
  I.say(GLINE[g.k], 3600);
  if (!lookSeen[g.k]) { lookSeen[g.k] = 1; var st = {}; try { st = SJ.LS.get('sjMorroGar', {}) || {} } catch (e) { } if (!st[g.k]) { st[g.k] = 1; SJ.LS.set('sjMorroGar', st); A.quest('k_morro_garitas') } }
}
/* Calle del Cristo walked to the bottom */
SJHouse3D.hook(function (r) {
  var W = r.walk; if (!D.B || r.beach !== D.B || !W || !W.beach || D._cristo) return false;
  var l = loc(W); if (inStreet(l[0], l[1]) && l[1] < -156) { D._cristo = 1; try { window.SJQuest && SJQuest.done('k_morro_cristo') } catch (e) { } }
  return false;
});

/* ---------- quests + the chiringa ---------- */
(window.SJSysQ = window.SJSysQ || []).push(function () {
  var V = window.SJInv, Q = window.SJQuest; if (!Q) return;
  if (V && V.def) V.def('chiringa', { name: 'Chiringa', a: 'a chiringa', icon: 'dot', color: '#E8705A', max: 2, kind: 'thing', desc: 'A diamond kite from the cart on the El Morro lawn. Sticks, plastic, a lot of string.', verb: 'Look at it', use: function () { return 'Fly it on the El Morro lawn.' } });
  function on() { return A.day() === 1 || A.seen('morro') }
  Q.define('k_morro_kite', { t: 'Fly a chiringa on the El Morro lawn', reward: 'shades', hint: 'Island → El Morro. The cart by the path sells them.', when: on });
  Q.define('k_morro_garitas', { t: 'Look out from all 3 garitas', n: 3, reward: 'water', hint: 'Top of El Morro: the sentry boxes on the corners.', when: function () { return A.seen('morro') } });
  Q.define('k_morro_cristo', { t: 'Walk Calle del Cristo to the chapel', reward: 'adoquin', hint: 'From the El Morro drop-off, straight down the blue street.', when: function () { return A.seen('morro') } });
});
