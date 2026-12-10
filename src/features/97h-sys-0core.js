/* 97h-sys-0core: the game layer for the 3D house walk (round 3). Everything else plugs in here.
   - SJInv   inventory: 6-slot hotbar + a bag (18), per person in localStorage sjH3Inv. Items are defined once (SJInv.def) and
             can be placed in the world as pickups (SJInv.spawn) that answer the shared action pill ("Pick up …").
   - SJQuest quests: define / progress / done; 3 active at a time in a collapsible tracker; done → toast + reward item.
             Per person in sjH3Quest.
   - SJDrunk the meter: 0–10, drinks raise it, water / food / sleep lower it, decays ~1 per 12 min (real time, also while away).
             Per person in sjH3Drunk. Effects live in 97h-sys-drunk.js; wobble(t) is here so games can read it.
   - HUD     one corner stack (top right: clock + meter + quests) and the hotbar (bottom centre, above the walk bar). The action
             pill moves up while the hotbar shows (71h CSS). Only in the house walk / beach walk, never over the map.
   Other files that load BEFORE this one (97h-games-*) can queue: (window.SJSysQ = window.SJSysQ || []).push(function () { … })
   or listen for document event 'sj:sys-ready'. Events: document 'sj:inv' / 'sj:quest' / 'sj:drunk' (detail = state).
   House frame: u across, v front→back (z = -v), metres; y absolute in the root frame (f1 tile 0.175, f2 floor 3.125). */
var SJ = window.SJ; if (!SJ || !window.SJHouse3D) return;
var LS = SJ.LS, esc = SJ.esc;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var FINE = !!(window.matchMedia && matchMedia('(pointer:fine)').matches);
function me() { return (SJ.who && SJ.who()) || 'guest' }
function rec() { var r = SJHouse3D._R; return r && r.groups && r.groups.f1 ? r : null }
function inWalk(r) { var W = r && r.walk; return !!(W && !W.over) }
function inHouse(r) { var W = r && r.walk; return !!(W && !W.over && !W.beach) }
function emit(name, d) { try { document.dispatchEvent(new CustomEvent(name, { detail: d })) } catch (e) { } }
function nameOf(s) { var p = SJ.PBY && SJ.PBY[s]; return p ? p.name : s === 'guest' ? 'Guest' : s }
function colOf(s) { var p = SJ.PBY && SJ.PBY[s]; return (p && p.color) || '#E8705A' }

/* ---------- icons: small line pictograms, currentColor + one fill (no emoji) ---------- */
var IC = {
  can: '<rect x="7" y="4" width="10" height="16" rx="2" fill="var(--f)"/><path d="M8 4.5h8M8 19.5h8" stroke="currentColor" stroke-width="1.4"/>',
  slim: '<rect x="8" y="3" width="8" height="18" rx="2" fill="var(--f)"/><path d="M9 3.5h6" stroke="currentColor" stroke-width="1.4"/>',
  bottle: '<path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z" fill="var(--f)"/><rect x="8" y="11" width="8" height="5" fill="currentColor" opacity=".35"/>',
  water: '<path d="M10 2h4v3l2 2v14a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V7l2-2z" fill="var(--f)"/><path d="M8 11h8M8 15h8" stroke="currentColor" stroke-width="1" opacity=".5"/>',
  cup: '<path d="M5 5h14l-2 15H7z" fill="var(--f)"/><path d="M5 5h14" stroke="#fff" stroke-width="1.6"/>',
  tube: '<path d="M8 2h8v3l1 15a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2l1-15z" fill="var(--f)"/><rect x="9" y="9" width="6" height="6" rx="1" fill="#fff" opacity=".8"/>',
  shades: '<path d="M2 9h20" stroke="currentColor" stroke-width="1.6"/><path d="M3 9h7l-1 5a2.5 2.5 0 0 1-5 0zM14 9h7l-1 5a2.5 2.5 0 0 1-5 0z" fill="var(--f)"/>',
  towel: '<rect x="4" y="5" width="16" height="14" rx="2" fill="var(--f)"/><path d="M4 9h16M4 13h16" stroke="#fff" stroke-width="1.6" opacity=".8"/>',
  torch: '<rect x="9" y="9" width="6" height="12" rx="1.5" fill="var(--f)"/><path d="M8 3h8l-1 6H9z" fill="currentColor"/><path d="M12 1v-1" stroke="currentColor"/>',
  chips: '<path d="M6 3h12l-1 3 1 3-1 3 1 3-1 3 1 3H6l1-3-1-3 1-3-1-3 1-3z" fill="var(--f)"/><circle cx="12" cy="12" r="3" fill="#fff" opacity=".75"/>',
  coffee: '<path d="M5 8h12v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="var(--f)"/><path d="M17 10h2a2 2 0 0 1 0 4h-2" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M9 3v3M12 2v4" stroke="currentColor" stroke-width="1.4"/>',
  ball: '<circle cx="12" cy="12" r="7" fill="var(--f)"/><circle cx="9.5" cy="9.5" r="2" fill="#fff" opacity=".6"/>',
  ring: '<circle cx="12" cy="12" r="7" fill="none" stroke="var(--f)" stroke-width="4"/>',
  key: '<circle cx="8" cy="12" r="4" fill="none" stroke="var(--f)" stroke-width="3"/><path d="M12 12h9M18 12v3M21 12v3" stroke="var(--f)" stroke-width="2.4"/>',
  burger: '<path d="M4 11a8 6 0 0 1 16 0z" fill="var(--f)"/><rect x="3" y="12" width="18" height="3" rx="1.5" fill="currentColor" opacity=".55"/><path d="M4 16h16v1a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="var(--f)"/>',
  cone: '<path d="M7 9l5 13 5-13z" fill="#D9B27C"/><path d="M6 9a6 6 0 0 1 12 0z" fill="var(--f)"/>',
  trophy: '<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="var(--f)"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" stroke="var(--f)" stroke-width="1.6" fill="none"/><path d="M12 13v4M8 21h8" stroke="currentColor" stroke-width="2"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5" fill="var(--f)"/><rect x="8.5" y="4.5" width="7" height="13" rx="1" fill="#fff" opacity=".35"/>',
  sticker: '<circle cx="12" cy="12" r="9" fill="var(--f)"/><path d="M12 7c-3 0-4 3-3 5s2 2 3 4c1-2 2-2 3-4s0-5-3-5z" fill="#fff" opacity=".85"/>',
  flop: '<path d="M8 3c-3 0-4 4-4 9s1 9 4 9 4-4 4-9-1-9-4-9z" fill="var(--f)"/><path d="M5 9l3 2 3-2" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M16 3c3 0 4 4 4 9s-1 9-4 9" stroke="var(--f)" stroke-width="2" fill="none" opacity=".6"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  dot: '<circle cx="12" cy="12" r="6" fill="var(--f)"/>'
};
function icon(it, cls) { var d = it && DEFS[it.id], pic = it && window.SJHand && SJHand.thumb && SJHand.thumb(it.id);
  if (pic) return '<img class="hx-pic' + (cls ? ' ' + cls : '') + '" src="' + pic + '" alt="" draggable="false">';   /* a little render of the real model; the drawn icon is the fallback */
  return '<svg viewBox="0 0 24 24" class="' + (cls || 'hx-ic') + '" style="--f:' + ((d && d.color) || '#9AA0A6') + '" aria-hidden="true">' + (IC[(d && d.icon) || 'dot'] || IC.dot) + '</svg>' }

