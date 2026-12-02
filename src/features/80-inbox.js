/* 80-inbox: "Tell Griffin". A chat-style inbox where each person sends structured requests (room, flight,
   own plan, food, other). Stored per person in the same free KV store as the votes:
     record  {"m":[{id,t,k,d,x,s}],"r":{id:"reply"}}, base64url, newest 15 kept, ≤ 14 chunks of 190 chars
     keys    lpm_<slug> = "<chunks>-<hash>" header (no dots: IIS 404s them), lpm_<slug>_<i> = chunk i (the store caps a value at ~210 chars)
   Cached in localStorage (sjInbox = {slug: rec}) so it works offline and paints instantly.
   Pending requests show live on the House tab (room pills), Flights tab (Arrivals) and Home (Griffin's count).
   Griffin integrates them into data/*.json with _dev/inbox.py (see CLAUDE.md → "Integrating the inbox"). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, PBY = SJ.PBY, esc = SJ.esc, LS = SJ.LS;
var KV = T.votes_store, PREFIX = 'lpm_', MAXMSG = 15;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };

/* ---------- data ---------- */
var ALL = LS.get('sjInbox', {}) || {};          /* {slug: {m:[], r:{}}} */
var DEL = LS.get('sjInboxDel', []) || [];       /* ids unsent from this device (tombstones) */
var lastLoad = 0, loading = null;
function rec(slug) { var r = ALL[slug] || {}; r.m = Array.isArray(r.m) ? r.m : []; r.r = r.r && typeof r.r === 'object' ? r.r : {}; ALL[slug] = r; return r }
function saveLocal() { LS.set('sjInbox', ALL); LS.set('sjInboxDel', DEL.slice(-60)) }

function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
function b64d(s) { try { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return JSON.parse(decodeURIComponent(escape(atob(s)))) } catch (e) { return null } }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
/* The store rejects any URL path over ~260 chars, so a value can be at most ~210 chars. A record is therefore
   CHUNKED: header key lpm_<slug> = "<chunks>-<fnv32 base36>", chunk keys lpm_<slug>_<i> hold ≤CH chars each of the
   base64url record. Chunks are written first, the header last; a torn read fails the hash and is retried. */
var CH = 190, MAXCH = 14;
function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 } return h.toString(36) }
function rawGet(key, tries) {
  tries = tries || 3;
  return kvf(KV.base + '/GetValue/' + KV.app + '/' + encodeURIComponent(key), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json() })
    .then(function (v) { return typeof v === 'string' ? v : '' })
    .catch(function (e) { if (tries > 1) return wait(450 * (4 - tries)).then(function () { return rawGet(key, tries - 1) }); throw e });
}
function rawPut(key, val) {
  return fetch(KV.base + '/UpdateValue/' + KV.app + '/' + encodeURIComponent(key) + '/' + val, { method: 'POST', mode: 'no-cors' }).catch(function () {});
}
function kvGet(slug, tries) {
  tries = tries || 3;
  return rawGet(PREFIX + slug).then(function (h) {
    var m = /^(\d{1,2})-([0-9a-z]{1,8})$/.exec(h || '');
    if (!m) return { m: [], r: {} };                       /* empty or unknown → nothing sent yet */
    var n = +m[1], parts = [], i = 0;
    function next() { if (i >= n) return Promise.resolve(); var k = i++; return rawGet(PREFIX + slug + '_' + k).then(function (v) { parts[k] = v }).then(next) }
    return Promise.all([next(), next(), next()]).then(function () {
      var enc = parts.join(''); if (fnv(enc) !== m[2]) throw new Error('torn read');
      var o = b64d(enc); if (!o) throw new Error('bad value'); return o;
    });
  }).catch(function (e) { if (tries > 1) return wait(500 * (4 - tries)).then(function () { return kvGet(slug, tries - 1) }); throw e });
}
function kvPut(slug, enc) {
  var n = Math.ceil(enc.length / CH), ks = [];
  for (var i = 0; i < n; i++) ks.push(i);
  /* one at a time: bursts get 503s */
  return ks.reduce(function (p, i) { return p.then(function () { return rawPut(PREFIX + slug + '_' + i, enc.slice(i * CH, (i + 1) * CH)) }).then(function () { return wait(120) }) }, Promise.resolve())
    .then(function () { return rawPut(PREFIX + slug, n + '-' + fnv(enc)) });
}
function clean(x) { return { id: String(x.id), t: +x.t || 0, k: KINDS[x.k] ? x.k : 'other', d: x.d && typeof x.d === 'object' ? x.d : {}, x: String(x.x || '').slice(0, 200), s: x.s === 'done' || x.s === 'note' ? x.s : 'new' } }
var QUEUED = {};
/* drop the oldest messages (done ones first) until the encoded value fits in a URL */
function fit(r) {
  var m = r.m.slice(-MAXMSG).map(clean), out;
  while (true) {
    var keep = {}; m.forEach(function (x) { keep[x.id] = 1 });
    var rr = {}; Object.keys(r.r).forEach(function (k) { if (keep[k]) rr[k] = r.r[k] });
    out = { m: m, r: rr }; if (r.c) out.c = r.c;
    if (b64e(out).length <= CH * MAXCH || m.length <= 1) return out;
    var di = -1; for (var i = 0; i < m.length - 1; i++) { if (m[i].s !== 'new') { di = i; break } }
    m = m.slice(0); m.splice(di >= 0 ? di : 0, 1);
  }
}
/* merge: remote wins for messages it has (Griffin may have marked them done). A local-only message is kept (and
   re-pushed) only if the server has never had it; if the server had it and now doesn't, it was cleared/unsent
   elsewhere, so it's dropped. c = "cleared at" (unix): the integrator's --reset sets it; anything older is gone. */
