/* 97f-finds: "Left behind" — 11 real packing-list items dropped around the 3D house walk (7) and the beach walk (4).
   Walk up to one in free walk (within ~1.3 m) or tap it (within ~8 m) to pick it up. Each find says why it's on the list
   and has a "Mark packed" button that ticks the matching Packing item (clicks the real [data-pk] row, so sjPacked stays in sync).
   Per person, per device: localStorage 'sjFinds' = {slug: {id: ts}}. No KV writes.
   Hooks into 71h-house3d through SJHouse3D.hook(fn) (called once per rendered frame, before render; asks for no extra frames,
   so the bob/spin only moves while the walk is already rendering). Items show only in walk mode. API window.SJFinds. */
var SJ = window.SJ; if (!SJ) return;
var LS = SJ.LS, esc = SJ.esc;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* where: 'h' = house frame metres (u across, v front→back, y height; f = floor), 'b' = beach route metre s + side offset */
var ITEMS = [
  { id: 'flops', hint: 'Downstairs, on the way to the front door', at: 'h', u: -4.78, v: -4.2, y: 0.09, f: 'f1', kind: 'flops', name: 'Flip-flops', room: 'the west passage', pk: 'beach3',
    why: 'Pool, beach, the walk to Calle Loíza. Not for the Sun + Thu dinners or the clubs.' },
  { id: 'sunscreen', hint: 'By the pool, where you\'d lie down', at: 'h', u: 2.9, v: 18.3, y: 0.45, f: 'f1', kind: 'bottle', name: 'Reef-safe sunscreen', room: 'the pool loungers', pk: 'beach1',
    why: 'Mineral, no oxybenzone. Boat and snorkel tours expect it. Travel size; buy the big bottle there.' },
  { id: 'speaker', hint: 'Out back, under the pergola', at: 'h', u: 2.52, v: 10.75, y: 0.56, f: 'f1', kind: 'speaker', name: 'Pool speaker', room: 'the gazebo', pk: 'tech3', group: 1,
    why: 'Group item, 2 max. Claim one in the suitcase planner so 12 people don\'t bring 12.' },
  { id: 'id', hint: 'Upstairs, where you\'d make coffee', at: 'h', u: -3.05, v: -0.7, y: 3.14, f: 'f2', kind: 'card', name: 'REAL ID', room: 'the upstairs kitchen', pk: 'docs0',
    why: 'Puerto Rico is domestic: REAL ID or a passport gets you on the plane. Bring the physical license too (ATV, jet skis).' },
  { id: 'charger', hint: 'Upstairs, where four people sleep stacked', at: 'h', u: 1.85, v: 5.0, y: 3.14, f: 'f2', kind: 'charger', name: 'Charger + long cable', room: 'the bunk room', pk: 'tech0',
    why: '12 phones, one house. The long cable is the point.' },
  { id: 'shades', hint: 'Downstairs, on the dining table', at: 'h', u: -2.75, v: -4.5, y: 0.94, f: 'f1', kind: 'shades', name: 'Sunglasses', room: 'the downstairs living room', pk: 'beach2',
    why: 'Sunglasses + hat. Highs ~83°F, sunny, short showers.' },
  { id: 'towels', hint: 'Downstairs Room 1, by the king', at: 'h', u: 2.1, v: -5.4, y: 0.19, f: 'f1', kind: 'towels', name: '2 old towels', room: 'downstairs Room 1', pk: 'beach4',
    why: 'The ATV wants 2 each and the house towels stay at the house. They double as beach towels.' },
  { id: 'shoes', hint: 'Just outside the gate, on Calle Loíza', at: 'b', s: 40, off: 1.6, kind: 'shoes', name: 'Water shoes', room: 'Calle Loíza', pk: 'adv1',
    why: 'For the river swim on the ATV day, if the ATV wins the vote.' },
  { id: 'cash', hint: 'In Parque Barbosa', at: 'b', s: 200, off: -2.2, kind: 'cash', name: 'Cash', room: 'Parque Barbosa', pk: 'docs3',
    why: '~$60–100 for kiosks + tips.' },
  { id: 'battery', hint: 'On Avenida Las Américas, past the tennis courts', at: 'b', s: 300, off: 2.0, kind: 'battery', name: 'Portable battery', room: 'Avenida Las Américas', pk: 'tech1',
    why: 'Maps, photos and the group chat drain a phone by 4 PM.' },
  { id: 'pouch', hint: 'On the sand', at: 'b', s: 424, off: 3.0, kind: 'pouch', name: 'Waterproof phone pouch', room: 'the sand', pk: 'beach5',
    why: 'Boat day, jet skis, the beach. The phone goes in the water with you.' }
];
var BY = {}; ITEMS.forEach(function (it) { BY[it.id] = it });

