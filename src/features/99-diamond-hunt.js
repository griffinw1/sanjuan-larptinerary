/* 99-diamond-hunt: the 30 Modo Diamante finds (15 blue glass coquís + 15 secrets) and their payoff animations.
   Core state, sync, card, FX engine: 67-diamond.js (window.SJDiamond). Runs last so every host module's DOM exists.
   Rules: every trigger returns early unless Diamond mode is on. Nothing here votes, logs money, ticks a booking or
   sends anything: listeners only read clicks/toggles/slider values. Frogs only exist in the DOM while Diamond is on.
   Map items (d2, d3, s1, s2) use window.SJMap3D read-only (+ the sj:map-heading / sj:map-route events if the map fires them).
   Test helper: SJDiamond.force(id) plays + records any item (dev mode recommended: ?diamond=1). */
var SJ = window.SJ, D = window.SJDiamond; if (!SJ || !D) return;
var T = SJ.T, LS = SJ.LS, esc = SJ.esc, reduce = !!SJ.reduce, FX = D.fx, EF = D.effects;
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var on = D.on, has = D.has, layer = D.layer, kill = D.kill, anim = D.anim, center = D.center;
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function rnd(a, b) { return a + Math.random() * (b - a) }
function svgLayer(cls, svg) { return layer('dm-svgl ' + (cls || ''), svg) }

/* ---------- San Juan time (AST, UTC-4) + sunrise/sunset (NOAA, same as 40-gatesky). ?skyt=HH:MM overrides ---------- */
var LAT = 18.45, LNG = -66.06, R = Math.PI / 180;
function sunTimes(d) {
  var start = Date.UTC(d.getUTCFullYear(), 0, 0), N = Math.floor((d - start) / 864e5), g = 2 * Math.PI / 365 * (N - 1);
  var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  var ha = Math.acos(Math.cos(90.833 * R) / (Math.cos(LAT * R) * Math.cos(decl)) - Math.tan(LAT * R) * Math.tan(decl)) / R;
  return { rise: 720 - 4 * (LNG + ha) - eq - 240, set: 720 - 4 * (LNG - ha) - eq - 240 };
}
function astMin() { var d = new Date(), m = /[?&]skyt=(\d\d?):(\d\d)/.exec(location.search); if (m) return (+m[1]) * 60 + (+m[2]); return ((d.getUTCHours() * 60 + d.getUTCMinutes() - 240) % 1440 + 1440) % 1440 }
function afterDark() { var s = sunTimes(new Date()), m = astMin(); return m >= s.set || m < s.rise }
function inSunset() { var s = sunTimes(new Date()), m = astMin(); return m >= s.set && m <= s.set + 30 }

/* ---------- sound (only if the coquí sound toggle is on, like the first set) ---------- */
var actx = null;
function soundOn() { return !!LS.get('sjCoquiSound', false) }
function ac() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx } catch (e) { return null } }
function boom(t0) {
  if (!soundOn()) return; var c = ac(); if (!c) return; var t = c.currentTime + (t0 || 0);
  var b = c.createBuffer(1, Math.floor(c.sampleRate * .9), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  var n = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); n.buffer = b; lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(110, t + .8);
  g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .85); n.connect(lp); lp.connect(g); g.connect(c.destination); n.start(t);
}
function chorus() {
  if (!soundOn()) return; var c = ac(); if (!c) return; var t = c.currentTime + .05;
  [1080, 1130, 1190, 1240, 1300].forEach(function (f, k) {
    [[0, f, f * 1.05, .11], [.16, f * 1.35, f * 1.7, .2]].forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(n[1], t + n[0]); o.frequency.exponentialRampToValueAtTime(n[2], t + n[0] + n[3]);
      g.gain.setValueAtTime(0, t + n[0]); g.gain.linearRampToValueAtTime(.07, t + n[0] + .015); g.gain.exponentialRampToValueAtTime(.0005, t + n[0] + n[3] + .05);
      o.connect(g); g.connect(c.destination); o.start(t + n[0]); o.stop(t + n[0] + n[3] + .08);
    });
  });
}
function chime() {
  if (!soundOn()) return; var c = ac(); if (!c) return; var t = c.currentTime;
  [1568, 2093, 2637].forEach(function (f, k) { var o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + k * .09); g.gain.linearRampToValueAtTime(.06, t + k * .09 + .01); g.gain.exponentialRampToValueAtTime(.0005, t + k * .09 + .9); o.connect(g); g.connect(c.destination); o.start(t + k * .09); o.stop(t + k * .09 + 1) });
}

/* ====================================================================================================
   Frog placement: idempotent "ensure" functions, re-run on tab/day/theme/mode changes + DOM mutations.
   ==================================================================================================== */
function want(id) { return on() && !has(id) }
function ensureIn(host, id, cls, where) {
  var ex = host && host.querySelector('[data-dfrog="' + id + '"]');
  if (!host || !want(id)) { if (ex) ex.remove(); return null }
  if (ex) return ex;
  var f = D.frogBtn(id, cls); if (where === 'first') host.insertBefore(f, host.firstChild); else host.appendChild(f);
  return f;
}