var SEEN = {}; (LS.get('sjInboxSeen', []) || []).forEach(function (id) { SEEN[id] = 1 });
function merge(local, remote) {
  var byId = {}, order = [], inRemote = {}, c = Math.max(+local.c || 0, +remote.c || 0);
  (remote.m || []).forEach(function (x) { if (x && x.id) inRemote[x.id] = 1 });
  (remote.m || []).concat(local.m || []).forEach(function (x) {
    if (!x || !x.id || DEL.indexOf(x.id) >= 0 || byId[x.id]) return;
    if (c && x.t <= c) return;
    if (!inRemote[x.id] && SEEN[x.id]) return;
    byId[x.id] = x; order.push(x.id) });
  var fresh = 0; Object.keys(inRemote).forEach(function (id) { if (!SEEN[id]) { SEEN[id] = 1; fresh = 1 } });
  if (fresh) LS.set('sjInboxSeen', Object.keys(SEEN).slice(-400));
  var m = order.map(function (id) { return byId[id] }).sort(function (a, b) { return a.t - b.t });
  var r = {}; [local.r || {}, remote.r || {}].forEach(function (o) { Object.keys(o).forEach(function (k) { r[k] = o[k] }) });
  return fit({ m: m, r: r, c: c });
}
function ids(r) { return (r.c || 0) + ':' + (r.m || []).map(function (x) { return x.id }).sort().join(',') }

/* read-modify-write my own key, then read back to confirm */
var syncing = null, again = null;
function syncMine() {
  var me = SJ.who(); if (!me) return Promise.resolve(false);
  if (syncing) { if (!again) again = syncing.then(function () { again = null; return syncMine() }); return again }
  syncing = kvGet(me).then(function (remote) {
    var merged = merge(rec(me), remote); ALL[me] = merged; saveLocal(); paintAll();
    if (ids(merged) === ids(remote)) return true;               /* nothing to push */
    var attempt = function (n) {
      return kvPut(me, b64e(merged)).catch(function () {}).then(function () { return wait(700) })
        .then(function () { return kvGet(me) })
        .then(function (back) {
          var ok = merged.m.every(function (x) { return back.m.some(function (y) { return y.id === x.id }) });
          if (ok) { ALL[me] = merge(merged, back); saveLocal(); paintAll(); return true }
          if (n > 1) return wait(900).then(function () { return attempt(n - 1) });
          return false;
        }).catch(function () { return n > 1 ? wait(900).then(function () { return attempt(n - 1) }) : false });
    };
    return attempt(3);
  }).catch(function (e) { console.warn('[inbox] sync failed', e && e.message); return false }).then(function (ok) { syncing = null; return ok });
  return syncing;
}
function loadAll(force) {
  if (loading) return loading;
  if (!force && Date.now() - lastLoad < 90e3) return Promise.resolve();
  var q = T.people.map(function (p) { return p.slug }), me = SJ.who();
  function w() {
    if (!q.length) return Promise.resolve(); var s = q.shift();
    return kvGet(s).then(function (v) { ALL[s] = s === me ? merge(rec(s), v) : fit({ m: v.m || [], r: v.r || {}, c: v.c }) }).catch(function () {}).then(w);
  }
  loading = Promise.all([w(), w(), w()]).then(function () { lastLoad = Date.now(); saveLocal(); loading = null; paintAll();
  });
  return loading;
}

/* ---------- helpers ---------- */
var KINDS = {
  room: { e: '🛏️', l: 'Room' }, flight: { e: '✈️', l: 'Flight' }, plan: { e: '📅', l: 'My plan' },
  food: { e: '🍽️', l: 'Food' }, other: { e: '💬', l: 'Other' }
};
/* Flights are switched off for now (Griffin: everyone's on the same group flight). Old flight messages still render.
   To bring them back, add 'flight' to CHIPS and set FLIGHTS_ON = true. */