/* ---------- items ---------- */
var DEFS = {};   /* id → { id, name, icon, color, kind:'drink'|'food'|'thing'|'trophy', max (stack), use(ctx) → true (consume) | false, line, desc } */
var HOT = 6, BAG = 18;
var store = LS.get('sjH3Inv', {}) || {};
function inv(s) { s = s || me(); var r = store[s]; if (!r || !Array.isArray(r.hot)) { r = store[s] = { hot: [null, null, null, null, null, null], bag: [], sel: 0 } } return r }
var saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(function () { LS.set('sjH3Inv', store) }, 120); paintHot(); emit('sj:inv', inv()) }
function maxOf(id) { var d = DEFS[id]; return (d && d.max) || 1 }
function add(id, n, s, quiet) {
  n = n == null ? 1 : n; var R = inv(s), d = DEFS[id]; if (!d) { console.warn('SJInv: unknown item', id); return 0 }
  var left = n, all = R.hot.concat(R.bag);
  all.forEach(function (x) { if (left && x && x.id === id && x.n < maxOf(id)) { var k = Math.min(left, maxOf(id) - x.n); x.n += k; left -= k } });
  while (left) {
    var k = Math.min(left, maxOf(id)), slot = { id: id, n: k }, i = R.hot.indexOf(null);
    if (i >= 0) R.hot[i] = slot; else if (R.bag.length < BAG) R.bag.push(slot); else break;
    left -= k;
  }
  var got = n - left;
  if (got) { save(); fire('add', { id: id, n: got, who: s || me() }); if (!quiet && (!s || s === me())) flashSlot(id) }
  return got;
}
function count(id, s) { var R = inv(s), c = 0; R.hot.concat(R.bag).forEach(function (x) { if (x && x.id === id) c += x.n }); return c }
function remove(id, n, s) {
  n = n == null ? 1 : n; var R = inv(s), left = n;
  function take(list, hot) { for (var i = list.length - 1; i >= 0 && left; i--) { var x = list[i]; if (x && x.id === id) { var k = Math.min(left, x.n); x.n -= k; left -= k; if (!x.n) { if (hot) list[i] = null; else list.splice(i, 1) } } } }
  take(R.bag, false); take(R.hot, true);
  if (left < n) { save(); fire('remove', { id: id, n: n - left, who: s || me() }) }
  return n - left;
}
function use(id) {
  var d = DEFS[id]; if (!d || !count(id)) return false;
  var r = rec(), ctx = { rec: r, W: r && r.walk, who: me(), say: say };
  var out = false; try { out = d.use ? d.use(ctx) : false } catch (e) { console.warn('SJInv use', id, e) }
  if (out === true || (out && out.consume) || (typeof out === 'string' && d.kind === 'food')) remove(id, 1);   /* food that returns just a line is eaten */
  if (typeof out === 'string') say(out); else if (out && out.line) say(out.line); else if (out === true && d.line) say(d.line);
  else if (!d.use) say(d.desc || d.name + '. Nothing to do with it yet.');
  fire('use', { id: id, who: me() }); SJ.buzz && SJ.buzz(6); return true;
}
var LIS = {};
function on(ev, fn) { (LIS[ev] = LIS[ev] || []).push(fn) }
function fire(ev, d) { (LIS[ev] || []).forEach(function (f) { try { f(d) } catch (e) { console.warn(e) } }); (LIS['*'] || []).forEach(function (f) { try { f(ev, d) } catch (e) { } }) }
function give(id, to) {
  if (!count(id) || !to || to === me()) return false;
  if (DEFS[id] && DEFS[id].nodrop) { say('Can\'t drop that.'); return false }
  remove(id, 1); add(id, 1, to, true); fire('give', { id: id, to: to, who: me() });
  return true;
}