/* d4: Money → "Paid someone back already?" (only once that section is opened; nothing in the form is touched) */
function placeD4() { var det = $('#moneyWrap details.mn-early'); ensureIn(det && det.open ? det : null, 'd4', 'dm-d4') }
/* d5: week chart, Saturday's 2 AM edge */
function placeD5() { var tr = $('#weekGrid .wg-row[data-di="0"] .wg-track'); ensureIn(tr, 'd5', 'dm-d5') }
/* d6: the boat compare → "See everything I looked at" → end of the list */
function cmpId() { var h = $('.cmp-ov.on #cmpTitle'); if (!h) return null; var A = (T.compare && T.compare.activities) || {}, t = h.textContent; for (var k in A) if (t.indexOf(A[k].title) >= 0) return k; return null }
function placeD6() { var all = $('.cmp-ov.on .cmp-all'); ensureIn(all && cmpId() === 'boat' ? all : null, 'd6', 'dm-d6') }
/* d7: floor plan, upstairs balcony (the loggia), dark mode only */
function placeD7() {
  var svg = $('#sjFloorplan .fp-panel[data-fpp="f2"] svg'), ex = svg && svg.querySelector('[data-dfrog="d7"]');
  if (!svg || !want('d7') || !dark()) { if (ex) ex.remove(); return }
  if (!ex) svg.insertAdjacentHTML('beforeend', D.frogG('d7', 286, 58, .62));
}
/* d8: Home sunset tile, after real sunset until sunrise (San Juan time) */
function placeD8() { var t = $('.hm-tile[data-k="sun"]'); ensureIn(t && afterDark() ? t : null, 'd8', 'dm-d8'); if (t && !afterDark()) { var f = t.querySelector('[data-dfrog="d8"]'); if (f) f.remove() } }
/* d9: the welcome screen in dark mode: one window glows ice blue */
function placeD9() {
  var svg = $('#gate #facadeSvg'); if (!svg) return;
  var ex = svg.querySelector('[data-dfrog="d9"]'), lit = svg.querySelector('.dm-win');
  if (!want('d9') || !dark()) { if (ex) ex.remove(); if (lit) { lit.classList.remove('dm-win'); lit.setAttribute('fill', lit.getAttribute('data-fill') || '#FFE7A8') } return }
  if (ex) return;
  /* the window nearest x≈520 (visible on a phone, clear of the core's coquí at 612) */
  var best = null, bd = 1e9;
  $$('rect', svg).forEach(function (r) { if (+r.getAttribute('width') !== 22 || +r.getAttribute('height') !== 40) return; var x = +r.getAttribute('x'), dd = Math.abs(x - 520); if (dd < bd) { bd = dd; best = r } });
  if (!best) return;
  best.setAttribute('data-fill', best.getAttribute('fill')); best.setAttribute('fill', '#BDF0FF'); best.classList.add('dm-win');
  svg.insertAdjacentHTML('beforeend', D.frogG('d9', +best.getAttribute('x') + 11, +best.getAttribute('y') + 24, 1.05));
}
/* d10: last step of the walkthrough */
function placeD10() {
  var n = $('#sjTour.on .sjt-n'), m = n && /^(\d+) \/ (\d+)$/.exec(n.textContent.trim()), top = n && n.parentNode;
  var last = !!(m && m[1] === m[2]);
  var ex = $('#sjTour [data-dfrog="d10"]');
  if (!last || !want('d10')) { if (ex) ex.remove(); return }
  if (!ex) { var f = D.frogBtn('d10', 'dm-d10'); top.insertBefore(f, n.nextSibling) }
}
/* d11: the facts ticker (first run only, so it passes once per loop) */
function placeD11() {
  var run = $('.hm-ticker .hm-tk-run'); if (!run) return;
  var ex = run.querySelector('[data-dfrog="d11"]');
  if (!want('d11')) { if (ex) ex.remove(); return }
  if (ex) return;
  var spans = $$('span', run), at = spans[9] || spans[spans.length - 1]; if (!at) return;
  var f = D.frogBtn('d11', 'dm-d11'); at.parentNode.insertBefore(f, at.nextSibling);
}
/* d13: Packing: a list where every item is ticked */
function placeD13() {
  $$('#packingWrap .pack .card').forEach(function (c, i) {
    var items = $$('.pk', c), full = items.length && items.every(function (li) { return li.classList.contains('on') });
    var h = $('h3', c); if (!h) return;
    var ex = h.querySelector('[data-dfrog="d13"]');
    if (!full || !want('d13')) { if (ex) ex.remove(); return }
    if (!ex && !$('#packingWrap [data-dfrog="d13"]')) {
      var f = D.frogBtn('d13', 'dm-d13'); h.appendChild(f);
      if (!reduce) anim(f, [{ transform: 'translateY(26px) scale(.4)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.1)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      SJ.buzz([6, 30, 6]);
    }
  });
}
/* d15: Home → Scrub the week → slider at the very end */
function placeD15() {
  var inp = $('#nextUp .nu-range input'), box = inp && inp.parentNode;
  var at = !!(inp && +inp.value >= +inp.max);
  var ex = box && box.querySelector('[data-dfrog="d15"]');
  if (!at || !want('d15')) { if (ex) ex.remove(); return }
  if (!ex) { var f = D.frogBtn('d15', 'dm-d15'); f.insertAdjacentHTML('beforeend', '<span class="dm-plane" aria-hidden="true">✈</span>'); box.appendChild(f) }
}
/* conveniences for later steps: tap targets that the water-balloon fight must ignore */
function markInteractive() {
  var o = on();
  $$('.hm-voters i').forEach(function (i) { if (o) { i.setAttribute('role', 'button'); i.setAttribute('tabindex', '0'); i.classList.add('dm-hit') } else if (i.classList.contains('dm-hit')) { i.removeAttribute('role'); i.removeAttribute('tabindex'); i.classList.remove('dm-hit') } });
  $$('#weekGrid .wg-free').forEach(function (c) { if (o) { c.setAttribute('role', 'button'); c.classList.add('dm-hit') } else if (c.classList.contains('dm-hit')) { c.removeAttribute('role'); c.classList.remove('dm-hit') } });
  $$('.hm-ghost').forEach(function (g) { if (o) { g.setAttribute('role', 'button'); g.classList.add('dm-hit') } else if (g.classList.contains('dm-hit')) { g.removeAttribute('role'); g.classList.remove('dm-hit') } });
}
function placeAll() {
  if (!on()) { $$('[data-dfrog]').forEach(function (f) { if (f.closest('.mapstage,#mapWrap')) return; f.remove() }); $$('.hm-pc.dm-flipped').forEach(function (p) { p.classList.remove('dm-flipped') }); $$('.hm-ghost.dm-faded').forEach(function (g) { g.classList.remove('dm-faded') }); placeD9(); markInteractive(); mapSync(); return }
  [placeD4, placeD5, placeD6, placeD7, placeD8, placeD9, placeD10, placeD11, placeD13, placeD15, markInteractive, mapSync].forEach(function (fn) { try { fn() } catch (e) { if (window.console) console.warn('diamond place', e) } });
}
var pq = 0;
function queue() { if (pq) return; pq = requestAnimationFrame(function () { pq = 0; placeAll() }) }
['sj:tab', 'sj:who', 'sj:diamond', 'sj:diamond-mode', 'sj:personal', 'sj:gate-closed', 'sj:tour-end'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(queue, 30) }) });
new MutationObserver(function () { queue() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
var mo = new MutationObserver(function (muts) {
  if (!on()) return;
  for (var i = 0; i < muts.length; i++) { var t = muts[i].target; if (t.nodeType !== 1 || t.closest('.dm-layer,#navCount,#gateCount,.hm-tiles,.hm-tk-in,.sjsky,.dm-badge,#toast')) continue; queue(); return }
});
mo.observe(document.body, { childList: true, subtree: true });
document.addEventListener('toggle', function () { queue() }, true);
document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('#nextUp')) queue() }, true);
document.addEventListener('click', function (e) { if (e.target.closest('[data-pk],[data-nustep]')) setTimeout(queue, 20) }, true);
setInterval(function () { if (on() && SJ.cur() === 'overview') placeD8() }, 60000);
queue();

/* ====================================================================================================
   Map items. Read-only use of window.SJMap3D: our own DOM markers on its MapLibre map + bearing / route reads.
   ==================================================================================================== */
var GARITA = [-66.12452, 18.47122], RING15 = (function () { /* 15 min × 80 m on the straight-line ring, bearing 266° (west, along Calle Loíza) */
  var h = [-66.04692, 18.44955], r = 15 * 80, b = 266 * R, lat = h[1] * R;
  return [h[0] + (r * Math.sin(b)) / (111320 * Math.cos(lat)), h[1] + (r * Math.cos(b)) / 111320];
})();
var MK = { map: null, g: null, r: null }, mapIv = 0;
function M() { var m = window.SJMap3D; try { return m && m.map } catch (e) { return null } }
function MS() { var m = window.SJMap3D; return (m && m._state) || {} }
function mapSync() {
  var map = M(), ok = on() && map && window.maplibregl && SJ.cur() === 'map-tab';
  if (MK.map && MK.map !== map) { if (MK.g) MK.g.remove(); if (MK.r) MK.r.remove(); MK = { map: null, g: null, r: null } }
  if (!ok) { if (MK.g) MK.g.getElement().hidden = true; if (MK.r) MK.r.getElement().hidden = true; if (!on() || SJ.cur() !== 'map-tab') { clearInterval(mapIv); mapIv = 0 } return }
  MK.map = map;
  if (!MK.g && !has('d2')) MK.g = new window.maplibregl.Marker({ element: D.frogBtn('d2', 'dm-map'), anchor: 'center' }).setLngLat(GARITA).addTo(map);
  if (!MK.r && !has('d3')) MK.r = new window.maplibregl.Marker({ element: D.frogBtn('d3', 'dm-map'), anchor: 'center' }).setLngLat(RING15).addTo(map);
  var S = MS();
  if (MK.g) { var g = MK.g.getElement(); g.hidden = has('d2') || !(S.sat && map.getZoom() >= 16.6) }
  if (MK.r) { var r = MK.r.getElement(); r.hidden = has('d3') || !S.rings }
  if (!mapIv) mapIv = setInterval(function () { mapSync(); var mm = M(); if (mm && mm.getBearing) bearing(mm.getBearing()) }, 250);
}
/* s1: one full 360 (sum of unwrapped bearing deltas; resets after 10 s of no turning) */
var spin = { last: null, sum: 0, at: 0, done: 0 };
function bearing(b) {
  if (!on() || typeof b !== 'number') return;
  var now = Date.now();
  if (spin.last == null || now - spin.at > 10000) { spin.last = b; spin.sum = 0; spin.at = now; return }
  var d = b - spin.last; if (d > 180) d -= 360; if (d < -180) d += 360;
  spin.last = b; if (Math.abs(d) > 0.05) spin.at = now; spin.sum += d;
  if (Math.abs(spin.sum) >= 360 && now - spin.done > 4000) { spin.done = now; spin.sum = 0; D.find('s1', {}) }
}
document.addEventListener('sj:map-heading', function (e) { if (e.detail) bearing(+e.detail.bearing) });
/* s2: walk to the airport */
var walkAt = 0;
function airportWalk(min, km) {
  if (!on() || Date.now() - walkAt < 5000) return; walkAt = Date.now();
  if (!min || !km) { var d = 5273 * 1.3; km = Math.round(d / 100) / 10; min = Math.round(d / 80) }
  var be = 5 * 60 + 30, leave = be - min, h = Math.floor(leave / 60), mm = leave % 60;
  var hm = Math.floor(min / 60) + ' h ' + (min % 60) + ' min';
  D.find('s2', { min: min, km: km, line: km + ' km. ' + hm + ' on foot, with a bag. Flight\'s at 6:54. Leave by ' + h + ':' + (mm < 10 ? '0' : '') + mm + ' AM. Or take the Uber like a person.' });
}
/* the real walking route arrives as sj:map-route; the click is only a fallback if that never comes (route lookup failed) */
var walkFb = 0;
document.addEventListener('sj:map-route', function (e) { var d = e.detail || {}; if (d.mode === 'walk' && /sju|airport/i.test(String(d.to || ''))) { clearTimeout(walkFb); airportWalk(Math.round(d.min || 0), d.km) } });
document.addEventListener('click', function (e) { var b = e.target.closest('#mapCard [data-r="walk"]'); if (!b || !on()) return; if (MS().open === 'sju') { clearTimeout(walkFb); walkFb = setTimeout(function () { airportWalk() }, 9600) } }, true);

