/* 97g-in-sit: sit in any chair, stool, couch, the futon, the ottoman, the gazebo tub chairs and the pool loungers (walk mode).
   Walk up and look at it → the pill says "Sit …" → tap / E → you glide down to seated eye height (seat top + 0.74 m;
   loungers reclined) facing the way the seat faces. Look around freely; W / ↑ / the thumb pad forward (or the pill,
   "Stand up") puts you back where you were standing. Seats come from FURN (70-floorplan) + the yard constants, so they sit
   exactly on the 3D furniture. Couches seat you where you're standing along them. Crosshair mode: the seat under the dot.
   No per-frame work unless you're mid sit/stand glide. API window.SJSit {seat, stand()}. */
var SJ = window.SJ, I = window.SJIn; if (!SJ || !I || !window.SJHouse3D || !SJHouse3D.act) return;
var DEG = Math.PI / 180, DIRY = { N: 0, S: 180, E: 90, W: -90 }, OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
var SEATS = null, cur = null, anim = null;
var LINE = {
  stool: 'Bar stool. Good posture, briefly.', chair: 'Sat down.', sofa: 'Couch. You might not get up.', futon: 'The futon. It\'s fine.',
  ottoman: 'On the ottoman. Bold.', tub: 'Tub chair, in the shade.', lounger: 'Lounger. Sunscreen is your problem.'
};
var LABEL = { stool: 'Sit at the bar', chair: 'Sit down', sofa: 'Sit on the couch', futon: 'Sit on the futon', ottoman: 'Sit on the ottoman', tub: 'Sit in the shade', lounger: 'Take a lounger' };

function build() {
  var F = (window.SJFloorplan && SJFloorplan.FURN) || {}, M = SJHouse3D.M, L = [];
  Object.keys(F).forEach(function (room) {
    var lvl = room.indexOf('f2') === 0 ? 'f2' : 'f1';
    F[room].forEach(function (p, k) {
      var s = null;
      if (p.t === 'chair') s = { kind: 'chair', u: p.u, v: p.v, top: 0.475, yaw: DIRY[p.f] };
      else if (p.t === 'stool') s = { kind: 'stool', u: p.u, v: p.v, top: 0.785, yaw: 0 };   /* the 3 bar stools face the bar (+v) */
      else if (p.t === 'sofa' || p.t === 'futon') {
        var along = p.f === 'E' || p.f === 'W' ? 'v' : 'u', len = along === 'u' ? p.w : p.d, dep = along === 'u' ? p.d : p.w, fd = DIRY[p.f] * DEG;
        var cu = p.u + Math.sin(fd) * 0.08, cv = p.v + Math.cos(fd) * 0.08;   /* a little forward of centre: the back slab takes the rear */
        s = { kind: p.t, u: cu, v: cv, top: 0.43, yaw: DIRY[p.f], along: along, half: Math.max(0, len / 2 - 0.38), dep: dep };
      }
      else if (p.t === 'ottoman') s = { kind: 'ottoman', u: p.u, v: p.v, top: 0.42, yaw: room === 'f2liv' ? 90 : 0 };
      if (s) { s.id = room + ':' + k; s.room = room; s.lvl = lvl; s.grp = lvl; L.push(s) }
    });
  });
  var Y = M.yard, G = Y.gazebo, q0 = G.u0 + 0.55, q1 = G.u1 - 0.5, w0 = G.v0 + 0.55, w1 = G.v1 - 0.55, qc = (q0 + q1) / 2, wc = (w0 + w1) / 2;
  [200, 320, 80].forEach(function (a, k) {   /* face the open patio (pong, grill, the house), not the shade panel behind the table */
    var u = qc + Math.sin(a * DEG) * 0.85, v = wc + Math.cos(a * DEG) * 0.85;
    L.push({ id: 'tub:' + k, kind: 'tub', lvl: 'f1', grp: 'yard', room: 'oyard', u: u, v: v, top: 0.545, yaw: Math.atan2(-0.5 - u, 11.2 - v) / DEG, pitch: -6 });
  });
  Y.loungers.forEach(function (v, k) { L.push({ id: 'lng:' + k, kind: 'lounger', lvl: 'f1', grp: 'yard', room: 'opool', u: Y.lu + 0.3, v: v, top: 0.38, yaw: -90, eye: 0.58, pitch: -9 }) });
  return L;
}
/* where on this seat you'd sit, given a point (you, or the crosshair hit) */
function spot(s, u, v) {
  if (!s.along) return [s.u, s.v];
  var t = s.along === 'u' ? u - s.u : v - s.v; t = Math.max(-s.half, Math.min(s.half, t));
  return s.along === 'u' ? [s.u + t, s.v] : [s.u, s.v + t];
}
function absTop(r, s) { return (s.grp === 'yard' ? 0 : r.groups[s.grp].position.y) + s.top }

