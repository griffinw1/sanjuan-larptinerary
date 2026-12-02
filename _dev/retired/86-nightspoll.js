/* 86-nightspoll: "How many sit-down restaurant nights do you want? 0 / 1 / 2" on the Vote tab.
   Shared through the same KV store as votes: key 'lpq_<slug>', value "0" | "1" | "2" (or "-" = no answer).
   localStorage-first; writes are blind (no-cors) then read back to confirm; retried on load if unconfirmed. */
var SJ = window.SJ; if (!SJ) return;
var KV = SJ.T.votes_store, BASE = KV.base, APP = KV.app, LS = SJ.LS;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var ans = LS.get('sjNights', {}), dirty = LS.get('sjNightsDirty', {});
function url(op, slug, v) { return BASE + '/' + op + '/' + APP + '/' + encodeURIComponent('lpq_' + slug) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(slug, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', slug), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { v = typeof v === 'string' ? v : ''; return /^[012]$/.test(v) ? +v : null })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 400) }).then(function () { return get(slug, tries - 1) }); throw e });
}
function put(slug, v) {
  return fetch(url('UpdateValue', slug, v == null ? '-' : String(v)), { method: 'POST', mode: 'no-cors' })
    .then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
    .then(function () { return get(slug) })
    .then(function (back) { if (back === (v == null ? null : v)) { delete dirty[slug]; LS.set('sjNightsDirty', dirty); return true } throw 0 });
}
var card = document.createElement('div'); card.className = 'card np-card'; card.id = 'nightsPoll';
function place() {
  if (document.getElementById('nightsPoll')) return;
  var wrap = document.querySelector('#plans .wrap'); if (!wrap) return;
  var after = wrap.querySelector('.draftnote') || wrap.querySelector('.sec-head');
  if (after) after.parentNode.insertBefore(card, after.nextSibling); else wrap.prepend(card);
}
function render() {
  var me = SJ.who(), mine = me ? ans[me] : null, P = SJ.T.people, N = P.length;
  var groups = [0, 1, 2].map(function (n) { return P.filter(function (p) { return ans[p.slug] === n }) });
  var answered = groups[0].length + groups[1].length + groups[2].length;
  var top = answered ? [0, 1, 2].reduce(function (a, b) { return groups[b].length > groups[a].length ? b : a }, 0) : null;
  var label = ['None. Kiosks and cooking.', 'One nice night.', 'Two nice nights.'];
  card.innerHTML = '<div class="eyebrow">Quick poll</div><h3 style="margin:.15em 0 .2em">How many sit-down restaurant nights do you want?</h3>' +
    '<p class="soft" style="margin:0 0 12px">The other nights are cheap eats, kiosks, or cooking at the house. Nice dinners for 12 run ~$60–190 a head.</p>' +
    '<div class="np-btns" role="group" aria-label="Restaurant nights">' + [0, 1, 2].map(function (n) {
      return '<button class="np-b tap' + (mine === n ? ' on' : '') + '" data-np="' + n + '"><b>' + n + '</b><span>' + ['nights', 'night', 'nights'][n] + '</span></button>'
    }).join('') + '</div>' +
    '<div class="np-tally">' + [0, 1, 2].map(function (n) {
      return '<div class="np-row"><span class="np-n">' + n + '</span><div class="tbar"><i class="y" style="width:' + (groups[n].length / N * 100) + '%"></i></div><span class="np-c">' + groups[n].length + '</span><span class="faces">' + groups[n].map(function (p) { return SJ.avatar(p) }).join('') + '</span></div>'
    }).join('') + '</div>' +
    '<div class="np-foot">' + (answered ? '<b>' + answered + ' of ' + N + '</b> answered. Leaning: <b>' + label[top] + '</b>' : 'Nobody has answered yet. Be first.') +
    (me && dirty[me] ? ' <span class="np-pend">Saved on this phone, syncing…</span>' : '') + '</div>';
}
card.addEventListener('click', function (e) {
  var b = e.target.closest('[data-np]'); if (!b) return;
  var me = SJ.who(); if (!me) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var n = +b.dataset.np; ans[me] = ans[me] === n ? null : n; if (ans[me] == null) delete ans[me];
  dirty[me] = true; LS.set('sjNights', ans); LS.set('sjNightsDirty', dirty); SJ.buzz(n === 2 ? [10, 30, 10] : 10); render();
  put(me, ans[me] == null ? null : ans[me]).then(function () { render() }).catch(function () { SJ.toast("Couldn't sync. Saved on this phone, will retry."); render() });
});
/* one read of everyone at a time: a tab open during the boot read joins it instead of starting a second sweep */
var loading = null, loadedAt = 0;
function loadAll() {
  if (loading) return loading;
  var q = SJ.T.people.map(function (p) { return p.slug });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return get(s).then(function (v) { if (!dirty[s]) { if (v == null) delete ans[s]; else ans[s] = v } }).catch(function () { }).then(w) }
  return loading = Promise.all([w(), w(), w()]).then(function () {
    loading = null; loadedAt = Date.now();
    LS.set('sjNights', ans); render();
    var me = SJ.who(); if (me && dirty[me]) put(me, ans[me] == null ? null : ans[me]).then(render).catch(function () { });
  });
}
place(); render();
/* nothing on Home waits for this (the Decided board reads the sjNights cache): load when idle, or when Plans opens */
SJ.whenIdle(function () { if (!loadedAt) loadAll() }, 6000);
document.addEventListener('sj:who', render);
document.addEventListener('sj:tab', function () { place(); if (SJ.cur() === 'plans') { render(); loadAll() } });
window.addEventListener('online', loadAll);
