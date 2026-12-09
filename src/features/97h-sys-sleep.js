/* 97h-sys-sleep: lie down in any bed in the house walk → fade out, time skips, the sun moves, the meter resets.
   - The house clock is a trip day + an hour (per person, localStorage sjH3Time: { d: 0..6 (Sat Mar 6 … Fri Mar 12), h }).
     Starts Sat Mar 6, at whatever the 71h sun buttons say. The clock chip in the HUD shows "Sat Mar 6 · 4:00 PM".
   - Sleep after 8 PM (or before 5 AM) = the night: wake the next trip day at the real first plan's time ("Sun Mar 7 · 7:15
     AM. Kasalta at 7:45."), meter → 0. Any other time = a 2 h nap, meter −3. Fri morning is the end: "Alarm. Lock up."
   - Your own bed (house.json's room for you) counts for the nap quest; someone else's works too (no quest)
     The bunk room: any bunk counts if it's your room.
   - Light mode: SJHouse3D.sun(hour) moves the real sun. Dark mode stays night (it's the site's theme), the clock still moves.
   Reduced motion: no glide, just the fade. Fires document 'sj:sleep' { own, nap, day, hour }. API window.SJSleep. */
var SJ = window.SJ, I = window.SJInv; if (!SJ || !I || !window.SJBed) return;
var LS = SJ.LS, REDUCE = !!SJ.reduce, DEG = Math.PI / 180;
var DAYS = (SJ.T.days || []).map(function (d) { return d.date_short });
var WAKE = [null, [7.25, 'Kasalta at 7:45.'], [7, 'The tour van is here at 7:30.'], [7.25, 'Van to the marina at 7:45.'], [8.5, 'Coffee, then jet skis at 10.'], [9, 'Last beach morning. Checkout chores at 3.'], [3.75, 'Alarm. Lock up. Ubers at 4:30.']];
var TT = LS.get('sjH3Time', {}) || {};
function me() { return I.me() }
function now() { var t = TT[me()]; if (!t) { t = TT[me()] = { d: 0, h: (SJHouse3D._S && SJHouse3D._S.sun) || 16 } } return t }
function saveT() { LS.set('sjH3Time', TT) }
function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' }
function fmt(h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { hh++; mm = 0 } hh = ((hh % 24) + 24) % 24; return (((hh + 11) % 12) + 1) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (hh >= 12 ? 'PM' : 'AM') }
function label() {
  /* out on the Island: the day that place is on the plan, not the house's clock */
  try { var A = window.SJArea, id = A && A.here(), pl = id && A.places.filter(function (p) { return p.k === id })[0]; if (pl && pl.day && DAYS.indexOf(pl.day) >= 0) return pl.day } catch (e) { }
  var t = now(); return (DAYS[t.d] || 'Sat Mar 6') + ' · ' + fmt(t.h) }
function applySun() { var t = now(); SJHouse3D.sun(t.h < 5 ? t.h + 24 : t.h) }   /* after sunset the sun sits below the horizon (dim); dark mode stays the site's night */   /* the sun table only knows the day; night stays dusk-lit */

/* the HUD clock chip shows the trip day + time (overrides the core's sun-hour readout) */
function paintClock() { var el = document.querySelector('#sjHouse3d .hx-clock'); if (el) { var l = label(); if (el.textContent !== l) el.textContent = l } }
setInterval(function () { var r = I.rec(); if (r && I.inWalk(r)) paintClock() }, 260);
/* the 71h sun buttons move the house clock too (same day) */
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.h3-sb'); if (!b) return; var t = now(); t.h = +b.dataset.h3s; saveT(); paintClock() });

