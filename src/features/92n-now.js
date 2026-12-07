/* 92n-now: the "Now" card. First thing on Home after the gate, above the hero. Personal, short, one phone screen.
   Before the trip: "Your N things" (your top 3 open personal jobs, each with its deadline + its action button; Griffin also
   gets his organizer jobs folded underneath), then "Next up": the flight, with a countdown.
   During the trip (Mar 6 00:00 AST → landing in Boston): NOW (current stop + progress) and NEXT (in N min, how you get
   there from data/dayroutes.json, Directions ↗). Pre-trip jobs vanish; an unpaid house share stays as one line.
   After: one line. Nobody picked: a big "Who are you?" button.
   Reuses: the core's booking data + per-device ticks ('sjTicks', toggled through the core's own [data-tick] handler),
   92-nextup's timeline (SJNextUp.at: skips, own/joined plans, midnight-crossing stops), 93-swipevote (SJSwipe.open),
   98-money's "I paid" form (prefilled, never submitted here). Reads only: SJ.votes(), sjDinnerVote + one SJ.kvFetch GET of
   your own lpe_ key. Writes nothing new (no new KV or localStorage keys).
   Testing: ?now=2027-03-08T13:00 (San Juan time, same as 92-nextup; an explicit offset like -04:00 also works). */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS;
var home = document.getElementById('overview'); if (!home) return;
var $ = function (s, r) { return (r || document).querySelector(s) };