var FLIGHTS_ON = false, CHIPS = ['room', 'plan', 'food', 'other'];
var GROUP = { al: 'Frontier', a: { n: '', dt: '2027-03-06', tm: '16:13', fr: 'BOS' }, b: { n: '', dt: '2027-03-12', tm: '06:54', to: 'BOS' } };
function rooms() {
  var L = T.house_layout, out = [];
  if (L && L.floors) L.floors.forEach(function (f) { f.rooms.forEach(function (r) { out.push({ id: r.id, name: r.name, floor: f.name, beds: r.beds || '', sleeps: r.sleeps || 0 }) }) });
  return out;
}
function roomBy(id) { return rooms().filter(function (r) { return r.id === id })[0] }
function roomLabel(id) { var r = roomBy(id); return r ? r.floor + ' · ' + r.name : id }
function nm(slug) { return PBY[slug] ? PBY[slug].name : slug }
function fmt12(hm) { var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return hm || ''; var h = +m[1]; return ((h + 11) % 12 + 1) + ':' + m[2] + (h < 12 ? ' AM' : ' PM') }
function fmtDate(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return iso || ''; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) }
function ago(t) { var s = Date.now() / 1000 - t; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return Math.floor(s / 86400) + 'd ago' }
/* looks like a 6-char airline confirmation code (letters + digits, caps) */
function looksPrivate(s) { return /\b(?=[A-Z0-9]{6}\b)(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}\b/.test(s || '') || /\b(door|gate|wi-?fi)\s*(code|password|pw)\b/i.test(s || '') }
function summary(x) {
  var d = x.d || {};
  if (x.k === 'room') return '<b>' + esc(roomLabel(d.rm)) + '</b>' + (d.w && d.w.length ? ' with ' + d.w.map(function (s) { return esc(nm(s)) }).join(', ') : ', solo');
  if (x.k === 'flight') {
    if (d.same) return '<b>Group flight</b> · Frontier BOS 11:08 → SJU 4:13 PM, back 6:54 AM Fri';
    var a = d.a || {}, b = d.b || {}, parts = [];
    if (a.n || a.tm) parts.push('In: <b>' + esc([d.al, a.n].filter(Boolean).join(' ')) + '</b>' + (a.dt ? ' · ' + esc(fmtDate(a.dt)) : '') + (a.tm ? ' · lands ' + esc(fmt12(a.tm)) : ''));
    if (b.n || b.tm) parts.push('Out: <b>' + esc([d.al, b.n].filter(Boolean).join(' ')) + '</b>' + (b.dt ? ' · ' + esc(fmtDate(b.dt)) : '') + (b.tm ? ' · leaves ' + esc(fmt12(b.tm)) : ''));
    return parts.join('<br>') || esc(d.al || 'Flight');
  }
  if (x.k === 'plan') { var day = T.days[d.dy]; return '<b>' + esc(day ? day.dow + ' ' + day.dnum : 'Some day') + (d.tm ? ' · ' + esc(fmt12(d.tm)) : '') + '</b> · ' + esc(d.n || '') + (d.add ? ' <span class="tg-mini">on your Days</span>' : '') }
  if (x.k === 'food') return [d.al ? '<b>Allergies:</b> ' + esc(d.al) : '', d.no ? '<b>Won\'t eat:</b> ' + esc(d.no) : ''].filter(Boolean).join('<br>') || 'Food note';
  return '';
}
function pending() { var n = 0; T.people.forEach(function (p) { rec(p.slug).m.forEach(function (x) { if (x.s === 'new') n++ }) }); return n }

/* ---------- panel ---------- */
var root = document.createElement('div');
root.id = 'tgInbox'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Tell Griffin');
root.innerHTML = '<div class="tg-panel"><header class="tg-head"><div class="tg-grab"></div><span class="tg-gav">G</span><div class="tg-ht"><b>Tell Griffin</b><span>He reads these. Then he fixes the plan.</span></div>' +
  '<button class="tg-x tap" data-tg-close aria-label="Close">✕</button></header>' +
  '<div class="tg-warn">🔒 Don\'t put confirmation codes or anything private here. Everyone can technically see it.</div>' +
  '<div class="tg-body" id="tgBody"></div>' +
  '<div class="tg-compose" id="tgCompose"></div>' +
  '<footer class="tg-foot"><div class="tg-chips" id="tgChips">' + CHIPS.map(function (k) { return '<button class="tg-chip tap" data-tg-kind="' + k + '"><span>' + KINDS[k].e + '</span>' + KINDS[k].l + '</button>' }).join('') + '</div></footer></div>';
document.body.appendChild(root);
var body = $('#tgBody', root), compose = $('#tgCompose', root), openKind = null, wantOpen = null;

