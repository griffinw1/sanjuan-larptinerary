/* 98-money: the trip's shared tab. Anyone logs what they paid and who it's for (everyone, or just some people);
   it keeps a running balance per person and works out the fewest payments to square everyone up at the end.
   Paying someone back early is a "settle up" entry, which just comes off the balances.

   Storage: same free KV store as the votes/inbox. One record per AUTHOR (the person who logged it), chunked like the inbox:
     lpy_<slug> = "<chunks>-<fnv32>" header, lpy_<slug>_<i> = base64url chunks of {e:[entry], x:[deleted ids]}
     entry = [id, t, k, p, a, w, d]
       k  'e' expense | 's' settle-up (p paid w[0] back)
       p  payer slug   a  amount in cents (no dots in the store)   w  '*' (everyone) or [slugs]   d  what for
   Only the author can delete an entry (it lives in their record). Cached in localStorage (sjMoney) so it paints instantly. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, PBY = SJ.PBY, esc = SJ.esc, LS = SJ.LS, KV = T.votes_store, PREFIX = 'lpy_';
var wrap = document.getElementById('moneyWrap'); if (!wrap) return;
var $ = function (s, r) { return (r || document).querySelector(s) };
var SLUGS = T.people.map(function (p) { return p.slug });

/* ---------- store ---------- */
var ALL = LS.get('sjMoney', {}) || {}, HDR = LS.get('sjMoneyHdr', {}) || {};
var CH = 190, MAXCH = 80;
function rec(s) { var r = ALL[s] || {}; r.e = Array.isArray(r.e) ? r.e : []; r.x = Array.isArray(r.x) ? r.x : []; ALL[s] = r; return r }
function saveLocal() { LS.set('sjMoney', ALL); LS.set('sjMoneyHdr', HDR) }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
function b64d(s) { try { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return JSON.parse(decodeURIComponent(escape(atob(s)))) } catch (e) { return null } }
function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 } return h.toString(36) }
function rawGet(key, tries) {
  tries = tries || 3;
  return fetch(KV.base + '/GetValue/' + KV.app + '/' + encodeURIComponent(key), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json() })
    .then(function (v) { return typeof v === 'string' ? v : '' })
    .catch(function (e) { if (tries > 1) return wait(450 * (4 - tries)).then(function () { return rawGet(key, tries - 1) }); throw e });
}
function rawPut(key, val) {
  return fetch(KV.base + '/UpdateValue/' + KV.app + '/' + encodeURIComponent(key) + '/' + val, { method: 'POST', mode: 'no-cors' }).catch(function () { });
}
/* returns {rec, hdr}; skips the chunks when the header matches what we already have */
function kvGet(s, tries, fresh) {
  tries = tries || 3;
  return rawGet(PREFIX + s).then(function (h) {
    var m = /^(\d{1,2})-([0-9a-z]{1,8})$/.exec(h || '');
    if (!m) return { rec: { e: [], x: [] }, hdr: '' };
    /* the shortcut is only safe for other people: my local copy can hold unsaved entries, so it isn't "what's stored" */
    if (!fresh && (s !== SJ.who() || (!syncing && !LS.get('sjMoneyDirty', false))) && HDR[s] === h && ALL[s]) return { rec: rec(s), hdr: h };
    var n = +m[1], parts = [], i = 0;
    function next() { if (i >= n) return Promise.resolve(); var k = i++; return rawGet(PREFIX + s + '_' + k).then(function (v) { parts[k] = v }).then(next) }
    return Promise.all([next(), next(), next()]).then(function () {
      var enc = parts.join(''); if (fnv(enc) !== m[2]) throw new Error('torn read');
      var o = b64d(enc); if (!o) throw new Error('bad value');
      return { rec: { e: Array.isArray(o.e) ? o.e.filter(valid) : [], x: Array.isArray(o.x) ? o.x : [] }, hdr: h, enc: enc };
    });
  }).catch(function (e) { if (tries > 1) return wait(500 * (4 - tries)).then(function () { return kvGet(s, tries - 1, fresh) }); throw e });
}
/* prev = what's stored right now (just read + hash-checked). New entries go on the end, so only the tail chunks change. */
function kvPut(s, enc, prev) {
  var n = Math.ceil(enc.length / CH), p = Promise.resolve();
  for (var i = 0; i < n; i++) (function (i) {
    var c = enc.slice(i * CH, (i + 1) * CH);
    if (prev && prev.slice(i * CH, (i + 1) * CH) === c) return;
    p = p.then(function () { return rawPut(PREFIX + s + '_' + i, c) }).then(function () { return wait(120) });
  })(i);
  return p.then(function () { var h = n + '-' + fnv(enc); return rawPut(PREFIX + s, h).then(function () { return h }) });
}
function valid(x) { return Array.isArray(x) && x.length >= 6 && typeof x[0] === 'string' && (x[2] === 'e' || x[2] === 's') && PBY[x[3]] && +x[4] > 0 && (x[5] === '*' || Array.isArray(x[5])) }
function merge(a, b) {
  var x = {}, out = [], seen = {};
  a.x.concat(b.x).forEach(function (id) { x[id] = 1 });
  a.e.concat(b.e).forEach(function (en) { if (!valid(en) || seen[en[0]] || x[en[0]]) return; seen[en[0]] = 1; out.push(en) });
  out.sort(function (p, q) { return p[1] - q[1] });
  return { e: out, x: Object.keys(x).slice(-300) };
}
function sig(r) { return r.e.map(function (e) { return e[0] }).sort().join(',') + '|' + r.x.slice().sort().join(',') }

