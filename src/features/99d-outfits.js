/* 99d-outfits: suitcase planner + outfit builder, mounted at the top of the Packing tab (#packingWrap).
   Data: T.outfits (data/outfits.json, inlined by build.py). The old packing lists below it are untouched.

   Four views: Bag (carry-on fit meter, must-haves, re-wear/laundry), Days (looks pulled from T.days stops, pick pieces per look),
   Group (shared items with claim-an-item), Missing (shopping list, share, print).

   Per person, follows SJ.who(). Anyone else's bag is view-only.
   Storage:
     localStorage sjFit      {slug: rec}      this device's copy of your bag (rec = {t:'p'|'c'|'k', c:{itemId:n}, x:[groupId]})
                  sjFitAll   {slug: rec}      last read of everyone's KV record
                  sjFitDirty {slug: 1}        written here but not confirmed by a read-back yet
                  sjFitPicks {slug: {'<day>_<look>': {top,bottom,shoes,extra}}}   outfit picks (this device only)
                  sjFitBuy   {slug: {itemId: 1}}                                   "need to buy" flags (this device only)
                  sjFitTab   last view
   KV (same free store as votes): lpp_<slug> = '~'-joined tokens, no dots, kept under ~210 chars:
       b<p|c|k>          bag tier
       <itemId><n>       item count, ONLY where it differs from the item's "start" count (letters + digits)
       x<groupId>        claimed group item (letters only, no digits)
     e.g. "bc~tee5~nic1~drs0~xspk~xpong". "" = never saved (starter bag). Item/group ids are permanent. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, O = T.outfits; if (!O || !O.items) return;
var esc = SJ.esc, LS = SJ.LS, KV = T.votes_store, PREFIX = 'lpp_';
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
function buzz(n) { try { SJ.buzz(n || 6) } catch (e) { } }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }

var IT = {}, GR = {}, BAG = {};
O.items.forEach(function (i) { IT[i.id] = i });
O.group.forEach(function (g) { GR[g.id] = g });
O.bags.forEach(function (b) { BAG[b.id] = b });
var SLUGS = T.people.map(function (p) { return p.slug });
var SLOT_NAMES = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', extra: 'Extras', none: 'Everything else' };

/* ---------- state ---------- */
function lget(k, d) { var v = LS.get(k, d); return v && typeof v === 'object' ? v : d }
var MINE = lget('sjFit', {}), ALL = lget('sjFitAll', {}), DIRTY = lget('sjFitDirty', {}),
  PICKS = lget('sjFitPicks', {}), BUY = lget('sjFitBuy', {});
var OPENSLOT = {}, TAB = LS.get('sjFitTab', 'bag'), VIEW = null, OPEN = null, loadedAt = 0, loading = false, loadedN = -1;
function me() { return SJ.who() || 'guest' }
function viewing() { return VIEW && VIEW !== me() ? VIEW : me() }
function readOnly() { return viewing() !== me() }
function startCounts() { var c = {}; O.items.forEach(function (i) { c[i.id] = i.start || 0 }); return c }
function fresh() { return { t: 'p', c: startCounts(), x: [] } }
function clone(r) { return { t: r.t, c: Object.assign({}, r.c), x: r.x.slice() } }
function recOf(s) {
  if (s === me()) return MINE[s] || (ALL[s] ? clone(ALL[s]) : fresh());
  return ALL[s] || null;
}
function save() { LS.set('sjFit', MINE); LS.set('sjFitDirty', DIRTY) }

/* ---------- encode / decode ---------- */
function enc(r) {
  var out = ['b' + (BAG[r.t] ? r.t : 'p')];
  O.items.forEach(function (i) { var n = r.c[i.id] | 0; if (n !== (i.start || 0)) out.push(i.id + n) });
  r.x.forEach(function (g) { if (GR[g]) out.push('x' + g) });
  return out.join('~');
}
function dec(s) {
  s = String(s || '').trim(); if (!s || s === '-') return null;
  var r = fresh(), any = false;
  s.split('~').forEach(function (tok) {
    var m;
    if ((m = /^([a-z]+)(\d{1,2})$/.exec(tok)) && IT[m[1]]) { r.c[m[1]] = +m[2]; any = true }
    else if ((m = /^b([pck])$/.exec(tok))) { r.t = m[1]; any = true }
    else if ((m = /^x([a-z]+)$/.exec(tok)) && GR[m[1]]) { if (r.x.indexOf(m[1]) < 0) r.x.push(m[1]); any = true }
  });
  return any ? r : null;
}