/* ---------- beds ---------- */
function beds() {
  var A = SJBed.anchors(), R = SJBed.rooms(), out = [], mine = myRoom();
  A.forEach(function (a) {
    var who = SJBed.names ? SJBed.names(R[a.id].r) : [];
    a.beds.forEach(function (b) {
      var w = b.w || 1, d = b.d || 2;
      out.push({ room: a.id, lvl: a.f, u: b.u, v: b.v, w: b.t === 'bunk' ? 1 : w, d: b.t === 'bunk' ? 2 : d, bunk: b.t === 'bunk', who: who, own: a.id === mine, y: (a.f === 'f2' ? 3.125 : 0.175) + (b.t === 'bunk' ? 0.42 : 0.55) });
    });
  });
  return out;
}
function myRoom() { var n = ((SJ.PBY || {})[me()] || {}).name; if (!n) return null; n = n.toLowerCase(); var R = SJBed.rooms(); for (var id in R) if ((SJBed.names(R[id].r) || []).some(function (x) { return x.toLowerCase() === n })) return id; return null }
function nearBed(W) {
  var best = null, bd = 9;
  beds().forEach(function (b) {
    if (b.lvl !== W.lvl) return;
    var du = Math.max(0, Math.abs(W.u - b.u) - b.w / 2), dv = Math.max(0, Math.abs(W.v - b.v) - b.d / 2), d = Math.hypot(du, dv);
    if (d < (b.bunk ? 1.9 : 1.0) && d < bd && (d < 0.2 || SJHouse3D.facing(W, b.u, b.v) < (b.bunk ? 40 : 60))) { best = b; bd = d }
  });
  return best;
}
/* crosshair mode: the centre dot has to be on the thing (within rad of u,v in house coords) */
function dotOn(r, ctx, u, v, rad) {
  if (!ctx || !ctx.aim) return true; var h = ctx.hit(); if (!h || h.distance > 3) return false;
  var p = r.root.worldToLocal(h.point.clone()); return Math.hypot(p.x - u, -p.z - v) < rad;
}
SJHouse3D.act(function (r, W, ctx) {
  if (W.seat || busy) return null; var b = nearBed(W); if (!b) return null;
  if (!dotOn(r, ctx, b.u, b.v, Math.max(b.w, b.d) / 2 + 0.25)) return null;
  var night = isNight(), who = b.who.filter(function (n) { return n.toLowerCase() !== (((SJ.PBY || {})[me()] || {}).name || '').toLowerCase() });
  var lab = (b.own ? (night ? 'Go to sleep' : 'Take a nap') : (night ? 'Sleep here' : 'Nap here')) + (b.own ? '' : who.length ? ' (' + who[0] + '\'s)' : '');
  return { id: 'sleep', label: lab, d: 0.9, run: function () { sleep(b) } };
});
/* showers: either bathroom. Fade, 15 minutes pass, a notch off the meter. */
var SHOWERS = [{ u: -3.7, v: 3.5, lvl: 'f1' }, { u: -1.225, v: -1.1, lvl: 'f2' }];
SJHouse3D.act(function (r, W, ctx) {
  if (W.seat || busy) return null;
  for (var i = 0; i < SHOWERS.length; i++) { var s = SHOWERS[i]; if (s.lvl !== W.lvl) continue; var d = Math.hypot(W.u - s.u, W.v - s.v); if (d < 1.4 && (d < 0.5 || SJHouse3D.facing(W, s.u, s.v) < 55) && dotOn(r, ctx, s.u, s.v, 0.6)) return { id: 'shower', label: 'Take a shower', d: d + 0.2, run: shower } }
  return null;
});
var SHL = ['Two bathrooms. Twelve people. Go now.', 'Hot water lasted.', 'Somebody used your towel.', 'Clean.'], shN = 0;
function shower() {
  if (busy) return; busy = true; var F = fadeEl(); F.querySelector('span').textContent = 'Shower.'; F.classList.add('on');
  setTimeout(function () {
    var t = now(); t.h = Math.min(t.h + 0.25, 23.9); saveT(); applySun(); paintClock();
    if (window.SJDrunk) SJDrunk.sober(1.5, 'shower');
    setTimeout(function () { F.classList.remove('on'); busy = false; if (window.SJIn) SJIn.say(SHL[(shN++) % SHL.length], 2600); try { document.dispatchEvent(new CustomEvent('sj:shower')) } catch (e) { } }, REDUCE ? 150 : 600);
  }, REDUCE ? 300 : 1000);
}
/* "Last one up": after midnight, lock the front gate and plug your phone in before the full night's sleep counts */
var LU = LS.get('sjH3LastUp', {}) || {};
function lu() { var t = now(), k = me() + ':' + t.d; return LU[k] = LU[k] || {} }
function late() { var h = now().h; return h < 5 || h >= 23.5 }
var GATE = { u: -4.8, v: -7.4 };
SJHouse3D.act(function (r, W) {
  if (!late() || lu().gate || W.lvl !== 'f1') return null; var d = Math.hypot(W.u - GATE.u, W.v - GATE.v); if (d > 1.8) return null;
  return { id: 'gate', label: 'Lock the front gate', d: d, run: function () { lu().gate = 1; LS.set('sjH3LastUp', LU); if (window.SJQuest) SJQuest.done('lu_gate'); if (window.SJIn) { SJIn.say('Locked. The other gate too.', 2000); SJIn.snd('click') } } };
});
function plugged() { return !!lu().phone }
SJHouse3D.act(function (r, W) {
  if (!late() || plugged() || !I.count('charger')) return null; var b = nearBed(W); if (!b || !b.own) return null;
  return { id: 'plug', label: 'Plug in your phone', d: 0.5, run: function () { lu().phone = 1; LS.set('sjH3LastUp', LU); if (window.SJQuest) SJQuest.done('lu_phone'); if (window.SJIn) SJIn.say('Charging. 9%.', 1800) } };
});
if (window.SJQuest) {
  SJQuest.define('lu_gate', { t: 'Lock the front gate', first: true, hint: 'It\'s late. The gate by the street, downstairs.', when: function () { return late() && !lu().gate } });
  SJQuest.define('lu_phone', { t: 'Plug in your phone', first: true, hint: 'Charger is behind the downstairs couch. Then your bed.', when: function () { return late() && !lu().phone } });
}
function isNight() { var h = now().h; return h >= 20 || h < 5 }

