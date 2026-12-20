/* 97h-games-0core: shared bits for the yard games (Team 21 / Solo 10 pong, pool pong on the float).
   - people(): the 12 from the trip as { slug, name, color }; you first if picked. skill(slug): a fixed per-person shooting
     skill (0.24..0.5) + a one-word read ("Ringer", "Steady", "Streaky", "Liability").
   - figure(r): a low-poly person (shirt in their trip colour, name tag in their colour). Shared geometry, one shirt
     material per figure, tag canvas drawn once per game (never per frame). fig.set(person), fig.throw(), fig.cheer().
   - board: one small scoreboard in the stage (top-centre), DOM only, painted on change.
   - hooks into r3-sys when it's there (drunk meter / quests / inventory), silent no-ops when it isn't:
     drink(n, what) · water(n) · quest(id, n) · tipsy() 0..1 (for aim wobble).
   - arc: a dotted arc preview (one InstancedMesh of 22 dots, positions rewritten in place, no allocation).
   - record: W-L per opponent in localStorage sjH3Pong (per device, per person playing).
   API window.SJGames. House frame: u across (x), v front→back (z = -v), metres. */
var SJ = window.SJ; if (!SJ) return;
var REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

function first(n) { n = String(n || ''); return /^Anna /.test(n) ? n : n.split(' ')[0] }
function people() {
  var me = SJ.who && SJ.who(), L = ((SJ.T && SJ.T.people) || []).map(function (p) { return { slug: p.slug, name: first(p.name), color: (SJ.PBY && SJ.PBY[p.slug] && SJ.PBY[p.slug].color) || p.color || '#7A8A99' } });
  L.sort(function (a, b) { return (a.slug === me ? -1 : 0) - (b.slug === me ? -1 : 0) });
  return L;
}
function meP() { var me = SJ.who && SJ.who(), L = people(); for (var i = 0; i < L.length; i++) if (L[i].slug === me) return L[i]; return { slug: 'you', name: 'You', color: '#E8705A' } }
function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0) / 4294967296 }
var READ = ['Liability', 'Streaky', 'Steady', 'Ringer'];
function skill(slug) { var k = hash('pong:' + slug); return { p: window.SJMaster && SJMaster.on() ? 0.5 + k * 0.35 : 0.16 + k * 0.42, read: READ[Math.min(3, Math.floor(k * 4))] } }
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a }

/* ---------- r3-sys hooks (drunk meter, quests, inventory): whatever exists, else nothing ---------- */
function D() { return window.SJDrunk || null }
function drink(n, what) { var d = D(); try { if (d && d.add) d.add(n == null ? 0.6 : n, what || 'pong') } catch (e) { } }
function water(n) { var d = D(); try { if (d) { if (d.sober) d.sober(n || 1.5); else if (d.add) d.add(-(n || 1.5), 'water') } } catch (e) { } }
function tipsy() { var d = D(); try { return d && d.level ? Math.max(0, Math.min(1, +d.level() || 0)) : 0 } catch (e) { return 0 } }
/* aim error in radians from r3-sys (0 when sober); axis 0 = sideways, 1 = distance */
function wobble(t, axis) { var d = D(); try { return d && d.wobble ? +d.wobble(t, axis) || 0 : 0 } catch (e) { return 0 } }
function quest(id, n) { var q = window.SJQuest; try { if (q && q.progress) q.progress(id, n == null ? 1 : n) } catch (e) { } }
function give(id, n) { var I = window.SJInv; try { if (I && I.add) I.add(id, n || 1) } catch (e) { } }

/* ---------- W-L per opponent ---------- */
var REC_K = 'sjH3Pong';
function recLoad() { try { return JSON.parse(localStorage.getItem(REC_K) || '{}') || {} } catch (e) { return {} } }
function recAdd(opps, won, game) { var r = recLoad(), me = ((SJ.who && SJ.who()) || 'you') + (game === 'pool' ? '/pool' : ''), m = r[me] = r[me] || {}; opps.forEach(function (s) { var x = m[s] = m[s] || [0, 0]; x[won ? 0 : 1]++ }); m._last = { opps: opps, won: won ? 1 : 0 }; try { localStorage.setItem(REC_K, JSON.stringify(r)) } catch (e) { } }
function recGet(game) { var r = recLoad(); return r[((SJ.who && SJ.who()) || 'you') + (game === 'pool' ? '/pool' : '')] || {} }

