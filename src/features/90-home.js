/* 90-home: makes the Home tab (#overview) more fun, through DOM work only (the template stays untouched).
   Order: hero slideshow → your-trip card → "Right now in San Juan" strip → the week as postcards → trip readiness dial
   → the squad → coquís / secrets → facts ticker. Everything re-queries the DOM; nothing caches core markup. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, reduce = !!SJ.reduce;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var home = document.getElementById('overview'); if (!home) return;
var wrap = $('.wrap', home); if (!wrap) return;
function credit(m) {
  if (!m) return '';
  return 'Photo: ' + (m.source_url ? '<a href="' + esc(m.source_url) + '" target="_blank" rel="noopener">' + esc(m.author || 'source') + '</a>' : esc(m.author || '')) +
    (m.license ? ' · ' + (m.license_url ? '<a href="' + esc(m.license_url) + '" target="_blank" rel="noopener">' + esc(m.license) + '</a>' : esc(m.license)) : '');
}
function sec(eyebrow, title, sub) {
  var d = document.createElement('div'); d.className = 'sec-head';
  d.innerHTML = '<div class="eyebrow">' + esc(eyebrow) + '</div><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '');
  return d;
}

/* ================= 1. Hero slideshow (Ken Burns crossfade, swipe, dots) ================= */
(function () {
  var hero = $('.hero', home); if (!hero) return;
  var keys = ['hero', 'elmorro', 'boat', 'oceanpark', 'yunque', 'sunset'].filter(function (k) { return SJ.MEDIA[k] });
  if (keys.length < 2) return;
  var box = document.createElement('div'); box.className = 'hm-slides'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = keys.map(function (k, i) { var m = SJ.MEDIA[k]; return '<img class="hm-sl' + (i ? '' : ' on') + '" ' + (i ? 'loading="lazy" ' : '') + 'src="' + esc(m.file) + '" alt="">' }).join('');
  var img = $('#heroImg', hero); hero.insertBefore(box, img ? img.nextSibling : hero.firstChild);
  hero.classList.add('hm-hero');
  var dots = document.createElement('div'); dots.className = 'hm-dots'; dots.setAttribute('role', 'tablist'); dots.setAttribute('aria-label', 'Photos');
  dots.innerHTML = keys.map(function (k, i) { return '<button class="tap' + (i ? '' : ' on') + '" role="tab" aria-label="' + esc(SJ.MEDIA[k].title || k) + '" data-hs="' + i + '"></button>' }).join('');
  var hin = $('.hero-in', hero); if (hin) hin.insertBefore(dots, hin.firstChild); else hero.appendChild(dots);
  var i = 0, timer = null, cr = $('#heroCredit', hero);
  function show(n) {
    i = (n + keys.length) % keys.length;
    $$('.hm-sl', box).forEach(function (el, k) { el.classList.toggle('on', k === i) });
    $$('button', dots).forEach(function (el, k) { el.classList.toggle('on', k === i); el.setAttribute('aria-selected', k === i) });
    if (cr) cr.innerHTML = credit(SJ.MEDIA[keys[i]]);
    if (img) img.alt = SJ.MEDIA[keys[i]].alt || '';
  }
  function play() { clearInterval(timer); if (!reduce) timer = setInterval(function () { if (SJ.cur() === 'overview' && !document.hidden) show(i + 1) }, 6500) }
  dots.addEventListener('click', function (e) { var b = e.target.closest('[data-hs]'); if (!b) return; e.stopPropagation(); SJ.buzz(6); show(+b.dataset.hs); play() });
  var sx = null, sy = null;
  hero.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY }, { passive: true });
  hero.addEventListener('touchend', function (e) {
    if (sx == null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { SJ.buzz(8); show(i + (dx < 0 ? 1 : -1)); play() }
  }, { passive: true });
  show(0); play();
})();