function bubbleHTML(x, mine, r) {
  var st = x.s === 'done' ? '<span class="tg-st done">Done ✓</span>' : x.s === 'note' ? '<span class="tg-st note">Noted</span>' : (QUEUED[x.id] ? '<span class="tg-st q">Sending…</span>' : '<span class="tg-st new">Pending</span>');
  var h = '<div class="tg-row me"><div class="tg-b me k-' + esc(x.k) + '"><div class="tg-k">' + (KINDS[x.k] || KINDS.other).e + ' ' + esc((KINDS[x.k] || KINDS.other).l) + '</div>' +
    (summary(x) ? '<div class="tg-sum">' + summary(x) + '</div>' : '') + (x.x ? '<div class="tg-x2">' + esc(x.x) + '</div>' : '') +
    '<div class="tg-meta">' + st + '<span>' + esc(ago(x.t)) + '</span>' + (mine && x.s === 'new' ? '<button class="tg-un tap" data-tg-unsend="' + esc(x.id) + '">Unsend</button>' : '') + '</div></div></div>';
  if (r) h += '<div class="tg-row them"><span class="tg-gav sm">G</span><div class="tg-b them">' + esc(r) + '</div></div>';
  return h;
}
function intro() {
  var p = PBY[SJ.who()];
  return '<div class="tg-row them"><span class="tg-gav sm">G</span><div class="tg-b them">' + (p ? 'Hi ' + esc(p.name) + '. ' : '') + 'What do you need. Pick one below. Be specific, I\'m not a mind reader.</div></div>';
}
function griffinView() {
  var rows = [];
  T.people.forEach(function (p) { var r = rec(p.slug); r.m.forEach(function (x) { if (x.s === 'new') rows.push({ p: p, x: x }) }) });
  rows.sort(function (a, b) { return b.x.t - a.x.t });
  return '<div class="tg-admin"><div class="tg-ah"><b>Everyone\'s requests</b><span>' + rows.length + ' new</span><button class="tg-ref tap" data-tg-refresh>↻</button></div>' +
    (rows.length ? rows.map(function (o) { return '<div class="tg-ar">' + SJ.avatar(o.p) + '<div><div class="tg-k">' + (KINDS[o.x.k] || KINDS.other).e + ' ' + esc(o.p.name) + ' · ' + esc(ago(o.x.t)) + '</div>' + (summary(o.x) ? '<div class="tg-sum">' + summary(o.x) + '</div>' : '') + (o.x.x ? '<div class="tg-x2">' + esc(o.x.x) + '</div>' : '') + '</div></div>' }).join('') :
      '<p class="tg-empty">Nothing new. Suspicious.</p>') +
    '<p class="tg-tip">To make these official: ask Claude to "integrate the inbox".</p></div>';
}
function renderBody() {
  var me = SJ.who(); if (!me) { body.innerHTML = intro(); return }
  var r = rec(me), h = (me === 'griffin' ? griffinView() : '') + intro();
  r.m.forEach(function (x) { h += bubbleHTML(x, true, r.r[x.id]) });
  if (!r.m.length) h += '<p class="tg-empty">Nothing sent yet.</p>';
  body.innerHTML = h;
  body.scrollTop = body.scrollHeight;
}

