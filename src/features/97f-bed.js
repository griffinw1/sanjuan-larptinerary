/* 97f-bed: "Find your bed" in the 3D house walk.
   - Name tags over every bed in walk mode, from the rooms' current `who` (the same layout the floor plan shows; all tentative).
     Yours is highlighted. Tags show only on your floor, within ~9 m, and not behind a wall (raycast, 4×/s, no extra frames).
   - A "My bed" button in the walk bar glides you to your room, facing your bed. Not in a room yet → "Request a room" →
     the Tell Griffin panel (room).
   - Walking into your own room in free walk: one toast per session.
   Uses SJHouse3D.hook / req / _R / M and SJFloorplan.FURN + FLOORS. */
var SJ = window.SJ; if (!SJ) return;
var esc = SJ.esc;
var REDUCE = !!SJ.reduce;
var LAY = SJ.T && SJ.T.house_layout; if (!LAY || !LAY.floors) return;

function rooms() { var o = {}; LAY.floors.forEach(function (f) { f.rooms.forEach(function (r) { o[r.id] = { r: r, f: f.id } }) }); return o }
function whoText(r) { var w = r.who; if (!w) return ''; if (Array.isArray(w)) w = w.map(function (x) { return (SJ.PBY && SJ.PBY[x] && SJ.PBY[x].name) || x }).join(', '); return String(w) }
function names(r) { return whoText(r).replace(/\(.*?\)/g, '').split(/\s*(?:,|\+|&| and )\s*/).map(function (n) { return n.trim() }).filter(Boolean) }
function tentative(r) { return /tentative/i.test(whoText(r)) || true }   /* nothing is decided yet (house.json) */
function myName() { var me = SJ.who && SJ.who(), p = me && SJ.PBY && SJ.PBY[me]; return p ? String(p.name) : '' }
function myRoom() { var n = myName().toLowerCase(); if (!n) return null; var R = rooms(); for (var id in R) if (names(R[id].r).some(function (x) { return x.toLowerCase() === n })) return id; return null }

/* bed anchors (house frame metres) from FURN: one tag per room, over its bed (bunk room: between the two bunks) */
function anchors() {
  var F = window.SJFloorplan && SJFloorplan.FURN; if (!F) return [];
  var out = [], R = rooms();
  Object.keys(R).forEach(function (id) {
    var list = (F[id] || []).filter(function (p) { return p.t === 'bed' || p.t === 'bunk' }); if (!list.length) return;
    var u = 0, v = 0; list.forEach(function (p) { u += p.u; v += p.v }); u /= list.length; v /= list.length;
    var bunk = list[0].t === 'bunk';
    out.push({ id: id, f: R[id].f, u: u, v: v, y: (R[id].f === 'f2' ? 3.125 : 0.175) + (bunk ? 1.5 : 1.05), beds: list });
  });
  return out;
}

/* ---------- tags ---------- */
var lastCam = null, forceOcc = false, trailT = 0, bedTitle = '', A = null, tagLayer = null, lastOcc = 0, occ = {}, occAt = {}, glide = null, toastedRoom = false;
function stage() { var w = document.getElementById('sjHouse3d'); return w && w.querySelector('.h3-stage') }
function layer() {
  var st = stage(); if (!st) return null;
  if (!tagLayer || !st.contains(tagLayer)) { tagLayer = document.createElement('div'); tagLayer.className = 'fb-tags'; tagLayer.setAttribute('aria-hidden', 'true'); st.appendChild(tagLayer); paintTags() }
  return tagLayer;
}
function paintTags() {
  if (!tagLayer) return; A = anchors(); var R = rooms(), mine = myRoom(), me = myName().toLowerCase();
  tagLayer.innerHTML = A.map(function (a, i) {
    var r = R[a.id].r, ns = names(r);
    return '<span class="fb-tag' + (a.id === mine ? ' me' : '') + '" data-i="' + i + '"><b>' + (ns.length ? ns.map(function (n) { return n.toLowerCase() === me ? '<u>' + esc(n) + '</u>' : esc(n) }).join(' · ') : 'Unassigned') + '</b><small>' + esc(r.name) + ' · ' + esc(shortBeds(r.beds)) + (tentative(r) ? ' · <i>tentative</i>' : '') + '</small></span>';
  }).join('');
  tagLayer._els = [].slice.call(tagLayer.children);
}
function shortBeds(b) { b = String(b || ''); if (/bunk/i.test(b)) return '2 bunks'; if (/futon/i.test(b)) return 'king + futon'; return b.replace(/^1 /, '') }