/* ================= 2. Right now in San Juan ================= */
var LAT = 18.44955, LNG = -66.04692; /* the house, 2157 Calle Loíza (same as the map pin) */
var START = new Date(T.countdown.start).getTime();
var strip = document.createElement('section'); strip.className = 'hm-now'; strip.setAttribute('aria-label', 'Right now in San Juan');
strip.innerHTML = '<div class="hm-now-h"><span class="eyebrow">Right now in San Juan</span><span class="hm-live"><i></i>live</span></div><div class="hm-tiles">' +
  '<div class="hm-tile tap" data-k="time"><span class="k">Local time</span><b id="hmTime">--:--</b><span class="s" id="hmDay">AST</span></div>' +
  '<div class="hm-tile tap" data-k="wx"><span class="k">Outside</span><b id="hmTemp">--°</b><span class="s" id="hmCond">checking…</span></div>' +
  '<div class="hm-tile tap" data-k="sea"><span class="k">The sea</span><b id="hmSea">~79°</b><span class="s" id="hmSeaS">typical for March</span></div>' +
  '<div class="hm-tile tap" data-k="sun"><span class="k">Sunset</span><b id="hmSun">--:--</b><span class="s" id="hmSunS">today</span></div>' +
  '<div class="hm-tile tap hot" data-k="go"><span class="k">Frontier leaves in</span><b id="hmDays">--</b><span class="s">BOS 11:08 AM, Sat Mar 6</span></div></div>';
var you = $('#youCard', wrap); wrap.insertBefore(strip, you ? you.nextSibling : wrap.firstChild);

function astParts(d) {
  var a = new Date(d.getTime() - 4 * 3600e3); /* AST = UTC-4, no DST */
  var h = a.getUTCHours(), m = a.getUTCMinutes(), ap = h >= 12 ? 'PM' : 'AM';
  return { t: (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m, ap: ap, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][a.getUTCDay()] };
}
function tick() {
  var p = astParts(new Date()), el = $('#hmTime');
  if (el) { el.innerHTML = esc(p.t) + '<small>' + p.ap + '</small>'; $('#hmDay').textContent = p.dow + ' · AST' }
  var d = START - Date.now(), dd = $('#hmDays');
  if (dd) {
    if (d > 0) { var days = Math.floor(d / 864e5), hrs = Math.floor(d % 864e5 / 36e5); dd.innerHTML = days + '<small>d</small> ' + hrs + '<small>h</small>' }
    else { dd.textContent = 'Already left'; }
  }
}
tick(); setInterval(tick, 15000);

var WMO = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Rain', 63: 'Rain', 65: 'Heavy rain', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
var WXI = function (c) { return c === 0 || c === 1 ? '☀️' : c === 2 ? '⛅' : c === 3 ? '☁️' : c >= 95 ? '⛈️' : c >= 51 ? '🌧️' : '🌤️' };
function fmtIso(s) { var m = /T(\d\d):(\d\d)/.exec(s || ''); if (!m) return '--'; var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + '<small>' + (h >= 12 ? 'PM' : 'AM') + '</small>' }
function paintWx(w) {
  if (!w) return;
  if (w.t != null) { $('#hmTemp').innerHTML = Math.round(w.t) + '°<small>F</small>'; $('#hmCond').textContent = WXI(w.c) + ' ' + (WMO[w.c] || 'Island weather') }
  if (w.sea != null) { $('#hmSea').innerHTML = Math.round(w.sea) + '°<small>F</small>'; $('#hmSeaS').textContent = 'water temp right now' }
  if (w.sun) $('#hmSun').innerHTML = fmtIso(w.sun);
}
function loadWx() {
  var c = SJ.LS.get('sjHomeWx', null);
  if (c && Date.now() - c.at < 30 * 60e3) return paintWx(c);
  if (c) paintWx(c);
  var base = '?latitude=' + LAT + '&longitude=' + LNG;
  var a = fetch('https://api.open-meteo.com/v1/forecast' + base + '&current=temperature_2m,weather_code&daily=sunset&temperature_unit=fahrenheit&timezone=America%2FPuerto_Rico&forecast_days=1')
    .then(function (r) { if (!r.ok) throw 0; return r.json() }).catch(function () { return null });
  var b = fetch('https://marine-api.open-meteo.com/v1/marine' + base + '&current=sea_surface_temperature&temperature_unit=fahrenheit&timezone=America%2FPuerto_Rico')
    .then(function (r) { if (!r.ok) throw 0; return r.json() }).catch(function () { return null });
  Promise.all([a, b]).then(function (r) {
    var f = r[0], m = r[1];
    if (!f && !m) { if (!c) $('#hmCond').textContent = 'offline. Assume hot.'; return }
    var w = { at: Date.now() };
    if (f && f.current) { w.t = f.current.temperature_2m; w.c = f.current.weather_code }
    if (f && f.daily && f.daily.sunset) w.sun = f.daily.sunset[0];
    if (m && m.current && m.current.sea_surface_temperature != null) w.sea = m.current.sea_surface_temperature;
    SJ.LS.set('sjHomeWx', w); paintWx(w);
  });
}
loadWx();
strip.addEventListener('click', function (e) {
  var t = e.target.closest('.hm-tile'); if (!t) return; SJ.buzz(8);
  var k = t.dataset.k;
  if (k === 'go') SJ.go('travel');
  else if (k === 'sun') SJ.toast('Sunset in March is about 6:35 PM. The beach is a short walk. Do the math.');
  else if (k === 'sea') SJ.toast('Warm enough. Nobody has an excuse.');
  else if (k === 'wx') SJ.toast('Live from Open-Meteo. It will be hot. It is always hot.');
  else SJ.toast('San Juan doesn\'t do daylight saving. In March it\'s 1 hour ahead of Boston.');
});