/* ---------- KV sync (one key per person; writes are no-cors, so a write only counts after a read-back) ---------- */
function url(op, s, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent(PREFIX + s) + (v != null ? '/' + encodeURIComponent(v) : '') }
function get(s, tries) {
  tries = tries || 3;
  return kvf(url('GetValue', s), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { return typeof v === 'string' ? v : '' })
    .catch(function (e) { if (tries > 1) return wait(400 + Math.random() * 500).then(function () { return get(s, tries - 1) }); throw e });
}
function loadAll(force) {
  if (loading || (!force && Date.now() - loadedAt < 60000)) return Promise.resolve();
  loading = true; var q = SLUGS.slice(), ok = 0;
  function w() {
    if (!q.length) return Promise.resolve(); var s = q.shift();
    return get(s).then(function (v) { var r = dec(v); if (r) ALL[s] = r; else delete ALL[s]; ok++ }).catch(function () { }).then(w);
  }
  return Promise.all([w(), w(), w()]).then(function () {
    loading = false; loadedAt = Date.now(); loadedN = ok; LS.set('sjFitAll', ALL);
    var m = SJ.who();
    /* your bag saved from another device wins, unless this device has unconfirmed edits */
    if (m && ALL[m] && !DIRTY[m]) { MINE[m] = clone(ALL[m]); save() }
    if (m && DIRTY[m]) push();
    render();
  });
}
var busy = false, pushT = null, tries = 0;
function schedPush() { clearTimeout(pushT); pushT = setTimeout(push, 1500) }
function push() {
  var m = SJ.who(); if (!m || busy || !DIRTY[m] || !MINE[m]) return Promise.resolve();
  var v = enc(MINE[m]);
  if (v.length > 210) { SJ.toast('Too many changes to share. Saved on this phone.'); return Promise.resolve() }
  busy = true;
  return fetch(url('UpdateValue', m, v), { method: 'POST', mode: 'no-cors' }).catch(function () { })
    .then(function () { return wait(800) }).then(function () { return get(m) })
    .then(function (back) {
      if (back === v) { ALL[m] = dec(v) || fresh(); LS.set('sjFitAll', ALL); if (enc(MINE[m]) === v) { delete DIRTY[m]; tries = 0 } save() }
      else throw 0;
    }).catch(function () { if (tries++ < 6) setTimeout(push, Math.min(60000, 4000 * tries)) })
    .then(function () { busy = false; if (DIRTY[m] && MINE[m] && enc(MINE[m]) !== v) schedPush(); paintStatus() });
}
function edit(fn) {
  if (readOnly()) return;
  var m = me(), r = MINE[m] || recOf(m); MINE[m] = r; fn(r);
  if (SJ.who()) { DIRTY[m] = 1; schedPush() }
  save(); render();
}

/* ---------- maths ---------- */
function vol(r) {
  var total = 0, maxShoe = 0, maxBottom = 0;
  O.items.forEach(function (i) {
    var n = r.c[i.id] | 0; if (!n) return; total += n * i.v;
    if (i.slot === 'shoes') maxShoe = Math.max(maxShoe, i.v);
    if (i.slot === 'bottom' && (i.tags || []).indexOf('swim') < 0) maxBottom = Math.max(maxBottom, i.v);
  });
  var worn = maxShoe + maxBottom + ((r.c.lyr | 0) ? IT.lyr.v : 0);
  return { total: total, worn: worn, packed: Math.max(0, total - worn) };
}
function has(r, id) { return (r.c[id] | 0) > 0 }
function mustState(r) {
  return O.musts.map(function (m) {
    var ok = m.any ? m.any.some(function (id) { return has(r, id) }) : m.all.every(function (grp) { return grp.some(function (id) { return has(r, id) }) });
    return { m: m, ok: ok };
  });
}
function tagged(id, tag) { return ((IT[id] || {}).tags || []).indexOf(tag) >= 0 }

/* the two "nice dinner" nights come from the dinner vote's stop ids, so retitling those stops doesn't break the match */
var DINNER_STOPS = {}; ((T.dinnervote || {}).nights || []).forEach(function (n) { if (n.stop) DINNER_STOPS[n.stop] = 1 });
/* day looks, pulled from the real itinerary stops (T.days) through O.rules */
var DAYLOOKS = T.days.map(function (d, di) {
  var out = [], seen = {};
  d.stops.forEach(function (s) {
    var look = DINNER_STOPS[s.id] ? 'dinner' : null;
    if (!look) for (var k = 0; k < O.rules.length; k++) { if (new RegExp(O.rules[k].re, 'i').test(s.title || '')) { look = O.rules[k].look; break } }
    if (!look) return;
    if (look === 'out' && /Factor/i.test(s.text || '')) look = 'salsa';
    if (look === 'travel' && di === T.days.length - 1) look = 'home';
    if (look === 'beach' && (seen.beach || seen.house || seen.atv || seen.boat || seen.jetski)) return;
    if (seen[look]) return; seen[look] = 1;
    var place = '';
    if (look === 'dinner') { var mm = /:\s*(.+)$/.exec(s.title || ''); place = (mm ? mm[1] : s.title).replace(/\s+is the current plan.*$/i, ' (vote open)') }
    out.push({ key: di + '_' + look, look: look, time: s.time, stop: s.title, place: place });
  });
  return out;
});
function allLooks() { var a = []; DAYLOOKS.forEach(function (l) { a = a.concat(l) }); return a }
function picksOf(s) { return PICKS[s] || {} }
function wornCounts(s) {
  var c = {}, P = picksOf(s);
  Object.keys(P).forEach(function (k) { var p = P[k] || {}; Object.keys(p).forEach(function (sl) { if (p[sl]) c[p[sl]] = (c[p[sl]] || 0) + 1 }) });
  return c;
}