/* ---------- how drunk everyone else is: 0..1 per slug, decays ~0.1 per 10 min; you = SJDrunk ---------- */
var DRK_K = 'sjH3Drunk', drk = (function () { try { return JSON.parse(localStorage.getItem(DRK_K) || '{}') || {} } catch (e) { return {} } })();
function lvl(slug) {
  var me = SJ.who && SJ.who(); if (slug && slug === me) return tipsy();
  var d = drk[slug]; if (!d) return 0; return Math.max(0, Math.min(1, d[0] - (Date.now() - d[1]) / 6e6));
}
function sip(slug, n) { if (!slug) return; var me = SJ.who && SJ.who(); if (slug === me) { drink(n); return } drk[slug] = [Math.max(0, Math.min(1, lvl(slug) + (n == null ? 0.1 : n))), Date.now()]; try { localStorage.setItem(DRK_K, JSON.stringify(drk)) } catch (e) { } repaintTags(slug) }

/* ---------- the pong ladder: Elo per person, kept per device for whoever is playing. Everyone else starts where their
   aim puts them; you start near the bottom and climb by beating people above you. ---------- */
var LAD_K = 'sjH3Ladder', LAD_Q = 'sjH3LadderPool';   /* pool pong has its own ratings */
function ladLoad(g) { try { return JSON.parse(localStorage.getItem(g === 'pool' ? LAD_Q : LAD_K) || '{}') || {} } catch (e) { return {} } }
function ladder(game) {
  var all = ladLoad(game), me = (SJ.who && SJ.who()) || 'you', m = all[me] || {};
  return people().map(function (p) { var r = m[p.slug]; if (r == null) r = p.slug === me ? 880 : Math.round(1000 + (skill(p.slug).p - 0.37) * 900); return { slug: p.slug, name: p.name, color: p.color, r: r, me: p.slug === me, w: (m._w || {})[p.slug] || 0 } })
    .sort(function (a, b) { return b.r - a.r || (a.me ? 1 : -1) }).map(function (x, i) { x.rank = i + 1; return x });
}
function ladAdd(us, them, won, game) {   /* us/them: arrays of slugs (yours first); returns { from, to, d } for you */
  var all = ladLoad(game), me = (SJ.who && SJ.who()) || 'you', L = ladder(game), R = {}; L.forEach(function (x) { R[x.slug] = x.r });
  var before = L.filter(function (x) { return x.me })[0], avg = function (a) { return a.reduce(function (t, s) { return t + (R[s] || 1000) }, 0) / a.length };
  var ex = 1 / (1 + Math.pow(10, (avg(them) - avg(us)) / 400)), d = Math.round(40 * ((won ? 1 : 0) - ex));
  var m = all[me] = all[me] || {}; Object.keys(R).forEach(function (s) { if (m[s] == null) m[s] = R[s] });
  us.forEach(function (s) { m[s] = (m[s] || 1000) + d }); them.forEach(function (s) { m[s] = (m[s] || 1000) - d });
  if (won) { m._w = m._w || {}; them.forEach(function (s) { m._w[s] = (m._w[s] || 0) + 1 }) }
  try { localStorage.setItem(game === 'pool' ? LAD_Q : LAD_K, JSON.stringify(all)) } catch (e) { }
  var after = ladder(game).filter(function (x) { return x.me })[0];
  return { from: before ? before.rank : 0, to: after ? after.rank : 0, d: d, r: after ? after.r : 0 };
}

/* ---------- the NPCs: everyone in the house as the game plays them. Their real throws against you count, and they play each
   other: 60 games to start with, then one every 45 s while you're in the walk. localStorage sjH3Npc { me: { p: { slug: {t,h,g,w} }, q } };
   Elo is the ladder's. On this device only. ---------- */