/* ---------- forms ---------- */
function chipsPeople(sel) {
  var me = SJ.who();
  return T.people.filter(function (p) { return p.slug !== me }).map(function (p) { return '<button type="button" class="tg-pp tap' + (sel.indexOf(p.slug) >= 0 ? ' on' : '') + '" data-tg-pp="' + p.slug + '">' + SJ.avatar(p) + '<span>' + esc(p.name) + '</span></button>' }).join('');
}
function formHTML(k, preset) {
  preset = preset || {};
  var head = '<div class="tg-fh"><b>' + KINDS[k].e + ' ' + KINDS[k].l + '</b><button type="button" class="tg-fx tap" data-tg-cancel aria-label="Cancel">✕</button></div>';
  var note = function (ph) { return '<label class="tg-l"><span class="tg-lt">Note <i>(optional)</i></span><textarea name="x" maxlength="200" rows="2" placeholder="' + esc(ph) + '"></textarea></label>' };
  var send = '<button class="btn tap tg-send" type="submit">Send to Griffin</button>';
  if (k === 'room') {
    var rs = rooms();
    if (!rs.length) return '<form class="tg-form" data-k="room">' + head + '<p class="tg-hint">Room list isn\'t loaded yet. Say which room in the note.</p>' + note('Which room, who with') + send + '</form>';
    return '<form class="tg-form" data-k="room">' + head + '<p class="tg-hint">Pick a room. Pick up to 3 people. No guarantees. The bunk room exists.</p>' +
      '<div class="tg-rooms">' + rs.map(function (r) { return '<button type="button" class="tg-rm tap' + (preset.rm === r.id ? ' on' : '') + '" data-tg-rm="' + esc(r.id) + '"><b>' + esc(r.name) + '</b><span>' + esc(r.floor) + '</span><span>' + esc(r.beds) + (r.sleeps ? ' · sleeps ' + r.sleeps : '') + '</span></button>' }).join('') + '</div>' +
      '<div class="tg-l">Sharing with <span id="tgPpN">(0 of 3)</span></div><div class="tg-ppl">' + chipsPeople([]) + '</div>' + note('Anything Griffin should know') + send + '</form>';
  }
  if (k === 'flight') {
    return '<form class="tg-form" data-k="flight">' + head + '<p class="tg-hint">Flight number, not confirmation code. Those are different.</p>' +
      '<label class="tg-tog tap"><input type="checkbox" name="same"' + (preset.same ? ' checked' : '') + '><span class="tg-sw"></span><span>Same as the group flight<small>BOS 11:08 → SJU 4:13 PM Sat · back 6:54 AM Fri</small></span></label>' +
      '<div class="tg-fl"><label class="tg-l">Airline<input name="al" maxlength="30" value="Frontier"></label>' +
      '<fieldset><legend>Getting there</legend><div class="tg-3"><label class="tg-l">Flight #<input name="an" maxlength="10" placeholder="F9 2177" autocapitalize="characters"></label><label class="tg-l">Date<input type="date" name="adt" value="2027-03-06" min="2027-03-01" max="2027-03-12"></label><label class="tg-l">Lands<input type="time" name="atm" value="16:13"></label></div></fieldset>' +
      '<fieldset><legend>Going home</legend><div class="tg-3"><label class="tg-l">Flight #<input name="bn" maxlength="10" placeholder="F9 2178" autocapitalize="characters"></label><label class="tg-l">Date<input type="date" name="bdt" value="2027-03-12" min="2027-03-06" max="2027-03-20"></label><label class="tg-l">Leaves<input type="time" name="btm" value="06:54"></label></div></fieldset></div>' +
      note('Landing early, leaving late, connecting somewhere') + send + '</form>';
  }
  if (k === 'plan') {
    var can = typeof SJ.addPlan === 'function';
    return '<form class="tg-form" data-k="plan">' + head + '<p class="tg-hint">Doing your own thing? Say when and what.</p>' +
      '<div class="tg-days">' + T.days.map(function (d, i) { return '<button type="button" class="tg-day tap' + (i === (preset.dy || 0) ? ' on' : '') + '" data-tg-day="' + i + '"><span>' + esc(d.dow) + '</span><b>' + esc(d.dnum) + '</b></button>' }).join('') + '</div>' +
      '<div class="tg-2"><label class="tg-l">Time<input type="time" name="tm" value="14:00"></label><label class="tg-l">What<input name="n" maxlength="60" required placeholder="Golf, a nap, a friend in Condado"></label></div>' +
      note('Where, who else, whether anyone can join') +
      (can ? '<label class="tg-tog tap"><input type="checkbox" name="add" checked><span class="tg-sw"></span><span>Also add it to my Days timeline</span></label>' : '') + send + '</form>';
  }
  if (k === 'food') {
    return '<form class="tg-form" data-k="food">' + head + '<p class="tg-hint">Allergies first. Preferences second. This goes into the dinner bookings for 12.</p>' +
      '<label class="tg-l">Allergies<input name="al" maxlength="80" placeholder="Shellfish, peanuts, none"></label>' +
      '<label class="tg-l">Won\'t eat<input name="no" maxlength="80" placeholder="Cilantro, red meat, anything that looks at me"></label>' + note('Vegetarian, kosher, etc.') + send + '</form>';
  }
  return '<form class="tg-form" data-k="other">' + head + '<p class="tg-hint">Anything else. Within reason.</p><label class="tg-l">Message<textarea name="x" maxlength="200" rows="3" required placeholder="Say it"></textarea></label><div class="tg-cnt"><span id="tgCnt">0</span>/200</div>' + send + '</form>';
}
function openForm(k, preset) {
  openKind = k; compose.innerHTML = formHTML(k, preset); compose.classList.add('on');
  $$('.tg-chip', root).forEach(function (c) { c.classList.toggle('on', c.dataset.tgKind === k) });
  var f = $('form', compose); syncFlight(f);
  setTimeout(function () { compose.scrollTop = 0; var first = $('input:not([type=checkbox]):not([type=date]):not([type=time]),textarea', f); if (first && matchMedia('(pointer:fine)').matches) first.focus() }, 40);
}
function closeForm() { openKind = null; compose.innerHTML = ''; compose.classList.remove('on'); $$('.tg-chip', root).forEach(function (c) { c.classList.remove('on') }) }
function syncFlight(f) { if (!f || f.dataset.k !== 'flight') return; var same = f.same.checked; $('.tg-fl', f).classList.toggle('off', same); $$('.tg-fl input', f).forEach(function (i) { i.disabled = same }) }