/* weather: typical March numbers, swapped for the Open-Meteo forecast once the trip is inside its 16-day window */
var WX = LS.get('sjFitWx', null);
function dayISO(i) { var s = T.countdown.start.slice(0, 10).split('-'); var d = new Date(Date.UTC(+s[0], +s[1] - 1, +s[2] + i)); return d.toISOString().slice(0, 10) }
function loadWx() {
  var start = Date.parse(T.countdown.start), end = Date.parse(T.countdown.end), now = Date.now();
  if (now < start - 15 * 864e5 || now > end) return;
  if (WX && now - WX.at < 3 * 36e5) return;
  var w = O.weather, u = 'https://api.open-meteo.com/v1/forecast?latitude=' + w.lat + '&longitude=' + w.lng +
    '&daily=temperature_2m_max,precipitation_probability_max,uv_index_max&temperature_unit=fahrenheit&timezone=America%2FPuerto_Rico&forecast_days=16';
  fetch(u).then(function (r) { return r.json() }).then(function (j) {
    var d = j && j.daily; if (!d || !d.time) return; var by = {};
    d.time.forEach(function (t, i) { by[t] = { hi: Math.round(d.temperature_2m_max[i]), rain: d.precipitation_probability_max[i], uv: Math.round(d.uv_index_max[i]) } });
    WX = { at: Date.now(), by: by }; LS.set('sjFitWx', WX); render();
  }).catch(function () { });
}
function wxFor(i) {
  var f = WX && WX.by && WX.by[dayISO(i)];
  if (f) return '<span class="sf-wx live" title="Forecast">' + f.hi + '°F · ' + (f.rain != null ? f.rain + '% rain' : '') + (f.uv ? ' · UV ' + f.uv : '') + '</span>';
  var t = O.weather.typical; return '<span class="sf-wx" title="Typical for March">~' + t.hi + '°F typical</span>';
}

/* ---------- render ---------- */
var root = null;
function mount() {
  var wrap = document.getElementById('packingWrap'); if (!wrap) return false;
  root = document.getElementById('sjFit');
  if (!root) {
    root = document.createElement('div'); root.id = 'sjFit'; root.className = 'sf';
    var head = wrap.querySelector('.sec-head');
    if (head && head.nextSibling) wrap.insertBefore(root, head.nextSibling); else wrap.insertBefore(root, wrap.firstChild);
  }
  return true;
}
function person(s) { return SJ.PBY[s] || { slug: s, name: s === 'guest' ? 'You' : s } }
function possessive(n) { return /s$/i.test(n) ? n + '’' : n + '’s' }