var NPC_K = 'sjH3Npc', NPCM = null;
function npcAll() { if (!NPCM) { try { NPCM = JSON.parse(localStorage.getItem(NPC_K) || '{}') || {} } catch (e) { NPCM = {} } } return NPCM }
function npcMe(game) { var a = npcAll(), me = (SJ.who && SJ.who()) || 'you', m = a[me] = a[me] || {}, k = game === 'pool' ? 'q' : 'p'; return (m[k] = m[k] || {}) }
var npcT = 0;
function npcSave() { clearTimeout(npcT); npcT = setTimeout(function () { try { localStorage.setItem(NPC_K, JSON.stringify(npcAll())) } catch (e) { } try { document.dispatchEvent(new CustomEvent('sj:npc')) } catch (e) { } }, 400) }
function npcAdd(game, slug, o) { var m = npcMe(game), x = m[slug] = m[slug] || { t: 0, h: 0, g: 0, w: 0 }; Object.keys(o).forEach(function (f) { x[f] = (x[f] || 0) + o[f] }); npcSave() }
function npcSim(game, n) {
  var all = ladLoad(game), me = (SJ.who && SJ.who()) || 'you', m = all[me] = all[me] || {}, L = people().filter(function (p) { return p.slug !== me }); if (L.length < 2) return;
  ladder(game).forEach(function (x) { if (m[x.slug] == null) m[x.slug] = x.r });
  for (var i = 0; i < n; i++) {
    shuffle(L); var a = L[0].slug, b = L[1].slug, pr = [a, b].map(function (s) { return (0.16 + hash('pong:' + s) * 0.42) * (game === 'pool' ? 0.9 : 1) }), h = [0, 0], t = [0, 0], g = 0, cups = 10;
    while (h[0] < cups && h[1] < cups && g < 400) { var k = Math.floor(g / 2) % 2; t[k]++; if (Math.random() < pr[k]) h[k]++; g++ }
    var won = h[0] >= cups ? 1 : 0; npcAdd(game, a, { t: t[0], h: h[0], g: 1, w: won }); npcAdd(game, b, { t: t[1], h: h[1], g: 1, w: 1 - won });
    var d = Math.round(24 * (won - 1 / (1 + Math.pow(10, (m[b] - m[a]) / 400)))); m[a] += d; m[b] -= d;
  }
  try { localStorage.setItem(game === 'pool' ? LAD_Q : LAD_K, JSON.stringify(all)) } catch (e) { }
}
function npcRows(game) {   /* Elo order */
  var m = npcMe(game); if (!Object.keys(m).length) npcSim(game, 60); m = npcMe(game);
  return ladder(game).filter(function (x) { return !x.me }).map(function (x) { var s = m[x.slug] || {}; return { slug: x.slug, name: x.name, color: x.color, r: x.r, p: { g: s.g || 0, w: s.w || 0, t: s.t || 0, h: s.h || 0 } } });
}
/* (no simulated NPC games: friends' records only come from what they really played) */

/* ---------- your stats (pong table + pool pong), synced so the leaderboard shows everyone's real numbers.
   localStorage sjH3Stats {slug: S}; KV lpg_<slug> = the same numbers packed (stEnc; debounced; only your own key, only once you've picked who you are).
   S = { p: pong {g games, w wins, t throws, h hits, c cups, s streak, b best streak, e electricity, bn bounces, sw swats, i islands, rr re-racks},
         q: pool pong {g, w, t, h, c, s, b}, r: your ladder rating, u: updated ms } ---------- */