/* ====================================================================================================
   Secret triggers
   ==================================================================================================== */
/* s3: 4 AM: keep a finger on the scrub slider at Fri's alarm for 4 s. Only while the slider is held, so someone stepping
   through Friday with the arrows and reading the alarm stop doesn't trip it by accident. */
var alarmT = 0, nuHeld = false;
function armAlarm() {
  clearTimeout(alarmT); if (!on() || !nuHeld) return;
  var inp = $('#nextUp .nu-range input'); if (!inp || !window.SJNextUp) return;
  var v = +inp.value, r = SJNextUp.at(v); if (!(r && r.now && r.now.id === 's6-alarm')) return;
  alarmT = setTimeout(function () { var i2 = $('#nextUp .nu-range input'); if (nuHeld && i2 && +i2.value === v) D.find('s3', { el: $('#nextUp') }) }, 4000);
}
document.addEventListener('pointerdown', function (e) { if (e.target.matches && e.target.matches('#nextUp .nu-range input')) { nuHeld = true; armAlarm() } }, true);
['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function () { if (nuHeld) { nuHeld = false; clearTimeout(alarmT) } }, true) });
document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('#nextUp .nu-range input')) armAlarm() }, true);

/* s4: tap the sunset tile during sunset · s11: tap the temperature tile 5× */
var wxTaps = { n: 0, t: 0 };
document.addEventListener('click', function (e) {
  if (!on() || e.target.closest('[data-dfrog]')) return;
  var t = e.target.closest('.hm-tile'); if (!t) return;
  if (t.dataset.k === 'sun' && inSunset()) { D.find('s4', { el: t, toastDelay: 1100 }); return }
  if (t.dataset.k === 'wx') {
    var now = Date.now(); wxTaps.n = now - wxTaps.t < 900 ? wxTaps.n + 1 : 1; wxTaps.t = now;
    if (wxTaps.n >= 5) { wxTaps.n = 0; boston(t) }
  }
}, true);
function boston(tile) {
  var c = LS.get('sjDiamondBos', null), sj = LS.get('sjHomeWx', null), here = sj && sj.t != null ? Math.round(sj.t) : 81;
  function go(bt) { D.find('s11', { el: tile, here: here, bos: bt, line: bt == null ? 'Boston: colder. Trust me. Sorry, Boston.' : 'San Juan ' + here + '°. Boston ' + bt + '°. Sorry, Boston.' }) }
  if (c && Date.now() - c.at < 30 * 60e3) return go(c.t);
  fetch('https://api.open-meteo.com/v1/forecast?latitude=42.36&longitude=-71.06&current=temperature_2m&temperature_unit=fahrenheit')
    .then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (j) { var t = Math.round(j.current.temperature_2m); LS.set('sjDiamondBos', { at: Date.now(), t: t }); go(t) })
    .catch(function () { go(c ? c.t : null) });
}

/* s6: Splitwise: flip Everyone ⇄ Just some people 6× in 4 s (never submits) */
var flips = [];
document.addEventListener('click', function (e) {
  if (!on()) return; var b = e.target.closest('#moneyWrap [data-mn="all"], #moneyWrap [data-mn="some"]'); if (!b) return;
  var now = Date.now(); flips = flips.filter(function (t) { return now - t < 4000 }); flips.push(now);
  if (flips.length >= 6) { flips = []; setTimeout(function () { D.find('s6', {}) }, 60) }
}, true);

/* s7: open Details on the "Skip it" card in the boat, ATV and Old San Juan compares (progress kept per person) */
var SKIPS = ['boat', 'atv', 'oldsj'];
document.addEventListener('toggle', function (e) {
  var det = e.target; if (!on() || !det.open || !det.matches || !det.matches('.cmp-card.skip .cmp-det')) return;
  var id = cmpId(); if (!id) return;
  var got = (D.prog('skips') || '').split(',').filter(Boolean); if (got.indexOf(id) < 0) got.push(id); D.prog('skips', got.join(','));
  var n = SKIPS.filter(function (k) { return got.indexOf(k) >= 0 }).length;
  if (n >= SKIPS.length) D.find('s7', { el: det.closest('.cmp-card') });
  else if (SKIPS.indexOf(id) >= 0 && !has('s7')) SJ.toast('Noted. ' + n + ' of ' + SKIPS.length + '.', 1600);
}, true);

/* s8: Rewind: Fri → Sat, one day at a time, in under 7 s */
var rw = [], lastDay = -1;
document.addEventListener('sj:tab', function () {
  setTimeout(function () {
    if (SJ.cur() !== 'days') { lastDay = -1; return }
    var d = SJ.curDay(), now = Date.now(); if (d === lastDay) return; lastDay = d;
    if (!on()) return;
    if (d === T.days.length - 1) rw = [{ d: d, t: now }];
    else if (rw.length && rw[rw.length - 1].d === d + 1) { if (rw.length === 1) rw[0].t = now; rw.push({ d: d, t: now }) } /* the clock starts at the first step back, not on arriving at Fri */
    else rw = [];
    if (rw.length === T.days.length && now - rw[0].t < 7000) { rw = []; D.find('s8', {}) }
  }, 0);
});

/* s9: New moon: dark mode, long-press Monday's banner for 2 s */
D.longPress('#day2 .daybanner', 2000, function (el, p) { if (dark()) D.find('s9', { el: el, x: p.x, y: p.y }) }, {
  test: function () { return dark() },
  start: function (el) { if (!reduce) el.classList.add('dm-holding') }, cancel: function (el) { if (el) el.classList.remove('dm-holding') }
});
document.addEventListener('pointerup', function () { $$('.dm-holding').forEach(function (b) { b.classList.remove('dm-holding') }) }, true);

/* s10: Conga line: tap all 12 readiness dots, each once, within 15 s */
var conga = { set: {}, t: 0 };
document.addEventListener('click', function (e) {
  if (!on()) return; var dot = e.target.closest('.hm-voters i'); if (!dot) return;
  e.stopPropagation();
  var dots = $$('.hm-voters i'), i = dots.indexOf(dot), now = Date.now();
  if (now - conga.t > 15000) conga = { set: {}, t: now };
  conga.set[i] = 1; dot.classList.add('dm-tapped'); SJ.buzz(5);
  if (!reduce) anim(dot, [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 260 });
  if (Object.keys(conga.set).length >= dots.length && dots.length >= 12) { conga = { set: {}, t: 0 }; D.find('s10', { dots: dots }) }
}, true);

/* s12: Free time: tap the Free cell of every day in order, Sat → Fri */
var fr = 0;
document.addEventListener('click', function (e) {
  if (!on()) return; var c = e.target.closest('#weekGrid .wg-row .wg-free'); if (!c) return;
  var di = +c.closest('.wg-row').dataset.di;
  if (di === fr) { fr++; c.classList.add('dm-lit'); SJ.buzz(5) } else { fr = di === 0 ? 1 : 0; $$('#weekGrid .wg-free.dm-lit').forEach(function (x) { x.classList.remove('dm-lit') }); if (di === 0) c.classList.add('dm-lit') }
  if (fr >= T.days.length) { fr = 0; var f = window.SJWeekGrid ? SJWeekGrid.free() : { total: 0 }, h = Math.round(f.total * 10) / 10; D.find('s12', { total: h, line: h + ' free hours, 9 AM to 11 PM. You\'ll sleep through most of them.' }) }
}, true);

/* s13: Wheels up: hold the countdown 3 s (top-bar pill or the gate's countdown) */
D.longPress('#navCount, #gateCount', 3000, function (el) { D.find('s13', { el: el }) }, {
  test: function (t, e) { return !e.target.closest('.sc-chip') },
  start: function (el) { if (!reduce) el.classList.add('dm-holding') }, cancel: function (el) { if (el) el.classList.remove('dm-holding') }
});

/* s14: Coquí duet: double-tap the Night sounds button 3 times with a beat between */
var cq = [];
document.addEventListener('click', function (e) {
  if (!on() || !e.target.closest('#coquiBtn') || !dark()) return;
  var now = Date.now(); cq.push(now); cq = cq.slice(-6);
  if (cq.length < 6) return;
  var ok = cq[1] - cq[0] < 450 && cq[3] - cq[2] < 450 && cq[5] - cq[4] < 450 && cq[2] - cq[1] > 450 && cq[2] - cq[1] < 3000 && cq[4] - cq[3] > 450 && cq[4] - cq[3] < 3000;
  if (ok) { cq = []; setTimeout(function () { D.find('s14', { el: $('#coquiBtn') }) }, 250) }
}, true);