function header(r, ro) {
  var who = SJ.who(), v = viewing(), p = person(v);
  var opts = '<option value="' + esc(me()) + '">' + (who ? 'My bag (' + esc(person(who).name) + ')' : 'My bag') + '</option>' +
    T.people.filter(function (q) { return q.slug !== who }).map(function (q) { return '<option value="' + q.slug + '"' + (q.slug === v ? ' selected' : '') + '>' + esc(possessive(q.name)) + ' bag</option>' }).join('');
  var note = !who ? '<div class="sf-note">Pick who you are to save and share your bag. <button class="btn sm ghost tap" data-sf="pick">Pick</button></div>'
    : ro ? '<div class="sf-note ro">View only. ' + (r ? 'This is what ' + esc(p.name) + ' has saved.' : esc(p.name) + ' hasn’t set up a bag yet.') + ' <button class="btn sm ghost tap" data-sf="mine">Back to mine</button></div>' : '';
  return '<div class="sf-head"><div class="sf-title">' + (SJ.PBY[v] ? SJ.avatar(SJ.PBY[v]) : '') + '<div><div class="eyebrow">Suitcase planner</div><h3>' + (ro ? esc(possessive(p.name)) + ' bag' : 'Your bag') + '</h3></div></div>' +
    '<label class="sf-viewsel"><span class="sr">Show</span><select data-sf="view" aria-label="Whose bag">' + opts + '</select></label></div>' + note;
}
function meter(r, ro) {
  var V = vol(r), cap = BAG[r.t].cap, pct = Math.min(100, Math.round(V.packed / cap * 100)), over = V.packed > cap, st = over ? 'over' : pct > 85 ? 'tight' : 'ok';
  var fitsIn = O.bags.filter(function (b) { return V.packed <= b.cap })[0];
  var msg = over ? (fitsIn ? 'Doesn’t fit. Cut ' + (V.packed - cap).toFixed(1) + ' L or it’s a ' + fitsIn.short.replace('+ ', '') + '.' : 'Doesn’t fit anything Frontier sells. Cut stuff.')
    : st === 'tight' ? 'Fits. Barely. Packing cubes help.' : 'Fits with ' + (cap - V.packed).toFixed(1) + ' L to spare.';
  return '<div class="sf-meter ' + st + '"><div class="sf-mrow"><b>' + V.packed.toFixed(1) + ' L</b><span> of ' + cap + ' L · ' + esc(BAG[r.t].short) + '</span></div>' +
    '<div class="sf-bar" role="img" aria-label="' + pct + '% full"><i style="width:' + pct + '%"></i></div><p class="sf-msg">' + esc(msg) + '</p>' +
    '<div class="sf-seg" role="group" aria-label="Bag">' + O.bags.map(function (b) {
      return '<button class="tap' + (r.t === b.id ? ' on' : '') + '" data-sf="tier" data-v="' + b.id + '"' + (ro ? ' disabled' : '') + ' aria-pressed="' + (r.t === b.id) + '">' + esc(b.short) + '<small>' + b.cap + ' L</small></button>'
    }).join('') + '</div><p class="sf-fine">' + esc(BAG[r.t].note) + ' ' + esc(O.plane_note) + ' <a href="' + esc(O.bag_link.url) + '" target="_blank" rel="noopener">' + esc(O.bag_link.label) + ' ↗</a></p></div>';
}
function tabs(r) {
  var miss = missingList(r).length;
  var T4 = [['bag', 'Bag'], ['days', 'Days'], ['group', 'Group'], ['miss', 'Missing' + (miss ? ' <span class="sf-badge">' + miss + '</span>' : '')]];
  return '<div class="sf-tabs" role="tablist">' + T4.map(function (t) { return '<button role="tab" class="tap' + (TAB === t[0] ? ' on' : '') + '" aria-selected="' + (TAB === t[0]) + '" data-sf="tab" data-v="' + t[0] + '">' + t[1] + '</button>' }).join('') + '</div>';
}