/* ---------- pickups in the world ---------- */
var PK = [];   /* { key, id, u, v, y, lvl, mesh, obj, once, respawn, gone, until } */
var picked = LS.get('sjH3Picked', {}) || {};   /* person → { key: ts } (once-only pickups) */
var drops = LS.get('sjH3Drops', {}) || {};      /* person → [{ k, id, u, v, y, lvl }] */
function pickedBy(k) { var p = picked[me()] || {}; return !!p[k] }
var geoCache = {}, matCache = {};
function gmat(r, color, o) { var k = color + JSON.stringify(o || {}); if (matCache[k] && matCache[k].r === r) return matCache[k].m; var T = r.T; o = o || {}; var m = new T.MeshStandardMaterial({ color: color, roughness: o.r != null ? o.r : 0.55, metalness: o.m || 0, emissive: o.e || 0, emissiveIntensity: o.ei || 0 }); matCache[k] = { r: r, m: m }; return m }
function ggeo(r, k, make) { if (geoCache[k] && geoCache[k].r === r) return geoCache[k].g; var g = make(r.T); geoCache[k] = { r: r, g: g }; return g }
function genericMesh(r, id) {   /* fallback: a small box in the item's colour */
  var T = r.T, d = DEFS[id] || {}, m = new T.Mesh(ggeo(r, 'box', function (T) { return new T.BoxGeometry(0.12, 0.08, 0.08) }), gmat(r, d.color || '#9AA0A6'));
  m.position.y = 0.04; var g = new T.Group(); g.add(m); return g;
}
function spawn(id, o) {
  o = o || {}; var key = o.key || ('sp:' + id + ':' + (o.u || 0).toFixed(2) + ':' + (o.v || 0).toFixed(2));
  var ex = PK.filter(function (p) { return p.key === key })[0]; if (ex) return ex;
  var p = { key: key, id: id, u: o.u || 0, v: o.v || 0, y: o.y == null ? 0.175 : o.y, lvl: o.lvl || 'f1', ry: o.ry || 0, mesh: o.mesh || (DEFS[id] && DEFS[id].mesh) || null, once: o.once !== false && !o.respawn, respawn: o.respawn || 0, unless: o.unless, drop: !!o.drop, label: o.label, gone: false, until: 0, beach: !!o.beach };
  PK.push(p); var r = rec(); if (r) place(r, p); return p;
}
function place(r, p) {
  if (p.obj && p.obj.userData.rec === r) return;
  if (p.obj && p.obj.parent) p.obj.parent.remove(p.obj);
  var T = r.T, g; try { g = p.mesh ? p.mesh(r, T) : genericMesh(r, p.id) } catch (e) { console.warn('pickup mesh', p.id, e); g = genericMesh(r, p.id) }
  g.position.set(p.u, p.y, -p.v); g.rotation.y = p.ry; g.userData.rec = r; g.userData.pk = p;
  g.traverse(function (m) { if (m.isMesh) { m.castShadow = false; m.userData.pk = p } });
  (p.beach && r.beach ? r.beach.group : r.root).add(g); p.obj = g; vis(r, p);
}
function avail(p) {
  if (p.gone) { if (p.respawn && performance.now() > p.until) p.gone = false; else return false }
  if (p.once && pickedBy(p.key)) return false;
  if (p.unless && p.unless()) return false;
  return true;
}
function vis(r, p) { if (!p.obj) return; var on = avail(p) && (p.beach ? !!(r.walk && r.walk.beach) : true); if (p.obj.visible !== on) { p.obj.visible = on; SJHouse3D.req() } }
function take(p) {
  var d = DEFS[p.id]; if (!d) return;
  if (!add(p.id, 1)) { say('Bag\'s full. Drop something.'); return }
  if (p.drop) { var L = drops[me()] || []; drops[me()] = L.filter(function (x) { return x.k !== p.key }); LS.set('sjH3Drops', drops); PK.splice(PK.indexOf(p), 1); if (p.obj && p.obj.parent) p.obj.parent.remove(p.obj) }
  else if (p.once) { picked[me()] = picked[me()] || {}; picked[me()][p.key] = Date.now(); LS.set('sjH3Picked', picked) }
  else { p.gone = true; p.until = performance.now() + p.respawn }
  var r = rec(); if (r) vis(r, p);
  fire('pickup', { id: p.id, key: p.key, who: me() });
  snd('pick'); say(d.pickLine || ('Picked up ' + (d.a || d.name.toLowerCase()) + '.'), 1800); SJ.buzz && SJ.buzz([6, 30, 6]);
}
function dropSel() {
  var R = inv(), x = R.hot[R.sel]; if (!x) return false; return drop(x.id);
}
function drop(id) {
  var r = rec(), W = r && r.walk; if (!W || W.over || !count(id)) return false;
  if (DEFS[id] && DEFS[id].nodrop) { say('You\'ll need that.'); return false }
  var d = DEFS[id], yaw = W.yaw * Math.PI / 180, u = W.u + Math.sin(yaw) * 0.55, v = W.v + Math.cos(yaw) * 0.55;
  remove(id, 1);
  var k = 'drop:' + Date.now().toString(36), y = W.y + 0.002, L = drops[me()] = drops[me()] || [];
  L.push({ k: k, id: id, u: u, v: v, y: y, lvl: W.lvl, beach: !!W.beach }); if (L.length > 20) L.shift(); LS.set('sjH3Drops', drops);
  spawn(id, { key: k, u: u, v: v, y: y, lvl: W.lvl, drop: true, beach: !!W.beach, ry: Math.random() * 6 });
  say('Dropped ' + (d.a || d.name.toLowerCase()) + '.', 1500); snd('drop'); fire('drop', { id: id, who: me() }); return true;
}
function loadDrops() {
  PK.filter(function (p) { return p.drop }).forEach(function (p) { if (p.obj && p.obj.parent) p.obj.parent.remove(p.obj) });
  PK = PK.filter(function (p) { return !p.drop });
  (drops[me()] || []).forEach(function (x) { if (DEFS[x.id]) spawn(x.id, { key: x.k, u: x.u, v: x.v, y: x.y, lvl: x.lvl, drop: true, beach: x.beach }) });
}
/* the pill: nearest available pickup on your level, within 1.7 m and in front of you (or under the crosshair) */
var DEG = Math.PI / 180;
SJHouse3D.act(function pickAct(r, W, ctx) {
  var best = null, bd = 9;
  for (var i = 0; i < PK.length && !ctx.aim; i++) {   /* crosshair mode: only what's under the dot */
    var p = PK[i]; if (!p.obj || !p.obj.visible || !avail(p) || p.beach !== !!W.beach) continue;
    if (!p.beach && p.lvl !== W.lvl && !(p.lvl === 'site' && W.lvl === 'f1') && !(p.lvl === 'f1' && W.lvl === 'site')) continue;
    var d = Math.hypot(p.u - W.u, p.v - W.v); if (d > 1.7 || d >= bd) continue;
    if (d > 0.45 && SJHouse3D.facing(W, p.u, p.v) > 42) continue;
    best = p; bd = d;
  }
  if (ctx.aim) { var h = ctx.hit(); if (h && h.object.userData.pk && h.distance < 2.6 && avail(h.object.userData.pk)) { best = h.object.userData.pk; bd = 0.1 } }
  if (!best) return null; var dd = DEFS[best.id];
  return { id: 'pk:' + best.key, label: best.label || ('Pick up ' + (dd.a || dd.name.toLowerCase())), d: bd - 0.3, run: function () { take(best) } };
}, { beach: true });