var syncing = null, again = null, status = '';
function syncMine() {
  var me = SJ.who(); if (!me) return Promise.resolve(false);
  if (syncing) { if (!again) again = syncing.then(function () { again = null; return syncMine() }); return again }
  status = 'saving'; soft();
  syncing = kvGet(me, 3, true).then(function (got) {
    var merged = merge(rec(me), got.rec); ALL[me] = merged; saveLocal();
    if (sig(merged) === sig(got.rec)) { HDR[me] = got.hdr; return true }
    var enc = b64e(merged);
    if (enc.length > CH * MAXCH) { SJ.toast('Your money log is full. Tell Griffin.'); return false }
    var attempt = function (n, prev) {
      return kvPut(me, enc, prev).then(function () { return wait(700) }).then(function () { return kvGet(me, 3, true) })
        .then(function (back) {
          if (sig(back.rec) === sig(merged)) { HDR[me] = back.hdr; ALL[me] = back.rec; saveLocal(); return true }
          if (n > 1) return wait(900).then(function () { return attempt(n - 1) });  /* rewrite every chunk on a retry */
          return false;
        }).catch(function () { return n > 1 ? wait(900).then(function () { return attempt(n - 1) }) : false });
    };
    return attempt(3, got.enc);
  }).catch(function () { return false }).then(function (ok) {
    syncing = null; status = ok ? '' : 'failed'; LS.set('sjMoneyDirty', !ok); soft();
    if (!ok) setTimeout(syncMine, 15000);
    return ok;
  });
  return syncing;
}
var loading = null, lastLoad = 0;
function loadAll(force) {
  if (loading) return loading;
  if (!force && Date.now() - lastLoad < 20e3) return Promise.resolve();
  var q = SLUGS.slice(), me = SJ.who();
  function w() {
    if (!q.length) return Promise.resolve(); var s = q.shift();
    return kvGet(s).then(function (got) { HDR[s] = got.hdr; ALL[s] = s === me ? merge(rec(s), got.rec) : got.rec }).catch(function () { }).then(w);
  }
  loading = Promise.all([w(), w(), w()]).then(function () {
    lastLoad = Date.now(); saveLocal(); loading = null; soft();
    if (me && LS.get('sjMoneyDirty', false)) syncMine();
  });
  return loading;
}