function viewBag(r, ro) {
  var M = mustState(r), done = M.filter(function (x) { return x.ok }).length, s = viewing(), buy = BUY[s] || {};
  var allOk = done === M.length;
  var h = '<div class="sf-block">' + (allOk ? '<details class="sf-det"><summary class="tap"><span class="sf-dot" aria-hidden="true">✓</span><b>All ' + M.length + ' must-haves covered</b></summary>' : '<div class="sf-bh"><h4>Must-haves</h4><span class="sf-count">' + done + ' / ' + M.length + '</span></div>') + '<ul class="sf-musts">' +
    M.map(function (x) {
      return '<li class="' + (x.ok ? 'ok' : 'no') + '"><span class="sf-dot" aria-hidden="true">' + (x.ok ? '✓' : '!') + '</span><div><b>' + esc(x.m.label) + '</b><small>' + esc(x.m.why) + '</small></div>' +
        (!x.ok && !ro ? '<button class="btn sm ghost tap" data-sf="addmust" data-v="' + x.m.id + '">Add</button>' : '') + '</li>'
    }).join('') + '</ul>' + (allOk ? '</details>' : '') + '</div>';
  h += laundry(r, s);
  var groups = {}; O.items.forEach(function (i) { (groups[i.slot] = groups[i.slot] || []).push(i) });
  h += '<div class="sf-block"><div class="sf-bh"><h4>What’s in it</h4>' + (ro ? '' : '<button class="sf-link tap" data-sf="reset">Reset to starter</button>') + '</div>';
  ['top', 'bottom', 'shoes', 'extra', 'none'].forEach(function (sl) {
    var cnt = 0, lit = 0; groups[sl].forEach(function (i) { var n = r.c[i.id] | 0; cnt += n; lit += n * i.v });
    var isOpen = OPENSLOT[sl] ? ' open' : '';
    h += '<details class="sf-slot sf-det"' + isOpen + ' data-slot="' + sl + '"><summary class="tap"><b>' + SLOT_NAMES[sl] + '</b><span>' + cnt + ' item' + (cnt === 1 ? '' : 's') + ' · ' + lit.toFixed(1) + ' L</span></summary><ul>' + groups[sl].map(function (i) {
      var n = r.c[i.id] | 0;
      return '<li class="sf-item' + (n ? '' : ' zero') + '"><span class="sf-in">' + esc(i.name) + (i.v ? '<small>' + i.v + ' L' + (n > 1 ? ' each' : '') + '</small>' : '') + '</span>' +
        (ro ? '<b class="sf-n">' + n + '</b>' :
          '<button class="sf-buy tap' + (buy[i.id] ? ' on' : '') + '" data-sf="buy" data-v="' + i.id + '" aria-pressed="' + !!buy[i.id] + '" title="Need to buy">🛒<span class="sr">Need to buy</span></button>' +
          '<span class="sf-step"><button class="tap" data-sf="dec" data-v="' + i.id + '" aria-label="One less ' + esc(i.name) + '"' + (n ? '' : ' disabled') + '>−</button><b>' + n + '</b><button class="tap" data-sf="inc" data-v="' + i.id + '" aria-label="One more ' + esc(i.name) + '">+</button></span>') + '</li>'
    }).join('') + '</ul></details>';
  });
  return h + (ro ? '' : '<p class="sf-fine">🛒 = you need to buy it. It goes on your Missing list.</p>') + '</div>';
}
function laundry(r, s) {
  /* one daytime top per full day (Sat–Thu) + one more for each night out; dinner rolls straight into going out, so a night counts once */
  var days = T.days.length - 1, nights = DAYLOOKS.filter(function (L) { return L.some(function (l) { return ['dinner', 'casual', 'salsa', 'out'].indexOf(l.look) >= 0 }) }).length, looks = days + nights;
  var tops = 0; O.items.forEach(function (i) { if (i.slot === 'top') tops += r.c[i.id] | 0 });
  var need = Math.ceil(looks / 2) + 1, spare = tops - need, notes = [];
  var used = wornCounts(s), usedTops = Object.keys(used).filter(function (id) { return IT[id] && IT[id].slot === 'top' }).length;
  notes.push('<b>' + looks + ' outfits</b>: ' + days + ' days + ' + nights + ' nights out (pool and boat time is swimsuit time). The house has a free washer and dryer: one load Tuesday night (you’re home after the boat) and <b>' + need + ' tops</b> covers it.');
  if (spare > 1) notes.push('You’re packing ' + tops + '. Drop ' + spare + ' and get back ~' + (spare * 0.8).toFixed(1) + ' L.');
  else if (tops < need) notes.push('You’re packing ' + tops + '. That’s ' + (need - tops) + ' short even with a wash.');
  if (usedTops) notes.push('Your picks on the Days tab use ' + usedTops + ' different top' + (usedTops > 1 ? 's' : '') + '.');
  if ((r.c.swm | 0) < 2) notes.push('One swimsuit is never dry by the next morning. Bring two.');
  if (has(r, 'snk') && !has(r, 'old')) notes.push('Your only sneakers do the ATV. They come back muddy. Fine if you don’t care.');
  return '<div class="sf-block sf-wash"><div class="sf-bh"><h4>Re-wear + laundry</h4></div><ul>' + notes.map(function (n) { return '<li>' + n + '</li>' }).join('') + '</ul></div>';
}

