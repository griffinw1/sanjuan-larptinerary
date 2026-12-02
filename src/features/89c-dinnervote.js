/* 89c-dinnervote: "Dinner: how fancy?" for the two nice-dinner nights (Sun Mar 7, Thu Mar 11). Vote tab card + a link on each dinner stop.
   Options + photos + credits: data/dinnervote.json (→ SJ.T.dinnervote). 6 options per night, grouped Out / catered / we cook.
   Shared via the KV store, one key per person: 'lpe_<slug>' = e.g. "s2t3" (night letter + option 1-6, or 'a' = fine with anything),
   '-' = no votes. No dots, tiny. localStorage-first (sjDinnerVote), blind no-cors write, then read back to confirm (sjDinnerVoteDirty).
   Reads go through SJ.kvFetch (max 4 in flight) and only start when the Vote tab opens, the card scrolls into view, or a Days link is shown. */
var SJ = window.SJ; if (!SJ || !SJ.T || !SJ.T.dinnervote) return;
var D = SJ.T.dinnervote, KV = SJ.T.votes_store, LS = SJ.LS, esc = SJ.esc, PFX = 'lpe_';
var NIGHTS = D.nights, OPTS = D.options, GROUPS = D.groups;
function kvf(u, o) { return (SJ.kvFetch || fetch)(u, o) }
var all = LS.get('sjDinnerVote', {}), dirty = LS.get('sjDinnerVoteDirty', {});
if (!all || typeof all !== 'object') all = {}; if (!dirty || typeof dirty !== 'object') dirty = {};
var openInfo = {}; /* night id → option n whose details are open */