/* s15: Last one out: tap every room in the floor plan (all three floors) within 90 s */
var lo = { set: {}, t: 0 };
document.addEventListener('click', function (e) {
  if (!on()) return; var g = e.target.closest('#sjFloorplan .fp-tap'); if (!g) return;
  var now = Date.now(); if (now - lo.t > 90000) lo = { set: {}, t: now };
  lo.set[g.dataset.fp] = 1;
  var all = {}; $$('#sjFloorplan .fp-tap').forEach(function (x) { all[x.dataset.fp] = 1 });
  var need = Object.keys(all), got = need.filter(function (k) { return lo.set[k] }).length;
  if (got >= need.length && need.length > 10) { lo = { set: {}, t: 0 }; setTimeout(function () { D.find('s15', {}) }, 120) }
}, true);

/* d12: long-press Friday's postcard → it flips; the frog is on the back */
D.longPress('.hm-pc[data-day="6"]', 650, function (el) {
  if (el.classList.contains('dm-flipped')) return;
  SJ.buzz([10, 30, 10]);
  var back = el.querySelector('.dm-pc-back');
  if (!back) {
    back = document.createElement('span'); back.className = 'dm-pc-back'; back.setAttribute('aria-hidden', 'false');
    back.innerHTML = '<span class="dm-pc-stamp" aria-hidden="true"><svg viewBox="0 0 40 48"><rect x="1" y="1" width="38" height="46" rx="2" fill="#fff" stroke="#3A7BD5" stroke-dasharray="3 2"/><path d="M10 20l5-7h10l5 7-10 16z" fill="#7FD8F0" stroke="#2A56B0"/><text x="20" y="44" font-size="5" text-anchor="middle" fill="#2A56B0" font-family="sans-serif">PR 27¢</text></svg></span>' +
      '<span class="dm-pc-msg">Wish you were here.<br>You were.</span><span class="dm-pc-lines"><i></i><i></i><i></i></span><span class="dm-pc-to">To: Boston, MA<br>Fri Mar 12, 6:54 AM</span>';
    el.appendChild(back);
  }
  /* (re)add the frog: turning Diamond off and on again strips frogs but keeps the back */
  if (!has('d12') && !back.querySelector('[data-dfrog="d12"]')) back.appendChild(D.frogBtn('d12', 'dm-d12'));
  if (!reduce) { anim(el, [{ transform: 'rotate(var(--r)) rotateY(0)' }, { transform: 'rotate(var(--r)) rotateY(90deg)' }], { duration: 180, easing: 'ease-in' }).onfinish = function () { el.classList.add('dm-flipped'); anim(el, [{ transform: 'rotate(var(--r)) rotateY(-90deg)' }, { transform: 'rotate(var(--r)) rotateY(0)' }], { duration: 220, easing: 'ease-out' }) } }
  else el.classList.add('dm-flipped');
});
document.addEventListener('click', function (e) {
  var pc = e.target.closest('.hm-pc.dm-flipped'); if (!pc || e.target.closest('[data-dfrog]')) return;
  e.preventDefault(); e.stopPropagation(); pc.classList.remove('dm-flipped'); SJ.buzz(6);
}, true);