function viewDays(r, ro) {
  var s = viewing(), P = picksOf(s), worn = wornCounts(s);
  var h = '<p class="sf-lead">Pulled from the itinerary. Tap a look to pick what you’re wearing from your bag.' + (ro ? ' Picks stay on each person’s phone, so you only see the tips here.' : '') + '</p>';
  T.days.forEach(function (d, di) {
    var L = DAYLOOKS[di]; if (!L.length) return;
    h += '<div class="sf-day"><div class="sf-dh"><b>' + esc(d.date_short) + '</b><span>' + esc(d.title) + '</span>' + wxFor(di) + '</div>';
    L.forEach(function (l) {
      var lk = O.looks[l.look] || {}, open = OPEN === l.key, p = P[l.key] || {}, filled = Object.keys(p).filter(function (k) { return p[k] }).length;
      var warn = ro ? [] : lookWarnings(l.look, p, r);
      h += '<div class="sf-look' + (open ? ' open' : '') + '"><button class="sf-lh tap" data-sf="look" data-v="' + l.key + '" aria-expanded="' + open + '">' +
        '<span class="sf-em" aria-hidden="true">' + (lk.emoji || '•') + '</span><span class="sf-ln"><b>' + esc(lk.name || l.look) + '</b><small>' + esc(l.time || '') + (l.place ? ' · ' + esc(l.place) : '') + '</small></span>' +
        (filled ? '<span class="sf-fill">' + filled + '/4</span>' : '') + (warn.length ? '<span class="sf-warn-dot" title="Check this">!</span>' : '') + '<span class="sf-chev" aria-hidden="true">▾</span></button>';
      if (open) {
        h += '<div class="sf-lb"><p class="sf-tip">' + esc(lk.tip || '') + '</p>' +
          (l.look === 'dinner' ? '<p class="sf-fine">The dinner vote (Plans tab) can still change this night.</p>' : '');
        if (!ro && ['house', 'travel', 'home', 'casual'].indexOf(l.look) < 0) {
          O.slots.forEach(function (sl) {
            var opts = O.items.filter(function (i) { return i.slot === sl.id && (r.c[i.id] | 0) > 0 });
            h += '<div class="sf-pick"><span class="sf-pl">' + sl.label + '</span><div class="sf-chips">' + (opts.length ? opts.map(function (i) {
              var on = p[sl.id] === i.id, bad = isBad(l.look, sl.id, i.id), x = worn[i.id] || 0;
              return '<button class="sf-chip tap' + (on ? ' on' : '') + (bad ? ' bad' : '') + '" data-sf="pick1" data-k="' + l.key + '" data-s="' + sl.id + '" data-v="' + i.id + '" aria-pressed="' + on + '">' + esc(i.name.replace(/ \(.*\)$/, '').split(' / ')[0]) + (x ? '<sup>×' + x + '</sup>' : '') + '</button>'
            }).join('') : '<span class="sf-fine">Nothing in your bag for this.</span>') + '</div></div>';
          });
          if (warn.length) h += '<ul class="sf-warns">' + warn.map(function (w) { return '<li>' + esc(w) + '</li>' }).join('') + '</ul>';
        }
        h += '</div>';
      }
      h += '</div>';
    });
    h += '</div>';
  });
  return h;
}
function isBad(look, slot, id) { var b = ((O.looks[look] || {}).bad || {})[slot]; return !!(b && b.some(function (t) { return tagged(id, t) })) }
function lookWarnings(look, p, r) {
  var L = O.looks[look] || {}, out = [];
  Object.keys(p).forEach(function (sl) { if (p[sl] && isBad(look, sl, p[sl])) out.push(IT[p[sl]].name.replace(/ \(.*\)$/, '') + ' won’t work here.') });
  var need = L.need || {};
  Object.keys(need).forEach(function (sl) {
    if (!need[sl].length) return;
    var inBag = O.items.some(function (i) { return i.slot === sl && (r.c[i.id] | 0) > 0 && need[sl].some(function (t) { return tagged(i.id, t) }) });
    if (!inBag) out.push(sl === 'shoes' ? 'You need closed-toe shoes for this and your bag has none.' : sl === 'bottom' ? 'You need a swimsuit for this and your bag has none.' : 'You need a nicer top for this and your bag has none.');
  });
  return out;
}

function claimers(g) { var out = []; SLUGS.forEach(function (s) { var r = s === SJ.who() ? recOf(s) : ALL[s]; if (r && r.x.indexOf(g) >= 0) out.push(s) }); return out }
function viewGroup(r, ro) {
  var my = SJ.who(), h = '<p class="sf-lead">12 people don’t need 12 speakers. Claim what you’re bringing; everyone sees it.' +
    ' <span class="sf-live">' + (loading ? 'Loading…' : loadedN >= 0 ? 'Live · ' + loadedN + '/12 loaded' : '') + '</span></p><ul class="sf-group">';
  O.group.forEach(function (g) {
    var who = claimers(g.id), mine = my && who.indexOf(my) >= 0, n = who.length, st = !g.need ? 'info' : n >= g.need ? (n > g.need ? 'over' : 'ok') : 'need';
    var stTxt = !g.need ? '' : n > g.need ? n + ' claimed, need ' + g.need + '. Someone can drop it.' : n === g.need ? 'Covered' : (g.need - n) + ' more needed';
    h += '<li class="sf-g ' + st + '"><span class="sf-em" aria-hidden="true">' + g.emoji + '</span><div class="sf-gt"><b>' + esc(g.name) + '</b>' +
      '<small>' + esc(g.buy || g.note || '') + '</small>' + (stTxt ? '<small class="sf-gs">' + esc(stTxt) + '</small>' : '') +
      (n ? '<span class="sf-avs">' + who.map(function (s) { return SJ.PBY[s] ? SJ.avatar(SJ.PBY[s]) : '' }).join('') + '</span>' : '') + '</div>' +
      (g.need && my ? '<button class="btn sm tap' + (mine ? ' ghost' : '') + '" data-sf="claim" data-v="' + g.id + '" aria-pressed="' + mine + '">' + (mine ? 'Drop it' : g.buy ? 'I’ll buy it' : 'I’ll bring it') + '</button>' : '') + '</li>';
  });
  h += '</ul>' + (my ? '' : '<p class="sf-fine">Pick who you are to claim things.</p>');
  return h;
}