function placeTags(rec, now) {
  var L = layer(); if (!L) return; var W = rec.walk;
  var show = !!W && !W.beach && !W.over;
  L.hidden = !show; if (!show) return;
  if (!L._els || !A) paintTags();
  var T = rec.T, cv = rec.canvas, cw = cv.clientWidth, ch = cv.clientHeight;
  rec.root.updateMatrixWorld();
  /* occlusion: re-check when the camera moved/turned enough or 250 ms passed; if skipped, one trailing frame makes sure the
     view you stop on gets checked (the walk stops rendering once you stand still) */
  var cp = rec.cam.position, mv = !lastCam || Math.hypot(cp.x - lastCam.x, cp.z - lastCam.z) > 0.15 || Math.abs(W.yaw - lastCam.yaw) > 5 || Math.abs(W.pitch - lastCam.pitch) > 5;
  var doOcc = forceOcc || mv || now - lastOcc > 250;
  if (doOcc) { lastOcc = now; forceOcc = false; lastCam = { x: cp.x, z: cp.z, yaw: W.yaw, pitch: W.pitch }; clearTimeout(trailT) }
  else { clearTimeout(trailT); trailT = setTimeout(function () { forceOcc = true; if (window.SJHouse3D) SJHouse3D.req() }, 280) }
  var rc = doOcc ? new T.Raycaster() : null, cam = rec.cam.position;
  A.forEach(function (a, i) {
    var el = L._els[i]; if (!el) return;
    var d = Math.hypot(W.u - a.u, W.v - a.v);
    if (a.f !== W.lvl || d > 9) { el.style.display = 'none'; return }
    var p = new T.Vector3(a.u, a.y, -a.v).applyMatrix4(rec.root.matrixWorld), q = p.clone().project(rec.cam);
    if (q.z > 1 || q.z < -1 || q.x < -1.1 || q.x > 1.1 || q.y < -1.1 || q.y > 1.1) { el.style.display = 'none'; return }
    if (doOcc) {
      var dir = p.clone().sub(cam), len = dir.length(); dir.normalize(); rc.set(cam, dir); rc.far = len - 0.35;
      var objs = []; ['f1', 'f2'].forEach(function (k) { if (rec.groups && rec.groups[k]) objs.push(rec.groups[k]) });
      var hit = objs.length ? rc.intersectObjects(objs, true).filter(function (h) { return h.object.visible && h.object.isMesh && h.object.material === rec.mats.wallIn })[0] : null;   /* only interior walls block a tag; beds/bunks/furniture don't */
      occ[a.id] = !!hit; occAt[a.id] = { x: cam.x, z: cam.z };
    }
    /* never show a tag on an occlusion result from somewhere else (teleport / quick turn): hide it this frame, re-check next */
    var oa = occAt[a.id];
    if (!oa || Math.hypot(cam.x - oa.x, cam.z - oa.z) > 0.5) { el.style.display = 'none'; forceOcc = true; if (window.SJHouse3D) setTimeout(SJHouse3D.req, 0); return }
    if (occ[a.id]) { el.style.display = 'none'; return }
    el.style.display = '';
    if (!el._w) el._w = el.offsetWidth;
    var x = (q.x + 1) / 2 * cw, y = (1 - q.y) / 2 * ch, s = Math.max(0.7, Math.min(1, 3.2 / Math.max(1, d)));
    var hw = el._w * s / 2 + 6; x = Math.max(hw, Math.min(cw - hw, x));
    el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%) scale(' + s.toFixed(2) + ')';
  });
}