/* ---------- the drunk meter ---------- */
var DK = LS.get('sjH3Drunk', {}) || {};
var DECAY = 1 / 12;   /* per real minute */
function drunk(s) { s = s || me(); var x = DK[s] || { v: 0, t: Date.now() }; var dt = (Date.now() - x.t) / 60000; return Math.max(0, x.v - dt * DECAY) }
function setDrunk(v, why) {
  var s = me(), old = drunk(s); v = Math.max(0, Math.min(10, v)); DK[s] = { v: v, t: Date.now() }; LS.set('sjH3Drunk', DK);
  paintMeter(); emit('sj:drunk', { v: v, old: old, why: why || '' }); fire('drunk', { v: v, old: old, why: why });
  if (v >= 9 && old < 9) setTimeout(function () { say('Drink some water.', 3400) }, 900);
  else if (v > old && level(v) !== level(old) && v >= 3) setTimeout(function () { say(meterLine(v), 2200) }, 1700);
  var r = rec(); if (r) SJHouse3D.req();
}
var LEVELS = [[0, 'Sober'], [1.5, 'One in'], [3, 'Buzzed'], [5, 'Loose'], [7, 'Drunk'], [9, 'Hydrate']];
function level(v) { v = v == null ? drunk() : v; var l = LEVELS[0][1]; LEVELS.forEach(function (x) { if (v >= x[0]) l = x[1] }); return l }
/* aim wobble for throwing games: radians of yaw/pitch error at time t (seconds); 0 when sober or reduced motion */
function wobble(t, axis) { var v = drunk(); if (v < 2) return 0; var a = (v - 2) / 8 * 0.06; return a * (Math.sin(t * 1.7 + (axis ? 2.1 : 0)) * 0.7 + Math.sin(t * 3.1 + (axis ? 0.4 : 1.3)) * 0.3) }

/* ---------- quests ---------- */
var QD = {}, QORDER = [];   /* id → { id, t, n, reward, rn, hint, tag, line } */
var QS = LS.get('sjH3Quest', {}) || {};
function qrec(s) { s = s || me(); var q = QS[s]; if (!q || typeof q !== 'object' || !q.p) q = QS[s] = { p: {}, done: {}, seen: 0 }; return q }
function qsave() { LS.set('sjH3Quest', QS); paintQuests(); emit('sj:quest', qrec()) }
function define(id, o) {
  if (QD[id]) { Object.assign(QD[id], o); return QD[id] }
  QD[id] = Object.assign({ id: id, n: 1 }, o); if (o.first) QORDER.unshift(id); else QORDER.push(id); paintQuests(); return QD[id];
}
var PIN = null;   /* quest ids pinned to the top while a game runs */
function active() {
  var q = qrec(), out = [], seen = {};
  (PIN || []).forEach(function (id) { var d = QD[id]; if (d && !q.done[id] && out.length < 3) { out.push(d); seen[id] = 1 } });
  for (var i = 0; i < QORDER.length && out.length < 3; i++) { var d = QD[QORDER[i]]; if (!seen[d.id] && !q.done[d.id] && (!d.when || d.when())) out.push(d) } return out }
/* in a game (pong at the table, or anyone calling SJInv.game(true, ids)): hotbar folds away, the game's quests go first */
var GAME = { ext: null, pong: false };
function gameSet() {
  var on = !!(GAME.ext || GAME.pong), ids = GAME.ext ? GAME.ext.ids : GAME.pong ? ['pong', 'cups'] : null;
  if (hot) hot.classList.toggle('game', on); var st = stage(), wr = st && st.closest('.h3-wrap'); if (wr) wr.classList.toggle('hx-game', on);
  var k = (ids || []).join(); if (k !== (PIN || []).join()) { PIN = ids; paintQuests() }
}
setInterval(function () {
  var r = rec(), W = r && r.walk, G = window.SJPong && SJPong.game && SJPong.game(), p = false;
  if (W && !W.over && !W.beach && G && G.phase && G.phase !== 'over' && SJPong.TB) { var T = SJPong.TB; p = Math.abs(W.u - T.u) < 2.2 && W.v > T.v0 - 2.2 && W.v < T.v1 + 2.2 }
  if (p !== GAME.pong) { GAME.pong = p; gameSet() }
}, 400);
function progress(id, k) {
  var d = QD[id]; if (!d) return; var q = qrec(); if (q.done[id]) return;
  var v = Math.min(d.n, (q.p[id] || 0) + (k == null ? 1 : k)); q.p[id] = v;
  if (v >= d.n) return done(id);
  qsave(); bump(id);
}
function setProgress(id, v) { var d = QD[id]; if (!d) return; var q = qrec(); if (q.done[id]) return; if ((q.p[id] || 0) >= v) return; q.p[id] = Math.min(d.n, v); if (v >= d.n) return done(id); qsave(); bump(id) }
function done(id) {
  var d = QD[id]; if (!d) return; var q = qrec(); if (q.done[id]) return;
  q.done[id] = Date.now(); q.p[id] = d.n; qsave();
  var gift = d.reward && DEFS[d.reward] ? d.reward : null; if (gift) add(d.reward, d.rn || 1, null, true);
  toast('Done · ' + d.t, gift ? 'Got ' + (DEFS[gift].a || DEFS[gift].name.toLowerCase()) + '.' : (d.line || ''), gift);
  snd('quest'); SJ.buzz && SJ.buzz([10, 40, 10]); fire('quest', { id: id, who: me() });
}
function isDone(id) { return !!qrec().done[id] }