/* ---------- math ---------- */
function entries() {
  var out = [];
  SLUGS.forEach(function (s) { var r = rec(s), x = {}; r.x.forEach(function (id) { x[id] = 1 }); r.e.forEach(function (e) { if (valid(e) && !x[e[0]]) out.push({ id: e[0], t: e[1], k: e[2], p: e[3], a: Math.round(+e[4]), w: e[5], d: String(e[6] || ''), by: s }) }) });
  return out.sort(function (a, b) { return b.t - a.t });
}
function who(w) { return w === '*' ? SLUGS.slice() : SLUGS.filter(function (s) { return w.indexOf(s) >= 0 }) }
function shares(e) {
  var L = who(e.w), n = L.length, out = {}; if (!n) return out;
  var base = Math.floor(e.a / n), rem = e.a - base * n;
  L.forEach(function (s, i) { out[s] = base + (i < rem ? 1 : 0) });
  return out;
}
function balances(list) {
  var b = {}; SLUGS.forEach(function (s) { b[s] = 0 });
  list.forEach(function (e) {
    if (e.k === 's') { var to = who(e.w)[0]; if (!to) return; b[e.p] += e.a; b[to] -= e.a; return }
    var sh = shares(e); if (!Object.keys(sh).length) return;
    b[e.p] += e.a; Object.keys(sh).forEach(function (s) { b[s] -= sh[s] });
  });
  return b;
}
/* fewest payments: biggest debtor pays biggest creditor, repeat */
function plan(b) {
  var cr = [], db = [], out = [];
  SLUGS.forEach(function (s) { if (b[s] > 0) cr.push({ s: s, v: b[s] }); else if (b[s] < 0) db.push({ s: s, v: -b[s] }) });
  while (cr.length && db.length) {
    cr.sort(function (a, c) { return c.v - a.v }); db.sort(function (a, c) { return c.v - a.v });
    var c = cr[0], d = db[0], v = Math.min(c.v, d.v);
    if (v > 0) out.push({ from: d.s, to: c.s, a: v });
    c.v -= v; d.v -= v;
    if (!c.v) cr.shift(); if (!d.v) db.shift();
  }
  return out;
}
function $$m(c) { var neg = c < 0, v = Math.abs(c) / 100; return (neg ? '−' : '') + '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
/* "3 people · $15.17 each"; ~ when the cents don't divide evenly */
function eachTxt(amt, n) { if (!n || !amt) return ''; var v = Math.round(amt / n); return n + (n === 1 ? ' person' : ' people') + ' · ' + (amt % n ? '~' : '') + $$m(v) + ' each' }
function name(s) { return PBY[s] ? PBY[s].name : s }
function parseAmt(v) { var n = parseFloat(String(v || '').replace(/[$,\s]/g, '')); return isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) : 0 }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }
function add(k, p, a, w, d) {
  var me = SJ.who(); if (!me) { SJ.openPicker(); return false }
  rec(me).e.push([newId(), Date.now(), k, p, a, w, String(d || '').replace(/\s+/g, ' ').trim().slice(0, 60)]);
  LS.set('sjMoneyDirty', true); saveLocal(); paint(); syncMine(); return true;
}
function del(id) { var me = SJ.who(); if (!me) return; var r = rec(me); r.e = r.e.filter(function (e) { return e[0] !== id }); r.x.push(id); LS.set('sjMoneyDirty', true); saveLocal(); paint(); syncMine() }