function missingList(r) {
  var s = viewing(), out = [], buy = BUY[s] || {};
  mustState(r).forEach(function (x) { if (!x.ok) out.push({ k: 'must', name: x.m.label, why: x.m.why, id: x.m.any ? x.m.any[0] : null }) });
  Object.keys(buy).forEach(function (id) { if (buy[id] && IT[id]) out.push({ k: 'buy', name: IT[id].name, id: id }) });
  r.x.forEach(function (g) { if (GR[g] && GR[g].buy) out.push({ k: 'group', name: GR[g].name + ' (for the group)', why: GR[g].buy, id: g }) });
  return out;
}
function viewMissing(r, ro) {
  var L = missingList(r), h = '';
  h += L.length ? '<ul class="sf-miss">' + L.map(function (x) {
    var prod = O.products.filter(function (p) { return p.for === x.id })[0];
    return '<li><b>' + esc(x.name) + '</b>' + (x.why ? '<small>' + esc(x.why) + '</small>' : '') +
      (prod ? '<a class="sf-prod" href="' + esc(prod.url) + '" target="_blank" rel="noopener">' + esc(prod.brand) + ': ' + esc(prod.name) + ' ↗</a>' : '') + '</li>'
  }).join('') + '</ul>' : '<p class="sf-lead">Nothing missing. Must-haves are covered and nothing is marked 🛒.</p>';
  var pk = O.products.filter(function (p) { return p.for === 'pack' })[0];
  if (pk && BAG[r.t].id === 'p') h += '<p class="sf-fine">Free bag only? <a href="' + esc(pk.url) + '" target="_blank" rel="noopener">' + esc(pk.brand) + ' packing cubes ↗</a> fit noticeably more.</p>';
  h += '<p class="sf-fine">Links go to the brand’s own page. No affiliate links, check prices there.</p>';
  h += '<div class="sf-actions"><button class="btn tap" data-sf="share">Share my list</button><button class="btn ghost tap" data-sf="print">Print checklist</button></div>';
  return h;
}

function render() {
  if (!root && !mount()) return;
  var ro = readOnly(), r = recOf(viewing());
  var shown = r || fresh();
  var body = TAB === 'days' ? viewDays(shown, ro) : TAB === 'group' ? viewGroup(shown, ro) : TAB === 'miss' ? viewMissing(shown, ro) : viewBag(shown, ro);
  root.className = 'sf card' + (ro ? ' ro' : '');
  root.innerHTML = header(r, ro) + meter(shown, ro) + tabs(shown) + '<div class="sf-body" role="tabpanel">' + body + '</div><p class="sf-status" aria-live="polite"></p>';
  paintStatus();
}
function paintStatus() {
  var el = root && root.querySelector('.sf-status'); if (!el) return;
  var m = SJ.who();
  el.textContent = !m ? 'Saved on this phone only.' : readOnly() ? '' : DIRTY[m] ? 'Saving…' : (ALL[m] || MINE[m]) ? 'Saved. Everyone can see your bag and claims.' : 'Starter bag. Change anything and it saves.';
}

/* ---------- share / print ---------- */
function listText(r) {
  var lines = [possessive(person(viewing()).name) + ' San Juan bag (' + BAG[r.t].short + ')'];
  O.items.forEach(function (i) { var n = r.c[i.id] | 0; if (n) lines.push('[ ] ' + (n > 1 ? n + ' × ' : '') + i.name) });
  if (r.x.length) { lines.push('', 'For the group:'); r.x.forEach(function (g) { if (GR[g]) lines.push('[ ] ' + GR[g].name) }) }
  var miss = missingList(r); if (miss.length) { lines.push('', 'Still need:'); miss.forEach(function (x) { lines.push('- ' + x.name) }) }
  return lines.join('\n');
}
function share(r) {
  var txt = listText(r);
  if (navigator.share) { navigator.share({ title: 'My San Juan bag', text: txt }).catch(function () { }); return }
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { SJ.toast('Copied. Paste it anywhere.') }, function () { SJ.toast('Couldn’t copy.') });
}
function printList(r) {
  var el = document.getElementById('sfPrint'); if (!el) { el = document.createElement('div'); el.id = 'sfPrint'; document.body.appendChild(el) }
  var rows = O.items.filter(function (i) { return r.c[i.id] | 0 }).map(function (i) { return '<li><span class="b"></span>' + ((r.c[i.id] | 0) > 1 ? (r.c[i.id] | 0) + ' × ' : '') + esc(i.name) + '</li>' }).join('');
  var grp = r.x.filter(function (g) { return GR[g] }).map(function (g) { return '<li><span class="b"></span>' + esc(GR[g].name) + '</li>' }).join('');
  el.innerHTML = '<h1>' + esc(possessive(person(viewing()).name)) + ' San Juan bag</h1><p>' + esc(BAG[r.t].name) + ' · Mar 6–12, 2027</p><ul>' + rows + '</ul>' + (grp ? '<h2>For the group</h2><ul>' + grp + '</ul>' : '');
  document.documentElement.classList.add('sf-printing');
  function done() { document.documentElement.classList.remove('sf-printing'); removeEventListener('afterprint', done) }
  addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
}