var ST_K = 'sjH3Stats', KVS = (SJ.T && SJ.T.votes_store) || { base: 'https://keyvalue.immanuel.co/api/KeyVal', app: 'va3p6x28' };
function stAll() { try { return JSON.parse(localStorage.getItem(ST_K) || '{}') || {} } catch (e) { return {} } }
/* the extras: roof = a finished rooftop run (ms, keeps the best), ko = knockouts (adds) */
function stX(k, n) {
  var me = (SJ.who && SJ.who()) || 'you', a = stAll(), m = a[me] = a[me] || {}, x = m.x = m.x || {};
  if (k === 'roof') { if (!(n > 0) || (x.roof && x.roof <= n)) return; x.roof = Math.round(n) } else if (k === 'king' || k === 'pking' || k === 'mast') { if ((x[k] || 0) >= n) return; x[k] = n } else x[k] = (x[k] || 0) + (n || 1);
  m.u = Date.now(); try { localStorage.setItem(ST_K, JSON.stringify(a)) } catch (e) { }
  if (SJ.who && SJ.who()) { clearTimeout(stT); stT = setTimeout(stPush, 4000) }
  try { document.dispatchEvent(new CustomEvent('sj:stats', { detail: { x: k } })) } catch (e) { }
}
/* a PB set before times were shared counts too */
function roofOld() { try { var me = SJ.who && SJ.who(), b = me && (JSON.parse(localStorage.getItem('sjParkour_v2') || '{}')[me] || {}).best; if (b) stX('roof', b) } catch (e) { } }
document.addEventListener('sj:world', function (e) { var d = e.detail || {}; if (d.id === 'parkour' && d.ev === 'finish') stX('roof', d.best || d.ms) });
document.addEventListener('sj:who', roofOld); setTimeout(roofOld, 3000);
function stMine() { var me = (SJ.who && SJ.who()) || 'you', a = stAll(), m = a[me] || {}; m.p = m.p || {}; m.q = m.q || {}; m.x = m.x || {}; return m }
var stT = 0;
function stAdd(game, patch) {   /* game 'pong' | 'pool'; patch: counters to add, plus won:true/false to close a game */
  var me = (SJ.who && SJ.who()) || 'you', a = stAll(), m = a[me] = a[me] || {}, k = game === 'pool' ? 'q' : 'p', x = m[k] = m[k] || {};
  Object.keys(patch || {}).forEach(function (f) { if (f !== 'won') x[f] = (x[f] || 0) + (+patch[f] || 0) });
  if (patch && patch.won != null) { x.g = (x.g || 0) + 1; if (patch.won) { x.w = (x.w || 0) + 1; x.s = (x.s || 0) + 1; x.b = Math.max(x.b || 0, x.s) } else x.s = 0 }
  var L = ladder(game).filter(function (y) { return y.me })[0]; if (L && x.g) m[k === 'q' ? 'rq' : 'r'] = L.r; m.u = Date.now();
  try { localStorage.setItem(ST_K, JSON.stringify(a)) } catch (e) { }
  if (SJ.who && SJ.who()) { clearTimeout(stT); stT = setTimeout(stPush, 4000) }
  try { document.dispatchEvent(new CustomEvent('sj:stats', { detail: { game: game } })) } catch (e) { }
}
/* the KV store refuses JSON in its URL (400 on ':' and '"'), so a record goes up as plain base36 numbers joined by '-':
   1-<rating>-<8 pong counters…>. ST_F is the order; only ever add to the end. Several devices merge by the larger number. */
var ST_F = [['', 'r'], ['p', 'g'], ['p', 'w'], ['p', 't'], ['p', 'h'], ['p', 'c'], ['p', 's'], ['p', 'b'], ['p', 'e'], ['p', 'bn'], ['p', 'sw'], ['p', 'i'], ['p', 'rr'],
  ['q', 'g'], ['q', 'w'], ['q', 't'], ['q', 'h'], ['q', 'c'], ['q', 's'], ['q', 'b'], ['x', 'roof'], ['x', 'ko'], ['x', 'king'], ['', 'rq'], ['x', 'pking'], ['x', 'perf'], ['x', 'mast']];   /* x.roof = best rooftop run (ms, lower wins), x.ko = knockouts */