/* ================= 3. The week as postcards ================= */
var glance = $('#glance', wrap);
var cards = document.createElement('div'); cards.className = 'hm-cards'; cards.setAttribute('role', 'list');
var STAMPC = ['#E8705A', '#1B9AA0', '#8E7CCB', '#E3638C', '#0F6F8A', '#D98A1E', '#3F6E8F'];
function paintCards() {
  var st = SJ.LS.get('sjStamps', {}) || {};
  cards.innerHTML = T.days.map(function (d, i) {
    var m = SJ.MEDIA[d.banner], rot = ((i * 53) % 7 - 3) * 0.9;
    return '<button class="hm-pc tap" role="listitem" data-day="' + i + '" style="--r:' + rot.toFixed(1) + 'deg" aria-label="' + esc(d.date_long + ': ' + d.title) + '">' +
      '<span class="hm-pc-ph">' + (m ? '<img loading="lazy" src="' + esc(m.file) + '" alt="">' : '') + '<span class="hm-pc-n">' + esc(d.dow) + ' ' + esc(d.dnum) + '</span></span>' +
      '<span class="hm-pc-b"><span class="hm-pc-d">' + esc(d.date_short) + '</span><b>' + esc(d.title) + '</b><span class="hm-pc-g">' + esc(d.glance) + '</span></span>' +
      (st[i] ? '<span class="hm-pc-st" style="--c:' + STAMPC[i % 7] + '">VISITED<br><b>' + esc(d.dnum) + '</b></span>' : '') +
      '<span class="hm-pc-post" aria-hidden="true">✈ PAR AVION</span></button>';
  }).join('');
}
if (glance) {
  glance.classList.add('hm-hide');
  glance.parentNode.insertBefore(cards, glance.nextSibling);
  var gh = glance.previousElementSibling; if (gh && gh.classList.contains('sec-head')) { var p = gh.querySelector('p') || document.createElement('p'); p.textContent = 'Swipe the postcards. Tap one to open the day.'; gh.appendChild(p) }
  paintCards();
  cards.addEventListener('click', function (e) { var c = e.target.closest('.hm-pc'); if (!c) return; SJ.buzz(10); if (SJ.openDay) SJ.openDay(c, +c.dataset.day); else SJ.go('d' + c.dataset.day) });
  document.addEventListener('sj:tab', function () { if (SJ.cur() === 'overview') paintCards() });
}

