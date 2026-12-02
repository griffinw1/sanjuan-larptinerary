/* 89b-restvotes: 👍 / 👎 on every restaurant / café / bar (Food tab cards + meal stops on Days).
   Shared via the KV store, one key per person: 'lpr_<slug>' = "Uk3f~Dq9a" — U/D + a 3-char hash of the place's base name.
   Short (40 places ≈ 200 chars max, usually far less), no dots. localStorage-first, read-back to confirm, retried if unconfirmed.
   The same place shows the same tally wherever it appears (Food card, private-room card, day stop). */
var SJ = window.SJ; if (!SJ) return;
var KV = SJ.T.votes_store, LS = SJ.LS;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var all = LS.get('sjRestVotes', {}), dirty = LS.get('sjRestVotesDirty', {});
var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') };
var base = function (s) { return norm(String(s || '').split('(')[0].replace(/^(nice dinner #\d|dinner|lunch|breakfast|brunch|drinks|coffee|dessert|big dinner|early dinner|farewell dinner)\s*:\s*/i, '').replace(/\s*\(private room\)\s*$/i, '')) };
function h3(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return ('00' + (h % 46656).toString(36)).slice(-3) }
function enc(o) { var s = Object.keys(o).filter(function (k) { return o[k] === 'U' || o[k] === 'D' }).map(function (k) { return o[k] + k }).join('~'); return s || '-' }
function dec(v) { var o = {}; String(v || '').split('~').forEach(function (p) { var m = /^([UD])([a-z0-9]{3})$/.exec(p); if (m) o[m[2]] = m[1] }); return o }
function url(op, slug, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent('lpr_' + slug) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(slug, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', slug), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (v) { return dec(typeof v === 'string' ? v : '') })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 400) }).then(function () { return get(slug, tries - 1) }); throw e });
}
function put(slug) {
  var v = enc(all[slug] || {});
  return fetch(url('UpdateValue', slug, v), { method: 'POST', mode: 'no-cors' }).then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
    .then(function () { return get(slug) }).then(function (back) { if (enc(back) === v) { delete dirty[slug]; LS.set('sjRestVotesDirty', dirty); return true } throw 0 });
}
function tally(id) { var u = [], d = []; SJ.T.people.forEach(function (p) { var c = (all[p.slug] || {})[id]; if (c === 'U') u.push(p); else if (c === 'D') d.push(p) }); return { u: u, d: d } }
function targets() {
  var out = [];
  document.querySelectorAll('#food .fitem').forEach(function (c) { var h = c.querySelector('h4'); if (h) out.push([c, h.textContent]) });
  /* meal stops that 85-food recognised as a restaurant (they got a .rd details block) */
  document.querySelectorAll('#days li.stop .bd').forEach(function (bd) { if (!bd.querySelector('.rd')) return; var h = bd.querySelector('h4'); if (h) out.push([bd, h.textContent]) });
  return out;
}
function paint() {
  var me = SJ.who();
  targets().forEach(function (t) {
    var el = t[0], b = base(t[1]); if (!b) return; var id = h3(b);
    var bar = el.querySelector(':scope > .rv'); if (!bar) { bar = document.createElement('div'); bar.className = 'ov rv'; var rd = el.querySelector(':scope > .rd'); if (rd) el.insertBefore(bar, rd); else el.appendChild(bar) }
    var tl = tally(id), mine = me ? (all[me] || {})[id] : null;
    var html = '<button class="ov-b tap' + (mine === 'U' ? ' on up' : '') + '" data-rv="' + id + ':U" aria-label="Thumbs up">👍 <b>' + tl.u.length + '</b></button>' +
      '<button class="ov-b tap' + (mine === 'D' ? ' on down' : '') + '" data-rv="' + id + ':D" aria-label="Thumbs down">👎 <b>' + tl.d.length + '</b></button>' +
      '<span class="ov-faces">' + tl.u.map(function (p) { return SJ.avatar(p) }).join('') + '</span>' + (me && dirty[me] ? '<span class="ov-pend">saving…</span>' : '');
    if (bar._h !== html) { bar._h = html; bar.innerHTML = html } /* only touch the DOM on change, so the MutationObserver can't loop */
  });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-rv]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  var me = SJ.who(); if (!me) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var p = b.dataset.rv.split(':'), id = p[0], c = p[1], o = all[me] = all[me] || {};
  if (o[id] === c) delete o[id]; else o[id] = c;
  dirty[me] = true; LS.set('sjRestVotes', all); LS.set('sjRestVotesDirty', dirty); SJ.buzz(c === 'U' ? [8, 30, 8] : 10); paint();
  clearTimeout(paint._s); paint._s = setTimeout(function () { put(me).then(paint).catch(function () { SJ.toast("Couldn't sync. Saved on this phone, will retry."); paint() }) }, 500);
}, true);
/* one read of everyone at a time: a tab open during the boot read joins it instead of starting a second sweep */
var loading = null, loadedAt = 0;
function loadAll() {
  if (loading) return loading;
  var q = SJ.T.people.map(function (p) { return p.slug });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return get(s).then(function (v) { if (!dirty[s]) all[s] = v }).catch(function () { }).then(w) }
  return loading = Promise.all([w(), w(), w()]).then(function () { loading = null; loadedAt = Date.now(); LS.set('sjRestVotes', all); paint(); var me = SJ.who(); if (me && dirty[me]) put(me).then(paint).catch(function () { }) });
}
setTimeout(paint, 300);
/* only shown on Food / Days: load when idle, or when one of those opens */
SJ.whenIdle(function () { if (!loadedAt) loadAll() }, 7000);
document.addEventListener('sj:who', paint);
document.addEventListener('sj:tab', function () { setTimeout(paint, 120); var c = SJ.cur(); if (c === 'food' || c === 'days') loadAll() });
new MutationObserver(function () { clearTimeout(paint._t); paint._t = setTimeout(paint, 200) }).observe(document.getElementById('main'), { childList: true, subtree: true });
window.addEventListener('online', loadAll);