function stGet(m, f) { var o = f[0] ? m && m[f[0]] : m; return Math.max(0, Math.round(+(o && o[f[1]]) || 0)) }
function stEnc(m) { return '1-' + ST_F.map(function (f) { return stGet(m, f).toString(36) }).join('-') }
function stDec(t) {
  if (typeof t !== 'string' || t.slice(0, 2) !== '1-') return null; var a = t.split('-').slice(1), m = { p: {}, q: {}, x: {} };
  ST_F.forEach(function (f, i) { var n = parseInt(a[i] || '0', 36) || 0; if (f[0]) m[f[0]][f[1]] = n; else m[f[1]] = n }); return m;
}
function stMerge(a, b) {
  var o = { p: {}, q: {}, x: {} };
  ST_F.forEach(function (f) { var x = stGet(a, f), y = stGet(b, f), n = f[1] === 'roof' ? (x && y ? Math.min(x, y) : x || y) : Math.max(x, y); if (f[0]) o[f[0]][f[1]] = n; else o[f[1]] = n });
  [['p', 'r'], ['q', 'rq']].forEach(function (x) { o[x[1]] = (stGet(b, [x[0], 'g']) > stGet(a, [x[0], 'g']) ? b : a)[x[1]] || o[x[1]] || 0 });   /* rating comes from whichever device has played more */
  return o;
}
function stFetch(slug) {   /* → record or null (nothing saved yet); rejects when the store can't be reached */
  return (SJ.kvFetch || fetch)(KVS.base + '/GetValue/' + KVS.app + '/' + encodeURIComponent('lpg_' + slug), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (t) { return stDec(t) });
}
var stTry = 0;
function stPush() {   /* read yours back first, so a new phone never wipes what another device saved */
  var me = SJ.who && SJ.who(); if (!me) return;
  stFetch(me).then(function (srv) {
    if ((SJ.who && SJ.who()) !== me) return; stTry = 0;
    var a = stAll(), had = stEnc(a[me] || {}), m = stMerge(a[me] || {}, srv || {}), v = stEnc(m);
    if (v !== had) { a[me] = m; try { localStorage.setItem(ST_K, JSON.stringify(a)) } catch (e) { } try { document.dispatchEvent(new CustomEvent('sj:stats', { detail: { sync: 1 } })) } catch (e) { } }
    if (v === stEnc({}) || v === stEnc(srv || {})) return;
    return fetch(KVS.base + '/UpdateValue/' + KVS.app + '/' + encodeURIComponent('lpg_' + me) + '/' + v, { method: 'POST', mode: 'no-cors' });
  }).catch(function () { if (stTry++ < 4) { clearTimeout(stT); stT = setTimeout(stPush, 20000 * stTry) } });
}
document.addEventListener('sj:who', function () { stTry = 0; clearTimeout(stT); stT = setTimeout(stPush, 5000) });
setTimeout(function () { if (SJ.who && SJ.who()) stPush() }, 9000);
var stCache = null, stAt = 0;
function stBoard(cb) {   /* everyone's stats: yours from this device, the rest from KV (cached 60 s). cb(rows) may be called twice (local first, then synced) */
  var me = SJ.who && SJ.who(), P = people();
  function rows(remote) {
    return P.map(function (p) { var m = p.slug === me ? stMine() : (remote && remote[p.slug]) || null; return { slug: p.slug, name: p.name, color: p.color, me: p.slug === me, s: m } });
  }
  cb(rows(stCache));
  if (stCache && Date.now() - stAt < 60000) return;
  var got = {}, n = 0;
  P.forEach(function (p) {
    if (p.slug === me) { if (++n === P.length) done(); return }
    stFetch(p.slug).then(function (v) { if (v) got[p.slug] = v }).catch(function () { if (stCache && stCache[p.slug]) got[p.slug] = stCache[p.slug] }).then(function () { if (++n === P.length) done() });
  });
  function done() { stCache = got; stAt = Date.now(); REAL = {}; rows(got).forEach(function (x) { var p = x.s && x.s.p; if (!x.me && p && p.g) REAL[x.slug] = (p.w || 0) + '–' + (p.g - (p.w || 0)) }); TAGS.forEach(function (f) { f.lq = -1 }); repaintTags(); cb(rows(got)) }
}