/* ================= 4. Trip readiness dial ================= */
var hype = document.createElement('div'); hype.className = 'card hm-hype';
var crewCard = $('#crew', wrap) && $('#crew', wrap).closest('.card');
var crewHead = crewCard && crewCard.previousElementSibling;
if (crewHead) { wrap.insertBefore(sec('Are we ready', 'Trip readiness'), crewHead); wrap.insertBefore(hype, crewHead) }
function ready() {
  var V = SJ.votes() || {}, N = T.people.length;
  /* count only live activities (cut ones like biobay/horses still sit in old records); "voted" = voted on all of them */
  var AIDS = T.activities.map(function (a) { return a.id });
  function nv(sl) { var r = V[sl] || {}; return AIDS.filter(function (id) { return r[id] != null && r[id] !== '' }).length }
  var voted = T.people.filter(function (p) { return nv(p.slug) === AIDS.length }).length;
  var started = T.people.filter(function (p) { var k = nv(p.slug); return k > 0 && k < AIDS.length }).length;
  var cast = T.people.reduce(function (t, p) { return t + nv(p.slug) }, 0) / (T.people.length * AIDS.length || 1);
  var legs = T.flights.legs, fl = legs.filter(function (l) { return l.booked }).length / legs.length;
  var ticks = SJ.LS.get('sjTicks', {}) || {}, B = T.booking, bk = B.filter(function (b) { return b.done || ticks[b.id] }).length / B.length;
  var pct = Math.round(cast * 40 + fl * 25 + bk * 35);
  return { pct: pct, voted: voted, started: started, N: N, fl: fl, bk: bk, bkN: B.filter(function (b) { return b.done || ticks[b.id] }).length, bkT: B.length };
}
function line(p) {
  if (p < 15) return 'Barely a trip. Currently a group chat with a house.';
  if (p < 35) return 'There is a house. That\'s about it.';
  if (p < 55) return 'Getting somewhere. Somebody buy a flight.';
  if (p < 75) return 'Starting to look like a plan.';
  if (p < 95) return 'Almost. Don\'t get comfortable.';
  return 'This is happening.';
}
function paintHype() {
  var r = ready(), C = 2 * Math.PI * 52, off = C * (1 - r.pct / 100);
  hype.innerHTML = '<div class="hm-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="52"/><circle class="val" cx="60" cy="60" r="52" style="stroke-dasharray:' + C.toFixed(1) + ';stroke-dashoffset:' + C.toFixed(1) + '" data-off="' + off.toFixed(1) + '"/></svg>' +
    '<div class="hm-dial-n"><b>' + r.pct + '<small>%</small></b><span>ready</span></div></div>' +
    '<div class="hm-hype-t"><h3>' + esc(line(r.pct)) + '</h3><ul>' +
    '<li><span>Voted on everything</span><b>' + r.voted + ' / ' + r.N + (r.started ? ' <small class="hm-started">+' + r.started + ' started</small>' : '') + '</b></li>' +
    '<li><span>✈️ Flights</span><b>' + (r.fl >= 1 ? 'Booked' : r.fl > 0 ? 'Half booked' : 'Not booked') + '</b></li>' +
    '<li><span>✅ Checklist</span><b>' + r.bkN + ' / ' + r.bkT + '</b></li></ul>' +
    '<button class="lk tap" data-go="booking">What\'s left →</button></div>';
  var v = $('.val', hype);
  requestAnimationFrame(function () { requestAnimationFrame(function () { v.style.strokeDashoffset = v.dataset.off }) });
}
paintHype();
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'overview') paintHype() });

setTimeout(function () { paintHype() }, 4000); /* votes load from the network after boot */
var hypeT = null; ['sj:votes'].forEach(function (ev) { document.addEventListener(ev, function () { clearTimeout(hypeT); hypeT = setTimeout(paintHype, 150) }) });

