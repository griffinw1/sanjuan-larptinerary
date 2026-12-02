/* 89-optvotes: 👍 / 👎 on each specific option inside an activity (e.g. which ATV tour).
   Shared via the KV store, one key per person: 'lpo_<slug>' = "atvUNND~boatDU" (activity id + one letter per option:
   U = up, D = down, N = none). No dots, short (well under the ~214-char limit). localStorage-first, read-back to confirm,
   retried on load/online if unconfirmed. Options are addressed by index, so reordering options in trip.json resets them. */
var SJ = window.SJ; if (!SJ) return;
var KV = SJ.T.votes_store, LS = SJ.LS, esc = SJ.esc;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var all = LS.get('sjOptVotes', {}), dirty = LS.get('sjOptVotesDirty', {});
function enc(o) { var s = Object.keys(o).filter(function (k) { return /^[a-z]+$/.test(k) && /[UD]/.test(o[k] || '') }).map(function (k) { return k + o[k].replace(/N+$/, '') }).join('~'); return s || '-' }
function dec(v) { var o = {}; String(v || '').split('~').forEach(function (p) { var m = /^([a-z]+)([UDN]+)$/.exec(p); if (m) o[m[1]] = m[2] }); return o }
function url(op, slug, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent('lpo_' + slug) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(slug, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', slug), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (v) { return dec(typeof v === 'string' ? v : '') })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 400) }).then(function () { return get(slug, tries - 1) }); throw e });
}
function put(slug) {
  var v = enc(all[slug] || {});
  return fetch(url('UpdateValue', slug, v), { method: 'POST', mode: 'no-cors' }).then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
    .then(function () { return get(slug) }).then(function (back) { if (enc(back) === v) { delete dirty[slug]; LS.set('sjOptVotesDirty', dirty); return true } throw 0 });
}
function state(slug, aid, i) { var s = (all[slug] || {})[aid] || ''; return s.charAt(i) || 'N' }
function setState(slug, aid, i, c) {
  var o = all[slug] = all[slug] || {}, s = (o[aid] || '').split(''); while (s.length <= i) s.push('N'); s[i] = c; o[aid] = s.join('').replace(/N+$/, '');
  if (!o[aid]) delete o[aid];
}
function tally(aid, i) { var u = [], d = []; SJ.T.people.forEach(function (p) { var c = state(p.slug, aid, i); if (c === 'U') u.push(p); else if (c === 'D') d.push(p) }); return { u: u, d: d } }
var pend = [];
/* the "retrying" on a failed pill is real: try again after 5 / 10 / 20 s (and on load / online, as before) */
function retry(me, ps, n) {
  setTimeout(function () {
    if (!dirty[me] || SJ.who() !== me) return;
    put(me).then(function () { paint(); ps.forEach(function (x) { SJ.saveState(x, 'saved') }) }).catch(function () { if (n < 3) retry(me, ps, n + 1) });
  }, 5000 * Math.pow(2, n - 1));
}
function paint() {
  var me = SJ.who();
  document.querySelectorAll('#acts article.act').forEach(function (art) {
    var aid = (art.id || '').replace(/^act-/, ''); if (!aid) return;
    art.querySelectorAll('.opt').forEach(function (opt, j) {
      var i = opt.dataset.oi != null ? +opt.dataset.oi : j; /* 96-compare may move rows; keep the trip.json index */
      var bar = opt.querySelector('.ov'); if (!bar) { bar = document.createElement('div'); bar.className = 'ov'; opt.appendChild(bar) }
      var t = tally(aid, i), mine = me ? state(me, aid, i) : 'N';
      bar.innerHTML = '<button class="ov-b tap' + (mine === 'U' ? ' on up' : '') + '" data-ov="' + aid + ':' + i + ':U" aria-label="Thumbs up">👍 <b>' + t.u.length + '</b></button>' +
        '<button class="ov-b tap' + (mine === 'D' ? ' on down' : '') + '" data-ov="' + aid + ':' + i + ':D" aria-label="Thumbs down">👎 <b>' + t.d.length + '</b></button>' +
        '<span class="ov-faces">' + t.u.map(function (p) { return SJ.avatar(p) }).join('') + '</span>' +
        '';
    });
  });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-ov]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  var me = SJ.who(); if (!me) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var p = b.dataset.ov.split(':'), aid = p[0], i = +p[1], c = p[2];
  setState(me, aid, i, state(me, aid, i) === c ? 'N' : c);
  dirty[me] = true; LS.set('sjOptVotes', all); LS.set('sjOptVotesDirty', dirty); paint();
  /* feel: the thumb pops (up = a small confetti puff), then an honest Saving… → Saved / Didn't save line under the row */
  var nb = document.querySelector('[data-ov="' + b.dataset.ov + '"]') || b, bar = nb.closest('.ov'), pill = SJ.savePill ? SJ.savePill(bar) : null;
  if (SJ.popTap) SJ.popTap(nb, state(me, aid, i) === 'U' ? 'in' : 'other'); else SJ.buzz(c === 'U' ? [8, 30, 8] : 10);
  if (pill) { SJ.saveState(pill, 'saving'); pend.push(pill) }
  clearTimeout(paint._s); paint._s = setTimeout(function () {
    var ps = pend.splice(0);
    put(me).then(function () { paint(); ps.forEach(function (x) { SJ.saveState(x, 'saved') }) })
      .catch(function () { if (!SJ.saveState) SJ.toast("Couldn't sync. Saved on this phone, will retry."); ps.forEach(function (x) { SJ.saveState(x, 'fail') }); paint(); retry(me, ps, 1) });
  }, 500);
}, true);
/* one read of everyone at a time: a tab open during the boot read joins it instead of starting a second sweep */
var loading = null, loadedAt = 0;
function loadAll() {
  if (loading) return loading;
  var q = SJ.T.people.map(function (p) { return p.slug });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return get(s).then(function (v) { if (!dirty[s]) all[s] = v }).catch(function () { }).then(w) }
  return loading = Promise.all([w(), w(), w()]).then(function () {
    loading = null; loadedAt = Date.now();
    LS.set('sjOptVotes', all); paint();
    var me = SJ.who(); if (me && dirty[me]) put(me).then(function () { paint(); document.querySelectorAll('#acts .ov + .sj-save.fail').forEach(function (x) { SJ.saveState(x, 'saved') }) }).catch(function () { });
  });
}
paint();
/* only shown on Plans: load when idle, or when Plans opens */
SJ.whenIdle(function () { if (!loadedAt) loadAll() }, 6500);
document.addEventListener('sj:who', paint);
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'plans') { paint(); loadAll() } });
window.addEventListener('online', loadAll);