/* ---------- sound (only when the site's Night sounds are on; reuses 97g-in's context via SJIn.snd when we can) ---------- */
var ac = null;
function soundOn() { try { return !!(window.SJSound && SJSound.on()) } catch (e) { return false } }
function snd(kind) {
  if (!soundOn()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    var t = ac.currentTime + 0.01;
    function tone(f0, f1, dur, vol, type, t0) { var o = ac.createOscillator(), g = ac.createGain(), s = t0 || t; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + dur); o.connect(g); g.connect(ac.destination); o.start(s); o.stop(s + dur + 0.02) }
    if (kind === 'pick') { tone(520, 780, 0.09, 0.1, 'triangle'); tone(780, 1040, 0.08, 0.07, 'triangle', t + 0.06) }
    else if (kind === 'drop') tone(300, 160, 0.1, 0.1);
    else if (kind === 'quest') { tone(660, 660, 0.12, 0.09, 'triangle'); tone(880, 880, 0.12, 0.09, 'triangle', t + 0.1); tone(1320, 1320, 0.2, 0.07, 'triangle', t + 0.2) }
    else if (kind === 'sel') tone(1200, 1100, 0.03, 0.05, 'square');
    else if (kind === 'gulp') tone(180, 90, 0.14, 0.12);
  } catch (e) { }
}
function say(msg, ms) { if (window.SJIn && SJIn.say) SJIn.say(msg, ms); else if (SJ.toast) SJ.toast(msg) }

/* ---------- HUD ---------- */
var PHONE = !!(window.matchMedia && matchMedia('(max-width:560px)').matches);
var hud = null, hot = null, toastEl = null, open = LS.get('sjH3QOpen', PHONE ? 0 : 1) !== 0, lastStage = null;
function stage() { var w = document.getElementById('sjHouse3d'); return w && w.querySelector('.h3-stage') }
function build() {
  var st = stage(); if (!st) return false;
  if (hud && st.contains(hud) && hot && st.contains(hot)) return true;
  hud = document.createElement('div'); hud.className = 'hx-hud'; hud.hidden = true;
  hud.innerHTML = '<div class="hx-top"><span class="hx-clock" title="Time in the house (sleep moves it)"></span></div><button type="button" class="hx-meter tap" aria-label="Drunk meter"><span class="hx-mlab"></span><i class="hx-mbar"><i></i></i></button>' +
    '<div class="hx-q"><button type="button" class="hx-qh tap" aria-expanded="true"><b>Quests</b><span class="hx-qs"></span><span class="hx-qn"></span><i class="hx-qc" aria-hidden="true"></i></button><ol class="hx-ql"></ol></div>';
  hot = document.createElement('div'); hot.className = 'hx-hot'; hot.hidden = true; hot.setAttribute('role', 'toolbar'); hot.setAttribute('aria-label', 'Hotbar');
  toastEl = document.createElement('div'); toastEl.className = 'hx-toast'; toastEl.setAttribute('role', 'status');
  [hud, hot, toastEl].forEach(function (el) { el.addEventListener('pointerdown', function (e) { e.stopPropagation() }); st.appendChild(el) });
  hud.addEventListener('click', function (e) {
    e.stopPropagation();
    if (e.target.closest('.hx-qh')) { open = !open; LS.set('sjH3QOpen', open ? 1 : 0); paintQuests(); return }
    if (e.target.closest('.hx-meter')) { var v = drunk(); say(meterLine(v), 2600); return }
    var li = e.target.closest('[data-q]'); if (li) { var d = QD[li.dataset.q]; if (d && d.hint) say(d.hint, 3000) }
  });
  hot.addEventListener('click', function (e) {
    e.stopPropagation(); var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.bag != null) { openBag(); return }
    if (b.dataset.hand != null) { handMenu(); return }
    var i = +b.dataset.i, R = inv(); if (isNaN(i)) return;
    if (R.sel === i && R.hot[i]) use(R.hot[i].id); else { R.sel = i; snd('sel'); save(); selLine(R.hot[i]) }
  });
  /* long-press a slot → the bag sheet on that item */
  var lp = 0; hot.addEventListener('pointerdown', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; clearTimeout(lp); lp = setTimeout(function () { var x = inv().hot[+b.dataset.i]; if (x) { openBag(x.id); b._lp = 1 } }, 520) });
  hot.addEventListener('pointerup', function () { clearTimeout(lp) }); hot.addEventListener('pointerleave', function () { clearTimeout(lp) });
  hot.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b && b._lp) { b._lp = 0; e.stopImmediatePropagation() } }, true);
  paintHot(); paintQuests(); paintMeter(); return true;
}
function meterLine(v) {
  var l = level(v);
  return l === 'Sober' ? 'Sober.' : l === 'One in' ? 'One in.' : l === 'Buzzed' ? 'Buzzed. Maybe get a water.' : l === 'Loose' ? 'Loose. Eat something.' : l === 'Drunk' ? 'Drunk. Sit down.' : 'Drink some water.';
}
function paintMeter() {
  if (!hud) return; var v = drunk(), el = hud.querySelector('.hx-meter'), f = el.querySelector('.hx-mbar i');
  f.style.transform = 'scaleX(' + (v / 10).toFixed(3) + ')';
  el.dataset.l = v >= 9 ? 4 : v >= 7 ? 3 : v >= 5 ? 2 : v >= 3 ? 1 : 0;
  el.querySelector('.hx-mlab').textContent = level(v);
  el.setAttribute('aria-label', 'Drunk meter: ' + level(v) + ', ' + v.toFixed(1) + ' of 10');
}
function paintClock() {
  if (!hud) return; if (window.SJSleep) { var l = SJSleep.label(), ce = hud.querySelector('.hx-clock'); if (ce.textContent !== l) ce.textContent = l; return }
  var h = (SJHouse3D._S && SJHouse3D._S.sun) || 16, dk = document.documentElement.getAttribute('data-theme') === 'dark';
  var hh = Math.floor(h), mm = Math.round((h - hh) * 60), ap = hh >= 12 && hh < 24 ? 'PM' : 'AM', h12 = ((hh + 11) % 12) + 1;
  hud.querySelector('.hx-clock').textContent = dk ? 'Night' : h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
}
var bumpId = '';
function bump(id) { bumpId = id; paintQuests(); setTimeout(function () { bumpId = ''; }, 700) }
function paintQuests() {
  if (!hud) return; var q = qrec(), A = active(), tot = QORDER.length, dn = Object.keys(q.done).filter(function (k) { return QD[k] }).length;
  var box = hud.querySelector('.hx-q'); box.classList.toggle('shut', !open);
  hud.querySelector('.hx-qh').setAttribute('aria-expanded', open);
  hud.querySelector('.hx-qn').textContent = dn ? dn + ' done' : ''; hud.querySelector('.hx-qs').textContent = A[0] ? A[0].t + (A[0].n > 1 ? ' ' + (q.p[A[0].id] || 0) + '/' + A[0].n : '') : '';
  box.hidden = !tot;
  var h = A.map(function (d) {
    var p = q.p[d.id] || 0;
    return '<li data-q="' + esc(d.id) + '" class="' + (bumpId === d.id && !REDUCE ? 'bump' : '') + '"><span class="hx-qt">' + esc(d.t) + '</span>' + (d.n > 1 ? '<span class="hx-qp"><i style="transform:scaleX(' + (p / d.n).toFixed(3) + ')"></i></span><span class="hx-qk">' + p + '/' + d.n + '</span>' : '') + '</li>';
  }).join('') || '<li class="hx-qall">All done. Go outside.</li>';
  var ol = hud.querySelector('.hx-ql'); if (ol._h !== h) { ol._h = h; ol.innerHTML = h }
}
function paintHot() {
  if (!hot) return; var R = inv(), fine = FINE, hk = window.SJIn && SJIn.hand && SJIn.hand.kind, held = window.SJBar && SJBar.held;
  var h = (hk && held && held.kind ? '<button type="button" class="hx-hand tap" data-hand aria-label="In your hand: ' + esc(held.name) + '"><small>Hand</small><span>' + esc(String(held.name || '').replace(/\.$/, '')) + '</span></button>' : '') +
    R.hot.map(function (x, i) {
      var d = x && DEFS[x.id];
      return '<button type="button" class="hx-slot tap' + (i === R.sel ? ' sel' : '') + (x ? '' : ' empty') + '" data-i="' + i + '" aria-label="' + (d ? esc(d.name) + (x.n > 1 ? ' ×' + x.n : '') + (i === R.sel ? ', selected: tap to use' : '') : 'Empty slot') + '">' +
        (d ? icon(x) : '') + (x && x.n > 1 ? '<b class="hx-n">' + x.n + '</b>' : '') + (fine ? '<kbd>' + (i + 1) + '</kbd>' : '') + '</button>';
    }).join('') + '<button type="button" class="hx-slot hx-bagb tap" data-bag aria-label="Bag (' + R.bag.length + ' items)">' + '<svg viewBox="0 0 24 24" class="hx-ic" aria-hidden="true">' + IC.bag + '</svg>' + (R.bag.length ? '<b class="hx-n">' + R.bag.length + '</b>' : '') + (fine ? '<kbd>B</kbd>' : '') + '</button>';
  if (hot._h !== h) { hot._h = h; hot.innerHTML = h }
  var x = R.hot[R.sel], d = x && DEFS[x.id];
  hot.dataset.tip = d ? d.name + (d.use ? (FINE ? ' · ' + (R.sel + 1) + ' again to use' : ' · tap again to use') : '') : '';
}
function selLine(x) { var d = x && DEFS[x.id]; if (d) say(d.name + (d.use ? ' · ' + (FINE ? 'press ' + (inv().sel + 1) + ' again' : 'tap again') + ' to ' + String(d.verb || 'use').toLowerCase() : ''), 1500) }
function flashSlot(id) {
  if (!hot) return; var R = inv(), i = -1; R.hot.forEach(function (x, k) { if (x && x.id === id && i < 0) i = k });
  var el = i >= 0 ? hot.querySelector('[data-i="' + i + '"]') : hot.querySelector('[data-bag]'); if (!el || REDUCE) return;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}
