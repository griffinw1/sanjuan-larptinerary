/* 20-tour: "Show me around". A spotlight walkthrough of the site: dimmed backdrop with a cut-out around the thing
   being explained, a short card (a bottom sheet on phones), Next / Back / Skip, arrow keys, swipe on phones.
   Entry points: #gateTour under the gate's Enter button, and the search ("tour", "help", "show me around").
   Exposes window.SJTour = {start, stop}. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var phone = function () { return innerWidth < 760 };
var desk = matchMedia('(pointer:fine)').matches;

function me() { var w = SJ.who(); return w ? SJ.PBY[w] : null }
function first(sels) {
  for (var i = 0; i < sels.length; i++) {
    var el = $$(sels[i]).filter(function (e) { return e.getClientRects().length && e.offsetParent !== null })[0];
    if (el) return el;
  }
  return null;
}
function mineOpen() {
  var p = me(); if (!p) return [];
  return T.booking.filter(function (b) {
    if (b.done) return false;
    var w = b.who; return w === p.slug || (Array.isArray(w) && w.indexOf(p.slug) >= 0) || (b.owner && b.owner === p.name);
  });
}
function allOpen() { return T.booking.filter(function (b) { return !b.done && b.who === 'all' }) }

/* ---------- the steps ---------- */
function steps(fromGate) {
  var p = me(), name = p ? p.name : null, slug = p ? p.slug : '';
  var S = [];
  if (fromGate && $('#gate')) S.push({
    where: 'gate', el: ['#whoGrid'],
    title: 'First, who are you',
    text: function () { var q = me(); return q ? 'You\'re <b>' + esc(q.name) + '</b>. The whole site now rearranges itself around you. Wrong name? Tap the right one.' : 'Tap your name. The site rearranges itself around you. Or don\'t, and browse as a guest like a cop.' }
  });
  S.push({
    tab: 'overview', el: ['#youCard'],
    title: name ? 'Your trip, ' + esc(name) : 'Your trip',
    text: function () {
      var q = me();
      if (!q) return 'Pick a name (top right) and this card turns into your to-do list: votes you owe, things to book.';
      var extra = {
        noah: ' You booked the house, so you\'re also the one collecting the money. Godspeed.',
        'anna-n': ' You made the Splitwise, so you\'re the one chasing people for it.',
        maddie: ' You and Reyna asked Frontier about a group rate. Everyone is waiting on that answer.',
        reyna: ' You and Maddie asked Frontier about a group rate. Everyone is waiting on that answer.',
        griffin: ' You built this. Nobody will read the rest.'
      }[q.slug] || '';
      return 'Stuff you owe the group shows up here first: votes, bookings, deadlines.' + extra;
    }
  });
  S.push({
    tab: 'overview', el: ['#crew'],
    title: 'Everyone\'s week',
    text: 'Tap anyone to see their version of the trip. Yes, you can see who\'s skipping El Yunque.'
  });
  S.push({
    tab: 'days', el: ['#dchips'],
    title: 'Seven days',
    text: phone() ? 'Tap a day, or swipe sideways on the timeline. Every stop has a time, a place and what it costs.' : 'Tap a day, or use the ← → keys. Every stop has a time, a place and what it costs.'
  });
  S.push({
    tab: 'days', day: 1, el: ['#day1 li.stop .seg', '#day1 li.stop.star', '#day1 li.stop'],
    title: 'In or skip',
    text: function () { return me() ? 'Every stop has <b>✓ I\'m in</b> and <b>Skip</b>. Skip the forts, sleep in. Nobody will text you about it.' : 'Pick who you are and every stop gets <b>✓ I\'m in</b> / <b>Skip</b>. Everyone can see who\'s doing what.' }
  });
  S.push({
    tab: 'days', day: 1, el: ['#day1 .addown', '#day1 .tl'],
    title: 'Add your own plan',
    text: function () { return me() ? 'Going rogue? Add your own plan to any day. It slots in by time, and other people can join it.' : 'Once you pick a name, you can add your own plans to any day and others can join them.' }
  });
  S.push({
    tab: 'plans', el: ['#rank', '#acts'],
    title: 'Vote on the plans',
    text: function () {
      var q = me(), left = 0;
      if (q) { var v = (SJ.votes() || {})[q.slug] || {}; left = T.activities.filter(function (a) { return a.status === 'vote' && v[a.id] == null }).length }
      return 'Bio bay, boat, horses, jet skis, ATVs. Vote In / Maybe / Pass and the leaderboard decides what gets booked.' + (left ? ' You still owe <b>' + left + '</b> vote' + (left > 1 ? 's' : '') + '.' : '');
    }
  });
  S.push({
    tab: 'lodging', el: ['#lodgingWrap .hplan', '#lodgingWrap .hroom', '#lodgingWrap .rooms'],
    title: 'Who sleeps where',
    text: slug === 'noah' ? '7 rooms, 11 beds, one bunk room. You booked it, so you get first pick. Probably.' : '7 rooms, 11 beds, one bunk room. Nobody\'s assigned yet. Choose your fighter in the chat.'
  });
  S.push({
    tab: 'travel', el: ['#travelWrap .flight'],
    title: 'Flights',
    text: 'Same Frontier nonstop for everyone, Boston to San Juan. <b>Not booked.</b> Buy your own seat.'
  });
  S.push({
    tab: 'map-tab', el: ['#mapRail', '.layerswitch'],
    title: 'The map',
    text: 'Tap a place to fly there. The house is the coral pin. Satellite is top right of the map.'
  });
  S.push({
    tab: 'food', el: ['#foodWrap .nights'],
    title: 'Dinner, every night',
    text: 'One sit-down dinner a night, picked to fit the day. We\'re 12 people, so somebody has to call ahead.'
  });
  S.push({
    tab: 'booking', el: ['#bookingWrap .bk'],
    title: 'Booking',
    text: function () {
      var m = mineOpen(), a = allOpen();
      if (m.length) return 'Yours: <b>' + esc(m.map(function (b) { return b.title }).join(', ')) + '</b>. Plus ' + a.length + ' things everyone has to do. Ticks save on this phone.';
      return '<b>' + a.length + '</b> things everyone has to do, sorted by how late you already are. Ticks save on this phone.';
    }
  });
  S.push({
    tab: 'packing', el: ['#packingWrap .pack'],
    title: 'Packing',
    text: 'Low 80s and sunny. Tick things off as you pack. Frontier charges for bags, so maybe don\'t bring four outfits for one night.'
  });
  S.push({
    tab: 'overview', el: ['.eggs-card'],
    title: 'One more thing',
    text: function () {
      var k = desk ? '<b>' + (/Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘K' : 'Ctrl K') + '</b> (or <b>/</b>)' : 'the 🔍 up top';
      return 'Five coquí frogs are hidden around the site. Find them. And ' + k + ' searches everything, including this tour.';
    }
  });
  return S;
}

/* ---------- DOM ---------- */
var root = null, hole, card, i = 0, S = [], target = null, raf = 0, fromGateRun = false;
function build() {
  root = document.createElement('div'); root.id = 'sjTour'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Show me around');
  root.innerHTML = '<div class="sjt-block"></div><div class="sjt-hole"></div>' +
    '<div class="sjt-card" aria-live="polite"><div class="sjt-grab" aria-hidden="true"></div>' +
    '<div class="sjt-top"><span class="sjt-n"></span><button class="sjt-skip tap" type="button">Skip tour</button></div>' +
    '<h3 class="sjt-title"></h3><p class="sjt-text"></p>' +
    '<div class="sjt-dots" aria-hidden="true"></div>' +
    '<div class="sjt-nav"><button class="btn ghost sm tap sjt-back" type="button">← Back</button><button class="btn sm tap sjt-next" type="button">Next →</button></div></div>';
  document.body.appendChild(root);
  hole = $('.sjt-hole', root); card = $('.sjt-card', root);
  $('.sjt-next', root).addEventListener('click', function () { SJ.buzz(8); next() });
  $('.sjt-back', root).addEventListener('click', function () { SJ.buzz(6); back() });
  $('.sjt-skip', root).addEventListener('click', function () { stop(true) });
  /* swipe the card: left = next, right = back, down = skip (phones) */
  var sx = null, sy = null;
  card.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY }, { passive: true });
  card.addEventListener('touchend', function (e) {
    if (sx == null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = sy = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { SJ.buzz(8); dx < 0 ? next() : back() }
    else if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.5) stop(true);
  });
  /* the gate step: picking a name updates the copy live */
  document.addEventListener('click', function (e) { if (root && root.classList.contains('on') && e.target.closest('.who-b')) setTimeout(paint, 30) }, true);
}
function key(e) {
  if (!root || !root.classList.contains('on')) return;
  if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next() }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); back() }
  else if (e.key === 'Escape') { e.preventDefault(); stop(true) }
}