function me() { return (SJ.who && SJ.who()) || 'guest' }
function store() { var s = LS.get('sjFinds', {}); return s && typeof s === 'object' ? s : {} }
function mine() { return store()[me()] || {} }
function has(id) { return !!mine()[id] }
function count() { var m = mine(); return ITEMS.filter(function (it) { return m[it.id] }).length }
function save(id) { var s = store(), k = me(); s[k] = s[k] || {}; if (s[k][id]) return false; s[k][id] = Date.now(); LS.set('sjFinds', s); return true }
function isPacked(pk) { var p = LS.get('sjPacked', {}) || {}; return !!p[pk] }
function markPacked(pk) {
  if (isPacked(pk)) return true;
  var row = document.querySelector('[data-pk="' + pk + '"]');
  if (row) { row.click(); return true }
  var p = LS.get('sjPacked', {}) || {}; p[pk] = true; LS.set('sjPacked', p); return true;
}

/* ---------- 3D ---------- */
var built = null, beachBuilt = false, glowTex = null;
function glow(T) {
  if (glowTex) return glowTex;
  var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
  var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,240,190,1)'); rg.addColorStop(0.35, 'rgba(255,214,120,.55)'); rg.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,250,230,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 6); g.lineTo(32, 58); g.moveTo(6, 32); g.lineTo(58, 32); g.stroke();
  glowTex = new T.CanvasTexture(c); glowTex.colorSpace = T.SRGBColorSpace; return glowTex;
}
function mat(T, col, em) { return new T.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0, emissive: em || col, emissiveIntensity: 0.28 }) }
function model(T, kind) {
  var g = new T.Group();
  function add(geo, col, x, y, z, rx, ry, rz, em) { var m = new T.Mesh(geo, mat(T, col, em)); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m }
  switch (kind) {
    case 'flops': [-0.07, 0.07].forEach(function (x, i) { var s = add(new T.CylinderGeometry(0.05, 0.045, 0.025, 14), '#E3638C', x, 0.012, i ? 0.03 : 0); s.scale.z = 2.3; add(new T.TorusGeometry(0.04, 0.008, 6, 12, Math.PI), '#1B9AA0', x, 0.03, (i ? 0.03 : 0) + 0.02, 0, 0, 0) }); break;
    case 'bottle': add(new T.CylinderGeometry(0.04, 0.045, 0.17, 14), '#F2B544', 0, 0.085, 0); add(new T.CylinderGeometry(0.022, 0.022, 0.04, 10), '#E8705A', 0, 0.19, 0); break;
    case 'speaker': add(new T.CylinderGeometry(0.06, 0.06, 0.18, 16), '#2A2F38', 0, 0.09, 0, 0, 0, 0, '#1B9AA0'); add(new T.TorusGeometry(0.06, 0.008, 6, 18), '#3EE6CF', 0, 0.16, 0, Math.PI / 2); break;
    case 'card': add(new T.BoxGeometry(0.17, 0.008, 0.11), '#3F6E8F', 0, 0.005, 0); add(new T.BoxGeometry(0.05, 0.01, 0.06), '#FFF4E6', -0.045, 0.008, 0); break;
    case 'charger': add(new T.BoxGeometry(0.06, 0.06, 0.06), '#FFFFFF', 0, 0.03, 0, 0, 0, 0, '#C9D6DE'); add(new T.TorusGeometry(0.12, 0.007, 6, 24), '#FFFFFF', 0.13, 0.008, 0, Math.PI / 2, 0, 0, '#C9D6DE'); break;
    case 'shades': [-0.05, 0.05].forEach(function (x) { add(new T.TorusGeometry(0.035, 0.008, 6, 16), '#111111', x, 0.035, 0, 0, 0, 0, '#3F6E8F') }); add(new T.BoxGeometry(0.03, 0.008, 0.008), '#111111', 0, 0.04, 0); break;
    case 'towels': add(new T.BoxGeometry(0.4, 0.06, 0.28), '#1B9AA0', 0, 0.03, 0); add(new T.BoxGeometry(0.4, 0.06, 0.28), '#F2B544', 0, 0.09, 0); add(new T.BoxGeometry(0.4, 0.015, 0.05), '#FFFFFF', 0, 0.125, 0); break;
    case 'shoes': [-0.08, 0.08].forEach(function (x) { var s = add(new T.BoxGeometry(0.1, 0.07, 0.26), '#8E7CCB', x, 0.035, 0); add(new T.BoxGeometry(0.1, 0.02, 0.26), '#2A2F38', x, 0.01, 0) }); break;
    case 'cash': add(new T.BoxGeometry(0.16, 0.012, 0.07), '#7BB07A', 0, 0.006, 0, 0, 0.3); add(new T.BoxGeometry(0.16, 0.012, 0.07), '#8FC48D', 0.02, 0.018, 0.01, 0, -0.2); break;
    case 'battery': add(new T.BoxGeometry(0.08, 0.025, 0.15), '#2A2F38', 0, 0.0125, 0, 0, 0, 0, '#3F6E8F'); add(new T.BoxGeometry(0.03, 0.006, 0.01), '#3EE6CF', 0, 0.027, 0.05); break;
    case 'pouch': add(new T.BoxGeometry(0.12, 0.015, 0.2), '#E8705A', 0, 0.0075, 0); add(new T.BoxGeometry(0.1, 0.017, 0.14), '#BFE7F0', 0, 0.009, 0.02); break;
  }
  var sc = kind === 'towels' || kind === 'shoes' ? 1.3 : 1.7;   /* a bit bigger than life so they read at 3–5 m */
  g.scale.setScalar(sc);
  return g;
}
function addItem(T, parent, it, x, y, z) {
  var holder = new T.Group(); holder.position.set(x, y, z); parent.add(holder);
  var m = model(T, it.kind); holder.add(m);
  var sp = new T.Sprite(new T.SpriteMaterial({ map: glow(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.85 }));
  sp.scale.set(0.55, 0.55, 1); sp.position.y = 0.42; holder.add(sp);
  holder.userData.ffId = it.id; holder.traverse(function (o) { o.userData.ffId = it.id });
  it._h = holder; it._m = m; it._sp = sp; it._x = x; it._y = y; it._z = z;
  holder.visible = !has(it.id);
}
function buildHouse(rec) {
  var T = rec.T, g = new T.Group(); g.name = 'sjFinds'; rec.root.add(g);
  ITEMS.forEach(function (it) { if (it.at === 'h') addItem(T, g, it, it.u, it.y, -it.v) });
  return g;
}
function buildBeach(rec) {
  var B = rec.beach, T = rec.T; if (!B || beachBuilt) return; beachBuilt = true;
  ITEMS.forEach(function (it) {
    if (it.at !== 'b') return;
    var s = Math.min(B.total - 1, it.s), p = B.at(s), q = B.at(Math.min(B.total, s + 2)), du = q[0] - p[0], dv = q[1] - p[1], L = Math.hypot(du, dv) || 1;
    var nu = dv / L, nv = -du / L, u = p[0], v = p[1];   /* perpendicular to the route; try the asked side, then the other, then on-route */
    [it.off, -it.off, it.off / 2, 0].some(function (o) { var uu = p[0] + nu * o, vv = p[1] + nv * o; if (B.ok(uu, vv, 0.25)) { u = uu; v = vv; return true } return false });
    it.u = u; it.v = v; addItem(T, B.group, it, u, B.ground(u, v) + 0.03, -v);
  });
}

/* per-frame hook: build lazily, show only in walk mode, pick up by proximity in free walk, gentle bob + spin */
function hook(rec, now) {
  if (!built) { built = buildHouse(rec); wireTap(rec) }
  if (rec.beach && !beachBuilt) buildBeach(rec);
  var W = rec.walk; built.visible = !!W;
  if (!W) return false;
  var t = now / 1000;
  ITEMS.forEach(function (it, i) {
    if (!it._h || !it._h.visible) return;
    if (!REDUCE) { it._m.rotation.y = t * 0.9 + i; it._m.position.y = 0.03 + Math.sin(t * 2.2 + i) * 0.025; it._sp.material.opacity = 0.65 + Math.sin(t * 3 + i) * 0.2 }
    if (W.mode === 'free' && !W.over && it.u != null) {
      var sameLvl = it.at === 'b' ? !!W.beach : it.f === (W.lvl || 'f1');
      if (sameLvl && Math.hypot(W.u - it.u, W.v - it.v) < 1.5) pick(it.id, rec);
    }
  });
  return false;
}
function hitItem(rec, cx, cy) {
  var T = rec.T, cv = rec.canvas, r = cv.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.setFromCamera(nd, rec.cam);
  var objs = []; ITEMS.forEach(function (it) { if (it._h && it._h.visible && it._h.parent && it._h.parent.visible !== false) objs.push(it._h) });
  if (!objs.length) return null;
  var hit = rc.intersectObjects(objs, true)[0];
  return hit && hit.distance <= 9 ? hit.object.userData.ffId : null;
}
function wireTap(rec) {
  /* capture phase on the stage: runs before 71h's canvas pointerup, so a tap on an item doesn't also tap-to-walk */
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600) return;
    var id = hitItem(rec, e.clientX, e.clientY); if (!id) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400);
    pick(id, rec);
  }, true);
}