function collect(f) {
  var k = f.dataset.k, d = {}, x = (f.x ? f.x.value : '').trim().slice(0, 200);
  if (k === 'room') {
    var rm = $('.tg-rm.on', f); if (rooms().length && !rm) return { err: 'Pick a room first.' };
    if (rm) d.rm = rm.dataset.tgRm; d.w = $$('.tg-pp.on', f).map(function (b) { return b.dataset.tgPp });
    if (!rm && !x) return { err: 'Say which room.' };
  } else if (k === 'flight') {
    if (f.same.checked) { d.same = 1; d.al = 'Frontier' }
    else {
      var up = function (s) { return s.trim().toUpperCase().replace(/\s+/g, ' ').slice(0, 10) };
      d.al = f.al.value.trim().slice(0, 30) || 'Frontier';
      d.a = { n: up(f.an.value), dt: f.adt.value, tm: f.atm.value }; d.b = { n: up(f.bn.value), dt: f.bdt.value, tm: f.btm.value };
      if (!d.a.n && !d.b.n) return { err: 'Add at least one flight number. Or tick "same as the group".' };
      var okn = function (n) { return !n || /^([A-Z][A-Z0-9]|[A-Z0-9][A-Z])?\s?\d{1,4}$/.test(n) };
      if (!okn(d.a.n) || !okn(d.b.n)) return { err: 'Flight numbers look like F9 2177. If that was a confirmation code, it stays in your email.' };
    }
  } else if (k === 'plan') {
    var dy = $('.tg-day.on', f); d.dy = dy ? +dy.dataset.tgDay : 0; d.tm = f.tm.value; d.n = f.n.value.trim().slice(0, 60);
    if (!d.n) return { err: 'What are you doing, though.' };
    if (f.add && f.add.checked) d.add = 1;
  } else if (k === 'food') {
    d.al = f.al.value.trim().slice(0, 80); d.no = f.no.value.trim().slice(0, 80);
    if (!d.al && !d.no && !x) return { err: 'You left it blank. Noted: eats everything.' };
  } else if (!x) return { err: 'Type something first.' };
  var blob = JSON.stringify(d) + ' ' + x;
  return { k: k, d: d, x: x, priv: looksPrivate(blob) };
}
function send(f) {
  var me = SJ.who(); if (!me) { closePanel(); wantOpen = {}; SJ.openPicker(); SJ.toast('Pick who you are first'); return }
  var c = collect(f); if (c.err) { SJ.buzz([20, 40, 20]); SJ.toast(c.err); return }
  if (c.priv && !f.dataset.ok) { f.dataset.ok = '1'; SJ.buzz([20, 40, 20]); SJ.toast('That looks like a code or something private. Tap Send again if it isn\'t.', 3800); return }
  var msg = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 4), t: Math.floor(Date.now() / 1000), k: c.k, d: c.d, x: c.x, s: 'new' };
  if (c.k === 'plan' && c.d.add && typeof SJ.addPlan === 'function') { try { SJ.addPlan({ d: c.d.dy, t: c.d.tm, n: c.d.n, x: c.x }) } catch (e) { delete msg.d.add } }
  var r = rec(me); r.m.push(msg); ALL[me] = fit(r); saveLocal();
  QUEUED[msg.id] = 1; closeForm(); renderBody(); paintAll();
  SJ.buzz([8, 40, 8]); SJ.confetti(10);
  syncMine().then(function (ok) {
    delete QUEUED[msg.id]; renderBody();
    SJ.toast(ok ? 'Sent. It\'s on the site as pending.' : 'Saved on this phone. It\'ll retry when the store wakes up.', 3000);
  });
}
function unsend(id) {
  var me = SJ.who(); if (!me) return; var r = rec(me);
  r.m = r.m.filter(function (x) { return x.id !== id }); delete r.r[id]; if (DEL.indexOf(id) < 0) DEL.push(id); saveLocal(); renderBody(); paintAll(); SJ.buzz(12);
  /* push the removal: remote has it, local doesn't → merge drops it (tombstone) → ids differ → write */
  syncMine().then(function (ok) { SJ.toast(ok ? 'Unsent.' : 'Unsent here. The store didn\'t answer; it\'ll retry.') });
}

/* ---------- open / close ---------- */
var lastFocus = null;
function openPanel(kind, preset) {
  if (!SJ.who()) { wantOpen = { kind: kind, preset: preset }; SJ.openPicker(); SJ.toast('Pick who you are first. Griffin needs to know who\'s asking.'); return }
  lastFocus = document.activeElement;
  if (kind === 'plan' && !preset) preset = { dy: SJ.curDay() || 0 };
  renderBody(); closeForm(); if (kind) openForm(kind, preset);
  document.documentElement.classList.add('tg-lock'); root.classList.add('on'); SJ.buzz(8);
  setTimeout(function () { var x = $('.tg-x', root); if (x && !kind) x.focus({ preventScroll: true }) }, 60);
  syncMine(); loadAll(true);
}
function closePanel() {
  if (!root.classList.contains('on')) return;
  root.classList.remove('on'); document.documentElement.classList.remove('tg-lock'); closeForm();
  if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }) } catch (e) {}
}
/* phones: the panel follows a downward drag and closes on a flick (shared with the More sheet) */
if (SJ.dragSheet) SJ.dragSheet($('.tg-panel', root), closePanel);
window.SJInbox = { open: openPanel, close: closePanel, all: function () { return ALL }, refresh: function () { return loadAll(true) }, sync: syncMine };