/* ---------- events ---------- */
document.addEventListener('click', function (e) {
  var t = e.target.closest('#sjFit [data-sf]'); if (!t || t.tagName === 'SELECT') return;
  var a = t.dataset.sf, v = t.dataset.v, r = recOf(viewing()) || fresh();
  if (a === 'tab') { TAB = v; LS.set('sjFitTab', v); buzz(); if (v === 'group') loadAll(); render(); return }
  if (a === 'pick') { SJ.openPicker(); return }
  if (a === 'mine') { VIEW = null; render(); return }
  if (a === 'look') { OPEN = OPEN === v ? null : v; buzz(); render(); return }
  if (a === 'share') { share(r); return }
  if (a === 'print') { printList(r); return }
  if (readOnly()) return;
  buzz();
  if (a === 'tier') edit(function (x) { x.t = v });
  else if (a === 'inc') edit(function (x) { x.c[v] = Math.min(20, (x.c[v] | 0) + 1) });
  else if (a === 'dec') edit(function (x) { x.c[v] = Math.max(0, (x.c[v] | 0) - 1) });
  else if (a === 'reset') { if (confirm('Reset your bag to the starter list? Claims stay.')) edit(function (x) { x.c = startCounts(); x.t = 'p' }) }
  else if (a === 'addmust') {
    var m = O.musts.filter(function (x) { return x.id === v })[0]; if (!m) return;
    edit(function (x) { (m.any ? [m.any] : m.all).forEach(function (grp) { if (!grp.some(function (id) { return (x.c[id] | 0) > 0 })) x.c[grp[0]] = 1 }) });
  }
  else if (a === 'buy') { var b = BUY[me()] = BUY[me()] || {}; b[v] = !b[v]; if (!b[v]) delete b[v]; LS.set('sjFitBuy', BUY); render() }
  else if (a === 'claim') { if (!SJ.who()) return; edit(function (x) { var i = x.x.indexOf(v); if (i >= 0) x.x.splice(i, 1); else x.x.push(v) }); if (TAB === 'group') SJ.toast(recOf(me()).x.indexOf(v) >= 0 ? 'Claimed. Everyone can see it.' : 'Dropped.') }
  else if (a === 'pick1') {
    var P = PICKS[me()] = PICKS[me()] || {}, k = t.dataset.k, sl = t.dataset.s, p = P[k] = P[k] || {};
    p[sl] = p[sl] === v ? null : v; LS.set('sjFitPicks', PICKS); render();
  }
});
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.matches && d.matches('#sjFit details[data-slot]')) OPENSLOT[d.dataset.slot] = d.open }, true);
document.addEventListener('change', function (e) {
  var t = e.target.closest('#sjFit select[data-sf="view"]'); if (!t) return;
  VIEW = t.value === me() ? null : t.value; OPEN = null; render(); if (VIEW) loadAll();
});
document.addEventListener('sj:who', function () { VIEW = null; OPEN = null; render(); loadedAt = 0; if (SJ.cur && SJ.cur() === 'packing') loadAll() });
document.addEventListener('sj:tab', function () { if (SJ.cur && SJ.cur() === 'packing') { if (!root || !document.getElementById('sjFit')) { root = null; render() } loadAll(); loadWx() } });
window.addEventListener('online', function () { push() });

/* first paint, then a quiet background read so your bag from another phone shows up */
render();
SJ.whenIdle ? SJ.whenIdle(function () { loadAll(); loadWx() }, 6000) : setTimeout(function () { loadAll(); loadWx() }, 6000);
window.SJFit = { render: render, enc: enc, dec: dec, looks: function () { return DAYLOOKS }, loadAll: function () { return loadAll(true) }, rec: function (s) { return recOf(s || me()) }, push: push, open: function (tab) { TAB = tab || 'bag'; SJ.go('packing'); render() } };