/* ---------- UI ---------- */
/* background updates (saves, loads) wait while someone is typing, so a phone keyboard never gets yanked mid-entry */
var pend = false;
function typing() { var a = document.activeElement; return !!(a && wrap.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) }
function soft() { if (typing()) { pend = true; return } pend = false; paint() }
wrap.addEventListener('focusout', function () { setTimeout(function () { if (pend && !typing()) soft() }, 60) });
var form = { p: null, all: true, sel: {}, sp: null, st: null, open: false, more: false };
function av(s) { return PBY[s] ? SJ.avatar(PBY[s]) : '' }
function opts(sel) { return SLUGS.map(function (s) { return '<option value="' + s + '"' + (s === sel ? ' selected' : '') + '>' + esc(name(s)) + '</option>' }).join('') }
function paint() {
  var me = SJ.who(), list = entries(), b = balances(list), pl = plan(b), spent = 0;
  list.forEach(function (e) { if (e.k === 'e') spent += e.a });
  if (form.p == null) form.p = me || SLUGS[0];
  var keep = document.activeElement && wrap.contains(document.activeElement) ? document.activeElement.id : null;
  var vals = {}; ['mnD', 'mnA', 'mnSA'].forEach(function (id) { var el = document.getElementById(id); if (el) vals[id] = el.value });

  var h = '<div class="sec-head"><div class="eyebrow">Money</div><h2>Who owes who</h2><p>Paid for something for the group? Log it here. It keeps the tally and tells everyone who to pay at the end.</p></div>';

  /* you */
  if (me) {
    var mb = b[me] || 0, mine = pl.filter(function (t) { return t.from === me || t.to === me });
    h += '<div class="card mn-me ' + (mb > 0 ? 'up' : mb < 0 ? 'down' : 'even') + '"><div class="row">' + av(me) + '<div><div class="eyebrow">' + esc(name(me)) + '</div>' +
      '<div class="mn-big">' + (mb > 0 ? 'You\'re owed ' + $$m(mb) : mb < 0 ? 'You owe ' + $$m(-mb) : 'You\'re square') + '</div></div></div>' +
      (mine.length ? '<div class="mn-tx">' + mine.slice(0, 3).map(txRow).join('') + '</div>' + (mine.length > 3 ? '<p class="mn-more">+ ' + (mine.length - 3) + ' more under Settle up</p>' : '') : '') + '</div>';
  } else {
    h += '<div class="card mn-me even"><p style="margin:0 0 10px">Pick yourself to log payments and see what you owe.</p><button class="btn sm tap" data-mn="pick">Who are you?</button></div>';
  }

  /* log a payment */
  var sel = form.all ? SLUGS : SLUGS.filter(function (s) { return form.sel[s] }), amt = parseAmt(vals.mnA);
  h += '<div class="sec-head"><h2 style="font-size:24px">Log a payment</h2></div><div class="card mn-form">' +
    '<label class="mn-f"><span>What for</span><input id="mnD" maxlength="60" placeholder="Groceries, Ubers, the boat…" autocomplete="off"></label>' +
    '<div class="mn-2"><label class="mn-f"><span>Amount</span><div class="mn-amt"><b>$</b><input id="mnA" inputmode="decimal" placeholder="0.00" autocomplete="off"></div></label>' +
    '<label class="mn-f"><span>Paid by</span><select id="mnP">' + opts(form.p) + '</select></label></div>' +
    '<div class="mn-f"><span>Split between</span><div class="mn-seg"><button class="tap' + (form.all ? ' on' : '') + '" data-mn="all">Everyone (' + SLUGS.length + ')</button><button class="tap' + (form.all ? '' : ' on') + '" data-mn="some">Just some people</button></div>' +
    (form.all ? '' : '<div class="mn-ppl">' + SLUGS.map(function (s) { return '<button class="mn-pp tap' + (form.sel[s] ? ' on' : '') + '" data-mn-p="' + s + '">' + av(s) + esc(name(s)) + '</button>' }).join('') + '</div>') + '</div>' +
    '<div class="mn-go"><span class="mn-each" id="mnEach">' + (eachTxt(amt, sel.length) || (form.all || sel.length ? '' : 'Tap who it was for')) + '</span><button class="btn tap" data-mn="add">Add it</button></div></div>';

  /* settle up */
  h += '<div class="sec-head"><h2 style="font-size:24px">Settle up</h2><p>The fewest payments that square everyone. Venmo the person, then tap <b>Paid</b> so it comes off.</p></div><div class="card">' +
    (pl.length ? '<div class="mn-tx">' + (form.more || pl.length <= 6 ? pl : pl.slice(0, 5)).map(txRow).join('') + '</div>' + (!form.more && pl.length > 6 ? '<button class="lk tap mn-all" data-mn="more">Show all ' + pl.length + '</button>' : '') : '<p class="mn-none">' + (list.length ? 'Everyone\'s square. 🎉' : 'Nothing logged yet.') + '</p>') +
    '<details class="mn-early"' + (form.open ? ' open' : '') + '><summary>Paid someone back already? Log it</summary><div class="mn-3">' +
    '<label class="mn-f"><span>Who paid</span><select id="mnSF">' + opts(form.sp || me || SLUGS[0]) + '</select></label>' +
    '<label class="mn-f"><span>Paid to</span><select id="mnST">' + opts(form.st || (me === 'griffin' ? SLUGS[1] : 'griffin')) + '</select></label>' +
    '<label class="mn-f"><span>Amount</span><div class="mn-amt"><b>$</b><input id="mnSA" inputmode="decimal" placeholder="0.00" autocomplete="off"></div></label></div>' +
    '<button class="btn sm tap" data-mn="settle">Log the payback</button></details></div>';

  /* balances */
  var mx = Math.max.apply(null, SLUGS.map(function (s) { return Math.abs(b[s]) }).concat([1]));
  h += '<div class="sec-head"><h2 style="font-size:24px">Balances</h2><p>' + (spent ? 'The group has logged ' + $$m(spent) + ' so far. ' : '') + 'Green is owed money, red owes.</p></div><div class="card mn-bal">' +
    SLUGS.map(function (s) { var v = b[s]; return '<div class="mn-br' + (s === me ? ' me' : '') + '">' + av(s) + '<span class="nm">' + esc(name(s)) + '</span><span class="bar"><i class="' + (v >= 0 ? 'up' : 'down') + '" style="width:' + Math.round(Math.abs(v) / mx * 50) + '%"></i></span><b class="' + (v > 0 ? 'up' : v < 0 ? 'down' : '') + '">' + (v ? (v > 0 ? '+' : '') + $$m(v) : '—') + '</b></div>' }).join('') + '</div>';

  /* ledger */
  h += '<div class="sec-head"><h2 style="font-size:24px">Everything logged</h2></div><div class="card mn-log">' +
    (list.length ? list.map(function (e) { return logRow(e, me) }).join('') : '<p class="mn-none">Nothing yet. The first thing you log shows up here.</p>') + '</div>' +
    '<p class="mn-foot">' + (status === 'saving' ? 'Saving…' : status === 'failed' ? 'Couldn\'t save yet. It\'ll keep trying.' : '') + ' Only the person who logged something can delete it. To fix a mistake, delete it and log it again.</p>';

  wrap.innerHTML = h;
  Object.keys(vals).forEach(function (id) { var el = document.getElementById(id); if (el) el.value = vals[id] });
  if (keep) { var k = document.getElementById(keep); if (k) { k.focus(); try { var L = k.value.length; k.setSelectionRange(L, L) } catch (e) { } } }
}
function txRow(t) {
  var me = SJ.who(), mine = t.from === me || t.to === me;
  return '<div class="mn-t' + (mine ? ' me' : '') + '">' + av(t.from) + '<span class="mn-ar">' + esc(t.from === me ? 'You' : name(t.from)) + ' <i>→</i> ' + esc(t.to === me ? 'you' : name(t.to)) + '</span><b>' + $$m(t.a) + '</b>' +
    '<button class="lk tap" data-mn-paid="' + t.from + ' ' + t.to + ' ' + t.a + '">Paid ✓</button></div>';
}
function logRow(e, me) {
  var dt = new Date(e.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), line, mineShare = '';
  if (e.k === 's') {
    var to = who(e.w)[0];
    line = '<b>' + esc(name(e.p)) + '</b> paid <b>' + esc(name(to)) + '</b> back';
  } else {
    var L = who(e.w), sh = shares(e);
    line = '<b>' + esc(name(e.p)) + '</b> paid · ' + (e.w === '*' ? 'split ' + L.length + ' ways' : 'for ' + L.map(name).map(esc).join(', ')) + (L.length > 1 ? ' (' + (e.a % L.length ? '~' : '') + $$m(Math.round(e.a / L.length)) + ' each)' : '');
    if (me && sh[me] && e.p !== me) mineShare = '<span class="mn-ys">Your share ' + $$m(sh[me]) + '</span>';
  }
  return '<div class="mn-l' + (e.k === 's' ? ' s' : '') + '"><span class="mn-ic">' + (e.k === 's' ? '🤝' : '🧾') + '</span><div class="bd"><div class="tt"><span>' + esc(e.d || (e.k === 's' ? 'Paid back' : 'Payment')) + '</span><b>' + $$m(e.a) + '</b></div>' +
    '<div class="sub">' + line + '</div><div class="meta">' + mineShare + '<span>' + dt + (e.by !== e.p ? ' · logged by ' + esc(name(e.by)) : '') + '</span>' +
    (e.by === me ? '<button class="mn-x tap" data-mn-del="' + esc(e.id) + '" aria-label="Delete">Delete</button>' : '') + '</div></div></div>';
}

