/* 66-secretsync: save everyone's coquí + secret finds to the shared KV store, and show a leaderboard in the secrets dropdown.
   Key per person: 'lps_<slug>' = base36 bitmask of 14 bits (c1..c5, then the 9 secrets in SJEggs2.meta() order). Short, no dots.
   Local finds still live in localStorage (sjEggs, sjSecrets). The bitmask is OR-merged with whatever is already saved, so a
   find on one device is never wiped by another. Writes are no-cors with a read-back, retried while unconfirmed. */
var SJ = window.SJ, E = window.SJEggs2; if (!SJ || !E) return;
var KV = SJ.T.votes_store, LS = SJ.LS, esc = SJ.esc;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var COQ = ['c1', 'c2', 'c3', 'c4', 'c5'];
var IDS = COQ.concat(E.meta().map(function (m) { return m.id }));
var all = LS.get('sjSecretsAll', {}), dirty = LS.get('sjSecretsDirty', false), lastPut = LS.get('sjSecretsPut', '');
function url(op, slug, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent('lps_' + slug) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(slug, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', slug), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { var n = parseInt(typeof v === 'string' ? v : '', 36); return isNaN(n) ? 0 : n })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 500) }).then(function () { return get(slug, tries - 1) }); throw e });
}
function localMask() {
  var eg = LS.get('sjEggs', {}) || {}, f = E.found(), m = 0;
  IDS.forEach(function (id, i) { if (i < 5 ? eg[id] : f.indexOf(id) >= 0) m |= (1 << i) });
  return m;
}
function bits(m) { var n = 0; for (var i = 0; i < IDS.length; i++) if (m & (1 << i)) n++; return n }
/* One-time reset (Nov 30): everyone except KEEP starts over at 0, on every device, once per person. */
var EPOCH = 'r1-2026-11-30', KEEP = { griffin: 1, 'anna-b': 1, patty: 1 };
function ss() { try { return sessionStorage } catch (e) { return { getItem: function () { return null }, setItem: function () { } } } }
function resetIfNeeded() {
  var me = SJ.who(); if (!me) return false;
  var ep = LS.get('sjSecretsEpoch', {}) || {}; if (ep[me] === EPOCH) return false;
  ep[me] = EPOCH; LS.set('sjSecretsEpoch', ep);
  if (KEEP[me]) return false;
  var had = localMask() > 0, A = LS.get('sjSecrets', {}) || {};
  delete A[me]; delete A.guest; LS.set('sjSecrets', A); LS.set('sjEggs', {});
  all[me] = 0; LS.set('sjSecretsAll', all); LS.set('sjSecretsPut', '0'); lastPut = '0';
  return had;
}
/* Profile → this device: anything saved under your name shows here too. */
function applyRemote(m) {
  var me = SJ.who(); if (!me || !m) return false;
  var eg = LS.get('sjEggs', {}) || {}, A = LS.get('sjSecrets', {}) || {}, mine = A[me] || {}, ch = false, now = Date.now();
  IDS.forEach(function (id, i) { if (!(m & (1 << i))) return; if (i < 5) { if (!eg[id]) { eg[id] = now; ch = true } } else if (!mine[id]) { mine[id] = now; ch = true } });
  if (ch) { A[me] = mine; LS.set('sjEggs', eg); LS.set('sjSecrets', A) }
  return ch;
}
/* never yank someone out of the 3D walk: wait until they've left it (and no game sheet is open) before reloading */
function busyNow() { var H = window.SJHouse3D; return !!((H && H._R && H._R.walk) || document.querySelector('.h3-wrap.walking,.gi-open')) }
function reloadOnce(tag) { if (ss().getItem('sjSecretsReload') === tag) return; if (busyNow()) { setTimeout(function () { reloadOnce(tag) }, 2000); return } ss().setItem('sjSecretsReload', tag); location.reload() }
var busy = false;
function push() {
  var me = SJ.who(); if (!me || busy) return Promise.resolve();
  if (resetIfNeeded()) { reloadOnce('reset-' + me); return Promise.resolve() }
  busy = true;
  return get(me).catch(function () { return -1 }).then(function (srv) {
    if (srv < 0) throw 0;
    if (applyRemote(srv)) { busy = false; reloadOnce('apply-' + me + '-' + srv); return }
    var loc = localMask(); if (!loc && !srv) { all[me] = 0; return }
    var m = (srv | loc | (all[me] || 0)) >>> 0, v = m.toString(36);
    all[me] = m; LS.set('sjSecretsAll', all);
    if (srv === m) { dirty = false; LS.set('sjSecretsDirty', false); return }
    return fetch(url('UpdateValue', me, v), { method: 'POST', mode: 'no-cors' }).then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
      .then(function () { return get(me) }).then(function (back) { dirty = back !== m; LS.set('sjSecretsDirty', dirty); if (!dirty) { lastPut = v; LS.set('sjSecretsPut', v) } });
  }).catch(function () { dirty = true; LS.set('sjSecretsDirty', true) }).then(function () { busy = false; paint() });
}
function loadAll() {
  var q = SJ.T.people.map(function (p) { return p.slug });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return get(s).then(function (m) { all[s] = (s === SJ.who() && dirty) ? ((all[s] || 0) | m) : m }).catch(function () { }).then(w) }
  return Promise.all([w(), w(), w()]).then(function () { LS.set('sjSecretsAll', all); paint(); var D = window.SJDiamond; if (D && D.loadBoard) return D.loadBoard(all).then(paint) });
}
function board() {
  var me = SJ.who(), D = window.SJDiamond, FULL14 = (1 << IDS.length) - 1;
  /* Diamond progress is only visible to people who've unlocked Diamond themselves (no spoilers for everyone else) */
  var seeD = !!(D && D.unlocked && D.unlocked());
  var rows = SJ.T.people.map(function (p) {
    var m = p.slug === me ? ((all[p.slug] || 0) | localMask()) : (all[p.slug] || 0), dm = seeD ? D.boardMask(p.slug) : 0, d = 0;
    for (var i = 0; i < 30; i++) if (dm & (1 << i)) d++;
    return { p: p, m: m, n: bits(m), c: bits(m & 31), d: d, tk: (m & FULL14) === FULL14 };
  }).filter(function (r) { return r.n > 0 || r.d > 0 }).sort(function (a, b) { return (b.n + b.d) - (a.n + a.d) || a.p.name.localeCompare(b.p.name) });
  var anyD = rows.some(function (r) { return r.d > 0 }), first = D && D.first();
  if (!rows.length) return '<div class="ss-board"><small>Leaderboard</small><p class="ss-none">Nobody has found anything yet.</p></div>';
  return '<div class="ss-board"><small>Leaderboard</small>' + rows.map(function (r, i) {
    var badge = r.d >= 30 ? (first === r.p.slug ? '<span class="ss-bd dia" title="First to all 44">💎 First</span>' : '<span class="ss-bd dia" title="All 44">💎</span>') : r.tk ? '<span class="ss-bd" title="Golden Ticket">🎟️</span>' : '';
    return '<div class="ss-row' + (r.p.slug === me ? ' me' : '') + (r.d ? ' dia' : '') + '"><span class="ss-rank">' + (i + 1) + '</span>' + SJ.avatar(r.p) + '<span class="ss-name">' + esc(r.p.name) + badge + '</span>' +
      '<span class="ss-n"><b>' + (r.n + r.d) + '</b>/' + (anyD ? IDS.length + 30 : IDS.length) + '</span><span class="ss-c" title="Coquís">🐸 ' + r.c + '</span>' + (anyD ? '<span class="ss-c ss-d" title="Modo Diamante">💎 ' + r.d + '</span>' : '') + '</div>';
  }).join('') + (me && dirty ? '<p class="ss-none">Saving your finds…</p>' : '') + '</div>';
}
function paint() {
  var d = document.querySelector('.sc-drop'); if (!d || !d.firstChild) return;
  var old = d.querySelector('.ss-board'), html = board();
  if (old) { if (old.outerHTML !== html) old.outerHTML = html; return }
  var all2 = d.querySelector('.sc-all'); if (all2) all2.insertAdjacentHTML('beforebegin', html); else d.insertAdjacentHTML('beforeend', html);
}
/* re-insert after the dropdown re-renders, and refresh when it opens */
var mo = new MutationObserver(function () { if (!document.querySelector('.sc-drop .ss-board')) paint() });
function hook() { var d = document.querySelector('.sc-drop'); if (d) mo.observe(d, { childList: true }); else setTimeout(hook, 500) }
hook();
document.addEventListener('click', function (e) { if (e.target.closest('.sc-chip')) { setTimeout(paint, 30); loadAll() } }, true);
/* save on every find (secrets fire sj:secret; coquís are clicks) and on load / who change */
document.addEventListener('sj:secret', function () { setTimeout(push, 300) });
document.addEventListener('click', function (e) { if (e.target.closest('.coqui,.svgcoqui')) setTimeout(push, 400) }, true);
document.addEventListener('sj:who', function () { setTimeout(push, 300) });
window.addEventListener('online', push);
setTimeout(function () { push().then(loadAll) }, 3000);
[12000, 30000].forEach(function (ms) { setTimeout(function () { if (dirty) push() }, ms) });
setInterval(function () { if (dirty || localMask().toString(36) !== lastPut) push() }, 60000);
document.addEventListener('sj:diamond', function () { setTimeout(paint, 50) });
window.SJSecretSync = { push: push, loadAll: loadAll, all: function () { return all }, ids: IDS, paint: paint };
