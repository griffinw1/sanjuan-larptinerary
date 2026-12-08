/* 97f-towels: 12 towels on the sand (beach walk). A loose row a few metres up from the water's edge at the end of the route,
   one per person in their colour (SJ.PBY[slug].color); yours is nearest the water with your initial on it. Tap one → their
   name + their Wed (beach day) plan from personal skips (jet skis in or out, via SJ.isIn), all text from trip.json.
   One InstancedMesh for the others + one mesh for yours; built once per who/theme, no per-frame work. Dark: 60% brightness. */
var SJ = window.SJ; if (!SJ) return;
var T0 = SJ.T, G = null, sig = '', order = [];
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function wed() {
  var d = T0.days[4] || {}, st = d.stops || [];
  return { d: d, jet: st.filter(function (s) { return s.vote === 'jetski' || /jet ski/i.test(s.title || '') && s.time === '10:00' })[0] || st.filter(function (s) { return /jet ski/i.test(s.title || '') })[0], beach: st.filter(function (s) { return /beach/i.test(s.title || '') })[0] };
}
function build(rec) {
  var B = rec.beach; if (!B || !B.group) return;
  var me = SJ.who && SJ.who(), s = me + '|' + dark(); if (s === sig && G) return; sig = s;
  var T = rec.T; if (G) { B.group.remove(G); G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose() } }) }
  G = new T.Group(); G.name = 'sjTowels';
  var ppl = (T0.people || []).slice(0, 12), others = ppl.filter(function (p) { return p.slug !== me }), k = dark() ? 0.6 : 1;
  var w = B.stops.filter(function (x) { return x.id === 'sand' })[0] || B.stops[B.stops.length - 2], at = B.at(w.s), cu = at[0], av = at[1];   /* centred in front of the On the sand stop */
  var geo = new T.PlaneGeometry(0.9, 1.8); geo.rotateX(-Math.PI / 2);
  var inst = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.95 }), others.length), d = new T.Object3D(), c = new T.Color();
  order = [];
  others.forEach(function (p, i) {
    var u = cu + (i - (others.length - 1) / 2) * 1.25 + Math.sin(i * 2.3) * 0.2, sv = B.shoreV(u), v = av + (sv - av) * 0.45 - Math.cos(i * 1.7) * 0.5;
    d.position.set(u, B.ground(u, v) + 0.03, -v); d.rotation.set(0, Math.sin(i * 1.3) * 0.18, 0); d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
    c.set(p.color || '#999').multiplyScalar(k); inst.setColorAt(i, c); order.push(p.slug);
  });
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.userData.tw = 'others'; G.add(inst);
  var mp = me && SJ.PBY[me];
  if (mp) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; var g = cv.getContext('2d');
    g.fillStyle = mp.color || '#E8705A'; g.fillRect(0, 0, 128, 256); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 18, 128, 10); g.fillRect(0, 228, 128, 10);
    g.font = '800 72px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(mp.initials || mp.name[0]).slice(0, 2), 64, 128);
    var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
    var mm = new T.MeshStandardMaterial({ map: tx, roughness: 0.95, color: new T.Color(k, k, k) }), mine = new T.Mesh(geo.clone(), mm);
    var u0 = cu + 0.4, v0 = av + (B.shoreV(u0) - av) * 0.72; mine.position.set(u0, B.ground(u0, v0) + 0.035, -v0); mine.rotation.y = 0.12; mine.userData.tw = me; G.add(mine);
  }
  B.group.add(G); SJHouse3D.req();
}
function hook(rec) { if (rec.walk && rec.walk.beach && rec.beach) build(rec); return false }
function card(html) {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return;
  var el = st.querySelector('.ff-toast'); if (!el) { el = document.createElement('div'); el.className = 'ff-toast'; el.setAttribute('role', 'status'); st.appendChild(el) }
  el.innerHTML = html; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(card.t); card.t = setTimeout(function () { el.classList.remove('on') }, 6000);
}
function say(slug) {
  var esc = SJ.esc, me = SJ.who && SJ.who(), p = SJ.PBY[slug] || {}, W = wed(), line;
  var jetIn = W.jet && SJ.isIn ? SJ.isIn(slug, W.jet) : null;
  var A = W.jet && (T0.activities || []).filter(function (x) { return x.id === W.jet.vote })[0], ifv = A && A.status === 'vote' && !(SJ.actBooked && SJ.actBooked(A.id)) ? ' (if it wins the vote)' : '';
  if (slug === me) line = esc(W.d.dow + ' ' + (W.d.date_short || '').replace(/^\w+\s/, '')) + '. ' + (W.jet ? (jetIn === false ? 'You\'re skipping jet skis' : 'Jet skis at ' + esc(W.jet.time) + ifv) : '') + (W.beach ? ', ' + esc(W.beach.title) + ' at ' + esc(W.beach.time) + '.' : '.');
  else line = esc(W.d.dow) + ': ' + (W.jet ? (jetIn === false ? 'skipping jet skis' : 'in for jet skis at ' + esc(W.jet.time) + ifv) : 'beach day') + '.';
  card('<div class="ff-tk">' + (slug === me ? 'Your towel' : esc(p.name) + '\'s towel') + '</div><span class="ff-tw">' + line + '</span><div class="ff-tb"><button type="button" class="ff-btn ghost tap" data-ffx>OK</button></div>');
}
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || !rec.walk.beach || !G || e.target !== rec.canvas) { down = null; return }
    var dd = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (dd > 10 || dt > 600 || rec.noTap) return;
    var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam); var h = rc.intersectObjects(G.children, false)[0]; if (!h || h.distance > 25) return;
    var slug = h.object.userData.tw === 'others' ? order[h.instanceId] : h.object.userData.tw; if (!slug) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400); SJ.buzz && SJ.buzz(6); say(slug);
  }, true);
}
document.addEventListener('sj:who', function () { sig = '' });
new MutationObserver(function () { sig = '' }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.root) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJTowels = { say: say, built: function () { return !!G } };