function enc(o) { var s = NIGHTS.map(function (n) { var v = o && o[n.id]; return v ? n.id + v : '' }).join(''); return s || '-' }
function dec(v) { var o = {}, re = /([a-z])([1-9a])/g, m; v = String(v || ''); while ((m = re.exec(v))) { if (NIGHTS.some(function (n) { return n.id === m[1] })) o[m[1]] = m[2] } return o }
function url(op, slug, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent(PFX + slug) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(slug, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', slug), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (v) { return dec(typeof v === 'string' ? v : '') })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 350 + Math.random() * 400) }).then(function () { return get(slug, tries - 1) }); throw e });
}
function put(slug) {
  var v = enc(all[slug]);
  return fetch(url('UpdateValue', slug, v), { method: 'POST', mode: 'no-cors' }).then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
    .then(function () { return get(slug) }).then(function (back) { if (enc(back) === v) { delete dirty[slug]; LS.set('sjDinnerVoteDirty', dirty); return true } throw 0 });
}
function opt(n) { for (var i = 0; i < OPTS.length; i++) if (String(OPTS[i].n) === String(n)) return OPTS[i]; return null }
/* per-night fields win over the option's shared ones */
function f(o, nid, k) { var x = o.night && o.night[nid]; return x && x[k] != null ? x[k] : o[k] }
function people() { return SJ.T.people }
function tally(nid) {
  var t = { any: [] }; OPTS.forEach(function (o) { t[o.n] = [] });
  people().forEach(function (p) { var v = (all[p.slug] || {})[nid]; if (v === 'a') t.any.push(p); else if (t[v]) t[v].push(p) });
  var max = 0; OPTS.forEach(function (o) { max = Math.max(max, t[o.n].length) });
  t.lead = max ? OPTS.filter(function (o) { return t[o.n].length === max }).map(function (o) { return o.n }) : [];
  t.voted = people().filter(function (p) { return (all[p.slug] || {})[nid] }).length;
  return t;
}
function faces(list, cap) { cap = cap || 12; return list.slice(0, cap).map(function (p) { return SJ.avatar(p) }).join('') + (list.length > cap ? '<span class="dv-more">+' + (list.length - cap) + '</span>' : '') }
function lnk(l) { return l ? '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' ↗</a>' : '' }
function credit(ph) {
  if (!ph) return '';
  var who = ph.source_url ? '<a href="' + esc(ph.source_url) + '" target="_blank" rel="noopener">' + esc(ph.credit) + '</a>' : esc(ph.credit);
  return 'Photo: ' + who + (ph.license ? ' · ' + (ph.license_url ? '<a href="' + esc(ph.license_url) + '" target="_blank" rel="noopener">' + esc(ph.license) + '</a>' : esc(ph.license)) : '');
}

/* ---------- card ---------- */
var card = document.createElement('div'); card.className = 'card dv-card'; card.id = 'dinnerVote';
function place() {
  if (document.getElementById('dinnerVote')) return;
  var wrap = document.querySelector('#plans .wrap'); if (!wrap) return;
  var after = document.getElementById('nightsPoll') || wrap.querySelector('.draftnote') || wrap.querySelector('.sec-head');
  if (after && after.parentNode === wrap) wrap.insertBefore(card, after.nextSibling); else wrap.insertBefore(card, wrap.children[1] || null);
}
/* Beli average (out of 10, from the Beli app) + rating count. Green 8.5+, gold 7.5+, grey below. */
function beliTag(b) { if (!b) return ''; var c = b.avg >= 8.5 ? 'hi' : b.avg >= 7.5 ? 'mid' : 'lo'; return '<span class="dv-beli ' + c + '"><b>' + b.avg.toFixed(1) + '</b> Beli · ' + esc(b.n) + '</span>' }
function tile(o, nid, mine, t) {
  var ph = f(o, nid, 'photo') || {}, on = mine === String(o.n), lead = t.lead.indexOf(o.n) >= 0 && t.lead.length < OPTS.length, cnt = t[o.n].length;
  return '<div class="dv-tile' + (on ? ' on' : '') + (lead ? ' lead' : '') + '">' +
    '<button class="dv-pick tap" data-dv="' + nid + ':' + o.n + '" aria-pressed="' + on + '" aria-label="' + esc(o.name + ', ' + f(o, nid, 'place') + ', ' + f(o, nid, 'price') + ' per person') + '">' +
    '<img loading="lazy" src="' + esc(ph.file || '') + '" alt="">' +
    '<span class="dv-shade"></span>' +
    /* one flag, top-left: your pick wins, then leading/tied, then the option's tag (the gold ring still marks the leader) */
    (on ? '<span class="dv-flag me">✓ Your pick</span>' : lead ? '<span class="dv-flag">' + (t.lead.length > 1 ? 'Tied' : 'Leading') + '</span>' : (o.tag ? '<span class="dv-flag soft">' + esc(o.tag) + '</span>' : '')) +
    '<span class="dv-txt"><span class="dv-nm">' + o.emoji + ' ' + esc(o.name) + '</span><span class="dv-pl">' + esc(f(o, nid, 'place')) + '</span>' + beliTag(f(o, nid, 'beli')) +
    '<span class="dv-pr">' + esc(f(o, nid, 'price')) + '<small> pp</small>' + (cnt ? '<span class="dv-cnt">' + cnt + '</span>' : '') + '</span></span>' +
    '</button>' +
    '<button class="dv-i tap' + (openInfo[nid] === o.n ? ' on' : '') + '" data-dvi="' + nid + ':' + o.n + '" aria-label="Details: ' + esc(o.name) + '" aria-expanded="' + (openInfo[nid] === o.n) + '">i</button>' +
    '</div>';
}
function info(o, nid) {
  var ph = f(o, nid, 'photo') || {}, catches = f(o, nid, 'catch') || [];
  return '<div class="dv-info" role="region" aria-label="' + esc(o.name) + ' details">' +
    '<button class="dv-x tap" data-dvi="' + nid + ':' + o.n + '" aria-label="Close details">✕</button>' +
    '<div class="dv-ih"><b>' + o.emoji + ' ' + esc(o.name) + '</b><span>' + esc(f(o, nid, 'place')) + ' · <b>' + esc(f(o, nid, 'price')) + ' pp all-in</b></span></div>' +
    '<p class="dv-what">' + esc(f(o, nid, 'what')) + '</p>' +
    (f(o, nid, 'beli') ? '<p class="dv-inc"><b>Beli:</b> ' + f(o, nid, 'beli').avg.toFixed(1) + '/10 average from ' + esc(f(o, nid, 'beli').n) + ' ratings.</p>' : '') +
    '<p class="dv-inc"><b>Includes:</b> ' + esc(f(o, nid, 'includes')) + '</p>' +
    (catches.length ? '<ul class="dv-catch">' + catches.map(function (c) { return '<li>' + esc(c) + '</li>' }).join('') + '</ul>' : '') +
    (f(o, nid, 'more') ? '<p class="dv-alt">' + esc(f(o, nid, 'more')) + '</p>' : '') +
    '<div class="dv-links">' + lnk(f(o, nid, 'link')) + lnk(f(o, nid, 'link2')) + '</div>' +
    '<div class="dv-cred">' + credit(ph) + '</div></div>';
}
function night(n) {
  var me = SJ.who(), mine = me ? (all[me] || {})[n.id] : null, t = tally(n.id), oi = openInfo[n.id], oo = oi ? opt(oi) : null;
  var grid = '<div class="dv-groups">' + GROUPS.map(function (g) {
    var os = OPTS.filter(function (o) { return o.group === g.id });
    var h = '<div class="dv-grp"><div class="dv-gl">' + esc(g.label) + '</div><div class="dv-grid">' + os.map(function (o) { return tile(o, n.id, mine, t) }).join('') + '</div>';
    /* details open under the group they belong to, so the phone doesn't jump */
    if (oo && oo.group === g.id) h += info(oo, n.id);
    return h + '</div>';
  }).join('') + '</div>';
  var rows = OPTS.slice().sort(function (a, b) { return t[b.n].length - t[a.n].length || a.n - b.n }).map(function (o) {
    var c = t[o.n].length, lead = c && t.lead.indexOf(o.n) >= 0;
    return '<div class="dv-row' + (lead ? ' lead' : '') + (c ? '' : ' zero') + '"><span class="dv-rn">' + o.emoji + ' ' + esc(o.name) + '</span><span class="dv-rc">' + c + '</span>' +
      '<div class="tbar"><i class="y" style="width:' + (c / people().length * 100) + '%"></i></div><span class="faces">' + faces(t[o.n]) + '</span></div>';
  }).join('');
  var leadTxt = t.lead.map(function (n) { var o = opt(n); return o.emoji + ' ' + esc(o.name) }).join(' / ');
  return '<section class="dv-night" id="dv-' + n.id + '" aria-label="' + esc(n.date) + ' dinner">' +
    '<div class="dv-nh"><h4>' + esc(n.label) + ' <span>' + esc(n.date) + '</span></h4>' +
    '<button class="dv-any tap' + (mine === 'a' ? ' on' : '') + '" data-dv="' + n.id + ':a" aria-pressed="' + (mine === 'a') + '">🤷 Fine with anything</button></div>' +
    grid +
    '<div class="dv-tally">' + rows +
    (t.any.length ? '<div class="dv-row any"><span class="dv-rn">🤷 Fine with anything</span><span class="dv-rc">' + t.any.length + '</span><span class="faces">' + faces(t.any) + '</span></div>' : '') +
    '<div class="dv-foot"><b>' + t.voted + ' of ' + people().length + '</b> voted' + (leadTxt ? '. ' + (t.lead.length > 1 ? 'Tied' : 'Leading') + ': <b>' + leadTxt + '</b>' : '. Nobody yet.') + '</div></div>' +
    '</section>';
}
function render() {
  var me = SJ.who(), pend = me && dirty[me];
  var html = '<div class="eyebrow">Dinner vote</div><h3 class="dv-h">Dinner: how fancy?</h3>' +
    '<p class="soft dv-lead">Two nights, one pick each. Tap a photo to vote, tap again to take it back. <b>i</b> = details. Prices are per person, all-in.</p>' +
    (me ? '' : '<button class="btn sm tap dv-who" data-dvwho>Pick who you are to vote</button>') +
    NIGHTS.map(night).join('') +
    '<div class="dv-sync">' + (pend ? '<span class="dv-pend">Saved on this phone, syncing…</span>' : (loadedAt ? '' : (loading ? 'Loading everyone\'s picks…' : ''))) + '</div>';
  if (card._h !== html) { card._h = html; card.innerHTML = html }
  paintStops();
}

/* ---------- Days tab: "Vote on this dinner →" on the two dinner stops ---------- */
function paintStops() {
  NIGHTS.forEach(function (n) {
    var li = document.getElementById(n.stop); if (!li) return; var bd = li.querySelector('.bd'); if (!bd) return;
    var el = bd.querySelector(':scope > .dv-stop');
    if (!el) { el = document.createElement('div'); el.className = 'dv-stop'; var h = bd.querySelector('h4'); if (h && h.nextSibling) bd.insertBefore(el, h.nextSibling); else bd.appendChild(el) }
    var t = tally(n.id), me = SJ.who(), mine = me ? (all[me] || {})[n.id] : null, mo = mine && mine !== 'a' ? opt(mine) : null;
    var lt = t.lead.length === 1 ? opt(t.lead[0]) : null;
    var html = '<button class="dv-jump tap" data-dvjump="' + n.id + '">Vote on this dinner →</button>' +
      '<span class="dv-sum">' + (t.voted ? t.voted + ' voted' + (lt ? ' · leading: ' + lt.emoji + ' ' + esc(lt.name) : t.lead.length ? ' · tied' : '') : 'Not decided: it\'s a vote') +
      (mine ? ' · you: ' + (mo ? mo.emoji : '🤷') : '') + '</span>';
    if (el._h !== html) { el._h = html; el.innerHTML = html }
  });
}

/* ---------- clicks ---------- */
document.addEventListener('click', function (e) {
  var j = e.target.closest('[data-dvjump]');
  if (j) {
    e.preventDefault(); var nid = j.dataset.dvjump; SJ.go('plans'); place(); render(); loadAll();
    setTimeout(function () { var s = document.getElementById('dv-' + nid); if (s) { var y = s.getBoundingClientRect().top + scrollY - 76; window.scrollTo({ top: y, behavior: SJ.reduce === true ? 'instant' : 'smooth' }) } }, 80);
    return;
  }
  if (!card.contains(e.target)) return;
  if (e.target.closest('[data-dvwho]')) { SJ.openPicker(); return }
  var i = e.target.closest('[data-dvi]');
  if (i) { var p = i.dataset.dvi.split(':'); openInfo[p[0]] = openInfo[p[0]] === +p[1] ? null : +p[1]; SJ.buzz(6); render(); return }
  var b = e.target.closest('[data-dv]'); if (!b) return;
  var me = SJ.who(); if (!me) { SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var q = b.dataset.dv.split(':'), nid = q[0], v = q[1], o = all[me] = all[me] || {};
  if (o[nid] === v) delete o[nid]; else o[nid] = v;
  dirty[me] = true; LS.set('sjDinnerVote', all); LS.set('sjDinnerVoteDirty', dirty); SJ.buzz(o[nid] ? [8, 30, 8] : 10); render();
  clearTimeout(render._s); render._s = setTimeout(function () { put(me).then(render).catch(function () { SJ.toast("Couldn't sync. Saved on this phone, will retry."); render() }) }, 500);
});

/* ---------- loading: one sweep at a time, lazy ---------- */
var loading = null, loadedAt = 0;
function loadAll() {
  if (loading) return loading;
  if (loadedAt && Date.now() - loadedAt < 20000) return Promise.resolve();
  var q = people().map(function (p) { return p.slug });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return get(s).then(function (v) { if (!dirty[s]) all[s] = v }).catch(function () { }).then(w) }
  render();
  return loading = Promise.all([w(), w(), w(), w()]).then(function () {
    loading = null; loadedAt = Date.now(); LS.set('sjDinnerVote', all); render();
    var me = SJ.who(); if (me && dirty[me]) put(me).then(render).catch(function () { });
  });
}
function onTab() {
  place(); var c = SJ.cur();
  if (c === 'plans') { render(); loadAll() }
  else if (c === 'days') { paintStops(); var d = SJ.curDay && SJ.curDay(); if (NIGHTS.some(function (n) { return n.day === d })) loadAll() }
}
place(); render();
if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting })) loadAll() }).observe(card);
if (SJ.cur() === 'plans') loadAll();
document.addEventListener('sj:tab', onTab);
document.addEventListener('sj:who', render);
window.addEventListener('online', function () { if (loadedAt) { loadedAt = 0; loadAll() } });
/* Days re-renders (personalize) can drop the stop link: repaint when the days list changes */
var daysEl = document.getElementById('days');
if (daysEl) new MutationObserver(function () { clearTimeout(paintStops._t); paintStops._t = setTimeout(paintStops, 200) }).observe(daysEl, { childList: true, subtree: true });

/* ---------- photo credits: append to the site's credits list ---------- */
function addCredits() {
  var box = document.getElementById('credits'); if (!box || box.querySelector('.dv-credits')) return;
  var seen = {}, items = [];
  OPTS.forEach(function (o) {
    var phs = o.night ? NIGHTS.map(function (n) { return f(o, n.id, 'photo') }) : [o.photo];
    phs.forEach(function (ph, k) { if (!ph || seen[ph.file]) return; seen[ph.file] = 1; items.push('<li>Dinner vote · ' + esc(o.night ? f(o, NIGHTS[k].id, 'place') : o.name) + ': ' + credit(ph) + '</li>') });
  });
  var ul = document.createElement('ul'); ul.className = 'dv-credits'; ul.style.paddingLeft = '18px'; ul.innerHTML = items.join('');
  box.appendChild(ul);
}
addCredits();