/* ---------- events ---------- */
wrap.addEventListener('click', function (ev) {
  var t = ev.target.closest('[data-mn],[data-mn-p],[data-mn-paid],[data-mn-del]'); if (!t) return;
  SJ.buzz(6);
  if (t.dataset.mnP) { form.sel[t.dataset.mnP] = !form.sel[t.dataset.mnP]; paint(); return }
  if (t.dataset.mnDel) { var en = entries().filter(function (e) { return e.id === t.dataset.mnDel })[0]; if (en && confirm('Delete "' + (en.d || 'this') + '" (' + $$m(en.a) + ') for everyone?')) del(en.id); return }
  if (t.dataset.mnPaid) {
    var a = t.dataset.mnPaid.split(' ');
    if (!SJ.who()) { SJ.openPicker(); return }
    if (confirm(name(a[0]) + ' paid ' + name(a[1]) + ' ' + $$m(+a[2]) + '? This takes it off both balances.')) { add('s', a[0], +a[2], [a[1]], 'Settled up'); SJ.toast('Logged. ' + name(a[0]) + ' → ' + name(a[1]) + ' ' + $$m(+a[2])) }
    return;
  }
  var k = t.dataset.mn;
  if (k === 'pick') SJ.openPicker();
  else if (k === 'all') { form.all = true; paint() }
  else if (k === 'more') { form.more = true; paint() }
  else if (k === 'some') { form.all = false; if (!Object.keys(form.sel).some(function (s) { return form.sel[s] })) { form.sel = {}; if (SJ.who()) form.sel[SJ.who()] = true } paint() }
  else if (k === 'add') {
    var d = $('#mnD').value.trim(), amt = parseAmt($('#mnA').value), w = form.all ? '*' : SLUGS.filter(function (s) { return form.sel[s] });
    if (!d) { SJ.toast('Say what it was for'); $('#mnD').focus(); return }
    if (!amt) { SJ.toast('Put in an amount'); $('#mnA').focus(); return }
    if (w !== '*' && !w.length) { SJ.toast('Tap who it was for'); return }
    if (w !== '*' && w.length === 1 && w[0] === form.p) { SJ.toast('That\'s just you paying for yourself'); return }
    if (add('e', form.p, amt, w, d)) { $('#mnD').value = ''; $('#mnA').value = ''; form.all = true; form.sel = {}; form.p = SJ.who() || form.p; paint(); SJ.toast('Logged ' + $$m(amt) + ' for ' + d) }
  } else if (k === 'settle') {
    var f = $('#mnSF').value, to = $('#mnST').value, sa = parseAmt($('#mnSA').value);
    if (f === to) { SJ.toast('Pick two different people'); return }
    if (!sa) { SJ.toast('Put in an amount'); $('#mnSA').focus(); return }
    if (add('s', f, sa, [to], 'Paid back')) { $('#mnSA').value = ''; form.open = false; paint(); SJ.toast('Logged. ' + name(f) + ' → ' + name(to) + ' ' + $$m(sa)) }
  }
});
wrap.addEventListener('change', function (ev) {
  if (ev.target.id === 'mnP') form.p = ev.target.value;
  if (ev.target.id === 'mnSF') form.sp = ev.target.value;
  if (ev.target.id === 'mnST') form.st = ev.target.value;
});
wrap.addEventListener('toggle', function (ev) { if (ev.target.classList && ev.target.classList.contains('mn-early')) form.open = ev.target.open }, true);
wrap.addEventListener('input', function (ev) {
  if (ev.target.id !== 'mnA') return;
  var sel = form.all ? SLUGS : SLUGS.filter(function (s) { return form.sel[s] }), amt = parseAmt(ev.target.value), el = $('#mnEach');
  if (el) el.textContent = eachTxt(amt, sel.length) || (sel.length ? '' : 'Tap who it was for');
});
document.addEventListener('sj:who', function () { form.p = SJ.who() || form.p; paint(); loadAll(true) });
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'money') loadAll() });
setInterval(function () { if (SJ.cur() === 'money' && !document.hidden) loadAll() }, 45000);
paint();
if (SJ.cur() === 'money') loadAll(true); else setTimeout(function () { loadAll(true) }, 5000);
window.SJMoney = { entries: entries, balances: function () { return balances(entries()) }, plan: function () { return plan(balances(entries())) }, loadAll: loadAll, sync: syncMine };
