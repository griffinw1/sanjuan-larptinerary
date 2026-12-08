/* 97f-bag: your bag sits on your bed (walk mode). A suitcase in your colour on your bed (bunk room: the first bunk's bottom
   bunk, "yours, probably"). Tap → "Your bag: 18 of 32 packed" (the Packing tab's own ticks, sjPacked) + Open my bag →
   (SJFit.open('bag')). Others sharing a room get a grey bag only if they've touched their suitcase planner (their record
   isn't the starter), so a room shows who's actually packing. Built on walk enter / who change, never per frame. */
var SJ = window.SJ; if (!SJ) return;
var LS = SJ.LS, G = null, sig = '', mineMesh = null;

function packed() {
  var P = SJ.T.packing, p = LS.get('sjPacked', {}) || {}, n = 0, tot = 0;
  (P && P.lists || []).forEach(function (l) { l.items.forEach(function (_, k) { tot++; if (p[l.id + k]) n++ }) });
  return { n: n, tot: tot };
}
function slugOf(name) { var P = SJ.PBY || {}; for (var s in P) if (String(P[s].name).toLowerCase() === String(name).toLowerCase()) return s; return null }
function touched(s) { try { var r = window.SJFit && SJFit.rec(s); return !!(r && SJFit.enc(r) !== 'bp') } catch (e) { return false } }
function bag(rec, col, scale) {
  var T = rec.T, g = new T.Group(), m = new T.MeshStandardMaterial({ color: col, roughness: 0.55 }), dk = new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.8 });
  var b = new T.Mesh(new T.BoxGeometry(0.42, 0.24, 0.62), m); b.position.y = 0.12; b.castShadow = true; g.add(b);
  var h = new T.Mesh(new T.BoxGeometry(0.16, 0.04, 0.04), dk); h.position.set(0, 0.26, -0.2); g.add(h);
  [-1, 1].forEach(function (k) { var z = new T.Mesh(new T.BoxGeometry(0.012, 0.245, 0.6), dk); z.position.set(k * 0.12, 0.12, 0); g.add(z) });
  g.scale.setScalar(scale || 1); g.rotation.y = 0.35; return g;
}
function build(rec) {
  if (!window.SJBed || !SJBed.anchors) return;
  var me = SJ.who && SJ.who(), A = SJBed.anchors(), R = SJBed.rooms(), s = me + '|' + A.length + '|' + Object.keys(SJ.PBY || {}).map(touched).join('');
  if (s === sig && G) return; sig = s;
  var T = rec.T; if (G) { rec.root.remove(G); G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() }) }
  G = new T.Group(); G.name = 'sjBags'; mineMesh = null;
  A.forEach(function (a) {
    var ppl = SJBed.names(R[a.id].r), floor = a.f === 'f2' ? 3.125 : 0.175, k = 0;
    ppl.forEach(function (n) {
      var sl = slugOf(n); if (!sl) return; var mine = sl === me; if (!mine && !touched(sl)) return;
      var bed = a.beds[k % a.beds.length], bunk = bed.t === 'bunk';
      var off = (Math.floor(k / a.beds.length) - 0.5) * 0.5, u = bed.u + (bed.w > bed.d ? off : 0), v = bed.v + (bed.w > bed.d ? 0 : off);
      var g = bag(rec, mine ? ((SJ.PBY[sl] || {}).color || '#E8705A') : '#9AA0A6', mine ? 1 : 0.85);
      /* bunk room: bags stand on the floor between the bunks (where the tag and My bed look), side by side */
      if (bunk) { var slot = mine ? 0 : (k % 2 ? -1 : 1) * Math.ceil(k / 2 + 0.5); u = a.u - 0.4 + slot * 0.55; v = a.v + 0.3; g.rotation.set(-Math.PI / 2, 0, 0, 'YXZ') }   /* stood upright */
      g.position.set(u, floor + (bunk ? 0.31 : 0.58), -v); g.userData.bagOf = sl; g.userData.bunk = bunk; G.add(g); if (mine) mineMesh = g; k++;
    });
  });
  rec.root.add(G); SJHouse3D.req();
}
function hook(rec) {
  var W = rec.walk, on = !!(W && !W.beach && !W.over);
  if (on && !G) build(rec);
  if (G && G.visible !== on) G.visible = on;
  return false;
}
function tapBag(rec, cx, cy) {
  if (!G || !G.visible) return null; var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam); var h = rc.intersectObjects(G.children, true)[0]; if (!h || h.distance > 9) return null;
  var mm = window.SJMirror && SJMirror.mesh(); if (mm && mm.visible) { var hm = rc.intersectObject(mm, true)[0]; if (hm && hm.distance < h.distance) return null }   /* the mirror is in front */
  var o = h.object; while (o && !o.userData.bagOf) o = o.parent; return o;
}
var tT = 0;
function card(html) {   /* shares the Left-behind toast element + look (97f-finds) */
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.ff-toast'); if (!el) { el = document.createElement('div'); el.className = 'ff-toast'; el.setAttribute('role', 'status'); st.appendChild(el) }
  el.innerHTML = html; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(tT); tT = setTimeout(function () { el.classList.remove('on') }, 6000);
}
function say(o) {
  var me = SJ.who && SJ.who(), sl = o.userData.bagOf, p = SJ.PBY[sl] || {}, esc = SJ.esc;
  if (sl !== me) { card('<div class="ff-tk">' + esc(p.name) + '\'s bag</div><span class="ff-tw">They\'ve started their packing plan.</span><div class="ff-tb"><button type="button" class="ff-btn ghost tap" data-ffx>OK</button></div>'); return }
  var k = packed();
  card('<div class="ff-tk">Your bag' + (o.userData.bunk ? ' · yours, probably' : '') + '</div><b class="ff-tn">' + k.n + ' of ' + k.tot + ' packed</b>' +
    '<div class="ff-tb"><button type="button" class="ff-btn tap" data-fbo>Open my bag →</button><button type="button" class="ff-btn ghost tap" data-ffx>OK</button></div>');
}
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600 || rec.noTap) return;
    var o = tapBag(rec, e.clientX, e.clientY); if (!o) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400); SJ.buzz && SJ.buzz(6); say(o);
  }, true);
}
document.addEventListener('click', function (e) { if (!e.target.closest('[data-fbo]')) return; e.stopPropagation(); if (window.SJHouse3D) SJHouse3D.walkExit(); if (window.SJFit) SJFit.open('bag'); else SJ.go('packing') }, true);
document.addEventListener('sj:who', function () { sig = ''; var r = window.SJHouse3D && SJHouse3D._R; if (r && G) build(r) });
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.root) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJBag3D = { build: function () { var r = window.SJHouse3D && SJHouse3D._R; sig = ''; if (r) build(r) }, mine: function () { return mineMesh }, say: function () { if (mineMesh) say(mineMesh) } };