/* ---------- figures ---------- */
var TAGS = [], REAL = {};   /* slug → their real pong W–L (synced), shown on their name tag */
function repaintTags(slug) { TAGS.forEach(function (f) { if (f.p && (!slug || f.p.slug === slug)) f.paintTag() }) }
setInterval(function () { repaintTags() }, 20000);
function figGeo(r) {
  if (r.gmFigG) return r.gmFigG; var T = r.T;
  var arm = new T.CapsuleGeometry(0.042, 0.42, 3, 8); arm.translate(0, -0.25, 0);
  var hair = new T.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  r.gmFigG = { torso: new T.CapsuleGeometry(0.155, 0.42, 4, 12), head: new T.SphereGeometry(0.112, 16, 10), hair: hair, leg: new T.CylinderGeometry(0.062, 0.055, 0.78, 10), arm: arm, shoe: new T.BoxGeometry(0.09, 0.06, 0.22) };
  return r.gmFigG;
}
function figMat(r, k, c, o) { r.gmMats = r.gmMats || {}; if (r.gmMats[k]) return r.gmMats[k]; o = o || {}; var m = new r.T.MeshStandardMaterial({ color: c, roughness: o.r || 0.75 }); r.gmMats[k] = m; return m }
var SKIN = ['#E9C3A0', '#C99A78', '#A87452', '#8A5A3C', '#D8AE8A'], HAIR = ['#2A1D16', '#4A3222', '#1A1A1A', '#8A6A44', '#3A2A1E'], SHORTS = ['#2D3440', '#6C7A86', '#E9E2D0', '#3E5A74', '#1F2A24'];
function figure(r) {
  var T = r.T, G = figGeo(r), g = new T.Group(); g.visible = false;
  var shirt = new T.MeshStandardMaterial({ color: '#888888', roughness: 0.72 });
  var body = new T.Mesh(G.torso, shirt); body.position.y = 1.13; g.add(body);
  var head = new T.Mesh(G.head, figMat(r, 'skin0', SKIN[0])); head.position.y = 1.6; g.add(head);
  var hair = new T.Mesh(G.hair, figMat(r, 'hair0', HAIR[0])); hair.position.y = 1.615; hair.rotation.x = -0.25; g.add(hair);
  var legs = [-0.08, 0.08].map(function (x) { var l = new T.Mesh(G.leg, figMat(r, 'sh0', SHORTS[0])); l.position.set(x, 0.42, 0); g.add(l); return l });
  var shoes = [-0.08, 0.08].map(function (x) { var s = new T.Mesh(G.shoe, figMat(r, 'shoe', '#F1EFEA')); s.position.set(x, 0.03, 0.03); g.add(s); return s });
  var armL = new T.Mesh(G.arm, shirt); armL.position.set(-0.2, 1.38, 0); armL.rotation.z = -0.12; g.add(armL);
  var armR = new T.Mesh(G.arm, shirt); armR.position.set(0.2, 1.38, 0); armR.rotation.z = 0.12; g.add(armR);
  g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.userData.fp = 'oyard' } });
  var tc = document.createElement('canvas'); tc.width = 256; tc.height = 92;
  var tt = new T.CanvasTexture(tc); tt.colorSpace = T.SRGBColorSpace;
  var tag = new T.Sprite(new T.SpriteMaterial({ map: tt, transparent: true, depthWrite: false })); tag.scale.set(0.56, 0.2, 1); tag.position.y = 1.97; tag.renderOrder = 4; g.add(tag);
  var f = { g: g, shirt: shirt, head: head, hair: hair, legs: legs, armL: armL, armR: armR, tag: tag, tc: tc, tt: tt, p: null, tT: 0, cT: 0, base: 0 };
  f.paintTag = function () {
    var p = f.p; if (!p) return; var lv = lvl(p.slug), q = Math.round(lv * 20); if (f.lq === q && f.ln === p.slug) return; f.lq = q; f.ln = p.slug; var rec = REAL[p.slug], lab = p.name + (rec ? '  ' + rec : '');
    var x = tc.getContext('2d'); x.clearRect(0, 0, 256, 92);
    x.font = '700 30px "Outfit", system-ui, sans-serif'; var tw = Math.min(250, Math.max(132, x.measureText(lab).width + 40));
    x.fillStyle = 'rgba(18,22,26,.8)'; x.beginPath(); x.roundRect ? x.roundRect(128 - tw / 2, 6, tw, 48, 24) : x.rect(128 - tw / 2, 6, tw, 48); x.fill();
    x.fillStyle = p.color; x.beginPath(); x.arc(128 - tw / 2 + 22, 30, 7, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lab, 128 + 8, 31, tw - 44);
    /* drunk bar: green → amber → red, under the name */
    var bw = 112, bx = 128 - bw / 2, by = 64;
    x.fillStyle = 'rgba(18,22,26,.8)'; x.beginPath(); x.roundRect ? x.roundRect(bx - 4, by - 4, bw + 8, 20, 10) : x.rect(bx - 4, by - 4, bw + 8, 20); x.fill();
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(bx, by, bw, 12);
    x.fillStyle = lv < 0.4 ? '#5BC489' : lv < 0.7 ? '#F2B84B' : '#E8574A'; x.fillRect(bx, by, Math.max(lv > 0 ? 4 : 0, bw * lv), 12);
    tt.needsUpdate = true;
  };
  TAGS.push(f);
  f.set = function (p) {
    f.p = p; f.lq = -1; shirt.color.set(p.color); var k = hash(p.slug);
    head.material = figMat(r, 'skin' + (k * 5 | 0), SKIN[k * 5 | 0]); hair.material = figMat(r, 'hair' + ((k * 37) % 5 | 0), HAIR[(k * 37) % 5 | 0]);
    legs.forEach(function (l) { l.material = figMat(r, 'sh' + ((k * 71) % 5 | 0), SHORTS[(k * 71) % 5 | 0]) });
    f.paintTag(); return f;
  };
  /* seated (thighs forward at hip height, shins down) or standing */
  f.sit = function (on) {
    legs.forEach(function (l, i) { if (on) { l.position.set(l.position.x, 0.8, 0.3); l.rotation.x = Math.PI / 2; l.scale.y = 0.75 } else { l.position.set(l.position.x, 0.42, 0); l.rotation.x = 0; l.scale.y = 1 } });
    shoes.forEach(function (s) { s.visible = !on }); return f;
  };
  f.throw = function () { f.tT = performance.now() };
  f.cheer = function () { f.cT = performance.now() };
  /* per frame (cheap): breathing sway, throw arm, cheer hop. Returns true while animating. */
  f.tick = function (now) {
    if (!g.visible || REDUCE) { armR.rotation.x = 0; g.position.y = f.base; return false }
    var more = false; g.rotation.z = Math.sin(now / 900 + f.base * 9) * 0.02;
    var k = f.tT ? (now - f.tT) / 480 : 2; armR.rotation.x = k < 1 ? -Math.sin(k * Math.PI) * 2.3 : 0; if (k < 1) more = true;
    var c = f.cT ? (now - f.cT) / 900 : 2;
    if (c < 1) { g.position.y = f.base + Math.abs(Math.sin(c * Math.PI * 3)) * 0.12 * (1 - c); armL.rotation.z = -0.12 - Math.sin(c * Math.PI) * 2.6; armR.rotation.z = 0.12 + Math.sin(c * Math.PI) * 2.6; more = true }
    else { g.position.y = f.base; armL.rotation.z = -0.12; armR.rotation.z = 0.12 }
    return more;
  };
  return f;
}