var AST = -4 * 60, DAY0 = Date.UTC(2027, 2, 6) - AST * 60000;
var TRIP_START = new Date(T.countdown.start).getTime(), TRIP_END = new Date(T.countdown.end).getTime();
function forced() {
  var m = /[?&]now=([0-9T:+\-]+)/.exec(location.search); if (!m) return null;
  var s = decodeURIComponent(m[1]), v = /[+\-]\d\d:\d\d$/.test(s) && s.length > 16 ? Date.parse(s) : Date.parse(s + (s.length <= 16 ? ':00' : '') + '-04:00');
  return isNaN(v) ? null : v - Date.now();
}
var SKEW = forced();
function nowMs() { return Date.now() + (SKEW || 0) }
function phase(t) { return t < DAY0 ? 'before' : t > TRIP_END ? 'after' : 'during' }
function fmt(ms) { var d = new Date(ms + AST * 60000), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM') }
function nb(x) { return esc(x).replace(/ (AM|PM)/g, '&nbsp;$1') }
function dayIdx(ms) { return Math.floor((ms - DAY0) / 864e5) }
function rel(ms) {
  var m = Math.round(ms / 6e4); if (m < 1) return 'now'; if (m < 60) return 'in ' + m + ' min';
  var h = Math.floor(m / 60), mm = m % 60; return 'in ' + h + ' h' + (mm ? ' ' + mm + ' min' : '');
}
function until(ms) { var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return d >= 2 ? d + ' days' : d === 1 ? '1 day ' + h + ' h' : h ? h + ' h' : Math.max(1, Math.round(ms / 6e4)) + ' min' }

/* ---------- money: the house share ---------- */
var SHARE = (function () { var r = ((T.house.costs || {}).rows || []).filter(function (x) { return /house share/i.test(x.label) })[0]; return r ? r.low : 399.5 })();
function $m(x) { return '$' + (x % 1 ? x.toFixed(2) : String(x)) }
function paidNoah(me) {
  if ((LS.get('sjTicks', {}) || {}).payback) return true;
  if (!window.SJMoney) return false;
  var sum = 0;
  try { window.SJMoney.entries().forEach(function (e) { if (e.k === 's' && e.p === me && e.st !== 'denied' && (e.w === '*' ? false : e.w.indexOf('noah') >= 0)) sum += e.a }) } catch (e) { }
  return sum >= Math.round(SHARE * 100) - 1;
}

/* ---------- votes left: activities (core votes) + the two dinner nights (89c) ---------- */
var dvRemote = null, dvAsked = false;
function dinnerMine(me) {
  var loc = (LS.get('sjDinnerVote', {}) || {})[me] || {}, o = {};
  Object.keys(loc).forEach(function (k) { if (loc[k]) o[k] = 1 });
  if (dvRemote && dvRemote.slug === me) Object.keys(dvRemote.v).forEach(function (k) { o[k] = 1 });
  return o;
}
function askDinner(me) {
  /* one read of your own lpe_ key, so a vote cast on another device counts (memory only; 89c owns the storage) */
  if (dvAsked === me || !T.dinnervote || !T.votes_store) return; dvAsked = me;
  var KV = T.votes_store;
  SJ.kvFetch(KV.base + '/GetValue/' + KV.app + '/' + encodeURIComponent('lpe_' + me), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { var o = {}, re = /([a-z])([1-9a])/g, m; v = typeof v === 'string' ? v : ''; while ((m = re.exec(v))) o[m[1]] = 1; dvRemote = { slug: me, v: o }; render() })
    .catch(function () { dvAsked = false });
}
function votesLeft(me) {
  var mv = (SJ.votes() || {})[me] || {};
  var acts = T.activities.filter(function (a) { return a.status === 'vote' && mv[a.id] == null }).length;
  var dm = dinnerMine(me), din = T.dinnervote ? T.dinnervote.nights.filter(function (n) { return !dm[n.id] }).length : 0;
  return { acts: acts, din: din, n: acts + din };
}

/* ---------- your jobs (same rule as the core's Your-trip list: who 'all' = everyone does their own; a slug = organizer) ---------- */
var URG = { now: 0, soon: 1, later: 2 };
function jobs(me) {
  var tk = LS.get('sjTicks', {}) || {}, ph = phase(nowMs());
  var mine = T.booking.map(function (b, k) { return [b, k] }).filter(function (x) {
    var b = x[0]; if (b.done) return false;
    if (b.id === 'payback') return me !== 'noah' && !paidNoah(me);
    if (ph !== 'before') return false; /* on the trip only money is still your problem */
    if (b.id === 'vote') return votesLeft(me).n > 0;
    if (tk[b.id]) return false;
    return b.who === 'all' || b.who === me || (Array.isArray(b.who) && b.who.indexOf(me) >= 0);
  }).sort(function (a, z) { return (URG[a[0].urgency] - URG[z[0].urgency]) || (a[1] - z[1]) }).map(function (x) { return x[0] });
  return { personal: mine.filter(function (b) { return b.who === 'all' }), org: mine.filter(function (b) { return b.who !== 'all' }) };
}
function btn(cls, attrs, label) { return '<button type="button" class="nw-b tap ' + cls + '" ' + attrs + '>' + label + '</button>' }
function ext(url, label) { return '<a class="nw-b tap" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + ' ↗</a>' }
function jobHTML(b, me, i) {
  var sub = esc(b.when || ''), acts = '', title = esc(b.title);
  if (b.id === 'payback') { title = 'Pay Noah · ' + $m(SHARE); sub = 'Your twelfth of the house · ' + esc(b.when || 'ASAP'); acts = btn('pri', 'data-nw="paid"', 'I paid') + btn('', 'data-go="money"', 'Money tab') }
  else if (b.id === 'flights') { title = 'Buy your flight'; sub = esc(b.when) + ' · Frontier, ~$518'; acts = ext(b.url || 'https://www.flyfrontier.com/', 'Frontier') + btn('', 'data-tick="flights"', 'Bought it ✓') }
  else if (b.id === 'vote') {
    var v = votesLeft(me), parts = [];
    if (v.acts) parts.push(v.acts + ' plan' + (v.acts > 1 ? 's' : '')); if (v.din) parts.push(v.din + ' dinner' + (v.din > 1 ? 's' : ''));
    title = 'Vote · ' + v.n + ' left'; sub = parts.join(' + ') + ' · ' + esc(b.when || 'This week');
    acts = (v.acts ? btn('pri', 'data-nw="swipe"', 'Swipe to vote') : '') + (v.din ? btn(v.acts ? '' : 'pri', 'data-nw="dinner"', 'Dinner vote') : '');
  }
  else if (b.id === 'realid') { sub = 'Valid through March? · ' + esc(b.when); acts = btn('', 'data-tick="realid"', 'Checked ✓') }
  else if (b.id === 'insurance') { sub = 'Optional. Decide when you buy the flight.'; acts = btn('', 'data-tick="insurance"', 'Sorted ✓') }
  else { acts = (b.url ? ext(b.url, b.url_label || 'Open') : '') + (b.go ? btn('', 'data-go="' + esc(b.go) + '"', esc(b.go_label || 'Open')) : '') + btn('', 'data-tick="' + esc(b.id) + '"', 'Done ✓') }
  return '<li class="nw-job u-' + esc(b.urgency) + '" data-job="' + esc(b.id) + '"><span class="nw-n" aria-hidden="true">' + (i + 1) + '</span><div class="nw-jb"><b>' + title + '</b><span class="nw-sub">' + sub + '</span><div class="nw-acts">' + acts + '</div></div></li>';
}

/* ---------- getting there: the leg into a stop, from data/dayroutes.json ---------- */
var MODE = { walk: ['🚶', 'walking'], uber: ['🚗', 'driving'], car: ['🚗', 'driving'], van: ['🚐', 'driving'], boat: ['⛵', 'driving'] };
function legInto(di, sid) {
  var r = T.dayroutes && T.dayroutes.days && T.dayroutes.days['d' + di]; if (!r || !sid) return null;
  var L = r.legs || [], N = r.nodes || [], lg = L.filter(function (l) { return l.sid === sid })[0], ni;
  if (lg) ni = lg.i;
  else {
    for (var i = 0; i < N.length; i++) if ((N[i].rows || []).some(function (x) { return x.sid === sid })) { ni = i; break }
    if (ni == null) return null;
    if (N[ni].rows[0].sid !== sid) return { same: true, to: N[ni] };
    lg = L.filter(function (l) { return l.i === ni })[0];
    if (!lg) return { same: true, to: N[ni] };
  }
  var to = N[ni]; if (!to) return null;
  return { m: lg.m, lbl: lg.lbl || lg.m, min: lg.min, km: lg.km, to: to };
}
function dirURL(node, mode) { return 'https://www.google.com/maps/dir/?api=1&destination=' + node.ll[1] + ',' + node.ll[0] + '&travelmode=' + ((MODE[mode] || MODE.car)[1]) }

/* ---------- blocks ---------- */
function nextBefore(t) {
  var f = (T.flights.legs || [])[0]; if (!f) return '';
  return '<div class="nw-next nw-row"><div class="nw-rx"><div class="nw-k">Next up · in ' + esc(until(TRIP_START - t)) + '</div>' +
    '<b class="nw-t">Fly to San Juan</b><span class="nw-sub">' + esc(f.date) + ' · ' + esc(f.from) + ' ' + nb(f.dep) + ' → SJU ' + nb(f.arr) + '</span></div>' +
    btn('', 'data-go="d0" aria-label="See Saturday"', 'Sat →') + '</div>';
}
function live(t) {
  var r = window.SJNextUp ? window.SJNextUp.at(t) : { now: null, next: null };
  var di = Math.max(0, Math.min(T.days.length - 1, dayIdx(t))), d = T.days[di], h = '';
  if (r.now) {
    var pct = Math.max(2, Math.min(100, (t - r.now.at) / (r.now.end - r.now.at) * 100));
    h += '<div class="nw-cur"><div class="nw-k"><i class="nw-dot" aria-hidden="true"></i>Now · until ' + nb(fmt(r.now.end)) + '</div>' +
      '<b class="nw-t">' + (r.now.own ? '<span class="nw-own">' + (r.now.own === 'you' ? 'Your plan' : 'With ' + esc(r.now.own)) + '</span> ' : '') + esc(r.now.title) + '</b>' +
      '<div class="nw-prog" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>';
  } else if (t < TRIP_START) h += '<div class="nw-cur nw-free"><div class="nw-k">Now</div><b class="nw-t">Get to Logan.</b><span class="nw-sub">Be there by 9. Frontier leaves at 11:08.</span></div>';
  else h += '<div class="nw-cur nw-free"><div class="nw-k">Now</div><b class="nw-t">Nothing on the plan.</b><span class="nw-sub">' + (r.next && dayIdx(r.next.at) === dayIdx(t) ? 'Pool\'s open.' : 'Sleep. Or don\'t.') + '</span></div>';
  if (r.next) {
    var nd = r.next.day, lg = r.next.id ? legInto(nd, r.next.id) : null, when = dayIdx(r.next.at) === dayIdx(t) ? rel(r.next.at - t) + ' · ' + fmt(r.next.at) : T.days[nd].dow + ' ' + fmt(r.next.at);
    var how = '', acts = '';
    if (r.next.at === TRIP_START && T.flights.legs[0]) when = rel(r.next.at - t) + ' · ' + T.flights.legs[0].dep + ' Boston time';
    if (lg && lg.same && nd === 0 && r.next.id === T.days[0].stops[0].id) lg = null; /* the flight: dayroutes starts the day at SJU */
    if (lg && lg.same) how = '<div class="nw-leg"><span class="nw-em" aria-hidden="true">📍</span>Same spot: ' + esc(lg.to.name) + '</div>';
    else if (lg) { how = '<div class="nw-leg"><span class="nw-em" aria-hidden="true">' + (MODE[lg.m] || MODE.car)[0] + '</span>' + esc(lg.lbl) + ' · ' + lg.min + ' min → ' + esc(lg.to.name) + '</div>'; if (lg.m !== 'van' && lg.m !== 'boat') acts += '<a class="nw-b tap pri" href="' + esc(dirURL(lg.to, lg.m)) + '" target="_blank" rel="noopener">Directions ↗</a>' }
    else if (r.next.link && /google\.com\/maps/.test(r.next.link.url)) acts += '<a class="nw-b tap pri" href="' + esc(r.next.link.url) + '" target="_blank" rel="noopener">Directions ↗</a>';
    acts += btn('', 'data-nwday="' + nd + '" data-nwid="' + esc(r.next.id || '') + '"', 'All of ' + esc(T.days[nd].dow) + ' →');
    h += '<div class="nw-next"><div class="nw-k nw-hot">Next · ' + nb(when) + '</div><b class="nw-t">' + (r.next.own ? '<span class="nw-own">' + (r.next.own === 'you' ? 'Your plan' : 'With ' + esc(r.next.own)) + '</span> ' : '') + esc(r.next.title) + '</b>' + how + '<div class="nw-acts">' + acts + '</div></div>';
  } else h += '<div class="nw-next"><span class="nw-sub">Nothing else on the plan.</span></div>';
  return { head: d.date_short + ' · Day ' + (di + 1) + ' of ' + T.days.length, body: h };
}

/* ---------- render ---------- */
var box = document.createElement('div'); box.className = 'wrap nw-wrap';
var card = document.createElement('section'); card.className = 'card nw'; card.id = 'sjNow'; card.setAttribute('aria-label', 'Now');
box.appendChild(card);
home.insertBefore(box, home.firstChild);
var last = '', open = {};
function render() {
  var me = SJ.who(), p = me ? SJ.PBY[me] : null, t = nowMs(), ph = phase(t), h = '';
  var first = p ? esc(p.name.split(' ')[0]) : '';
  if (ph === 'after') {
    h = '<div class="nw-h"><span class="eyebrow">Now</span></div><p class="nw-wrapup"><b>That\'s a wrap.</b> San Juan, Mar 6–12. Until next time.</p>';
  } else if (ph === 'during') {
    var L = live(t);
    h = '<div class="nw-h"><span class="eyebrow">' + esc(L.head) + '</span><span class="nw-live"><i aria-hidden="true"></i>' + nb(fmt(t)) + '</span></div>' + L.body;
    if (!p) h += '<button type="button" class="btn tap nw-who" data-nw="pick">Who are you?</button>';
    else if (me !== 'noah' && !paidNoah(me)) h += '<div class="nw-owe"><span>Still owe Noah <b>' + $m(SHARE) + '</b></span>' + btn('', 'data-nw="paid"', 'I paid') + '</div>';
  } else if (!p) {
    h = '<div class="nw-h"><span class="eyebrow">Now</span></div><button type="button" class="btn tap nw-who" data-nw="pick">Who are you?</button>' +
      '<p class="nw-sub nw-whosub">Pick your name and this turns into your list: what you owe, what to book, what\'s next.</p>' + nextBefore(t);
  } else {
    var J = jobs(me), top = J.personal.slice(0, 3), rest = J.personal.slice(3);
    askDinner(me);
    h = '<div class="nw-h"><span class="eyebrow">Now · ' + first + '</span></div>';
    if (!top.length) h += '<p class="nw-set"><b>You\'re set.</b> ' + (J.org.length ? 'Nothing personal left.' : 'Nothing on you until March.') + '</p>';
    else h += '<h3 class="nw-title">Your ' + (top.length === 1 ? 'one thing' : top.length + ' things') + '</h3><ol class="nw-jobs">' + top.map(function (b, i) { return jobHTML(b, me, i) }).join('') + '</ol>';
    if (rest.length) h += '<details class="nw-more" data-k="rest"' + (open.rest ? ' open' : '') + '><summary class="tap">+ ' + rest.length + ' more, not urgent</summary><ol class="nw-jobs">' + rest.map(function (b, i) { return jobHTML(b, me, i + 3) }).join('') + '</ol></details>';
    if (J.org.length) h += '<details class="nw-more" data-k="org"' + (open.org ? ' open' : '') + '><summary class="tap">Organizer jobs · ' + J.org.length + ' open' + (J.org.filter(function (b) { return b.urgency === 'now' }).length ? ' · ' + J.org.filter(function (b) { return b.urgency === 'now' }).length + ' urgent' : '') + '</summary><ol class="nw-jobs">' + J.org.map(function (b, i) { return jobHTML(b, me, i) }).join('') + '</ol></details>';
    h += nextBefore(t);
  }
  card.classList.toggle('nw-during', ph === 'during');
  if (h !== last) { last = h; card.innerHTML = h }
}

/* ---------- actions ---------- */
function toMoneyForm() {
  var me = SJ.who(); SJ.go('money');
  function fill() {
    var f = $('#mnSF'), to = $('#mnST'), a = $('#mnSA'), c = $('.mn-ipaid'); if (!f || !to || !a) return false;
    if (me) { f.value = me; f.dispatchEvent(new Event('change', { bubbles: true })) }
    to.value = 'noah'; to.dispatchEvent(new Event('change', { bubbles: true }));
    if (!a.value) a.value = SHARE.toFixed(2);
    if (c) window.scrollTo({ top: Math.max(0, c.getBoundingClientRect().top + window.scrollY - 90), behavior: 'instant' });
    return true;
  }
  setTimeout(function () { if (fill()) SJ.toast('Filled in: you → Noah, ' + $m(SHARE) + '. Tap I paid once the money\'s sent.') }, 80);
}
card.addEventListener('click', function (e) {
  var a = e.target.closest('[data-nw]');
  if (a) {
    SJ.buzz(8); var k = a.dataset.nw;
    if (k === 'pick') SJ.openPicker();
    else if (k === 'paid') toMoneyForm();
    else if (k === 'swipe') { if (window.SJSwipe) window.SJSwipe.open(); else SJ.go('plans') }
    else if (k === 'dinner') { SJ.go('plans'); setTimeout(function () { var d = document.getElementById('dinnerVote'); if (d) window.scrollTo({ top: Math.max(0, d.getBoundingClientRect().top + window.scrollY - 80), behavior: 'instant' }) }, 120) }
    return;
  }
  var o = e.target.closest('[data-nwday]');
  if (o) {
    SJ.buzz(8); var di = +o.dataset.nwday, id = o.dataset.nwid;
    SJ.go('days'); SJ.showDay(di);
    if (id && window.SJSearch) setTimeout(function () { var li = document.getElementById(id); if (li) { window.SJSearch.scrollToEl(li, 'center'); window.SJSearch.pulse(li) } }, 120);
  }
});
card.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.k) open[d.dataset.k] = d.open }, true);
/* the core's [data-tick] handler (registered earlier) flips sjTicks first; repaint after it */
document.addEventListener('click', function (e) { var t = e.target.closest('[data-tick]'); if (t && card.contains(t)) { SJ.toast('Done. Undo it on the Booking tab.') } if (t) setTimeout(render, 0) });

render();
['sj:who', 'sj:personal', 'sj:booked'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(render, 0) }) });
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'overview') render() });
document.addEventListener('visibilitychange', function () { if (!document.hidden && SJ.cur() === 'overview') render() });
setInterval(function () { if (SJ.cur() === 'overview' && !document.hidden) render() }, 30000);
setTimeout(render, 4000); /* personal plans + Money's cache land a moment after boot */
window.SJNow = { render: render, phase: function () { return phase(nowMs()) }, legInto: legInto };