var tT = 0;
function toast(t, sub, gift) {
  if (!build()) { say(t); return }
  toastEl.innerHTML = '<span class="hx-tk">Quest</span><b>' + esc(t.replace(/^Done · /, '')) + '</b>' + (sub ? '<span class="hx-ts">' + (gift ? icon({ id: gift }, 'hx-ic sm') : '') + esc(sub) + '</span>' : '');
  toastEl.classList.remove('on'); void toastEl.offsetWidth; toastEl.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { toastEl.classList.remove('on') }, 3600);
}
/* show / hide with the walk; one cheap check per frame from a hook (no extra frames) */
var shown = null;
SJHouse3D.hook(function (r) {
  var on = inWalk(r) && !r.ginPanel;
  if (on && !build()) return false;
  if (on !== shown) {
    shown = on; if (hud) hud.hidden = !on; if (hot) hot.hidden = !on;
    var wr = r.stage && r.stage.closest('.h3-wrap'); if (wr) wr.classList.toggle('hx-on', on);
    if (on) { paintHot(); paintQuests(); paintMeter(); paintClock(); PK.forEach(function (p) { place(r, p) }); adopt() }
  }
  if (r !== lastStage) { lastStage = r; PK.forEach(function (p) { place(r, p) }) }
  return false;
});
/* keep the stack clear of the stop caption (phones: the caption is full width, 1–3 lines) */
function placeHud() {
  var st = stage(), cap = st && st.querySelector('.h3-wtop'); if (!hud || !cap) return;
  var sr = st.getBoundingClientRect(), cr = cap.getBoundingClientRect(), hr = hud.getBoundingClientRect(), top = 60;
  var cbot = Math.max(cr.bottom, cr.top + (cap.scrollHeight || 0));   /* a wrapped caption can spill past its box */
  if (cr.width && cr.right > sr.right - (hr.width || 232) - 12) top = Math.max(top, Math.round(cbot - sr.top + 6));
  var mm = st.querySelector('.mm-wrap');   /* phones: the full-width stack starts under the minimap, not on it */
  if (mm && hr.left < sr.left + 100) { var mr = mm.getBoundingClientRect(); if (mr.width) top = Math.max(top, Math.round(mr.bottom - sr.top + 6)) }
  if (hud._top !== top) { hud._top = top; hud.style.top = top + 'px' }
  var cb = Math.round(cr.bottom - sr.top + 8); if (cr.width && st._hxc !== cb) { st._hxc = cb; st.style.setProperty('--cap-b', cb + 'px') }
  var hb = Math.round(top + (hud.offsetHeight || 0) + 8); if (st._hxb !== hb) { st._hxb = hb; st.style.setProperty('--hx-b', hb + 'px') }
}
/* the 97f 'Left behind' finds chip joins the stack (it used to sit under the stop caption, top left) */
function adopt() { var st = stage(), ch = st && st.querySelector('.ff-chip'), top = hud && hud.querySelector('.hx-top'); if (ch && top && ch.parentNode !== top) top.insertBefore(ch, top.firstChild) }
/* slow ticks: meter decay, respawns, pickup visibility, the hand chip (4×/s, only in the walk) */
setInterval(function () {
  var r = rec(); if (!r || !inWalk(r) || document.hidden) return;
  paintMeter(); paintClock(); paintHot(); adopt(); placeHud();
  PK.forEach(function (p) { vis(r, p) });
  if (hud && r.ginPanel && !hud.hidden) { hud.hidden = true; hot.hidden = true; shown = false }
}, 250);