root.addEventListener('click', function (e) {
  if (e.target === root || e.target.closest('[data-tg-close]')) { closePanel(); return }
  var k = e.target.closest('[data-tg-kind]'); if (k) { SJ.buzz(6); if (openKind === k.dataset.tgKind) closeForm(); else openForm(k.dataset.tgKind); return }
  if (e.target.closest('[data-tg-cancel]')) { SJ.buzz(6); closeForm(); return }
  var rm = e.target.closest('[data-tg-rm]'); if (rm) { SJ.buzz(6); $$('.tg-rm', compose).forEach(function (b) { b.classList.toggle('on', b === rm) }); return }
  var pp = e.target.closest('[data-tg-pp]'); if (pp) {
    var on = $$('.tg-pp.on', compose).length;
    if (!pp.classList.contains('on') && on >= 3) { SJ.buzz([20, 40, 20]); SJ.toast('Three roommates max. It\'s a bedroom.'); return }
    pp.classList.toggle('on'); SJ.buzz(6); var n = $('#tgPpN'); if (n) n.textContent = '(' + $$('.tg-pp.on', compose).length + ' of 3)'; return
  }
  var dy = e.target.closest('[data-tg-day]'); if (dy) { SJ.buzz(6); $$('.tg-day', compose).forEach(function (b) { b.classList.toggle('on', b === dy) }); return }
  var un = e.target.closest('[data-tg-unsend]'); if (un) { unsend(un.dataset.tgUnsend); return }
  if (e.target.closest('[data-tg-refresh]')) { SJ.buzz(6); loadAll(true).then(function () { renderBody(); SJ.toast('Refreshed') }); return }
});
root.addEventListener('change', function (e) { if (e.target.name === 'same') { syncFlight(e.target.form); SJ.buzz(6) } });
root.addEventListener('input', function (e) { if (e.target.form && e.target.form.dataset.ok) delete e.target.form.dataset.ok; var c = $('#tgCnt'); if (c && e.target.name === 'x') c.textContent = e.target.value.length });
root.addEventListener('submit', function (e) { e.preventDefault(); send(e.target) });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('on')) { e.stopPropagation(); if (openKind) closeForm(); else closePanel() } }, true);
/* swipe the header down to close (phones) */
(function () { var sy = null, head = $('.tg-head', root);
  head.addEventListener('touchstart', function (e) { sy = e.touches[0].clientY }, { passive: true });
  head.addEventListener('touchend', function (e) { if (sy != null && e.changedTouches[0].clientY - sy > 70) closePanel(); sy = null });
})();
/* entry points: our own [data-tg-open] buttons, plus the core's [data-open-inbox] ("tell Griffin here" on Days / Vote).
   Either may carry a kind (room|flight|plan|food|other) to open straight into that form. */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-tg-open],[data-open-inbox]'); if (!b || root.contains(b)) return; e.preventDefault();
  var k = b.hasAttribute('data-tg-open') ? b.getAttribute('data-tg-open') : b.getAttribute('data-open-inbox');
  var sh = $('#sheet'); if (sh && sh.classList.contains('on')) { sh.classList.remove('on'); $('#sheetBg').classList.remove('on') }
  openPanel(KINDS[k] && (k !== 'flight' || FLIGHTS_ON) ? k : null);
});
document.addEventListener('sj:who', function () {
  if (wantOpen && SJ.who()) { var w = wantOpen; wantOpen = null; setTimeout(function () { openPanel(w.kind, w.preset) }, 350) }
  if (root.classList.contains('on')) renderBody();
  paintAll(); syncMine();
});