function offer(r, W, ctx) {
  if (!I.inHouseWalk(W)) return null;
  if (W.seat) return cur ? { id: 'stand', label: 'Stand up', d: 0.95, run: stand } : null;
  if (I.panel.id) return null;   /* busy at a station */
  if (!SEATS) SEATS = build();
  var best = null, bd = 1e9, ref = null;
  if (ctx.aim) { var h = ctx.hit(); if (!h || h.distance > 3) return null; var lp = r.root.worldToLocal(h.point.clone()); if (lp.y - W.y > 1.0) return null; ref = [lp.x, -lp.z] }   /* the ceiling above a chair isn't the chair */
  for (var i = 0; i < SEATS.length; i++) {
    var s = SEATS[i]; if (s.lvl !== W.lvl) continue;
    if (s.kind === 'stool' && W.v > 0.2) continue;   /* the stools are on the living side of the bar; not across it */
    var p = spot(s, ref ? ref[0] : W.u, ref ? ref[1] : W.v), dme = Math.hypot(p[0] - W.u, p[1] - W.v);
    if (dme > (ref ? 2.6 : 1.45)) continue;
    var score;
    if (ref) { score = Math.hypot(p[0] - ref[0], p[1] - ref[1]); if (score > (s.kind === 'lounger' ? 1.2 : 0.6)) continue; score *= s.kind === 'lounger' ? 0.5 : 1 }   /* a lounger is 2 m long: the dot anywhere on it (or its towel) counts */
    else { var fa = SJHouse3D.facing(W, p[0], p[1]); if (fa > 70 && dme > 0.5) continue; score = dme + fa / 120 }
    if (score < bd) { bd = score; best = { s: s, p: p, d: ref ? 0.2 + score * 0.5 : dme + SJHouse3D.facing(W, p[0], p[1]) / 90 } }   /* crosshair: the dot is on the seat, so it wins */
  }
  if (!best) return null;
  return { id: 'sit:' + best.s.id, label: LABEL[best.s.kind] || 'Sit down', d: best.d, run: function () { sit(r, best.s, best.p) } };
}

function sit(r, s, p, cb) {
  var W = r.walk; if (!W || W.seat) return;
  delete (r.tw || {}).walk; W.target = null; W.keys = {}; W.joy = null;
  var from = { u: W.u, v: W.v, eye: W.y + 1.6, yaw: W.yaw, pitch: W.pitch };
  var back = (s.yaw + 180) * DEG, bk = s.kind === 'lounger' ? 0 : s.kind === 'stool' ? 0.02 : 0.06;
  var to = { u: p[0] + Math.sin(back) * bk, v: p[1] + Math.cos(back) * bk, eye: absTop(r, s) + (s.eye || 0.74), yaw: W.yaw + (((s.yaw - W.yaw) % 360 + 540) % 360 - 180), pitch: s.pitch != null ? s.pitch : -4 };
  cur = { s: s, stand: [W.u, W.v], from: from };
  W.seat = { eye: from.eye, stand: stand, off: off };
  anim = { t0: performance.now(), ms: I.REDUCE ? 0 : 420, from: from, to: to, up: false, cb: cb };
  I.snd('sit'); SJ.buzz && SJ.buzz(6);
  I.say(LINE[s.kind] || 'Sat down.', 2600);   /* the Stand up pill + button say how to get up */
  SJHouse3D.req();
}
function stand() {
  var r = I.rec(), W = r && r.walk; if (!W || !W.seat || !cur || (anim && anim.up)) return;
  var gy = W.y;   /* ground at the seat ≈ ground where you stood (same floor) */
  anim = { t0: performance.now(), ms: I.REDUCE ? 0 : 300, from: { u: W.u, v: W.v, eye: W.seat.eye, yaw: W.yaw, pitch: W.pitch }, to: { u: cur.stand[0], v: cur.stand[1], eye: gy + 1.6, yaw: W.yaw, pitch: Math.max(-10, Math.min(10, W.pitch)) }, up: true };
  SJ.buzz && SJ.buzz(4); SJHouse3D.req();
}
function off() { /* 71h cleared W.seat (tour stop, leaving the walk) */ cur = null; anim = null }
I.tick(function (r, now) {
  if (!anim) return false;
  var W = r.walk; if (!W || !W.seat) { anim = null; cur = null; return false }
  var t = anim.ms ? Math.min(1, (now - anim.t0) / anim.ms) : 1, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, a = anim.from, b = anim.to;
  W.u = a.u + (b.u - a.u) * e; W.v = a.v + (b.v - a.v) * e; W.seat.eye = a.eye + (b.eye - a.eye) * e; W.yaw = a.yaw + (b.yaw - a.yaw) * e; W.pitch = a.pitch + (b.pitch - a.pitch) * e;
  if (t >= 1) { var up = anim.up, done = anim.cb; anim = null; if (up) { W.seat = null; cur = null; W.last = performance.now() } if (done) setTimeout(done, 0); return false }   /* cb once you're down, however slow the frames */
  return true;
});
SJHouse3D.act(offer);
window.SJSit = { get seat() { return cur && cur.s }, stand: stand,
  sitOn: function (pred, cb) { var r = I.rec(), W = r && r.walk; if (!W || W.seat) return false; var L = SEATS || (SEATS = build()), s = L.filter(pred)[0]; if (!s) return false; sit(r, s, spot(s, W.u, W.v), cb); return true }, seats: function () { return SEATS || (SEATS = build()) } };