/* ---------- my bed: glide there ---------- */
function roomRect(id) {
  var M = window.SJHouse3D && SJHouse3D.M, FP = window.SJFloorplan && SJFloorplan.FLOORS, SV = window.SJFloorplan && SJFloorplan.SV; if (!M || !FP || !SV) return null;
  var R = rooms()[id]; if (!R) return null; var it = (FP[R.f].items || []).filter(function (x) { return x.room === id })[0]; if (!it) return null;
  function U(x) { return M.body.u0 + (x - SV.x0) / (SV.x1 - SV.x0) * (M.body.u1 - M.body.u0) }
  function V(y) { return M.stone.v0 + (y - SV.y0) / (SV.y1 - SV.y0) * (M.body.v1 - M.stone.v0) }
  return { u0: U(it.x), u1: U(it.x + it.w), v0: V(it.y), v1: V(it.y + it.h), f: R.f };
}
function blocked(rec, lvl, u, v, r) {
  var list = lvl === 'f2' ? rec.walls.f2.concat(rec.solid.f2 || []) : rec.walls.f1.concat(rec.solid.f1 || [], rec.walls.site || []);
  for (var i = 0; i < list.length; i++) { var b = list[i]; if (u > b[0] - r && u < b[1] + r && v > b[2] - r && v < b[3] + r) return true } return false;
}
function spotFor(rec, id) {
  var ST = (window.SJHouse3D && SJHouse3D.STOPS) || [], si = -1;
  ST.forEach(function (x, i) { if (x.id === id) si = i });
  var a = (A || anchors()).filter(function (x) { return x.id === id })[0], rr = roomRect(id); if (!a || !rr) return null;
  var best = null;
  for (var r = 2.8; r >= 1.4 && !best; r -= 0.2) for (var k = 0; k < 24; k++) {
    var ang = k / 24 * Math.PI * 2, u = a.u + Math.sin(ang) * r, v = a.v + Math.cos(ang) * r;
    if (u < rr.u0 + 0.3 || u > rr.u1 - 0.3 || v < rr.v0 + 0.3 || v > rr.v1 - 0.3) continue;
    if (blocked(rec, rr.f, u, v, 0.3)) continue;
    best = { u: u, v: v }; break;
  }
  if (!best) { if (si >= 0) { var q = ST[si]; return { u: q.u, v: q.v, yaw: q.yaw, pitch: q.pitch, lvl: q.l, y: q.l === 'f2' ? 3.125 : 0.175, i: si } } return null }
  best.yaw = Math.atan2(a.u - best.u, a.v - best.v) / Math.PI * 180; best.pitch = -12; if (si >= 0) best.i = si; best.lvl = rr.f; best.y = rr.f === 'f2' ? 3.125 : 0.175;
  return best;
}
function goBed() {
  var rec = window.SJHouse3D && SJHouse3D._R, W = rec && rec.walk; if (!W) return;
  var id = myRoom();
  if (!id) { if (window.SJInbox) { SJHouse3D.walkExit(); SJInbox.open('room') } return }
  var s = spotFor(rec, id); if (!s) return;
  var d = ((s.yaw - W.yaw) % 360 + 540) % 360 - 180; s.yaw = W.yaw + d;
  W.mode = 'tour'; W.glide = null; W.target = null; W.keys = {}; if (s.i != null) W.i = s.i;
  var fr = { u: W.u, v: W.v, y: W.y, yaw: W.yaw, pitch: W.pitch };
  W.lvl = s.lvl;
  if (REDUCE) { W.u = s.u; W.v = s.v; W.y = s.y; W.yaw = s.yaw; W.pitch = s.pitch; glide = null }
  else glide = { t0: performance.now(), ms: Math.min(1600, 700 + Math.hypot(s.u - fr.u, s.v - fr.v) * 60), fr: fr, to: s };
  var w = document.getElementById('sjHouse3d'), t = w && w.querySelector('.h3-wt'), x = w && w.querySelector('.h3-ws'), R = rooms()[id];
  bedTitle = 'Your bed · ' + (R.f === 'f2' ? 'Upstairs ' : 'Downstairs ') + R.r.name;
  if (t) t.textContent = 'Your bed · ' + (R.f === 'f2' ? 'Upstairs ' : 'Downstairs ') + R.r.name;
  var nST = ((window.SJHouse3D && SJHouse3D.STOPS) || []).length, bk = w && w.querySelector('[data-h3w=back]'), nx = w && w.querySelector('[data-h3w=next]'), wn = w && w.querySelector('.h3-wn');
  if (bk) bk.disabled = W.i === 0; if (nx) nx.disabled = W.i === nST - 1; if (wn) wn.textContent = '';   /* not on a stop: Next/Back still go on from the nearest one */
  if (x) x.textContent = whoText(R.r).replace(/\s*\(tentative\)/i, '') + ' · ' + R.r.beds + '. Tentative, so don\'t unpack yet.';
  SJ.buzz && SJ.buzz(6); SJHouse3D.req();
}
function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
function glideStep(rec, now) {
  if (!glide) return false; var W = rec.walk; if (!W) { glide = null; return false }
  var t = Math.min(1, (now - glide.t0) / glide.ms), e = ease(t), f = glide.fr, to = glide.to;
  ['u', 'v', 'y', 'yaw', 'pitch'].forEach(function (k) { W[k] = f[k] + (to[k] - f[k]) * e });
  if (t >= 1) { glide = null; if (W.mode === 'tour' && bedTitle) { var w = document.getElementById('sjHouse3d'), h = w && w.querySelector('.h3-wt'); if (h) h.textContent = bedTitle } }
  return !!glide;
}