/* d14: tap Xander's ghost 3× → it fades and the frog is behind it */
var gh = { n: 0, t: 0 };
document.addEventListener('click', function (e) {
  if (!on()) return; var g = e.target.closest('.hm-ghost'); if (!g || e.target.closest('[data-dfrog]') || !/Xander/.test(g.textContent)) return;
  var now = Date.now(); gh.n = now - gh.t < 2500 ? gh.n + 1 : 1; gh.t = now; SJ.buzz(5);
  if (!reduce) anim(g, [{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 200 });
  if (gh.n < 3 || has('d14')) return; gh.n = 0;
  if (g.querySelector('[data-dfrog="d14"]')) return;
  g.classList.add('dm-faded');
  var c = center(g);
  if (!reduce) for (var i = 0; i < 18; i++) FX.add({ x: c.x + rnd(-14, 14), y: c.y + rnd(-10, 14), vx: rnd(-.3, .3), vy: rnd(-1.4, -.6), dr: .99, life: rnd(50, 80), img: FX.spr('glow', 'rgba(210,225,240,.8)'), s: rnd(14, 26), s1: 40, add: true, a: .6, step: function (p) { p.vx += Math.sin(p.t / 6) * .05 } });
  var f = D.frogBtn('d14', 'dm-d14'); g.appendChild(f);
}, true);
document.addEventListener('sj:diamond', function (e) { if (e.detail && e.detail.id === 'd14') setTimeout(function () { $$('.hm-ghost.dm-faded').forEach(function (g) { g.classList.remove('dm-faded') }) }, 1800) });

/* ====================================================================================================
   Payoffs. Each one is its own animation (FX canvas sprites, DOM, SVG, WAAPI one-shots). The frog shatter +
   prism burst is common to the 15 frogs (67's catchFrog); everything below is per item. `.still` = reduced motion.
   ==================================================================================================== */
function at(ctx) { if (ctx.x != null) return { x: ctx.x, y: ctx.y }; if (ctx.el) { var c = center(ctx.el); return c } return { x: innerWidth / 2, y: innerHeight * .45 } }

/* d1 · wave: a curling ice-blue wave washes across the bottom, spray off the crest */
EF.d1 = function (ctx) {
  var l = svgLayer('dm-wave', '<svg viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 70 Q50 30 100 60 T200 60 T300 60 T400 60 V120 H0Z" fill="rgba(127,216,240,.55)"/><path d="M0 85 Q60 55 120 80 T240 78 T400 82 V120 H0Z" fill="rgba(58,123,213,.55)"/></svg>');
  anim(l.firstChild, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 2000, easing: 'ease-in-out' }); kill(l, 2000);
  for (var k = 0; k < 6; k++) setTimeout(function () { FX.burst(rnd(0, innerWidth), innerHeight - 70, { n: 10, ang: -Math.PI / 2, spread: 1, speed: 7, g: .25, life: 50, size: 8, img: FX.spr('dot', 'rgba(220,245,255,.95)'), add: false }) }, k * 260);
};
/* d2 · searchlight: a beam sweeps from the garita across the screen */
EF.d2 = function (ctx) {
  var p = at(ctx), l = layer('dm-beam'); l.innerHTML = '<i style="left:' + p.x + 'px;top:' + p.y + 'px"></i>';
  anim(l.firstChild, [{ transform: 'rotate(-150deg)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'rotate(-20deg)', opacity: 1, offset: .8 }, { transform: 'rotate(10deg)', opacity: 0 }], { duration: 2200, easing: 'cubic-bezier(.4,0,.3,1)' }); kill(l, 2200);
  for (var i = 0; i < 26; i++) FX.add({ delay: 10 + i * 3, x: p.x + Math.cos(-2.6 + i * .09) * rnd(80, 340), y: p.y + Math.sin(-2.6 + i * .09) * rnd(80, 340), life: 40, img: FX.spr('spark'), s: rnd(8, 18), s1: 2, add: true, fin: .3 });
};
/* d3 · sonar: rings pulse out and a radar arm sweeps once */
EF.d3 = function (ctx) {
  var p = at(ctx), l = layer('dm-sonar'); l.style.setProperty('--x', p.x + 'px'); l.style.setProperty('--y', p.y + 'px');
  l.innerHTML = '<b></b><b></b><b></b><b></b><em></em>';
  $$('b', l).forEach(function (b, i) { anim(b, [{ transform: 'translate(-50%,-50%) scale(.05)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 1600, delay: i * 260, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }) });
  anim($('em', l), [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 1500, easing: 'linear' });
  kill(l, 2500);
};
/* d4 · gem rain: faceted gems fall and bounce on the bottom edge */
EF.d4 = function () {
  for (var i = 0; i < 46; i++) FX.add({ delay: i * 2.2, x: rnd(20, innerWidth - 20), y: -20, vx: rnd(-1, 1), vy: rnd(2, 5), g: .35, dr: .995, life: 150, img: FX.spr('gem', ['#7FD8F0', '#BDF0FF', '#4C9BE6', '#A6C8FF'][i % 4]), s: rnd(14, 24), vr: rnd(-.15, .15), rot: rnd(0, 6), add: false, fout: .8,
    step: function (p) { var floor = innerHeight - 14; if (p.y > floor && p.vy > 0) { p.y = floor; p.vy *= -.42; p.vx *= .8; if (Math.abs(p.vy) > 1.5) FX.add({ x: p.x, y: floor, life: 16, img: FX.spr('spark'), s: 12, s1: 2, add: true }) } } });
};
/* d5 · 2 AM: a clock face spins its hands round to 2:00 and chimes */
EF.d5 = function (ctx) {
  var p = at(ctx), ticks = '';
  for (var i = 0; i < 12; i++) ticks += '<line x1="50" y1="8" x2="50" y2="' + (i % 3 ? 13 : 17) + '" transform="rotate(' + i * 30 + ' 50 50)"/>';
  var l = svgLayer('dm-clock', '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="f"/>' + ticks + '<line class="h" x1="50" y1="50" x2="50" y2="28"/><line class="m" x1="50" y1="50" x2="50" y2="16"/><circle cx="50" cy="50" r="3.5" class="c"/><text x="50" y="74" text-anchor="middle">2 AM</text></svg>');
  var s = l.firstChild; s.style.left = Math.min(innerWidth - 90, Math.max(90, p.x)) + 'px'; s.style.top = Math.min(innerHeight - 100, Math.max(100, p.y)) + 'px';
  anim(s, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .15 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 0 }], { duration: 2600, fill: 'both' });
  anim($('.m', s), [{ transform: 'rotate(0)' }, { transform: 'rotate(' + 360 * 6 + 'deg)' }], { duration: 1500, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
  anim($('.h', s), [{ transform: 'rotate(0)' }, { transform: 'rotate(' + (360 * .5 + 60) + 'deg)' }], { duration: 1500, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
  setTimeout(function () { chime(); var r = s.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 30, speed: 6, g: 0, life: 40, size: 14, size1: 2 }) }, 1500);
  kill(l, 2700);
};
/* d6 · the scales: a diamond outweighs a gold coin */
EF.d6 = function () {
  var l = svgLayer('dm-scale', '<svg viewBox="0 0 200 150"><path class="post" d="M100 30V128M70 132h60"/><g class="beam"><path d="M30 34h140" class="bar"/><path d="M30 34l-18 40h36zM170 34l-18 40h36z" class="str"/>' +
    '<path d="M10 74h40a20 9 0 0 1-40 0z" class="pan"/><path d="M150 74h40a20 9 0 0 1-40 0z" class="pan"/><circle cx="30" cy="66" r="8" class="coin"/><path d="M160 66l5-7h10l5 7-10 12z" class="gem"/></g><circle cx="100" cy="32" r="5" class="pin"/></svg>');
  var b = $('.beam', l); anim(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)', offset: .25 }, { transform: 'rotate(14deg)', offset: .6 }, { transform: 'rotate(11deg)' }], { duration: 1400, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
  anim(l.firstChild, [{ opacity: 0, transform: 'translate(-50%,-40%)' }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: .15 }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: .85 }, { opacity: 0, transform: 'translate(-50%,-50%)' }], { duration: 2600, fill: 'both' });
  setTimeout(function () { var r = $('.gem', l).getBoundingClientRect(); FX.prism(r.left + r.width / 2, r.top + r.height / 2, 24, 4) }, 900);
  kill(l, 2700);
};
/* d7 · string lights: a catenary of bulbs lights up one by one across the top */
EF.d7 = function () {
  var n = 13, W = innerWidth, bulbs = '', path = 'M0 20 Q' + W / 2 + ' 120 ' + W + ' 20';
  for (var i = 0; i < n; i++) { var t = (i + .5) / n, x = W * t, y = (1 - t) * (1 - t) * 20 + 2 * (1 - t) * t * 120 + t * t * 20; bulbs += '<circle cx="' + x.toFixed(1) + '" cy="' + (y + 8).toFixed(1) + '" r="6"/>' }
  var l = svgLayer('dm-lights', '<svg viewBox="0 0 ' + W + ' 160" preserveAspectRatio="none" style="height:160px"><path d="' + path + '"/>' + bulbs + '</svg>');
  $$('circle', l).forEach(function (c, i) {
    var cl = c; setTimeout(function () { cl.classList.add('lit'); var r = cl.getBoundingClientRect(); FX.add({ x: r.left + 6, y: r.top + 6, life: 90, img: FX.spr('glow', 'rgba(255,236,170,.9)'), s: 30, s1: 50, add: true, fin: .1, fout: .4 }) }, 120 + i * 110);
  });
  anim(l, [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 3200, fill: 'both' }); kill(l, 3200);
};
/* d8 · the stars come out: the top of the screen dusks over, stars twinkle, one shooting star */
EF.d8 = function () {
  var l = layer('dm-dusk'); anim(l, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 3200, fill: 'both' }); kill(l, 3200);
  for (var i = 0; i < 40; i++) FX.add({ delay: rnd(10, 90), x: rnd(0, innerWidth), y: rnd(10, innerHeight * .45), life: rnd(60, 110), img: FX.spr('spark'), s: rnd(5, 13), add: true, fin: .4, fout: .5, step: function (p) { p.a = .55 + .45 * Math.sin(p.t / 5) } });
  FX.add({ delay: 60, x: innerWidth * .15, y: innerHeight * .08, vx: 13, vy: 4.5, dr: 1, life: 55, img: FX.spr('streak'), s: 6, ar: 14, face: true, add: true, fin: .1 });
};
/* d9 · light spill: a warm-to-ice beam spills out of the window with dust motes */
EF.d9 = function (ctx) {
  var p = at(ctx), l = layer('dm-spill'); l.innerHTML = '<i style="left:' + p.x + 'px;top:' + p.y + 'px"></i>';
  anim(l.firstChild, [{ opacity: 0, transform: 'translateX(-50%) scaleY(.2)' }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)', offset: .3 }, { opacity: 1, offset: .75 }, { opacity: 0, transform: 'translateX(-50%) scaleY(1)' }], { duration: 2600, fill: 'both' });
  for (var i = 0; i < 40; i++) FX.add({ delay: rnd(0, 60), x: p.x + rnd(-40, 40), y: p.y + rnd(0, 220), vx: rnd(-.2, .2), vy: rnd(-.3, .1), life: rnd(60, 100), img: FX.spr('glow', 'rgba(255,240,200,.9)'), s: rnd(3, 7), add: true, fin: .3, step: function (q) { q.vx += Math.sin(q.t / 9) * .02 } });
  kill(l, 2600);
};
/* d10 · compass: a big compass rose spins and settles pointing at where the frog was */
EF.d10 = function (ctx) {
  var p = at(ctx), cx = innerWidth / 2, cy = innerHeight * .4, ang = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
  var l = svgLayer('dm-compass', '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" class="ring"/><g class="rose"><path d="M60 6L68 60 60 114 52 60z" class="ns"/><path d="M6 60L60 52 114 60 60 68z" class="ew"/><path d="M60 6L68 60H52z" class="n"/></g><circle cx="60" cy="60" r="5" class="c"/><text x="60" y="22" text-anchor="middle">N</text></svg>');
  var s = l.firstChild; s.style.left = cx + 'px'; s.style.top = cy + 'px';
  anim(s, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .15 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .85 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }], { duration: 2800, fill: 'both' });
  anim($('.rose', l), [{ transform: 'rotate(0)' }, { transform: 'rotate(' + (720 + ang + 20) + 'deg)', offset: .6 }, { transform: 'rotate(' + (720 + ang - 8) + 'deg)', offset: .8 }, { transform: 'rotate(' + (720 + ang) + 'deg)' }], { duration: 1900, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  kill(l, 2800);
};
/* d11 · freeze frame: white flash, then a polaroid of the frog drops in */
EF.d11 = function () {
  var f = layer('dm-flash'); anim(f, [{ opacity: .95 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }); kill(f, 520);
  var l = layer('dm-polaroid', '<div><span class="ph"><svg viewBox="0 0 32 32">' + D.frogBtn('x').querySelector('svg').innerHTML + '</svg></span><em>Caught mid-fact.</em></div>');
  anim(l.firstChild, [{ transform: 'translate(-50%,-160%) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(5deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) rotate(-3deg)', offset: .4 }, { transform: 'translate(-50%,-50%) rotate(-3deg)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,40%) rotate(-8deg)', opacity: 0 }], { duration: 2800, easing: 'cubic-bezier(.3,1.2,.5,1)', fill: 'both' });
  kill(l, 2800);
};
/* d12 · postmark: a diamond stamp slams down and the wavy cancel lines draw across it */
EF.d12 = function (ctx) {
  var p = at(ctx), l = svgLayer('dm-postmark', '<svg viewBox="0 0 220 120"><rect x="130" y="18" width="70" height="84" rx="3" class="st"/><path d="M147 52l9-12h18l9 12-18 30z" class="gm"/><circle cx="118" cy="60" r="38" class="pm"/><text x="118" y="56" text-anchor="middle">SAN JUAN</text><text x="118" y="70" text-anchor="middle">MAR 12 · 27</text>' +
    '<path class="wv" d="M8 40q15-8 30 0t30 0t30 0t30 0t30 0t30 0M8 60q15-8 30 0t30 0t30 0t30 0t30 0t30 0M8 80q15-8 30 0t30 0t30 0t30 0t30 0t30 0"/></svg>');
  var s = l.firstChild; s.style.left = Math.min(innerWidth - 120, Math.max(120, p.x)) + 'px'; s.style.top = Math.max(90, p.y) + 'px';
  anim(s, [{ transform: 'translate(-50%,-50%) scale(1.8) rotate(-10deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.95) rotate(-4deg)', opacity: 1, offset: .12 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', opacity: 1, offset: .85 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)' }], { duration: 2800, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' });
  anim($('.wv', l), [{ strokeDashoffset: 600 }, { strokeDashoffset: 0 }], { duration: 900, delay: 350, easing: 'ease-out', fill: 'both' });
  setTimeout(function () { SJ.buzz(40); var r = s.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 18, speed: 5, g: .1, life: 30, size: 6, img: FX.spr('dot', 'rgba(58,123,213,.8)'), add: false }) }, 300);
  kill(l, 2800);
};
/* d13 · suitcase burst: a case pops open and the packing list flies out */
EF.d13 = function () {
  var l = layer('dm-case', '<div class="case"><svg viewBox="0 0 80 64"><rect x="6" y="16" width="68" height="44" rx="7" class="b"/><path d="M28 16v-7h24v7" class="h"/><rect x="6" y="16" width="68" height="14" rx="7" class="lid"/><path d="M6 36h68" class="s"/></svg></div>');
  var c = $('.case', l); anim(c, [{ transform: 'translate(-50%,-50%) scale(.4)' }, { transform: 'translate(-50%,-50%) scale(1.1)', offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)', offset: .4 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-50%) scale(.8)', opacity: 0 }], { duration: 2600, fill: 'both' });
  anim($('.lid', l), [{ transform: 'rotate(0)' }, { transform: 'rotate(-38deg)' }], { duration: 300, delay: 450, fill: 'forwards' });
  ['🩴', '🕶️', '🧴', '👕', '🩳', '🔌', '🧢', '💊', '📱', '🪥'].forEach(function (e, i) {
    var s = document.createElement('span'); s.textContent = e; l.appendChild(s);
    var a = -Math.PI / 2 + (i - 4.5) * .28, d = rnd(150, 240);
    anim(s, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .1 },
      { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d).toFixed(0) + 'px),calc(-50% + ' + (Math.sin(a) * d).toFixed(0) + 'px)) rotate(' + rnd(-200, 200).toFixed(0) + 'deg)', opacity: 1, offset: .5 },
      { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d * 1.2).toFixed(0) + 'px),calc(-50% + ' + (Math.sin(a) * d + 380).toFixed(0) + 'px)) rotate(' + rnd(-300, 300).toFixed(0) + 'deg)', opacity: 0 }], { duration: 1900, delay: 480 + i * 30, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'both' });
  });
  kill(l, 2800);
};
/* d14 · ectoplasm: a ghost outline drifts up and dissolves into wisps */
EF.d14 = function (ctx) {
  var p = at(ctx), l = svgLayer('dm-ghost', '<svg viewBox="0 0 60 70"><path d="M8 66V30a22 22 0 0 1 44 0v36l-7-6-8 6-7-6-7 6-8-6z"/><circle cx="23" cy="30" r="3.5"/><circle cx="37" cy="30" r="3.5"/></svg>');
  var s = l.firstChild; s.style.left = p.x + 'px'; s.style.top = p.y + 'px';
  anim(s, [{ transform: 'translate(-50%,-50%) scale(.8)', opacity: .9 }, { transform: 'translate(-50%,-180%) scale(1.3) skewX(8deg)', opacity: .7, offset: .5 }, { transform: 'translate(-50%,-300%) scale(1.6) skewX(-8deg)', opacity: 0 }], { duration: 2200, easing: 'ease-out', fill: 'both' });
  for (var i = 0; i < 40; i++) FX.add({ delay: i * 1.2, x: p.x + rnd(-20, 20), y: p.y + rnd(-10, 20), vx: rnd(-.4, .4), vy: rnd(-2.4, -1), dr: .99, life: rnd(60, 100), img: FX.spr('glow', 'rgba(170,230,255,.85)'), s: rnd(8, 18), s1: 34, add: true, a: .7, step: function (q) { q.vx += Math.sin(q.t / 7 + q.x) * .06 } });
  kill(l, 2300);
};
/* d15 · contrail: a jet climbs across the screen leaving a sparkling trail */
EF.d15 = function (ctx) {
  var l = svgLayer('dm-jet', '<svg viewBox="0 0 120 40"><path d="M6 21c0-2.2 2-3.6 5-3.6h66l22-14h8l-12 14h14c5 0 9 1.6 9 3.6s-4 3.6-9 3.6H66l-14 11h-7l7-11H22l-6 6h-6l3-7.2C9 23.6 6 22.6 6 21z"/></svg>');
  var s = l.firstChild, x0 = -140, y0 = innerHeight * .78, x1 = innerWidth + 140, y1 = innerHeight * .12, dur = 2000, t0 = performance.now();
  anim(s, [{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(-18deg) scale(.7)' }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(-18deg) scale(1.2)' }], { duration: dur, easing: 'cubic-bezier(.4,.1,.6,.9)', fill: 'both' });
  var iv = setInterval(function () {
    var k = (performance.now() - t0) / dur; if (k > 1) { clearInterval(iv); return }
    var e = k * k * (3 - 2 * k), x = x0 + (x1 - x0) * e + 40, y = y0 + (y1 - y0) * e + 14;
    FX.add({ x: x, y: y, vx: rnd(-.3, .3), vy: rnd(.1, .4), life: 70, img: FX.spr('puff', 'rgba(230,245,255,.8)'), s: 10, s1: 40, a: .6, add: false });
    FX.add({ x: x, y: y, life: 30, img: FX.spr('spark'), s: 10, s1: 2, add: true });
  }, 40);
  kill(l, dur + 50);
};

/* s1 · Full 360: twelve cannon puffs ring the screen edge, staggered, with a boom each quarter */
EF.s1 = function () {
  var W = innerWidth, H = innerHeight, pts = [];
  for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2, x = W / 2 + Math.cos(a) * W * .55, y = H / 2 + Math.sin(a) * H * .55; pts.push([Math.max(10, Math.min(W - 10, x)), Math.max(10, Math.min(H - 10, y)), a]) }
  pts.forEach(function (p, i) {
    setTimeout(function () {
      FX.add({ x: p[0], y: p[1], life: 18, img: FX.spr('glow', 'rgba(255,200,120,.95)'), s: 30, s1: 90, add: true });
      FX.burst(p[0], p[1], { n: 9, ang: p[2] + Math.PI, spread: 1.4, speed: 3, g: -.02, dr: .96, life: 90, size: 40, size1: 110, img: FX.spr('puff'), add: false, a: .8, fout: .4 });
      if (i % 3 === 0) boom(); SJ.buzz(12);
    }, i * 120);
  });
  if (!reduce) { var m = $('#main'); if (m) anim(m, [{ transform: 'none' }, { transform: 'translate(-4px,2px)' }, { transform: 'translate(3px,-3px)' }, { transform: 'none' }], { duration: 300, delay: 200, iterations: 3 }) }
};
/* s2 · the walk: a dotted route draws itself house → airport while a stopwatch spins to the time */
EF.s2 = function (ctx) {
  var min = ctx.min || 86;
  var l = svgLayer('dm-walk', '<svg viewBox="0 0 300 180"><path class="rt" d="M30 140 C80 60 120 150 170 90 S250 40 270 40"/><text x="30" y="166" text-anchor="middle" class="ic">🏠</text><text x="270" y="30" text-anchor="middle" class="ic">✈️</text>' +
    '<g transform="translate(150 120)"><circle r="26" class="sw"/><line y2="-20" class="hand"/><rect x="-4" y="-34" width="8" height="6" rx="2" class="sw2"/><text y="44" text-anchor="middle" class="tm">0:00</text></g></svg>');
  anim($('.rt', l), [{ strokeDashoffset: 420 }, { strokeDashoffset: 0 }], { duration: 1800, easing: 'ease-in-out', fill: 'both' });
  anim($('.hand', l), [{ transform: 'rotate(0)' }, { transform: 'rotate(' + (min / 60 * 360 * 3) + 'deg)' }], { duration: 1800, easing: 'ease-in-out', fill: 'both' });
  var tm = $('.tm', l), t0 = performance.now(), iv = setInterval(function () { var k = Math.min(1, (performance.now() - t0) / 1800), m = Math.round(min * k); tm.textContent = Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); if (k >= 1) clearInterval(iv) }, 60);
  anim(l.firstChild, [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 3200, fill: 'both' });
  kill(l, 3200);
};
/* s3 · 4 AM: the card rings like a phone, the screen dims to pre-dawn */
EF.s3 = function (ctx) {
  var el = ctx.el || $('#nextUp'), l = layer('dm-predawn'); anim(l, [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 3400, fill: 'both' }); kill(l, 3400);
  if (el) {
    anim(el, [{ transform: 'rotate(0)' }, { transform: 'rotate(-1.6deg) translateX(-3px)' }, { transform: 'rotate(1.6deg) translateX(3px)' }, { transform: 'rotate(0)' }], { duration: 120, iterations: 10 });
    var c = center(el), rl = layer('dm-ringing', '<b></b><b></b><b></b>'); rl.style.setProperty('--x', c.x + 'px'); rl.style.setProperty('--y', (c.r.top + 20) + 'px');
    $$('b', rl).forEach(function (b, i) { anim(b, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }], { duration: 700, delay: i * 230, iterations: 2 }) });
    kill(rl, 2200);
  }
  SJ.buzz([200, 100, 200, 100, 200]);
};
EF.s3.still = function () { var l = layer('dm-predawn'); l.style.opacity = 1; kill(l, 1800) };
/* s4 · sunset: the tile turns into the sky, the sun sinks under its bottom edge */
function sunsetTile(t, still) {
  var s = document.createElement('span'); s.className = 'dm-sky' + (still ? ' still' : ''); s.innerHTML = '<i class="sun"></i><i class="sea"></i>'; t.appendChild(s);
  if (!still) {
    anim(s, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 4200, fill: 'both' });
    anim(s, [{ backgroundPosition: '0% 0%' }, { backgroundPosition: '0% 100%' }], { duration: 3600, fill: 'both' });
    anim($('.sun', s), [{ transform: 'translate(-50%,0)' }, { transform: 'translate(-50%,90px)' }], { duration: 3000, delay: 300, easing: 'ease-in', fill: 'both' });
    var r = t.getBoundingClientRect(); setTimeout(function () { for (var i = 0; i < 12; i++) FX.add({ delay: i * 4, x: rnd(r.left + 6, r.right - 6), y: rnd(r.top + 6, r.top + r.height * .5), life: 60, img: FX.spr('spark'), s: rnd(4, 9), add: true, fin: .5 }) }, 2200);
  }
  kill(s, still ? 1800 : 4200);
}
EF.s4 = function (ctx) { if (ctx.el) sunsetTile(ctx.el) };
EF.s4.still = function (ctx) { if (ctx.el) sunsetTile(ctx.el, true) };
/* s5 · party of six (fired on boat.html; this is the replay): the screen lists 3° and bobs */
EF.s5 = function () { var m = $('#main'); if (m) anim(m, [{ transform: 'rotate(0)' }, { transform: 'rotate(3deg) translateY(4px)' }, { transform: 'rotate(1.5deg) translateY(-3px)' }, { transform: 'rotate(3deg) translateY(4px)' }, { transform: 'rotate(0)' }], { duration: 2400, easing: 'ease-in-out' }) };
/* s6 · receipts flutter down */
EF.s6 = function () {
  var l = layer('dm-receipts');
  for (var i = 0; i < 16; i++) {
    var r = document.createElement('i'); r.style.left = rnd(0, 92) + '%'; r.innerHTML = '<svg viewBox="0 0 30 44"><path d="M2 2h26v36l-3.25 4-3.25-4-3.25 4-3.25-4-3.25 4-3.25-4-3.25 4L2 38z"/><path class="ln" d="M7 10h16M7 15h12M7 20h16M7 25h9M18 31h5"/></svg>'; l.appendChild(r);
    var sw = rnd(30, 80) * (i % 2 ? 1 : -1);
    anim(r, [{ transform: 'translate(0,-60px) rotate(0)' }, { transform: 'translate(' + sw + 'px,' + (innerHeight * .35) + 'px) rotate(' + rnd(-60, 60) + 'deg)', offset: .33 }, { transform: 'translate(' + (-sw) + 'px,' + (innerHeight * .7) + 'px) rotate(' + rnd(-90, 90) + 'deg)', offset: .66 }, { transform: 'translate(' + sw / 2 + 'px,' + (innerHeight + 60) + 'px) rotate(' + rnd(-120, 120) + 'deg)' }], { duration: rnd(2200, 3200), delay: i * 70, easing: 'ease-in-out', fill: 'both' });
  }
  kill(l, 4400);
};
/* s7 · CONSIDERED: a rubber stamp thunks onto the skip card */
EF.s7 = function (ctx) {
  var card = ctx.el; if (!card) return;
  var st = document.createElement('span'); st.className = 'dm-stamp'; st.textContent = 'CONSIDERED'; card.appendChild(st);
  anim(st, [{ transform: 'translate(-50%,-50%) rotate(-14deg) scale(2.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(-14deg) scale(.92)', opacity: 1, offset: .55 }, { transform: 'translate(-50%,-50%) rotate(-14deg) scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
  setTimeout(function () { SJ.buzz(60); anim(card, [{ transform: 'translateY(0)' }, { transform: 'translateY(3px)' }, { transform: 'translateY(0)' }], { duration: 160 }); var c = center(st); FX.burst(c.x, c.y, { n: 20, speed: 4, g: .15, life: 30, size: 5, img: FX.spr('dot', 'rgba(58,123,213,.7)'), add: false }) }, 220);
};
EF.s7.still = function (ctx) { if (!ctx.el) return; var st = document.createElement('span'); st.className = 'dm-stamp'; st.textContent = 'CONSIDERED'; st.style.transform = 'translate(-50%,-50%) rotate(-14deg)'; ctx.el.appendChild(st) };
/* s8 · rewind: VHS scanlines + "◀◀", the banner drains to grey and frost creeps in from the corners */
EF.s8 = function () {
  var l = layer('dm-vhs', '<b>◀◀ REWIND</b><span class="scan"></span><span class="frost"></span>');
  anim($('.scan', l), [{ backgroundPosition: '0 0' }, { backgroundPosition: '0 -400px' }], { duration: 600, iterations: 4 });
  anim($('.frost', l), [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'scale(1)', offset: .6 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 3600, fill: 'both' });
  anim(l, [{ opacity: 1 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 3600, fill: 'both' });
  var b = $('#day0 .daybanner img'); if (b) anim(b, [{ filter: 'none' }, { filter: 'grayscale(1) brightness(.8) contrast(.9)', offset: .3 }, { filter: 'grayscale(1) brightness(.8) contrast(.9)', offset: .8 }, { filter: 'none' }], { duration: 3600 });
  for (var i = 0; i < 50; i++) FX.add({ delay: i * 1.5, x: rnd(0, innerWidth), y: -10, vx: rnd(-.5, .5), vy: rnd(1, 2.5), dr: 1, life: 160, img: FX.spr('flake'), s: rnd(8, 16), vr: rnd(-.05, .05), add: false, a: .85, step: function (q) { q.vx = Math.sin(q.t / 20 + q.s) * .8 } });
  kill(l, 3600);
};
/* s9 · new moon: the banner goes black, glowing tendrils trace out from your finger */
EF.s9 = function (ctx) {
  var el = ctx.el; if (!el) return;
  var blk = document.createElement('span'); blk.className = 'dm-moonblk'; el.appendChild(blk);
  anim(blk, [{ opacity: 0 }, { opacity: .96, offset: .15 }, { opacity: .96, offset: .8 }, { opacity: 0 }], { duration: 4200, fill: 'both' }); kill(blk, 4200);
  var p = at(ctx);
  for (var k = 0; k < 9; k++) {
    var a = k / 9 * Math.PI * 2 + rnd(-.2, .2);
    FX.add({ delay: 10, x: p.x, y: p.y, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.2, dr: .995, life: 120, img: FX.spr('glow', 'rgba(62,230,207,.95)'), s: 12, s1: 4, add: true, cv: rnd(-.06, .06),
      step: function (q, dt) { var an = Math.atan2(q.vy, q.vx) + q.cv * dt + Math.sin(q.t / 8) * .03, sp = Math.hypot(q.vx, q.vy); q.vx = Math.cos(an) * sp; q.vy = Math.sin(an) * sp; if ((q.t | 0) % 2 === 0) FX.add({ x: q.x, y: q.y, life: 70, img: FX.spr('glow', 'rgba(62,230,207,.8)'), s: 9, s1: 3, add: true, a: .8 }) } });
  }
};
/* s10 · conga: the twelve dots leave the dial and conga across the card in everyone's colors */
EF.s10 = function (ctx) {
  var dots = ctx.dots || $$('.hm-voters i'); if (!dots.length) return;
  var card = dots[0].closest('.hm-hype') || dots[0].parentNode, cr = card.getBoundingClientRect(), w = cr.width - 40;
  dots.forEach(function (d, i) {
    var r = d.getBoundingClientRect(), c = document.createElement('i'); c.className = 'dm-conga';
    c.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;background:' + getComputedStyle(d).borderTopColor;
    document.body.appendChild(c);
    var kf = [], N = 14; for (var k = 0; k <= N; k++) { var t = k / N, x = cr.left + 20 + w * t - r.left, y = cr.top + cr.height * .55 + Math.sin(t * Math.PI * 4 + i * .5) * 22 - r.top; kf.push({ transform: 'translate(' + (k === 0 ? 0 : x).toFixed(0) + 'px,' + (k === 0 ? 0 : y).toFixed(0) + 'px) scale(' + (k % 2 ? 1.25 : .9) + ')' }) }
    kf.push({ transform: 'translate(0,0) scale(1)' });
    anim(c, kf, { duration: 3000, delay: i * 90, easing: 'ease-in-out', fill: 'both' });
    d.style.visibility = 'hidden'; setTimeout(function () { d.style.visibility = ''; d.classList.remove('dm-tapped') }, 3000 + i * 90);
    kill(c, 3000 + i * 90);
  });
};
EF.s10.still = function () { $$('.hm-voters i.dm-tapped').forEach(function (d) { d.classList.remove('dm-tapped') }) };
/* s11 · Boston: the tile splits, San Juan warm on the left, Boston snowing on the right */
function split(t, here, bos, still) {
  var s = document.createElement('span'); s.className = 'dm-split';
  s.innerHTML = '<span class="sj"><small>San Juan</small><b>' + here + '°</b></span><span class="bos"><small>Boston</small><b>' + (bos == null ? '?' : bos + '°') + '</b></span>'; t.appendChild(s);
  if (!still) {
    anim($('.sj', s), [{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'both' });
    anim($('.bos', s), [{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'both' });
    var r = t.getBoundingClientRect();
    for (var i = 0; i < 26; i++) FX.add({ delay: 20 + i * 5, x: rnd(r.left + r.width / 2 + 6, r.right - 6), y: r.top - 6, vx: rnd(-.3, .3), vy: rnd(.6, 1.2), dr: 1, life: (r.height + 10) / 1, img: FX.spr('flake', '#EAF6FF'), s: rnd(6, 11), vr: rnd(-.05, .05), add: false, step: function (q) { q.vx = Math.sin(q.t / 12 + q.s) * .5 } });
  }
  setTimeout(function () { if (!still) anim(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); kill(s, 420) }, 5200);
}
EF.s11 = function (ctx) { if (ctx.el) split(ctx.el, ctx.here, ctx.bos) };
EF.s11.still = function (ctx) { if (ctx.el) split(ctx.el, ctx.here, ctx.bos, true) };
/* s12 · free time: the Free column fills like a progress bar, then the week's total floats up */
EF.s12 = function (ctx) {
  var cells = $$('#weekGrid .wg-row .wg-free');
  cells.forEach(function (c, i) { setTimeout(function () { c.classList.add('dm-fill'); SJ.buzz(4) }, i * 130) });
  setTimeout(function () {
    var last = cells[cells.length - 1] || $('#weekGrid'); if (!last) return; var r = last.getBoundingClientRect();
    var p = layer('dm-total', '<b>' + (ctx.total || 0) + ' h</b><span>free</span>'); p.style.cssText = 'left:' + Math.min(innerWidth - 80, r.left + r.width / 2) + 'px;top:' + r.top + 'px';
    anim(p, [{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-60px) scale(1.1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-70px) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-90px)', opacity: 0 }], { duration: 2600, fill: 'both' });
    FX.prism(Math.min(innerWidth - 80, r.left + r.width / 2), r.top - 40, 20, 3); kill(p, 2600);
  }, cells.length * 130 + 100);
  setTimeout(function () { cells.forEach(function (c) { c.classList.remove('dm-fill', 'dm-lit') }) }, cells.length * 130 + 3200);
};
EF.s12.still = function () { $$('#weekGrid .wg-free').forEach(function (c) { c.classList.remove('dm-lit') }) };
/* s13 · wheels up: the countdown spins down to zero and a plane takes off from the pill */
EF.s13 = function (ctx) {
  var el = ctx.el; if (!el) return; el.classList.remove('dm-holding');
  var b = el.id === 'navCount' ? el.querySelector('b') : null, orig = b ? b.textContent : '', t0 = performance.now();
  var m = /(\d+)d/.exec(orig), d0 = m ? +m[1] : 95;
  if (b) { var iv = setInterval(function () { var k = Math.min(1, (performance.now() - t0) / 1100), d = Math.round(d0 * (1 - k * k)), h = Math.round(23 * (1 - k)); b.textContent = d + 'd ' + h + 'h'; if (k >= 1) { clearInterval(iv); b.textContent = '0d 0h'; setTimeout(function () { b.textContent = orig }, 1800) } }, 40) }
  else if (el.id === 'gateCount' && window.SJBoard) SJBoard.wheelsUp(); /* 41-board: the split-flap rolls to zero */
  else anim(el, [{ filter: 'none' }, { filter: 'blur(2px)', offset: .5 }, { filter: 'none' }], { duration: 1100 });
  var c = center(el);
  setTimeout(function () {
    var l = svgLayer('dm-takeoff', '<svg viewBox="0 0 120 40"><path d="M6 21c0-2.2 2-3.6 5-3.6h66l22-14h8l-12 14h14c5 0 9 1.6 9 3.6s-4 3.6-9 3.6H66l-14 11h-7l7-11H22l-6 6h-6l3-7.2C9 23.6 6 22.6 6 21z"/></svg>');
    var s = l.firstChild, x1 = innerWidth + 60, y1 = -60;
    anim(s, [{ transform: 'translate(' + (c.x - 30) + 'px,' + (c.y - 10) + 'px) rotate(0) scale(.4)' }, { transform: 'translate(' + (c.x + 40) + 'px,' + (c.y - 14) + 'px) rotate(-8deg) scale(.6)', offset: .3 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(-28deg) scale(1.3)' }], { duration: 1500, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' });
    for (var i = 0; i < 20; i++) FX.add({ delay: 8 + i * 3, x: c.x + i * ((x1 - c.x) / 20) * .5, y: c.y - i * ((c.y - y1) / 20) * .45, life: 60, img: FX.spr('puff', 'rgba(255,255,255,.75)'), s: 8, s1: 30, a: .55, add: false });
    kill(l, 1550);
  }, 1100);
};
/* s14 · coquí duet: sound rings pulse out of the button, frogs glow everywhere in unison: co … QUÍ */
EF.s14 = function (ctx) {
  chorus();
  var el = ctx.el, c = el ? center(el) : { x: innerWidth / 2, y: innerHeight / 2 };
  var l = layer('dm-duet', '<b></b><b></b><b></b><b></b>'); l.style.setProperty('--x', c.x + 'px'); l.style.setProperty('--y', c.y + 'px');
  $$('b', l).forEach(function (b, i) { anim(b, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 1100, delay: (i % 2) * 160 + (i > 1 ? 700 : 0), easing: 'ease-out', fill: 'both' }) });
  kill(l, 2200);
  var fr = el && el.querySelector('.cq-frog'); if (fr) anim(fr, [{ transform: 'scale(1)' }, { transform: 'scale(1.8)', offset: .12 }, { transform: 'scale(1)', offset: .3 }, { transform: 'scale(2.2)', offset: .45 }, { transform: 'scale(1)' }], { duration: 1400 });
  var spots = []; for (var i = 0; i < 16; i++) spots.push([rnd(20, innerWidth - 20), rnd(60, innerHeight - 60)]);
  [0, 22, 60, 82].forEach(function (dl, j) { spots.forEach(function (s) { FX.add({ delay: dl, x: s[0], y: s[1], life: j % 2 ? 30 : 18, img: FX.spr('glow', 'rgba(62,230,207,.95)'), s: j % 2 ? 46 : 26, s1: j % 2 ? 60 : 30, add: true, fin: .15 }) }) });
};
/* s15 · last one out: every room goes dark; one bathroom light stays on, flickering */
EF.s15 = function () {
  var fp = $('#sjFloorplan'); if (!fp) return;
  fp.classList.add('dm-lightsout');
  var panel = $('.fp-panel.on', fp), bath = panel && (panel.querySelector('.k-bath') || panel.querySelector('.k-pool'));
  if (bath) bath.classList.add('dm-lit');
  setTimeout(function () { fp.classList.remove('dm-lightsout'); if (bath) bath.classList.remove('dm-lit') }, 5200);
};
EF.s15.still = EF.s15;

/* ---------- boat.html finds merged later still get a replay if forced ---------- */
window.SJDiamondHunt = { place: placeAll, ring15: RING15, garita: GARITA, sunTimes: sunTimes, inSunset: inSunset, afterDark: afterDark };