/* ---------- keys: 1–6 pick a slot (again = use), B bag, G drop, X use ---------- */
SJHouse3D.key(function (e, down) {
  var r = rec(); if (!r || !inWalk(r)) return false;
  var k = e.key;
  if (r.ginPanel) { if (r.ginPanel === 'bag' && (k === 'b' || k === 'B') && !(e.target.closest && e.target.closest('input,textarea'))) { if (down && !e.repeat && window.SJIn) SJIn.panel.close(); return true } return false }   /* B again closes the bag */
  if (/^[1-6]$/.test(k)) { if (down && !e.repeat) { var i = +k - 1, R = inv(); if (R.sel === i && R.hot[i]) use(R.hot[i].id); else { R.sel = i; snd('sel'); save(); selLine(R.hot[i]) } } return true }
  if (k === 'b' || k === 'B') { if (down && !e.repeat) openBag(); return true }
  if (k === 'g' || k === 'G') { if (down && !e.repeat) dropSel(); return true }
  if ((k === 'x' || k === 'X') && window.SJNpcs && SJNpcs.inReach && SJNpcs.inReach()) return false;   /* someone in arm's reach: X is a punch (97j) */
  if (k === 'x' || k === 'X') { if (down && !e.repeat) { var x = inv().hot[inv().sel]; if (x) use(x.id) } return true }
  return false;
});

/* ---------- the bag sheet (uses 97g-in's shared panel) ---------- */
var bagSel = null, bagMode = '';
function openBag(focus) {
  if (!window.SJIn || !SJIn.panel) return; bagSel = focus || null; bagMode = '';
  SJIn.panel.open('bag', {
    title: function () { return bagMode === 'give' ? 'Give ' + (DEFS[bagSel] ? DEFS[bagSel].name : '') + ' to…' : bagSel && DEFS[bagSel] ? DEFS[bagSel].name : 'Your bag' },
    line: function () {
      if (bagMode === 'give') return 'It goes in their bag on this device.';
      if (bagSel && DEFS[bagSel]) return DEFS[bagSel].desc || '';
      var R = inv(), n = R.hot.filter(Boolean).length + R.bag.length; return n ? n + ' things. Pick one.' : 'Empty. Things you pick up land here.';
    },
    chips: function () {
      if (bagMode === 'give') return SJ.T.people.filter(function (p) { return p.slug !== me() && (p.slug || p.id) !== me() }).map(function (p) { var s = p.slug || p.id; return { k: 'to:' + s, label: p.name, sw: p.color } }).concat([{ k: 'back', label: 'Back' }]);
      if (bagSel && DEFS[bagSel] && count(bagSel)) {
        var d = DEFS[bagSel], R = inv(), onHot = R.hot.some(function (x) { return x && x.id === bagSel });
        return [{ k: 'use', label: d.verb || 'Use', pri: 1, off: !d.use }, { k: onHot ? 'tobag' : 'tohot', label: onHot ? 'Into the bag' : 'Onto the hotbar' }, { k: 'drop', label: 'Drop it' }, { k: 'give', label: 'Give…' }, { k: 'back', label: 'All items' }];
      }
      var R2 = inv(), all = R2.hot.filter(Boolean).concat(R2.bag), seen = {};
      return all.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true }).map(function (x) { return { k: 'it:' + x.id, label: DEFS[x.id].name + (count(x.id) > 1 ? ' ×' + count(x.id) : ''), sw: DEFS[x.id].color, img: window.SJHand && SJHand.thumb ? SJHand.thumb(x.id) : '' } });
    },
    pick: function (k) {
      if (k === 'back') { if (bagMode) bagMode = ''; else bagSel = null; SJIn.panel.paint(); return }
      if (k.indexOf('it:') === 0) { bagSel = k.slice(3); SJIn.panel.paint(); return }
      if (k.indexOf('to:') === 0) { var to = k.slice(3), id = bagSel; if (give(id, to)) { say('Gave ' + nameOf(to) + ' ' + (DEFS[id].a || DEFS[id].name.toLowerCase()) + '.', 2200) } bagMode = ''; if (!count(id)) bagSel = null; SJIn.panel.paint(); return }
      var id2 = bagSel; if (!id2) return;
      if (k === 'use') { SJIn.panel.close(true); use(id2); return }
      if (k === 'drop') { SJIn.panel.close(true); drop(id2); return }
      if (k === 'give') { bagMode = 'give'; SJIn.panel.paint(); return }
      if (k === 'tohot' || k === 'tobag') { moveSlot(id2, k === 'tohot'); SJIn.panel.paint(); return }
    },
    close: function () { bagSel = null; bagMode = '' }
  });
}
function moveSlot(id, toHot) {
  var R = inv();
  if (toHot) { var bi = -1; R.bag.forEach(function (x, i) { if (x.id === id && bi < 0) bi = i }); if (bi < 0) return; var hi = R.hot.indexOf(null); if (hi < 0) hi = R.sel; var out = R.hot[hi]; R.hot[hi] = R.bag.splice(bi, 1)[0]; if (out) R.bag.push(out); R.sel = hi }
  else { if (R.bag.length >= BAG) { say('Bag\'s full.'); return } var i = -1; R.hot.forEach(function (x, k) { if (x && x.id === id && i < 0) i = k }); if (i < 0) return; R.bag.push(R.hot[i]); R.hot[i] = null }
  save();
}
/* the drink in your hand (97g-in-bar): give it to someone / pour it out */
function handMenu() {
  var held = window.SJBar && SJBar.held; if (!held || !held.kind || !window.SJIn) return;
  SJIn.panel.open('hand', {
    title: function () { return String(held.name || 'Your drink').replace(/\.$/, '') },
    line: function () { return 'In your hand. Sip it, hand it to someone, or pour it out.' },
    chips: function () { return [{ k: 'sip', label: 'Sip', pri: 1 }].concat(SJ.T.people.filter(function (p) { return (p.slug || p.id) !== me() }).map(function (p) { return { k: 'to:' + (p.slug || p.id), label: p.name, sw: p.color } }).concat([{ k: 'pour', label: 'Pour it out' }])) },
    pick: function (k) {
      var r = rec(); SJIn.panel.close(true); if (!r) return;
      var nm = String(held.name || '').replace(/\.$/, '');
      if (k === 'sip') { if (window.SJBar && SJBar.sip) SJBar.sip(); return }
      if (k === 'pour') { SJIn.hand.set(r, null); held.kind = null; say('Poured out.', 1400); fire('pour', { name: nm }); return }
      var to = k.slice(3); SJIn.hand.set(r, null); held.kind = null;
      fire('handoff', { name: nm, to: to, who: me() }); say('Handed ' + nameOf(to) + ' the ' + nm.replace(/^Double /, 'double ').toLowerCase().replace(/^tito's/, 'Tito\'s') + '.', 2400);
    }
  });
}