/* ================= 5. The squad ================= */
(function () {
  var crew = $('#crew', wrap); if (!crew) return;
  var card = crew.closest('.card'); card.classList.add('hm-squad');
  var head = card.previousElementSibling; if (head && head.classList.contains('sec-head')) { var h2 = $('h2', head); if (h2) h2.textContent = 'The squad'; var p = $('p', head) || document.createElement('p'); p.textContent = 'Tap anyone for their stats.'; head.appendChild(p) }
  function ghosts() {
    if ($('.hm-ghost', crew)) return;
    ['Emma', 'Xander'].forEach(function (n) {
      if (!new RegExp('\\b' + n + '\\b').test(T.maybe_note || '')) return;
      var g = document.createElement('div'); g.className = 'hm-ghost'; g.setAttribute('aria-label', n + ' (maybe)');
      g.innerHTML = '<span class="av">' + n[0] + '</span><span>' + n + '</span><i>maybe</i>'; crew.appendChild(g);
    });
  }
  function stagger() { $$('.p', crew).forEach(function (el, k) { el.style.setProperty('--d', (k * 0.23 % 2.4).toFixed(2) + 's') }) }
  ghosts(); stagger();
  var pop = document.createElement('div'); pop.className = 'hm-pop'; pop.hidden = true; card.appendChild(pop);
  var real = false;
  crew.addEventListener('click', function (e) {
    var el = e.target.closest('.p'); if (!el || real) return;
    e.stopPropagation(); e.preventDefault();
    var slug = el.dataset.slug, P = SJ.PBY[slug]; if (!P) return;
    SJ.buzz(8);
    if (!reduce) el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg) scale(1.08)' }, { transform: 'rotate(9deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(0)' }], { duration: 480 });
    var V = (SJ.votes() || {})[slug] || {}, nv = Object.keys(V).length, ins = Object.keys(V).filter(function (k) { return V[k] === 2 }).length;
    var rec = (SJ.LS.get('sjPersonal', {}) || {})[slug] || {}, own = (rec.c || []).length;
    var skipped = 0; T.days.forEach(function (d) { d.stops.forEach(function (s) { if (!SJ.isIn(slug, s)) skipped++ }) });
    var nVote = T.activities.filter(function (a) { return a.status === 'vote' }).length;
    pop.innerHTML = '<div class="hm-pop-h">' + SJ.avatar(P) + '<div><b>' + esc(P.name) + (slug === SJ.who() ? ' (you)' : '') + '</b><span>' + esc(P.note || '') + '</span></div><button class="hm-x tap" aria-label="Close">✕</button></div>' +
      '<div class="hm-pop-s"><div><b>' + nv + '/' + nVote + '</b><span>votes cast</span></div><div><b>' + ins + '</b><span>"I\'m in"s</span></div><div><b>' + own + '</b><span>own plans</span></div><div><b>' + skipped + '</b><span>stops skipped</span></div></div>' +
      '<button class="btn sm tap hm-week" data-slug="' + esc(slug) + '">View ' + esc(slug === SJ.who() ? 'your' : P.name + '\'s') + ' week →</button>';
    pop.hidden = false;
    if (!reduce) pop.animate([{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }, true);
  pop.addEventListener('click', function (e) {
    if (e.target.closest('.hm-x')) { pop.hidden = true; return }
    var b = e.target.closest('.hm-week'); if (!b) return;
    var el = $('.p[data-slug="' + b.dataset.slug + '"]', crew); pop.hidden = true;
    if (el) { real = true; try { el.click() } finally { real = false } }
  });
  /* the core re-renders the crew sometimes: keep ghosts + stagger */
  new MutationObserver(function () { ghosts(); stagger() }).observe(crew, { childList: true });
})();

/* ================= 6. Facts ticker (true things only) ================= */
var FACTS = [
  'Beach: 9 minutes on foot.', 'Bathrooms: 2. People: 12. Ratio: concerning.', 'Bedrooms: 7. Beds: 11.', 'Bunk beds: 2. Volunteers: 0.',
  'Flight back: 6:54 AM. Yes, AM.', 'Frontier: charges for bags. Pack light.', 'Tuesday night: beer pong at the house.',
  'Coquís: loud.', 'Sea: ~79°F.', 'Sunset: ~6:35 PM.', 'El Morro: $10. Card only.', 'UberXL seats 6. We are 12. Do the math.',
  'Pool: private. Mural: peacock.', 'Time zone: AST. No daylight saving.', 'Free cancellation: until Feb 20.', 'House rating: 4.77★.'
];
var tk = document.createElement('div'); tk.className = 'hm-ticker'; tk.setAttribute('role', 'marquee'); tk.setAttribute('aria-label', 'Facts');
var run = FACTS.map(function (f) { return '<span>' + esc(f) + '</span>' }).join('<i aria-hidden="true">✦</i>');
tk.innerHTML = '<div class="hm-tk-in"><div class="hm-tk-run">' + run + '<i aria-hidden="true">✦</i></div><div class="hm-tk-run" aria-hidden="true">' + run + '<i aria-hidden="true">✦</i></div></div>';
wrap.appendChild(tk);
tk.addEventListener('touchstart', function () { tk.classList.add('paused') }, { passive: true });
tk.addEventListener('touchend', function () { setTimeout(function () { tk.classList.remove('paused') }, 1200) }, { passive: true });
/* keep the ticker last even if another module appends to the wrap later */
setTimeout(function () { if (tk.nextElementSibling) wrap.appendChild(tk) }, 0);

/* ================= 7. Everyone's color ================= */
/* Each person has SJ.PBY[slug].color (core palette). Text never sits raw on raw color: for every color we precompute a
   light-theme text version (darkened until 4.5:1 on white) and a dark-theme one (lightened until 4.5:1 on the navy card),
   exposed as --pc (raw), --pt (light text), --ptd (dark text). CSS picks by theme, so toggling needs no JS. */
var CNAME = { '#E8705A': 'coral', '#1B9AA0': 'teal', '#E3638C': 'pink', '#8E7CCB': 'lilac', '#F2A23A': 'mango', '#3F6E8F': 'adoquín blue',
  '#2E9D6A': 'green', '#C8463A': 'red', '#0F6F8A': 'sea blue', '#B0663A': 'rust', '#6A8F2B': 'olive', '#9C4F96': 'plum', '#5A6B73': 'slate', '#D2694F': 'terracotta' };
function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) }) }
function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2) }).join('') }
function lum(c) { return c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i] }, 0) }
function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
function readable(h, bg, toward) {
  var c = rgb(h), B = rgb(bg), t = toward === 'dark' ? [0, 0, 0] : [255, 255, 255];
  for (var k = 0; k <= 20 && contrast(c, B) < 4.5; k++) c = c.map(function (v, i) { return v + (t[i] - v) * 0.1 });
  return hex(c);
}
var TXT = {};
function tones(p) {
  var h = (p && p.color) || '#888888';
  if (!TXT[h]) TXT[h] = { pc: h, pt: readable(h, '#FFFFFF', 'dark'), ptd: readable(h, '#0E2735', 'light') };
  return TXT[h];
}
function vars(p) { var t = tones(p); return '--pc:' + t.pc + ';--pt:' + t.pt + ';--ptd:' + t.ptd }
function setVars(el, p) { var t = tones(p); el.style.setProperty('--pc', t.pc); el.style.setProperty('--pt', t.pt); el.style.setProperty('--ptd', t.ptd) }
function cname(p) { return CNAME[String(p.color || '').toUpperCase()] || 'their color' }