/* ---------- walk bar button + own-room toast ---------- */
function btn() {
  var w = document.getElementById('sjHouse3d'), bar = w && w.querySelector('.h3-wbar'); if (!bar) return null;
  var b = bar.querySelector('.fb-btn');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'h3-wb tap fb-btn'; var ex = bar.querySelector('[data-h3w=exit]'); bar.insertBefore(b, ex); b.addEventListener('click', function (e) { e.stopPropagation(); goBed() })   /* .h3-wb clicks fall through to 71h's Back otherwise */ }
  var lab = myRoom() ? 'My bed' : 'Request a room', hid = !myName();
  if (b._l !== lab) { b._l = lab; b.textContent = lab } if (b.hidden !== hid) b.hidden = hid;
  return b;
}
function inRoomCheck(rec) {
  var W = rec.walk; if (!W || W.mode !== 'free' || toastedRoom || W.beach) return;
  var id = myRoom(); if (!id) return; var rr = roomRect(id); if (!rr || rr.f !== W.lvl) return;
  if (W.u > rr.u0 && W.u < rr.u1 && W.v > rr.v0 && W.v < rr.v1) { toastedRoom = true; SJ.toast && SJ.toast('Your bed. Tentative, so don\'t unpack yet.') }
}

function hook(rec, now) {
  var W = rec.walk, w = document.getElementById('sjHouse3d');
  if (w && W) { var b = btn(), dsp = !W.beach ? '' : 'none'; if (b && b.style.display !== dsp) b.style.display = dsp }
  var more = glideStep(rec, now);
  placeTags(rec, now);
  inRoomCheck(rec);
  return more;
}
document.addEventListener('sj:who', function () { A = null; toastedRoom = false; occ = {}; paintTags(); btn(); if (window.SJHouse3D) SJHouse3D.req() });
document.addEventListener('click', function (e) { if (e.target.closest('[data-rlay]')) setTimeout(function () { A = null; paintTags(); btn(); if (window.SJHouse3D) SJHouse3D.req() }, 120) });
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
window.SJBed = { go: goBed, room: myRoom, anchors: anchors, rooms: rooms, names: names };