/* ---------- dotted arc preview ---------- */
function arc(r, parent, color) {
  var T = r.T, N = 22, m = new T.InstancedMesh(new T.SphereGeometry(0.0065, 6, 4), new T.MeshBasicMaterial({ color: color || '#E8705A', transparent: true, opacity: 0.75, depthWrite: false }), N);
  m.visible = false; m.renderOrder = 3; m.frustumCulled = false; parent.add(m);
  var d = new T.Object3D();
  return { m: m, N: N, show: function (on) { if (m.visible !== !!on) m.visible = !!on },
    /* path(t) fills out [x, y, z] for t in 0..1 */
    set: function (path, out) { for (var i = 0; i < N; i++) { path(0.12 + 0.88 * (i + 0.5) / N, out); d.position.set(out[0], out[1], out[2]); d.updateMatrix(); m.setMatrixAt(i, d.matrix) } m.instanceMatrix.needsUpdate = true } };
}

/* ---------- confetti (one InstancedMesh per record, 70 pieces, ~1.6 s) ---------- */
var CONF = null;
function confetti(r, parent, x, y, z, cols) {
  if (REDUCE) return; var T = r.T, N = 70;
  if (!CONF || CONF.r !== r) {
    var m = new T.InstancedMesh(new T.PlaneGeometry(0.03, 0.018), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N); m.frustumCulled = false; m.visible = false; m.renderOrder = 4;
    CONF = { r: r, m: m, p: new Float32Array(N * 6), t0: 0, d: new T.Object3D(), c: new T.Color() };
  }
  if (CONF.m.parent !== parent) parent.add(CONF.m);
  var P = CONF.p;
  for (var i = 0; i < N; i++) { var a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6; P[i * 6] = x; P[i * 6 + 1] = y; P[i * 6 + 2] = z; P[i * 6 + 3] = Math.cos(a) * s * 0.6; P[i * 6 + 4] = 2.2 + Math.random() * 1.8; P[i * 6 + 5] = Math.sin(a) * s * 0.6; CONF.c.set(cols[i % cols.length]); CONF.m.setColorAt(i, CONF.c) }
  CONF.m.instanceColor.needsUpdate = true; CONF.t0 = performance.now(); CONF.last = CONF.t0; CONF.m.visible = true;
}
function confTick(now) {
  if (!CONF || !CONF.m.visible) return false; var dt = Math.min(0.05, (now - CONF.last) / 1000); CONF.last = now; var P = CONF.p, d = CONF.d, N = 70, age = (now - CONF.t0) / 1000;
  for (var i = 0; i < N; i++) {
    var o = i * 6; P[o + 4] -= 6.5 * dt; P[o + 3] *= 0.985; P[o + 5] *= 0.985; if (P[o + 4] < -0.9) P[o + 4] = -0.9;
    P[o] += P[o + 3] * dt; P[o + 1] = Math.max(0.1, P[o + 1] + P[o + 4] * dt); P[o + 2] += P[o + 5] * dt;
    d.position.set(P[o], P[o + 1], P[o + 2]); d.rotation.set(age * 7 + i, age * 5 + i * 0.3, 0); d.updateMatrix(); CONF.m.setMatrixAt(i, d.matrix);
  }
  CONF.m.instanceMatrix.needsUpdate = true;
  if (age > 2.2) { CONF.m.visible = false; return false } return true;
}