/* ---------- UI: count chip in the walk HUD, toast, shelf under the 3D card ---------- */
function wrap() { return document.getElementById('sjHouse3d') }
function chip() {
  var w = wrap(), st = w && w.querySelector('.h3-stage'); if (!st) return null;
  var c = st.querySelector('.ff-chip');
  if (!c) { c = document.createElement('button'); c.type = 'button'; c.className = 'ff-chip tap'; c.setAttribute('aria-label', 'Left behind: items found'); st.appendChild(c); c.addEventListener('click', function () { openShelf(true) }) }
  return c;
}
function paintChip() {
  var c = chip(); if (!c) return; var n = count();
  c.innerHTML = '<span class="ff-ic" aria-hidden="true">' + ICON + '</span><b>' + n + '</b><span class="ff-of">/' + ITEMS.length + '</span>';
  c.classList.toggle('done', n === ITEMS.length);
}
var ICON = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
var toastT = 0;
function toast(it) {
  var w = wrap(), st = w && w.querySelector('.h3-stage'); if (!st) return;
  var el = st.querySelector('.ff-toast');
  if (!el) { el = document.createElement('div'); el.className = 'ff-toast'; el.setAttribute('role', 'status'); st.appendChild(el) }
  var packed = isPacked(it.pk), n = count();
  el.innerHTML = '<div class="ff-tk">Found · ' + n + ' of ' + ITEMS.length + '</div><b class="ff-tn">' + esc(it.name) + '</b><span class="ff-tw">' + esc(it.why) + '</span>' +
    '<div class="ff-tb"><button type="button" class="ff-btn tap' + (packed ? ' on' : '') + '" data-ffpk="' + it.id + '">' + (packed ? 'Packed ✓' : 'Mark packed') + '</button>' +
    (it.group && window.SJFit ? '<button type="button" class="ff-btn ghost tap" data-ffclaim>Claim it →</button>' : '<button type="button" class="ff-btn ghost tap" data-ffx>OK</button>') + '</div>';
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on') }, 7000);
}
function pick(id, rec) {
  var it = BY[id]; if (!it) return;
  if (!save(id)) return;
  if (it._h) it._h.visible = false;
  SJ.buzz && SJ.buzz([8, 40, 8]);
  toast(it); paintChip(); paintShelf();
  if (count() === ITEMS.length) { SJ.confetti && SJ.confetti(24); setTimeout(function () { var w = wrap(), st = w && w.querySelector('.h3-stage .ff-toast'); if (st) st.querySelector('.ff-tk').textContent = 'All ' + ITEMS.length + ' found · your bag is basically packed' }, 20) }
  document.dispatchEvent(new CustomEvent('sj:find', { detail: { id: id, n: count(), total: ITEMS.length } }));
  if (rec && window.SJHouse3D) SJHouse3D.req();
}
function shelfHTML() {
  var m = mine(), n = count(), who = SJ.PBY && SJ.PBY[me()] ? SJ.PBY[me()].name : '';
  var house = ITEMS.filter(function (i) { return i.at === 'h' }), beach = ITEMS.filter(function (i) { return i.at === 'b' });
  function row(list) {
    return list.map(function (it) {
      var f = !!m[it.id], pk = isPacked(it.pk);
      return '<li class="ff-it' + (f ? ' f' : '') + '">' + (f
        ? '<b>' + esc(it.name) + '</b><span>' + esc(it.why) + '</span><button type="button" class="ff-btn sm tap' + (pk ? ' on' : '') + '" data-ffpk="' + it.id + '">' + (pk ? 'Packed ✓' : 'Mark packed') + '</button>' + (it.group && window.SJFit ? '<button type="button" class="ff-btn sm ghost tap" data-ffclaim>Claim it →</button>' : '')
        : '<b class="ff-q">Not found yet</b><span>' + esc(it.hint || ('Somewhere in ' + it.room)) + '.</span>') + '</li>';
    }).join('');
  }
  return '<summary class="ff-sum tap"><span class="ff-ic" aria-hidden="true">' + ICON + '</span><span class="ff-st"><b>Left behind</b><span>' + (n === ITEMS.length ? 'All ' + n + ' found' : n + ' of ' + ITEMS.length + ' found') + (who ? ' · ' + esc(who) : '') + '</span></span>' +
    '<i class="ff-bar" aria-hidden="true"><i style="width:' + (n / ITEMS.length * 100).toFixed(0) + '%"></i></i></summary>' +
    '<p class="ff-lead">Somebody already dropped half the packing list around the house and on the way to the beach. Walk through (or walk to the beach), find them, and tick them off your actual packing list while you\'re at it.</p>' +
    '<div class="ff-cols"><div><h4>In the house <small>' + house.filter(function (i) { return m[i.id] }).length + '/' + house.length + '</small></h4><ul>' + row(house) + '</ul></div>' +
    '<div><h4>On the walk to the beach <small>' + beach.filter(function (i) { return m[i.id] }).length + '/' + beach.length + '</small></h4><ul>' + row(beach) + '</ul></div></div>';
}
function shelf() {
  var w = wrap(); if (!w) return null;
  var s = w.querySelector('.ff-shelf');
  if (!s) { var card = w.querySelector('.h3-card'); if (!card) return null; s = document.createElement('details'); s.className = 'ff-shelf card'; card.parentNode.insertBefore(s, card.nextSibling) }
  return s;
}
function paintShelf() { var s = shelf(); if (!s) return; var o = s.open; s.innerHTML = shelfHTML(); s.open = o }
function openShelf(scroll) {
  var s = shelf(); if (!s) return; paintShelf(); s.open = true;
  var W = window.SJHouse3D && SJHouse3D._R && SJHouse3D._R.walk;
  if (scroll && !(document.querySelector('#sjHouse3d .h3-stage.fs'))) s.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'nearest' });
  else if (scroll && W) { var it = ITEMS.filter(function (i) { return !has(i.id) && (i.at === 'b') === !!W.beach })[0], h = document.querySelector('#sjHouse3d .h3-hint'); if (h) { h.textContent = it ? 'Still missing: ' + it.name + '. ' + it.hint + '.' : 'Nothing left to find here.'; h.classList.add('on'); setTimeout(function () { h.classList.remove('on') }, 2400) } }
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-ffpk]');
  if (b) { var it = BY[b.dataset.ffpk]; if (!it) return; markPacked(it.pk); SJ.buzz && SJ.buzz(6); document.querySelectorAll('[data-ffpk="' + it.id + '"]').forEach(function (x) { x.classList.add('on'); x.textContent = 'Packed ✓' }); return }
  if (e.target.closest('[data-ffclaim]')) { if (window.SJHouse3D) SJHouse3D.walkExit(); if (window.SJFit) SJFit.open('group'); setTimeout(function () { var p = document.getElementById('packing'); if (p) p.scrollIntoView({ block: 'start' }) }, 120); return }
  if (e.target.closest('[data-ffx]')) { var t = e.target.closest('.ff-toast'); if (t) t.classList.remove('on') }
});