/* Squad: colored bubbles, names in their (readable) color, "= teal" legend under each */
function paintSquad() {
  $$('#crew .p').forEach(function (el) {
    var P = SJ.PBY[el.dataset.slug]; if (!P) return;
    setVars(el, P); el.classList.add('hm-colored');
    if (!$('.hm-cn', el)) { var s = document.createElement('i'); s.className = 'hm-cn'; s.textContent = cname(P); el.appendChild(s) }
    el.title = P.name + ' = ' + cname(P);
  });
}
paintSquad();
var crewEl = $('#crew'); if (crewEl) new MutationObserver(function () { paintSquad() }).observe(crewEl, { childList: true });

/* Your trip card: tinted by your color + a swatch */
function paintYou() {
  var c = $('#youCard'); if (!c) return;
  var me = SJ.who() ? SJ.PBY[SJ.who()] : null;
  c.classList.toggle('hm-you', !!me);
  var sw = $('.hm-sw', c);
  if (!me) { if (sw) sw.parentNode.removeChild(sw); return }
  setVars(c, me);
  if (!sw) { sw = document.createElement('span'); sw.className = 'hm-sw'; var row = $('.row', c); c.insertBefore(sw, row ? row.nextSibling : c.firstChild) } /* under "Hey X 👋", never beside it */
  sw.innerHTML = '<i></i>Your color: <b>' + esc(cname(me)) + '</b>';
}
paintYou();
var youEl = $('#youCard'); if (youEl) new MutationObserver(function () { if (!$('.hm-sw', youEl) && SJ.who()) paintYou() }).observe(youEl, { childList: true });