/* ---------- the house clock: sun hour (71h S.sun), moved by sleeping ---------- */
function clock() { return (SJHouse3D._S && SJHouse3D._S.sun) || 16 }
function setClock(h) { h = ((h % 24) + 24) % 24; SJHouse3D.sun(h); try { SJ.LS.set('sjH3Sun', Math.round(h)) } catch (e) { } paintClock(); emit('sj:clock', h) }

/* ---------- public API ---------- */
window.SJInv = {
  def: function (id, o) { DEFS[id] = Object.assign({ id: id, name: id, icon: 'dot', color: '#9AA0A6' }, DEFS[id] || {}, o); paintHot(); return DEFS[id] },
  repaint: function () { paintHot() }, get: function (id) { return DEFS[id] }, defs: DEFS,
  add: function (id, n, who) { return add(id, n, who) }, has: function (id, who) { return count(id, who) }, count: count,
  remove: function (id, n, who) { return remove(id, n, who) }, use: use, drop: drop, give: give, on: on,
  spawn: spawn, pickups: function () { return PK }, picked: function (k) { return pickedBy(k) },
  list: function (who) { var R = inv(who); return R.hot.concat(R.bag).filter(Boolean).map(function (x) { return { id: x.id, n: x.n } }) },
  selected: function () { var x = inv().hot[inv().sel]; return x ? x.id : null },
  game: function (on, ids) { GAME.ext = on ? { ids: ids || null } : null; gameSet() },
  open: openBag, icon: icon, IC: IC, say: say, snd: snd, mat: gmat, geo: ggeo, me: me, rec: rec, inHouse: inHouse, inWalk: inWalk,
  _reset: function (who) { who = who || me(); delete store[who]; delete picked[who]; delete drops[who]; LS.set('sjH3Inv', store); LS.set('sjH3Picked', picked); LS.set('sjH3Drops', drops); loadDrops(); save() }
};
window.SJQuest = {
  ids: function () { return QORDER.slice() },
  define: define, progress: progress, set: setProgress, done: done, isDone: isDone, active: function () { return active().map(function (d) { return d.id }) },
  get: function (id) { return QD[id] }, state: function () { return qrec() }, toast: toast, repaint: function () { paintQuests() },   /* 97h-sys-health: a quest's when() changed (failed) */
  _reset: function (who) { delete QS[who || me()]; qsave() }
};
window.SJDrunk = {
  get: function () { return drunk() }, level: function () { return drunk() / 10 }, label: function () { return level() }, set: function (v, why) { setDrunk(v, why) },
  add: function (n, why) { setDrunk(drunk() + (n == null ? 1 : n), why || 'drink') }, sober: function (n, why) { setDrunk(drunk() - (n == null ? 1 : n), why || 'water') },
  wobble: wobble, line: function () { return meterLine(drunk()) }, on: function (fn) { on('drunk', fn) }
};
window.SJClock = { get: clock, set: setClock };
document.addEventListener('sj:who', function () { loadDrops(); paintHot(); paintQuests(); paintMeter(); var r = rec(); if (r) PK.forEach(function (p) { vis(r, p) }) });
loadDrops();
(window.SJSysQ || []).forEach(function (f) { try { f() } catch (e) { console.warn('SJSysQ', e) } });
window.SJSysQ = { push: function (f) { try { f() } catch (e) { console.warn('SJSysQ', e) } } };
emit('sj:sys-ready', {});