function ensure() { if (!wrap()) return; paintChip(); paintShelf() }
function refreshVis() { ITEMS.forEach(function (it) { if (it._h) it._h.visible = !has(it.id) }); ensure(); if (window.SJHouse3D) SJHouse3D.req() }
document.addEventListener('sj:tab', function () { setTimeout(ensure, 60) });
document.addEventListener('sj:who', function () { setTimeout(refreshVis, 80) });
setTimeout(ensure, 400);
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);
/* the 3D block is re-inserted when room assignments change: re-attach the chip + shelf */
var lod = document.getElementById('lodging') || document.body, mq = 0;
if (window.MutationObserver) new MutationObserver(function () { if (mq) return; mq = 1; setTimeout(function () { mq = 0; var w = wrap(); if (w && (!w.querySelector('.ff-shelf') || !w.querySelector('.ff-chip'))) ensure() }, 120) }).observe(lod, { childList: true, subtree: false });

window.SJFinds = {
  list: function () { return ITEMS.map(function (i) { return { id: i.id, name: i.name, where: i.room, found: has(i.id), u: i.u, v: i.v } }) },
  count: count, total: ITEMS.length,
  force: function (id) { pick(id, window.SJHouse3D && SJHouse3D._R) },
  reset: function () { var s = store(); delete s[me()]; LS.set('sjFinds', s); refreshVis() }
};