/* Postcards: who's in on each day's big stop, as colored dots */
function paintColorsInCards() {
  $$('.hm-pc', cards).forEach(function (pc) {
    var d = T.days[+pc.dataset.day]; if (!d) return;
    var s = d.stops.filter(function (x) { return x.star })[0] || d.stops[0]; if (!s) return;
    var ins = T.people.filter(function (p) { return SJ.isIn(p.slug, s) });
    var row = $('.hm-pc-who', pc); if (!row) { row = document.createElement('span'); row.className = 'hm-pc-who'; $('.hm-pc-b', pc).appendChild(row) }
    row.innerHTML = ins.map(function (p) { return '<i style="' + vars(p) + '" title="' + esc(p.name) + '"></i>' }).join('') + '<em>' + ins.length + ' in</em>';
  });
}
var _paintCards = paintCards; paintCards = function () { _paintCards(); paintColorsInCards() }; paintCards();

/* Hype meter: everyone as a dot, filled with their color once they've voted */
var _paintHype = paintHype;
paintHype = function () {
  _paintHype();
  var V = SJ.votes() || {}, ul = $('.hm-hype-t ul', hype); if (!ul) return;
  var li = document.createElement('li'); li.className = 'hm-voters';
  li.innerHTML = T.people.map(function (p) { var did = V[p.slug] && Object.keys(V[p.slug]).length; return '<i class="' + (did ? 'on' : '') + '" style="' + vars(p) + '" title="' + esc(p.name + (did ? ' voted' : ' hasn\'t voted')) + '"></i>' }).join('');
  ul.insertBefore(li, ul.children[1] || null);
};
paintHype();
document.addEventListener('sj:who', function () { paintYou(); paintSquad(); paintColorsInCards(); paintHype() });

/* ================= 8. "Show me around" tile (until you've finished the tour once) ================= */
var tourTile = document.createElement('div'); tourTile.className = 'hm-tour';
function paintTour() {
  var done = !!SJ.LS.get('sjTourFinished', false);
  tourTile.classList.toggle('small', done);
  tourTile.innerHTML = done
    ? '<button class="lk tap hm-tour-again" type="button">Show me around again</button>'
    : '<button class="hm-tour-big tap" type="button"><span class="hm-tour-ic" aria-hidden="true">🧭</span><span class="hm-tour-t"><span class="hm-tour-rec">Recommended · 1 min</span><b>Show me around</b><span>A one-minute tour of everything on here. Then you\'ll know where stuff is.</span></span><span class="hm-tour-go" aria-hidden="true">→</span></button>';
}
paintTour();
var yc = $('#youCard', wrap); wrap.insertBefore(tourTile, yc ? yc.nextSibling : wrap.firstChild);
tourTile.addEventListener('click', function (e) { if (!e.target.closest('button')) return; SJ.buzz(10); if (window.SJTour) window.SJTour.start(); else SJ.toast('The tour isn\'t loaded.') });
document.addEventListener('sj:tour-end', paintTour);