/* ---------- positioning ---------- */
function topOffset() {
  var h = 0, tb = $('.topbar'); if (tb && SJ.cur() !== 'gate') h += tb.getBoundingClientRect().height;
  if (SJ.cur() === 'days') { var db = $('.daybar'); if (db) h += db.getBoundingClientRect().height }
  return h + 18;
}
function scrollTo(el) {
  var g = $('#gate');
  if (g && g.contains(el)) { el.scrollIntoView({ block: phone() ? 'start' : 'center', behavior: 'instant' }); return }
  var r = el.getBoundingClientRect(), off = topOffset();
  var cardH = phone() ? card.getBoundingClientRect().height + 24 : 0;
  var room = innerHeight - off - cardH;
  var y = r.top + scrollY - off;
  if (r.height < room) y -= Math.min((room - r.height) / 2, phone() ? 12 : 120);
  window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
}
function place() {
  raf = 0; if (!root) return;
  var pad = 8, r = target && target.getBoundingClientRect();
  if (r && r.width && r.height) {
    /* clip the spotlight to what's actually on screen (bottom bar / card on phones) */
    var maxB = phone() ? Math.min(innerHeight, card.getBoundingClientRect().top - 8) : innerHeight - 8;
    var t = Math.max(r.top - pad, 6), b = Math.min(r.bottom + pad, maxB), l = Math.max(r.left - pad, 6), rr = Math.min(r.right + pad, innerWidth - 6);
    if (b - t < 24) { b = t + 24 }
    hole.style.cssText = 'top:' + t + 'px;left:' + l + 'px;width:' + (rr - l) + 'px;height:' + (b - t) + 'px';
    hole.classList.remove('none');
    if (!phone()) {
      var cw = card.offsetWidth, ch = card.offsetHeight, below = innerHeight - b, above = t, x, y;
      if (below >= ch + 20) y = b + 14; else if (above >= ch + 20) y = t - ch - 14; else y = innerHeight - ch - 20;
      x = Math.min(Math.max(16, l + (rr - l) / 2 - cw / 2), innerWidth - cw - 16);
      card.style.left = x + 'px'; card.style.top = y + 'px';
    }
  } else {
    hole.classList.add('none');
    if (!phone()) { card.style.left = (innerWidth - card.offsetWidth) / 2 + 'px'; card.style.top = (innerHeight - card.offsetHeight) / 2 + 'px' }
  }
}
function schedule() { if (!raf) raf = requestAnimationFrame(place) }

