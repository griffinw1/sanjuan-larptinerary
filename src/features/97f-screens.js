/* 97f-screens: the 3D house's TVs and the downstairs fridge show the real plan, for you.
   - Downstairs TV: "Up next" from SJNextUp (your timeline; ?now= works). Before the trip that's the flight, with the countdown.
   - Upstairs TV: the dinner vote (both nights: who's leading, from the cached votes) or a nudge to vote.
   - Downstairs fridge: a sticky note "Pay Noah $X" if you haven't (same rule as the Your-number card), else "Paid Noah ✓".
   Canvas textures are drawn ONCE (walk enter, sj:who, theme change, vote/money changes), never per frame.
   Tap a screen in walk mode → leaves the walk and goes there (Days stop / Vote tab / Money tab). */
var SJ = window.SJ; if (!SJ) return;
var T0 = SJ.T, LS = SJ.LS;
var AST = -4 * 60;
var made = null, sig = '';

function fmtDay(ms) { var d = new Date(ms + AST * 60000); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ' ' + d.getUTCDate() }
function fmtT(ms) { var d = new Date(ms + AST * 60000), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM') }
function nowMs() { var q = /[?&]now=([^&]+)/.exec(location.search); if (q) { var t = Date.parse(decodeURIComponent(q[1]) + '-04:00'); if (!isNaN(t)) return t } return Date.now() }

function upNext() {
  if (!window.SJNextUp) return null;
  var r = SJNextUp.at(nowMs()), e = r && (r.now || r.next); if (!e) return null;
  var start = new Date(T0.countdown.start).getTime(), days = Math.floor((start - nowMs()) / 86400000);
  return { live: !!r.now, title: e.title, when: fmtDay(e.at) + ' · ' + (e.day === 0 && e.at === start ? '11:08 AM Boston' : fmtT(e.at)), day: e.day, id: e.id, pre: days > 0 ? days : 0 };
}
function dinner() {
  var D = T0.dinnervote; if (!D) return null;
  var all = LS.get('sjDinnerVote', {}) || {}, out = [];
  D.nights.forEach(function (n) {
    var c = {}, tot = 0;
    Object.keys(all).forEach(function (s) { var v = all[s] && all[s][n.id]; if (v && v !== 'a') { c[v] = (c[v] || 0) + 1; tot++ } });
    var best = Object.keys(c).sort(function (a, b) { return c[b] - c[a] })[0], o = best && D.options.filter(function (x) { return String(x.n) === String(best) })[0];
    var tie = best && Object.keys(c).filter(function (k) { return c[k] === c[best] }).length > 1;
    out.push({ night: n.date, lead: o ? ((o[n.id] && o[n.id].place) || o.name) : '', n: best ? c[best] : 0, tot: tot, tie: tie });
  });
  return out;
}
function owesNoah() {
  var me = SJ.who && SJ.who(); if (!me || me === 'noah') return null;
  var C = T0.house && T0.house.costs, share = 0; if (!C) return null;
  C.rows.forEach(function (r) { if (/house share/i.test(r.label)) share = r.low });
  if ((LS.get('sjTicks', {}) || {}).payback) return { paid: true, share: share };
  var sum = 0; try { if (window.SJMoney) SJMoney.entries().forEach(function (e) { if (e.k === 's' && e.p === me && e.st !== 'denied' && e.w !== '*' && e.w.indexOf('noah') >= 0) sum += e.a }) } catch (x) { }
  return { paid: share > 0 && sum >= Math.round(share * 100) - 1, share: share };
}

/* ---------- canvas drawing (one-off) ---------- */
function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c }
function fit(g, s, max, font) { g.font = font; if (g.measureText(s).width <= max) return s; while (s.length > 3 && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…' }
function wrap(g, s, max, font, lines) { g.font = font; var w = String(s).split(' '), out = [], cur = ''; w.forEach(function (x) { var t = cur ? cur + ' ' + x : x; if (g.measureText(t).width > max && cur) { out.push(cur); cur = x } else cur = t }); if (cur) out.push(cur); if (out.length > lines) { out = out.slice(0, lines); out[lines - 1] = fit(g, out[lines - 1] + '…', max, font) } return out }
var SERIF = '"Fraunces", Georgia, serif', SANS = '"Outfit", system-ui, sans-serif';
function tvBase(c, label) {
  var g = c.getContext('2d'), W = c.width, H = c.height;
  var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0B2A38'); bg.addColorStop(1, '#06161F'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3EE6CF'; g.font = '800 26px ' + SANS; g.textBaseline = 'top'; g.fillText(label, 34, 28);
  g.fillStyle = 'rgba(255,244,230,.14)'; g.fillRect(34, 66, W - 68, 2);
  return g;
}
function drawUpNext(c) {
  var g = tvBase(c, 'UP NEXT' + (SJ.who && SJ.who() && SJ.PBY[SJ.who()] ? ' · ' + SJ.PBY[SJ.who()].name.toUpperCase() : '')), u = upNext(), W = c.width;
  if (!u) { g.fillStyle = '#FFF4E6'; g.font = '700 44px ' + SERIF; g.fillText('San Juan', 34, 96); return }
  if (u.live) { g.fillStyle = '#F2B544'; g.font = '800 24px ' + SANS; g.fillText('NOW', W - 100, 30) }
  g.fillStyle = '#FFF4E6'; wrap(g, u.title, W - 68, '700 46px ' + SERIF, 2).forEach(function (l, i) { g.fillText(l, 34, 92 + i * 54) });
  g.fillStyle = '#F2B544'; g.font = '700 28px ' + SANS; g.fillText(u.when, 34, 214);
  if (u.pre) { g.fillStyle = 'rgba(255,244,230,.7)'; g.font = '600 24px ' + SANS; g.fillText(u.pre + (u.pre === 1 ? ' day' : ' days') + ' to go', 34, 252) }
}
function drawVote(c) {
  var g = tvBase(c, 'DINNER VOTE'), d = dinner() || [], W = c.width, y = 84, any = d.some(function (n) { return n.tot });
  d.forEach(function (n) {
    g.fillStyle = '#F2B544'; g.font = '800 22px ' + SANS; g.fillText(n.night.toUpperCase(), 34, y);
    g.fillStyle = '#FFF4E6';
    var line = !any ? 'How fancy? 6 options' : !n.tot ? 'No votes yet' : n.tie ? 'Tied · ' + n.tot + ' vote' + (n.tot === 1 ? '' : 's') : n.lead + ' · ' + n.n;
    g.fillText(fit(g, line, W - 68, '700 34px ' + SERIF), 34, y + 26); y += 78;
  });
  g.fillStyle = 'rgba(255,244,230,.7)'; g.font = '600 22px ' + SANS; g.fillText('Tap to vote', 34, c.height - 40);
}
function drawNote(c) {
  var g = c.getContext('2d'), W = c.width, H = c.height, o = owesNoah();
  g.fillStyle = o && o.paid ? '#BFE7D9' : '#FFE27A'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, W, 18);
  g.fillStyle = '#2A2F38'; g.textBaseline = 'top';
  if (!o) { g.font = '700 34px ' + SANS; wrap(g, 'Groceries: Supermercados Plaza Loíza, 5 min', W - 40, '700 34px ' + SANS, 4).forEach(function (l, i) { g.fillText(l, 20, 34 + i * 42) }); return }
  if (o.paid) { g.font = '800 40px ' + SANS; g.fillText('Paid Noah', 20, 40); g.font = '800 64px ' + SANS; g.fillText('✓', 20, 92); return }
  g.font = '800 40px ' + SANS; g.fillText('Pay Noah', 20, 34);
  g.font = '800 56px ' + SANS; g.fillText('$' + o.share.toFixed(2), 20, 86);
  g.font = '600 26px ' + SANS; g.fillText('house share', 20, 154);
}

/* ---------- 3D attach ---------- */
function findTVs(rec) {
  var tv = {}, fr = null, BG = rec.mats.blackGlass;
  rec.root.traverse(function (o) {
    if (!o.isMesh || o.material !== BG || !o.geometry || !o.geometry.parameters) return;
    var p = o.geometry.parameters, fp = o.userData.fp;
    if ((fp === 'f1liv' || fp === 'f2liv') && p.height > 0.4) tv[fp] = o;
  });
  rec.root.traverse(function (o) { if (!fr && o.isMesh && o.userData.fp === 'f1kit' && o.geometry && o.geometry.parameters && Math.abs(o.geometry.parameters.height - 1.78) < 0.01) fr = o });
  return { tv: tv, fridge: fr };
}
function plane(rec, host, w, h, tex, along, off, frontZ) {
  /* a plane on the host box's open face: host is a BoxGeometry with width (x) / depth (z); the face is the side facing the room centre */
  var T = rec.T, p = host.geometry.parameters, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
  var wp = host.getWorldPosition(new T.Vector3()), room = rec.root.localToWorld(new T.Vector3(0, wp.y, 0));
  var dx = room.x - wp.x, dz = room.z - wp.z, onX = p.width < p.depth;
  if (frontZ) { m.position.set(-0.12, off || 0, p.depth / 2 + 0.006); host.add(m); m.userData.scr = along; return m }   /* fridge: the door faces the bar (−v = +z) */
  if (onX) { var sx = dx > 0 ? 1 : -1; m.position.set(sx * (p.width / 2 + 0.006), off || 0, 0); m.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2 }
  else { var sz = dz > 0 ? 1 : -1; m.position.set(0, off || 0, sz * (p.depth / 2 + 0.006)); m.rotation.y = sz > 0 ? 0 : Math.PI }
  m.userData.scr = along; host.add(m); return m;
}
function texOf(rec, c) { var t = new rec.T.CanvasTexture(c); t.colorSpace = rec.T.SRGBColorSpace; t.anisotropy = 4; return t }
function build(rec) {
  var f = findTVs(rec); made = { tex: [], meshes: [] };
  /* FURN puts both TVs inside the 0.22 m exterior walls (u -4.2 / 3.97), so they never showed: pull each out to sit on the
     wall's inner face */
  var M = window.SJHouse3D && SJHouse3D.M;
  ['f1liv', 'f2liv'].forEach(function (k) {
    var h = f.tv[k]; if (!h || !M) return; var w = h.geometry.parameters.width;
    h.position.x = h.position.x < 0 ? M.body.u0 + 0.22 + w / 2 + 0.01 : M.body.u1 - 0.22 - w / 2 - 0.01;
    /* upstairs: FURN's spot is right under the east window (glass v -5.18..-4.25, sill 1 m up), so the TV covered it.
       Wall-mount it just south of the window instead (v -5.78, the room's front corner; north of the window is behind the kitchen wall), same height */
    if (k === 'f2liv' && h.parent) { rec.root.updateMatrixWorld(true); var wp = h.getWorldPosition(new rec.T.Vector3()); wp.z = 5.78; h.position.copy(h.parent.worldToLocal(wp)) }
  });
  rec.root.updateMatrixWorld(true);
  function add(host, kind, cw, ch, w, h, off, fz) {
    if (!host) return; var c = canvas(cw, ch), t = texOf(rec, c), m = plane(rec, host, w, h, t, kind, off, fz);
    made.tex.push({ c: c, t: t, kind: kind }); made.meshes.push(m);
  }
  if (f.tv.f1liv) { var p1 = f.tv.f1liv.geometry.parameters; add(f.tv.f1liv, 'next', 512, 288, Math.max(p1.width, p1.depth) - 0.06, p1.height - 0.06) }
  if (f.tv.f2liv) { var p2 = f.tv.f2liv.geometry.parameters; add(f.tv.f2liv, 'vote', 512, 288, Math.max(p2.width, p2.depth) - 0.05, p2.height - 0.05) }
  if (f.fridge) add(f.fridge, 'note', 240, 240, 0.2, 0.2, 0.25, 1);
  wireTap(rec);
}
function paint() {
  if (!made) return;
  var k = JSON.stringify([SJ.who && SJ.who(), upNext(), dinner(), owesNoah(), document.documentElement.getAttribute('data-theme')]);
  if (k === sig) return; sig = k;
  made.tex.forEach(function (x) { var g = x.c.getContext('2d'); g.clearRect(0, 0, x.c.width, x.c.height); if (x.kind === 'next') drawUpNext(x.c); else if (x.kind === 'vote') drawVote(x.c); else drawNote(x.c); x.t.needsUpdate = true });
  if (window.SJHouse3D) SJHouse3D.req();
}
function go(kind) {
  if (window.SJHouse3D) SJHouse3D.walkExit();
  if (kind === 'next') { var u = upNext(); if (u && SJ.showDay) { SJ.go('days'); SJ.showDay(u.day) } else SJ.go('days') }
  else if (kind === 'vote') { SJ.go('vote'); setTimeout(function () { var el = document.querySelector('.dv-card, #dinnerVote, [data-dv]'); if (el) el.scrollIntoView({ block: 'start' }) }, 200) }
  else SJ.go('money');
}
function wireTap(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || e.target !== rec.canvas || rec.noTap) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null; if (d > 10 || dt > 600) return;
    var T = rec.T, r = rec.canvas.getBoundingClientRect(), rc = new T.Raycaster();
    rc.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rec.cam);
    var all = []; rec.root.traverseVisible(function (o) { if (o.isMesh) all.push(o) });
    var hit = rc.intersectObjects(all, false)[0];
    if (!hit || !hit.object.userData.scr || hit.distance > 7) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400);
    SJ.buzz && SJ.buzz(8); go(hit.object.userData.scr);
  }, true);
}
var wasWalk = false;
function hook(rec) {
  if (!made) build(rec);
  var w = !!rec.walk; if (w && !wasWalk) { sig = ''; paint() } wasWalk = w;
  return false;
}
['sj:who', 'sj:tab'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(paint, 120) }) });
if (window.MutationObserver) new MutationObserver(function () { sig = ''; paint() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts && document.fonts.ready && document.fonts.ready.then(function () { sig = ''; paint() });
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
window.SJScreens3D = { paint: function () { sig = ''; paint() } };