/* ---------- live integration on the site ---------- */
function latestBy(kind, statuses) {
  var out = {};
  T.people.forEach(function (p) { var r = rec(p.slug), last = null; r.m.forEach(function (x) { if (x.k === kind && statuses.indexOf(x.s) >= 0 && (!last || x.t > last.t)) last = x }); if (last) out[p.slug] = last });
  return out;
}
var painting = false;
function paintRooms() {
  var by = latestBy('room', ['new']), per = {};
  Object.keys(by).forEach(function (s) { var x = by[s]; if (!x.d || !x.d.rm) return; (per[x.d.rm] = per[x.d.rm] || []).push({ who: s, w: x.d.w || [] }) });
  $$('.hroom[data-room]').forEach(function (el) {
    var reqs = per[el.dataset.room] || [], pill = $('.tg-rq', el);
    if (!reqs.length) { if (pill) pill.remove(); return }
    if (!pill) { pill = document.createElement('span'); pill.className = 'tg-rq'; el.appendChild(pill) }
    pill.classList.toggle('multi', reqs.length > 1);
    if (reqs.length > 1) { pill.textContent = reqs.length + ' requests'; pill.title = reqs.map(function (q) { return nm(q.who) }).join(', ') }
    else { var names = [reqs[0].who].concat(reqs[0].w).map(nm); pill.textContent = 'Requested: ' + names.join(', ') + ' (pending)'; pill.title = '' }
  });
}
function paintArrivals() {
  if (!FLIGHTS_ON) { var old = $('#tgArr'); if (old) old.remove(); return }
  var wrap = $('#travelWrap'); if (!wrap) return;
  var by = latestBy('flight', ['new', 'done', 'note']), slugs = Object.keys(by), box = $('#tgArr');
  if (!box) { box = document.createElement('div'); box.id = 'tgArr'; box.className = 'tg-arr';
    var grid = $('.grid.g2', wrap); if (grid && grid.nextSibling) wrap.insertBefore(box, grid.nextSibling); else wrap.appendChild(box) }
  var rows = slugs.map(function (s) { var x = by[s], d = x.d || {};
    var arr = d.same ? { n: 'Frontier (group)', dt: '2027-03-06', tm: '16:13' } : (d.a || {});
    return { s: s, x: x, d: d, arr: arr, key: (arr.dt || '9') + (arr.tm || '99') } }).sort(function (a, b) { return a.key < b.key ? -1 : 1 });
  box.innerHTML = '<div class="tg-arrh"><div><div class="eyebrow">Who sent their flight</div><h3>Arrivals</h3></div><button class="btn sm tap" data-tg-open="flight">✈️ Add my flight</button></div>' +
    (rows.length ? '<div class="tg-arrl">' + rows.map(function (o) { var p = PBY[o.s]; var a = o.arr, b = o.d.same ? { n: '', tm: '06:54', dt: '2027-03-12' } : (o.d.b || {});
      return '<div class="tg-ari">' + (p ? SJ.avatar(p) : '') + '<div class="tg-arim"><b>' + esc(nm(o.s)) + '</b><span>' + esc(o.d.same ? 'Frontier group flight' : [o.d.al, a.n].filter(Boolean).join(' ') || 'Flight') + '</span></div>' +
        '<div class="tg-arit"><b>' + esc(a.tm ? fmt12(a.tm) : '—') + '</b><span>' + esc(a.dt ? fmtDate(a.dt) : '') + '</span>' + (b.tm ? '<span class="tg-out">out ' + esc(fmt12(b.tm)) + (b.dt && b.dt !== '2027-03-12' ? ' ' + esc(fmtDate(b.dt)) : '') + '</span>' : '') + '</div>' +
        '<span class="tg-st ' + (o.x.s === 'new' ? 'new' : 'done') + '">' + (o.x.s === 'new' ? 'Pending' : 'In ✓') + '</span></div>' }).join('') + '</div>' :
      '<p class="tg-empty" style="text-align:left">Nobody\'s sent a flight yet. Booked yours? Tell Griffin the flight number.</p>');
}
function paintHome() {
  var c = $('#youCard'); if (!c) return; var me = SJ.who();
  var el = $('.tg-home', c); if (!el) { el = document.createElement('div'); el.className = 'tg-home'; c.appendChild(el) }
  var mine = me ? rec(me).m : [], pend = mine.filter(function (x) { return x.s === 'new' }).length, done = mine.filter(function (x) { return x.s === 'done' }).length;
  var n = me === 'griffin' ? pending() : 0;
  var sub = me === 'griffin' ? (n ? '<b>' + n + ' new request' + (n === 1 ? '' : 's') + '</b>' : 'No new requests') :
    (pend ? pend + ' pending' + (done ? ' · ' + done + ' done' : '') : done ? done + ' done ✓' : 'Room, your own plan, food, anything');
  el.innerHTML = '<button class="tg-hb tap" data-tg-open=""><span class="tg-hi">💬</span><span class="tg-ht2"><b>Tell Griffin</b><span>' + sub + '</span></span>' + (n ? '<span class="tg-badge">' + n + '</span>' : '') + '<span class="tg-ch">›</span></button>';
}
function paintFab() {
  var t = SJ.cur(), f = $('#tgFab');
  if (!f) { f = document.createElement('button'); f.id = 'tgFab'; f.className = 'tg-fab tap'; document.body.appendChild(f) }
  var show = t === 'lodging' ? ['room', '💬🛏️', 'Request a room'] : (t === 'travel' && FLIGHTS_ON) ? ['flight', '✈️ Add my flight', 'Add my flight'] : null;
  /* House: a small icon pill, shown only once you've scrolled past "Who sleeps where" (it used to cover the facts + rules) */
  if (show && t === 'lodging' && !pastRooms()) show = null;
  f.hidden = !show; f.classList.toggle('icon', !!show && t === 'lodging');
  if (show) { f.dataset.tgOpen = show[0]; f.textContent = show[1]; f.setAttribute('aria-label', show[2]); f.title = show[2] }
}
function pastRooms() {
  var hs = Array.prototype.slice.call(document.querySelectorAll('#lodging h2')).filter(function (x) { return /who sleeps where/i.test(x.textContent) });
  return !!hs[0] && hs[0].getBoundingClientRect().top < 80;
}
var fabT = 0;
addEventListener('scroll', function () { if (SJ.cur() !== 'lodging' || fabT) return; fabT = setTimeout(function () { fabT = 0; paintFab() }, 80) }, { passive: true });
function paintMore() {
  var g = $('#sheetGrid'); if (!g || g.dataset.mode || $('[data-tg-open]', g)) return;
  var b = document.createElement('button'); b.className = 'sheet-b tap'; b.dataset.tgOpen = ''; b.innerHTML = '<span>💬</span>Tell Griffin';
  var theme = $('#sheetTheme', g); g.insertBefore(b, theme || null);
}
function paintAll() {
  if (painting) return; painting = true;
  try { paintRooms(); paintArrivals(); paintHome(); paintFab(); paintMore() } catch (e) { console.error('[inbox]', e) }
  painting = false;
}
/* the core re-renders these containers; re-apply our bits after it does */
['#youCard', '#sheetGrid', '#lodgingWrap', '#travelWrap'].forEach(function (s) {
  var el = $(s); if (!el) return;
  new MutationObserver(function () { if (!painting) setTimeout(paintAll, 0) }).observe(el, { childList: true });
});
document.addEventListener('sj:tab', function () { paintFab(); var t = SJ.cur(); if (t === 'lodging' || t === 'travel' || t === 'overview') loadAll(false) });
paintAll();
SJ.whenIdle(function () { loadAll(true).then(function () { syncMine() }) }, 2500); /* after the votes/plans boot read; pending items paint from the cache meanwhile */
document.addEventListener('visibilitychange', function () { if (!document.hidden) loadAll(false) });