/* ---------- the sleep itself ---------- */
var busy = false, fade = null;
function fadeEl() { var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) return null; if (!fade || !st.contains(fade)) { fade = document.createElement('div'); fade.className = 'hx-fade'; fade.innerHTML = '<span></span>'; st.appendChild(fade) } return fade }
function sleep(b) {
  var r = I.rec(), W = r && r.walk; if (!W || busy) return; busy = true;
  var t = now(), night = isNight(), last = night && t.d >= 6, bedH = t.h, lu0 = Object.assign({}, lu()), wasLate = late();
  var before = window.SJDrunk ? SJDrunk.get() : 0, u0 = W.u, v0 = W.v, lvl0 = W.lvl;   /* where you stood: always walkable, so you wake there */
  /* lie down: glide to the bed's side, eye low, looking up */
  var su = b.u + (b.w > b.d ? 0 : (W.u > b.u ? 1 : -1) * (b.w / 2 + 0.35)), sv = b.v + (b.w > b.d ? (W.v > b.v ? 1 : -1) * (b.d / 2 + 0.35) : 0);
  if (Math.abs(su - b.u) < 0.01 && Math.abs(sv - b.v) < 0.01) su = b.u + 0.8;
  var yaw = Math.atan2(b.u - su, b.v - sv) / DEG;
  if (window.SJIn && SJIn.look && !REDUCE) SJIn.look(r, { tu: b.u, tv: b.v, ty: b.y + 1.4, su: su, sv: sv, drop: -25 });
  var F = fadeEl(), sp = F.querySelector('span'); sp.textContent = night ? (last ? '' : 'Out.') : 'Twenty minutes. Maybe two hours.';
  setTimeout(function () { F.classList.add('on') }, REDUCE ? 0 : 320);
  setTimeout(function () {
    var line, own = b.own;
    if (last) { line = 'Fri Mar 12. 4:00 AM. Alarm. Lock up. That\'s the trip.'; t.h = 4 }
    else if (night) { t.d = Math.min(6, t.d + (t.h >= 20 ? 1 : 0)); var wk = WAKE[t.d] || [8, '']; t.h = wk[0]; line = 'Slept ' + (Math.round((wk[0] + 24 - bedH) % 24) || 8) + ' h. ' + DAYS[t.d] + ', ' + fmt(t.h) + '. ' + wk[1] }
    else { t.h = Math.min(t.h + 2, 19.5); line = 'Napped 2 h. ' + fmt(t.h) + '.' }
    saveT(); applySun(); paintClock();
    var lockedUp = !wasLate || (lu0.gate && lu0.phone);
    if (window.SJDrunk) { if (night && lockedUp) SJDrunk.set(0, 'sleep'); else if (night) SJDrunk.set(before / 2, 'sleep'); else SJDrunk.sober(3, 'nap') }
    if (night && wasLate) line += lockedUp ? ' Locked up. Phone charged. Good.' : (!lu0.gate ? ' Gate was open all night.' : ' Phone died at 3.') + ' Slept badly.';
    if (night && before >= 6) line += ' Rough morning.';
    /* wake: standing at the bedside, looking at the room */
    /* back on your feet exactly where you stood before lying down (a computed bedside can be a wall or the next bunk),
       turned away from the bed, eyes level */
    if (window.SJIn && SJIn.lookCancel) SJIn.lookCancel();   /* a lie-down glide still running on a slow frame would drag you back onto the bed */
    W.glide = null; W.air = false; W.vy = 0;
    W.lvl = lvl0; W.u = u0; W.v = v0; W.yaw = Math.atan2(u0 - b.u, v0 - b.v) / DEG; W.pitch = 0; W.target = null;
    SJHouse3D.req();
    setTimeout(function () {
      F.classList.remove('on'); busy = false;
      if (window.SJIn) SJIn.say(line, 4200);
      try { document.dispatchEvent(new CustomEvent('sj:sleep', { detail: { own: own, nap: !night, day: t.d, hour: t.h } })) } catch (e) { }
    }, REDUCE ? 200 : 900);
  }, REDUCE ? 500 : 1500);
}
/* the clock runs while you're in the walk: 1 house hour per 10 real minutes (the sun follows, once a minute) */
setInterval(function () { var r = I.rec(); if (!r || !I.inWalk(r) || document.hidden || busy) return; var t = now(); t.h += 0.1; if (t.h >= 24) { t.h -= 24; t.d = Math.min(6, t.d + 1) } saveT(); applySun(); paintClock() }, 60000);

window.SJSleep = { label: label, now: function () { return Object.assign({}, now()) }, set: function (d, h) { var t = now(); if (d != null) t.d = d; if (h != null) t.h = h; saveT(); applySun(); paintClock() }, advance: function (hrs) { var t = now(); t.h += hrs; while (t.h >= 24) { t.h -= 24; t.d = Math.min(6, t.d + 1) } saveT(); applySun(); paintClock() }, beds: beds };
/* SJClock (core) now means the house clock: set(hour) keeps the trip day */
window.SJClock = { get: function () { return now().h }, set: function (h) { window.SJSleep.set(null, ((h % 24) + 24) % 24) }, day: function () { return now().d }, label: label };
