/* 97f-mirror: a floor mirror at the foot of your bed (walk mode, your room only). The glass shows your dinner look:
   Sun + Thu dinners (the place, from the Outfits planner's own look list), the dress code from trip.json packing, and
   your picked pieces (sjFitPicks, this device) or "Nothing picked yet". Tap → same in the shared toast + Pick my look →
   (SJFit.open('days')). Canvas texture redrawn on walk enter / who change / Outfits edits, never per frame. */
var SJ = window.SJ; if (!SJ) return;
var LS = SJ.LS, G = null, sig = '', tex = null, cv = null;
var DIR = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] };

function dress() {
  var out = ((SJ.T.packing || {}).lists || []).filter(function (l) { return l.id === 'out' })[0], s = '';
  (out ? out.items : []).forEach(function (i) { var m = /dinners?\s*\(([^)]+)\)/i.exec(i); if (m && !s) s = m[1] });
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}
function info() {
  var me = SJ.who && SJ.who(), looks = [], P = (LS.get('sjFitPicks', {}) || {})[me] || {}, IT = {};
  ((SJ.T.outfits || {}).items || []).forEach(function (i) { IT[i.id] = i.name });
  try { (window.SJFit ? SJFit.looks() : []).forEach(function (d) { d.forEach(function (l) { if (l.look === 'dinner') looks.push(l) }) }) } catch (e) { }
  return looks.map(function (l) {
    var di = +l.key.split('_')[0], d = SJ.T.days[di] || {}, p = P[l.key] || {};
    var picks = ['top', 'bottom', 'shoes', 'extra'].map(function (k) { return IT[p[k]] }).filter(Boolean);
    return { day: d.date_short || '', place: l.place.replace(/\s*\(vote open\)/, ''), open: /vote open/.test(l.place), time: l.time, picks: picks };
  });
}
function draw() {
  var W = 512, H = 1024, c = cv || (cv = document.createElement('canvas')); c.width = W; c.height = H;
  var x = c.getContext('2d'), L = info(), dc = dress(), me = SJ.PBY[SJ.who()] || {}, col = me.color || '#E8705A';
  var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#dfe9ee'); g.addColorStop(0.55, '#c9d6dc'); g.addColorStop(1, '#b7c6cd');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(60, 0); x.lineTo(170, 0); x.lineTo(30, 300); x.lineTo(0, 300); x.lineTo(0, 130); x.fill();   /* glass sheen */
  x.fillStyle = col; x.fillRect(56, 120, 400, 8);
  x.fillStyle = '#1d2b33'; x.textAlign = 'left'; x.font = '600 30px system-ui,sans-serif'; x.fillText('DINNER LOOK', 56, 100);
  var y = 190;
  function wrap(t, font, lh, max) { x.font = font; var w = t.split(' '), ln = ''; w.forEach(function (s) { var tt = ln ? ln + ' ' + s : s; if (x.measureText(tt).width > max && ln) { x.fillText(ln, 56, y); y += lh; ln = s } else ln = tt }); if (ln) { x.fillText(ln, 56, y); y += lh } }
  L.forEach(function (l) {
    x.fillStyle = '#4a5a63'; wrap(l.day + ' · ' + l.time, '500 30px system-ui,sans-serif', 38, 400);
    x.fillStyle = '#1d2b33'; wrap(l.place + (l.open ? ' (vote open)' : ''), '700 44px system-ui,sans-serif', 52, 400);
    x.fillStyle = l.picks.length ? '#1d2b33' : '#6b7a82'; wrap(l.picks.length ? l.picks.join(' · ') : 'Nothing picked yet', (l.picks.length ? '500 ' : 'italic 500 ') + '32px system-ui,sans-serif', 40, 400);
    y += 40;
  });
  if (dc) { x.fillStyle = '#4a5a63'; wrap(dc, 'italic 500 30px system-ui,sans-serif', 38, 400) }
  x.fillStyle = col; x.font = '600 30px system-ui,sans-serif'; x.fillText('Tap to pick →', 56, H - 70);
  if (tex) tex.needsUpdate = true;
}
function myRoom() {
  if (!window.SJBed || !SJBed.anchors) return null;
  var me = SJ.who && SJ.who(), P = SJ.PBY || {}, nm = (P[me] || {}).name, A = SJBed.anchors(), R = SJBed.rooms();
  if (!nm) return null;
  for (var i = 0; i < A.length; i++) if (SJBed.names(R[A[i].id].r).some(function (n) { return String(n).toLowerCase() === String(nm).toLowerCase() })) return A[i];
  return null;
}
function build(rec) {
  var a = myRoom(), s = (SJ.who && SJ.who()) + '|' + (a ? a.id : '-') + '|' + document.documentElement.getAttribute('data-theme'); if (s === sig && (G || !a)) return; sig = s;
  var T = rec.T; if (G) { rec.root.remove(G); G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== (tex && null)) o.material.dispose() }) }
  G = null; if (!a) return;
  draw(); if (!tex) { tex = new T.CanvasTexture(cv); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4 }
  G = new T.Group(); G.name = 'sjMirror'; G.userData.th = document.documentElement.getAttribute('data-theme');
  var fr = new T.MeshStandardMaterial({ color: '#3a2f27', roughness: 0.6 }), gl = new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: document.documentElement.getAttribute('data-theme') === 'dark' ? '#8c8c8c' : '#ffffff' });
  var Wd = 0.62, Hd = 1.24;
  var f = new T.Mesh(new T.BoxGeometry(Wd + 0.06, Hd + 0.06, 0.035), fr); f.position.y = Hd / 2 + 0.06; G.add(f);
  var p = new T.Mesh(new T.PlaneGeometry(Wd, Hd), gl); p.position.set(0, Hd / 2 + 0.06, 0.019); p.userData.mirror = 1; G.add(p);
  var floor = a.f === 'f2' ? 3.125 : 0.175, b = a.beds[0], u, v, face;
  var st = (SJHouse3D.STOPS || []).filter(function (x) { return x.id === a.id })[0];
  if (b.t === 'bunk') { u = a.u + 0.5; v = a.v - 1.0 }   /* bunk room: in the aisle between the bunks, in view from the room stop */
  else {   /* beside the bed near its foot, on the side the room's stop camera is on */
    var hd = DIR[b.hb] || [0, 1], sd = [hd[1], -hd[0]], half = (b.hb === 'N' || b.hb === 'S' ? b.w : b.d) / 2 + 0.4;
    if (st && ((st.u - b.u) * sd[0] + (st.v - b.v) * sd[1]) < 0) sd = [-sd[0], -sd[1]];
    u = b.u + sd[0] * half - hd[0] * 0.55; v = b.v + sd[1] * half - hd[1] * 0.55;
  }
  face = st ? [st.u - u, st.v - v] : (DIR[b.hb] || [0, 1]);
  G.position.set(u, floor, -v);
  G.rotation.y = Math.atan2(face[0], -face[1]);   /* glass (+z local) faces the bed; frame u→x, v→−z */
  G.rotation.x = 0; G.children.forEach(function (o) { o.rotation.x = -0.06 });   /* leans back a touch */
  rec.root.add(G); SJHouse3D.req();
}
function hook(rec) {
  var W = rec.walk, on = !!(W && !W.beach && !W.over);
  if (on && (!G || G.userData.th !== document.documentElement.getAttribute('data-theme'))) build(rec);
  if (G && G.visible !== on) G.visible = on;
  return false;
}
var tT = 0;
function card(html) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.ff-toast'); if (!el) { el = document.createElement('div'); el.className = 'ff-toast'; el.setAttribute('role', 'status'); st.appendChild(el) }
  el.innerHTML = html; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(tT); tT = setTimeout(function () { el.classList.remove('on') }, 7000);
}
function say() {
  var esc = SJ.esc, L = info(), dc = dress(), any = L.some(function (l) { return l.picks.length });
  card('<div class="ff-tk">The mirror</div><b class="ff-tn">' + (any ? 'Your dinner looks' : 'Nothing picked for dinner yet') + '</b>' +
    L.map(function (l) { return '<span class="ff-tw">' + esc(l.day) + ' · ' + esc(l.place) + (l.open ? ' (vote open)' : '') + ': ' + (l.picks.length ? esc(l.picks.join(', ')) : 'not picked') + '.</span>' }).join('') +
    (dc ? '<span class="ff-tw">' + esc(dc) + '.</span>' : '') +
    '<div class="ff-tb"><button type="button" class="ff-btn tap" data-fmr>Pick my look →</button><button type="button" class="ff-btn ghost tap" data-ffx>OK</button></div>');
}
function hit(rec, cx, cy) {
  if (!G || !G.visible) return false; var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam); var h = rc.intersectObjects(G.children, true)[0]; return !!(h && h.distance < 9);
}
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600 || rec.noTap) return;
    if (!hit(rec, e.clientX, e.clientY)) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400); SJ.buzz && SJ.buzz(6); say();
  }, true);
}
document.addEventListener('click', function (e) { if (!e.target.closest('[data-fmr]')) return; e.stopPropagation(); if (window.SJHouse3D) SJHouse3D.walkExit(); if (window.SJFit) SJFit.open('days'); else SJ.go('packing') }, true);
document.addEventListener('sj:who', function () { sig = ''; var r = window.SJHouse3D && SJHouse3D._R; if (r && G !== undefined) build(r) });
/* Outfits picks change on this device → redraw the glass next time it's visible */
document.addEventListener('click', function (e) { if (cv && e.target.closest && e.target.closest('#packingWrap')) setTimeout(function () { draw(); var r = window.SJHouse3D && SJHouse3D._R; if (r && G) SJHouse3D.req() }, 50) });
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.root) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJMirror = { say: say, info: info, mesh: function () { return G }, build: function () { var r = window.SJHouse3D && SJHouse3D._R; sig = ''; if (r) build(r) } };