/* ---------- running ---------- */
function paint() {
  var s = S[i]; if (!s) return;
  $('.sjt-n', root).textContent = (i + 1) + ' / ' + S.length;
  $('.sjt-title', root).innerHTML = s.title;
  $('.sjt-text', root).innerHTML = typeof s.text === 'function' ? s.text() : s.text;
  $('.sjt-dots', root).innerHTML = S.map(function (_, k) { return '<i class="' + (k === i ? 'on' : k < i ? 'done' : '') + '"></i>' }).join('');
  $('.sjt-back', root).disabled = i === 0 || !canBackTo(i - 1);
  var last = i === S.length - 1, nb = $('.sjt-next', root);
  nb.textContent = last ? 'Done' : (S[i].where === 'gate' ? 'Enter →' : 'Next →');
}
function show(n) {
  i = Math.max(0, Math.min(S.length - 1, n));
  var s = S[i];
  if (s.where !== 'gate' && $('#gate')) { var eb = $('#enterBtn'); if (eb) eb.click(); var g = $('#gate'); if (g) g.remove(); }
  if (s.tab) {
    if (s.tab === 'days') { SJ.go('days'); SJ.showDay(s.day || 0) } else if (SJ.cur() !== s.tab) SJ.go(s.tab);
  }
  paint();
  root.classList.remove('in'); void root.offsetWidth; root.classList.add('in');
  /* let the tab render (map init, day switch), then find, scroll, spotlight */
  setTimeout(function () {
    target = first(s.el);
    if (target) scrollTo(target);
    place(); setTimeout(place, 120); setTimeout(place, 400);
    try { $('.sjt-next', root).focus({ preventScroll: true }) } catch (e) { }
  }, s.tab === 'map-tab' ? 160 : 40);
}
function next() { if (i >= S.length - 1) return stop(false); show(i + 1) }
/* the gate step only makes sense while the gate is still up */
function canBackTo(n) { var t = S[n]; return !!t && !(t.where === 'gate' && !document.body.classList.contains('gated')) }
function back() { if (i > 0 && canBackTo(i - 1)) show(i - 1) }
function start(opts) {
  opts = opts || {};
  if (window.SJSearch) window.SJSearch.close(true);
  if (!root) build();
  fromGateRun = !!$('#gate') && !document.getElementById('gate').classList.contains('gone');
  S = steps(fromGateRun);
  root.classList.add('on'); document.documentElement.classList.add('sjt-lock');
  addEventListener('scroll', schedule, { passive: true }); addEventListener('resize', schedule);
  document.addEventListener('keydown', key, true);
  SJ.buzz(10);
  show(0);
}
function stop(skipped) {
  if (!root || !root.classList.contains('on')) return;
  root.classList.remove('on', 'in'); document.documentElement.classList.remove('sjt-lock');
  removeEventListener('scroll', schedule); removeEventListener('resize', schedule);
  document.removeEventListener('keydown', key, true);
  target = null;
  if ($('#gate')) { var eb = $('#enterBtn'); if (eb) eb.click() }
  try { SJ.LS.set('sjTourDone', true) } catch (e) { }
  if (!skipped) { SJ.toast('That\'s the tour. Go vote.'); SJ.confetti(14); try { SJ.LS.set('sjTourFinished', true) } catch (e) { } }
  document.dispatchEvent(new CustomEvent('sj:tour-end', { detail: { finished: !skipped } }));
}

/* ---------- entry point on the gate ---------- */
var eb = $('#enterBtn');
if (eb && $('#gate')) {
  var b = document.createElement('button');
  b.type = 'button'; b.id = 'gateTour'; b.className = 'btn ghost tap';
  b.innerHTML = '<span class="sjt-rec">Recommended</span>🧭 Show me around <span class="sjt-min">1 min</span>';
  eb.parentNode.insertBefore(b, eb.nextSibling);
  b.addEventListener('click', function () { SJ.buzz(10); start() });
}

window.SJTour = { start: start, stop: stop };