/* ---------- scoreboard (DOM, top-centre of the stage) ---------- */
var B = null;
function boardEl() {
  var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null;
  if (!B || !st.contains(B)) { B = document.createElement('div'); B.className = 'gm-board'; B.setAttribute('role', 'status'); B.setAttribute('aria-live', 'polite'); B.hidden = true; st.appendChild(B) }
  return B;
}
/* o: { mode, a: {name, n, dots[]}, b: {...}, turn: {name, color} | text, note, flash: 'Electricity', talk: {name, color, text} } */
function board(o) {
  var el = boardEl(); if (!el) return; if (!o) { if (!el.hidden) { el.hidden = true; el._h = '' } return }
  var e = SJ.esc, dots = function (t) { return t.dots.map(function (c) { return '<i style="background:' + c + '"></i>' }).join('') };
  var h = '<div class="gm-bm">' + e(o.mode) + '</div><div class="gm-br"><span class="gm-bt' + (o.side === 'a' ? ' on' : '') + '"><span class="gm-bd">' + dots(o.a) + '</span><b>' + o.a.n + '</b></span>' +
    '<span class="gm-bturn">' + (o.turn && o.turn.color ? '<i style="background:' + o.turn.color + '"></i>' : '') + e(o.turn ? o.turn.text : '') + '</span>' +
    '<span class="gm-bt' + (o.side === 'b' ? ' on' : '') + '"><b>' + o.b.n + '</b><span class="gm-bd">' + dots(o.b) + '</span></span></div>' + (o.note ? '<div class="gm-bn">' + e(o.note) + '</div>' : '') +
    (o.flash ? '<div class="gm-bf">' + e(o.flash) + '</div>' : '') + (o.talk ? '<div class="gm-btk"><i style="background:' + o.talk.color + '"></i><b style="color:' + o.talk.color + '">' + e(o.talk.name) + '</b> ' + e(o.talk.text) + '</div>' : '');
  if (el._h !== h) { el._h = h; el.innerHTML = h } el.hidden = false;
}
/* hide the board whenever you leave the walk / the stage */
setInterval(function () {
  var r = window.SJHouse3D && SJHouse3D._R, gone = !r || !r.walk || r.walk.beach; if (!gone) return;
  if (B && !B.hidden) board(null);
  var st = document.querySelector('#sjHouse3d .h3-stage.gm-on'); if (st) st.classList.remove('gm-on');   /* left the walk mid-game: never leave the walk card hidden */
  var a = document.querySelector('#sjHouse3d .gm-acts'); if (a && !a.hidden) a.hidden = true;
}, 600);

window.SJGames = {
  REDUCE: REDUCE, people: people, me: meP, skill: skill, shuffle: shuffle, hash: hash,
  figure: figure, arc: arc, confetti: confetti, confTick: confTick, board: board,
  drink: drink, water: water, tipsy: tipsy, wobble: wobble, quest: quest, give: give,
  record: { add: recAdd, get: recGet },
  level: lvl, sip: sip, ladder: ladder, ladAdd: ladAdd, repaintTags: repaintTags,
  npc: { add: npcAdd, rows: npcRows },
  stats: { x: stX, _enc: stEnc, _dec: stDec, _merge: stMerge, add: stAdd, mine: stMine, board: stBoard, push: stPush }
};
