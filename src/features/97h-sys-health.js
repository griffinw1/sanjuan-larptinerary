/* 97h-sys-health: a health bar under the drunk meter, and blacking out.
   - Health 0–100, per person in localStorage sjH3Health { person: { h, bo (blackouts), fail (quest), t } }.
   - Drains: falls (peak→landing height, read every frame from the walker / the parkour integrator; > 1.3 m hurts, the
     rooftops' street fall is a flat hit), staying 8+ on the meter for 2+ minutes, sun on the beach sand 9 AM–5:30 PM
     without sunscreen in the last 90 min (sjH3Wear.spf, set by the sunscreen item), and now and then walking into
     furniture while 7+ (rare, 40 s cooldown).
   - Restores: food (burger, hot dog, piragua, chips, coffee, Advil via SJInv 'use'), water (any SJDrunk.sober with
     why 'water': bottles, the wash cup, La Placita, bar sips of water), a shower, a nap (+25), a night's sleep (full).
   - Blackout: the meter at 10 (SJDrunk.level() ≥ 1) or health 0. The view tunnels to black (~1.5 s, a muffled thud if
     Night sounds are on; reduced motion = a plain fade), 2–4 house hours pass (SJSleep.advance), you wake on the couch /
     bathroom floor / a pool lounger / your own bed, the meter drops to a third, health comes back to 45+, one dry line,
     and sometimes an item is gone or something odd is in your bag. Waits out games and the parkour run's teleport.
   - Quest 'noblackout': "Don't black out before the beach day" (Wed = trip day 4), progress = days survived; a blackout
     before then fails it (hidden from the tracker, toast once).
   No core edits: it wraps SJDrunk.sober at runtime and reparents the meter into a .hh-pair with the health row.
   API window.SJHealth { get, set(h), hurt(n, why), heal(n, why), blackout(cause), state() }. Event 'sj:health'. */
var SJ = window.SJ, I = window.SJInv, D = window.SJDrunk, Q = window.SJQuest; if (!SJ || !I || !D || !window.SJHouse3D) return;
var LS = SJ.LS, REDUCE = !!SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var HS = LS.get('sjH3Health', {}) || {};
function me() { return I.me() }
function hr(s) { s = s || me(); var x = HS[s]; if (!x || typeof x.h !== 'number') x = HS[s] = { h: 100, bo: 0, fail: 0, t: Date.now() }; return x }
var svT = 0;
function save() { clearTimeout(svT); svT = setTimeout(function () { LS.set('sjH3Health', HS) }, 200) }
function emit(d) { try { document.dispatchEvent(new CustomEvent('sj:health', { detail: d })) } catch (e) { } }
function get() { return hr().h }
function set(h, why) {
  var x = hr(), old = x.h; h = Math.max(0, Math.min(100, h)); if (Math.abs(h - old) < 0.001) return;
  x.h = h; x.t = Date.now(); save(); paint(); emit({ h: h, old: old, why: why || '' });
  if (h <= 0 && old > 0) setTimeout(function () { blackout('health') }, 350);
  else if (h < 25 && old >= 25) setTimeout(function () { say(lowLine(), 2600) }, 900);
}
function hurt(n, why) { if (BO.busy || !(n > 0)) return; set(get() - n, why); if (n >= 3) flash() }
function heal(n, why) { if (BO.busy || !(n > 0)) return; set(get() + n, why) }
function say(m, ms) { I.say(m, ms) }
function lowLine() { var L = ['You need to eat something.', 'Health\'s low. Eat, drink water, or sleep.', 'Sit down for a minute.']; return L[Math.floor(Math.random() * L.length)] }
function label(h) { return h >= 70 ? 'Fine' : h >= 40 ? 'Sore' : h >= 15 ? 'Hurting' : 'Fading' }
function day() { try { return window.SJSleep ? SJSleep.now().d : 0 } catch (e) { return 0 } }

/* ---------- HUD: a slim row under the meter (same chip style), both inside .hh-pair ---------- */
var el = null;
function hud() { return document.querySelector('#sjHouse3d .hx-hud') }
function mount() {
  var H = hud(), m = H && H.querySelector('.hx-meter'); if (!m) return null;
  if (el && H.contains(el) && el.parentNode === m.parentNode) return el;
  var pair = m.parentNode.classList.contains('hh-pair') ? m.parentNode : null;
  if (!pair) { pair = document.createElement('div'); pair.className = 'hh-pair'; m.parentNode.insertBefore(pair, m); pair.appendChild(m) }
  el = document.createElement('button'); el.type = 'button'; el.className = 'hh-meter tap';
  el.innerHTML = '<span class="hh-lab"></span><i class="hh-bar"><i></i></i>';
  el.addEventListener('click', function (e) { e.stopPropagation(); var h = get(); say('Health ' + Math.round(h) + '. ' + (h >= 70 ? 'Fine.' : h >= 40 ? 'Bruised. Food helps.' : h >= 15 ? 'Eat something, drink water, or sleep.' : 'About to go down.'), 2600) });
  el.addEventListener('pointerdown', function (e) { e.stopPropagation() });
  pair.appendChild(el); paint(); return el;
}
function paint() {
  if (!el) return; var h = get(), f = el.firstChild.nextSibling.firstChild, l = label(h);
  f.style.transform = 'scaleX(' + (h / 100).toFixed(3) + ')';
  var lv = h >= 70 ? 0 : h >= 40 ? 1 : h >= 15 ? 2 : 3; if (el.dataset.l !== String(lv)) el.dataset.l = lv;
  var lab = el.firstChild; if (lab.textContent !== l) lab.textContent = l;
  el.setAttribute('aria-label', 'Health: ' + l + ', ' + Math.round(h) + ' of 100');
}
var hitEl = null;
function stage() { var w = document.getElementById('sjHouse3d'); return w && w.querySelector('.h3-stage') }
function flash() {
  if (el && !REDUCE) { el.classList.remove('hh-ow'); void el.offsetWidth; el.classList.add('hh-ow') }
  var st = stage(); if (!st || REDUCE) return;
  if (!hitEl || !st.contains(hitEl)) { hitEl = document.createElement('div'); hitEl.className = 'hh-hit'; hitEl.setAttribute('aria-hidden', 'true'); st.appendChild(hitEl) }
  hitEl.classList.remove('on'); void hitEl.offsetWidth; hitEl.classList.add('on');
}

/* ---------- restores ---------- */
var FOOD = { burger: 14, hotdog: 10, piragua: 8, chips: 5, coffee: 3, advil: 6 };
I.on('use', function (d) { if (d && FOOD[d.id] && (!d.who || d.who === me())) heal(FOOD[d.id], 'food:' + d.id) });
var sober0 = D.sober;
D.sober = function (n, why) {
  var w = why || 'water', k = n == null ? 1 : n;
  try { if (w === 'water') heal(k * 4, 'water'); else if (w === 'shower') heal(5, 'shower'); else if (w === 'nap') heal(25, 'nap') } catch (e) { }
  return sober0.apply(this, arguments);
};
document.addEventListener('sj:sleep', function (e) { if (e.detail && !e.detail.nap) set(100, 'sleep') });

/* ---------- drains ---------- */
var PK = false, LV = 0, FALL = { air: false, peak: 0, min: 0 }, STUB = { n: 0, t: 0, u: 0, v: 0 };
function pkPS() { return PK && window.SJWorld && SJWorld._pk && SJWorld._pk.PS }
var FALLL = ['Ow.', 'That hurt.', 'Ow, fuck. Knees.'], STUBL = ['Ow. Toe.', 'Walked right into that.', 'Ow.', 'Ow, coffee table.'];
SJHouse3D.hook(function (r) {
  var W = r.walk; if (!W || W.over || BO.busy) { FALL.air = false; return false }
  var ps = pkPS(), air = ps ? !!ps.air : !!W.air;
  if (air) {
    if (!FALL.air) { FALL.air = true; FALL.peak = W.y; FALL.min = W.y }
    if (W.y > FALL.peak) FALL.peak = W.y; if (W.y < FALL.min) FALL.min = W.y;
  } else if (FALL.air) {
    FALL.air = false;
    var low = Math.min(FALL.min, W.y), drop = FALL.peak - low, back = W.y > low + 1.0;   /* back = the rooftops put you on a flag */
    var dmg = ps ? 0 : drop > 1.3 ? Math.min(20, (drop - 1.3) * 9) : 0;   /* the rooftops never hurt: the respawn is the penalty, and stage 7 needs drops */
    if (dmg > 0) { if (LV >= 5) dmg *= 1.3; hurt(dmg, 'fall'); if (!(back && ps)) say(drop > 3 ? 'That was way too high.' : FALLL[Math.floor(Math.random() * FALLL.length)], 1600) }
  }
  /* walking into things while 7+: blocked for ~0.2 s with the stick / keys held → sometimes a stubbed toe */
  if (LV >= 7 && !air && !W.seat && !W.glide && !ps) {
    var k = W.keys || {}, mv = k.w || k.arrowup || k.s || k.arrowdown || k.a || k.d || (W.joy && Math.abs(W.joy.y) > 0.3);
    if (mv && Math.abs(W.u - STUB.u) + Math.abs(W.v - STUB.v) < 0.002) {
      if (++STUB.n === 12) { var now = Date.now(); if (now - STUB.t > 40000 && Math.random() < 0.4) { STUB.t = now; hurt(4, 'stub'); say(STUBL[Math.floor(Math.random() * STUBL.length)], 1800) } }
    } else STUB.n = 0;
    STUB.u = W.u; STUB.v = W.v;
  }
  return false;
});
/* slow tick: meter at the top, the long drunk drain, sunburn, mounting the row */
var hot8 = 0, burnSaid = false, lastTick = Date.now();
setInterval(function () {
  var r = I.rec(), W = r && r.walk, now = Date.now(), dt = Math.min(10, (now - lastTick) / 1000); lastTick = now;
  if (!r || !I.inWalk(r) || document.hidden) return;
  try { PK = !!(window.SJWorld && SJWorld.inParkour && SJWorld.inParkour()) } catch (e) { PK = false }
  LV = D.get(); mount(); paint();
  if (BO.busy) return;
  if (BO.pending || LV >= 9.999 || get() <= 0) { blackout(BO.pending || (LV >= 9.999 ? 'drunk' : 'health')); return }
  if (LV >= 8) { if (!hot8) hot8 = now; if (now - hot8 > 120000) hurt((LV - 7) * 0.05 * dt, 'drunk') } else hot8 = 0;
  /* sun: the real beach, on the sand, daytime, no sunscreen in the last 90 minutes */
  var B = W.beach && r.beach, sand = false;
  try { sand = !!(B && !PK && !(SJWorld && SJWorld.inPlacita && SJWorld.inPlacita()) && (W.mode === 'free' ? B.project && B.project(W.u, W.v).s >= 400 : B.stops && B.stops[W.i] && B.stops[W.i].id === 'water')) } catch (e) { }
  var hh = window.SJClock ? SJClock.get() : 12, wear = (LS.get('sjH3Wear', {}) || {})[me()] || {}, spf = wear.spf && now - wear.spf < 90 * 60000;
  if (sand && hh >= 9 && hh < 17.5 && !spf) {
    hurt(0.08 * dt, 'sun');
    if (!burnSaid) { burnSaid = true; say(I.count('sunscreen') ? 'You\'re burning. Sunscreen\'s in your bag.' : 'You\'re burning and you have no sunscreen.', 3000) }
  } else if (!W.beach) burnSaid = false;
}, 1000);
D.on(function (d) { if (d && d.v >= 9.999 && d.why !== 'blackout') setTimeout(function () { blackout('drunk') }, 1200) });

/* ---------- the blackout ---------- */
var BO = { busy: false, pending: null };
var ODD = {
  trafficcone: { name: 'Traffic cone', a: 'a traffic cone', icon: 'cone', color: '#F26A1B', desc: 'No idea where this came from.', verb: 'Look at it', use: function () { return 'It\'s a traffic cone.' } },
  theirshades: { name: 'Someone\'s sunglasses', a: 'someone\'s sunglasses', icon: 'shades', color: '#7A4B2A', desc: 'Not yours. Look expensive.', verb: 'Try them on', use: function () { return 'These are prescription. Everything\'s blurry.' } },
  wristband: { name: 'Club wristband', a: 'a club wristband', icon: 'ring', color: '#C03A8A', desc: 'Neon pink. No memory of this club.', verb: 'Look at it', use: function () { return 'Says VIP.' } },
  napkin: { name: 'Napkin with a number', a: 'a napkin with a phone number', icon: 'dot', color: '#EDE6DA', desc: 'A 787 number and "Chuy". That\'s it.', verb: 'Read it', use: function () { return 'Not calling that.' } }
};
Object.keys(ODD).forEach(function (k) { I.def(k, ODD[k]) });
var PLACE = {
  couch: 'The couch downstairs. Someone put a towel on you.',
  bath: 'The bathroom floor.',
  lounger: 'A pool lounger. Wet.',
  bed: 'Your own bed. Shoes still on.'
};
var MISSED = ['Apparently there\'s video of you dancing.', 'Apparently you gave a speech.', 'Group chat has 41 new messages. Most are about you.', 'You told the coquí story twice.', 'Somebody ate your burger.', 'Nobody will tell you what happened.', 'You lost at pong. Badly.', 'Apparently you promised someone a boat.'];
function pick(L) { return L[Math.floor(Math.random() * L.length)] }
function gameOn(r) {
  var wr = r.stage && r.stage.closest('.h3-wrap');
  return !!(r.inGame || (wr && wr.classList.contains('hx-game')) || (window.SJPoolPong && SJPoolPong.on && SJPoolPong.on()) || (r.walk && r.walk.glide));
}
function spots(r) {
  var L = [], fn = SJHouse3D.freeNear;
  function add(id, lvl, u, v, yaw) { try { var p = fn(u, v, lvl, 2.5); if (p && SJHouse3D.free(p[0], p[1], lvl)) { var du = p[0] - u, dv = p[1] - v; L.push({ id: id, lvl: lvl, u: p[0], v: p[1], yaw: Math.hypot(du, dv) > 0.1 ? Math.atan2(du, dv) * 180 / Math.PI : yaw + (Math.random() - 0.5) * 120 }) } }   /* face away from the thing you woke next to */ catch (e) { } }
  var F = (window.SJFloorplan && SJFloorplan.FURN) || {};
  Object.keys(F).some(function (room) { if (room.indexOf('f2') === 0) return false; return (F[room] || []).some(function (p) { if (p.t === 'sofa') { add('couch', 'f1', p.u, p.v, 0); return true } return false }) });
  add('bath', 'f1', -3.7, 3.5, 90); add('bath', 'f2', -1.225, -1.1, 90);
  add('lounger', 'f1', 2.2, 18.3, 90);
  try { var b = (window.SJSleep ? SJSleep.beds() : []).filter(function (x) { return x.own })[0]; if (b) add('bed', b.lvl, b.u, b.v, 0) } catch (e) { }
  return L;
}
var ov = null;
function overlay() {
  var st = stage(); if (!st) return null;
  if (!ov || !st.contains(ov)) { ov = document.createElement('div'); ov.className = 'hh-out'; ov.setAttribute('role', 'status'); ov.innerHTML = '<i class="hh-tun"></i><span></span>'; ov.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault() }); st.appendChild(ov) }
  return ov;
}
function thud() {   /* muffled: low-passed noise swelling then sinking, two slow heartbeats. Only with the site's Night sounds on */
  try { if (!(window.SJSound && SJSound.on())) return } catch (e) { return }
  try {
    var ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime + 0.02, n = Math.floor(ac.sampleRate * 2.4), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    var src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(90, t + 2.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    src.connect(lp); lp.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + 2.4);
    [0.3, 0.62, 1.4, 1.75].forEach(function (o, k) { var os = ac.createOscillator(), og = ac.createGain(), s = t + o; os.frequency.setValueAtTime(62, s); os.frequency.exponentialRampToValueAtTime(38, s + 0.18); og.gain.setValueAtTime(0.0001, s); og.gain.exponentialRampToValueAtTime(k % 2 ? 0.18 : 0.3, s + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, s + 0.22); os.connect(og); og.connect(ac.destination); os.start(s); os.stop(s + 0.25) });
    setTimeout(function () { try { ac.close() } catch (e) { } }, 3200);
  } catch (e) { }
}
function freeze(W) { if (W.keys) for (var k in W.keys) W.keys[k] = false; W.joy = null; W.target = null }
SJHouse3D.key(function () { return BO.busy });   /* swallow keys while out */
function blackout(cause) {
  if (BO.busy) return false;
  var r = I.rec(), W = r && r.walk;
  if (!r || !I.inWalk(r) || document.hidden || gameOn(r) || (window.SJSleep && document.querySelector('#sjHouse3d .hx-fade.on'))) { BO.pending = cause || 'drunk'; return false }
  BO.pending = null; BO.busy = true;
  try { if (window.SJIn && SJIn.panel && SJIn.panel.id) SJIn.panel.close(true) } catch (e) { }
  try { if (W.seat) SJHouse3D.stand() } catch (e) { }
  freeze(W); FALL.air = false;
  var O = overlay(), tun = O.firstChild, sp = O.lastChild, x = hr(); sp.textContent = '';
  O.classList.toggle('rm', REDUCE); O.classList.add('on'); thud(); if (SJ.buzz) SJ.buzz([30, 120, 60]);
  if (REDUCE) { try { tun.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1500, easing: 'ease-in' }) } catch (e) { } tun.style.opacity = '1' }   /* WAAPI: the site's reduced-motion CSS kills transitions */
  else {
    var t0 = performance.now();
    (function step() {
      var k = Math.min(1, (performance.now() - t0) / 1500), e = k * k * (3 - 2 * k);
      tun.style.setProperty('--r', (62 * (1 - e)).toFixed(1) + '%'); tun.style.opacity = Math.min(1, k * 3).toFixed(2);
      if (k < 1) requestAnimationFrame(step); else tun.style.setProperty('--r', '0%');
    })();
  }
  setTimeout(function () {
    tun.style.setProperty('--r', '0%'); tun.style.opacity = '1';   /* a throttled frame loop still ends fully dark */
    sp.textContent = cause === 'health' ? 'Lights out.' : 'One too many.'; O.classList.add('txt');
    setTimeout(function () { wake(cause, x) }, 1300);
  }, 1550);
  return true;
}
function wake(cause, x) {
  var r = I.rec(), O = overlay(), sp = O.lastChild, d0 = day();
  try {
    if (window.SJWorld) { if (SJWorld.inParkour && SJWorld.inParkour()) SJWorld.parkourHome(true); else if (SJWorld.inPlacita && SJWorld.inPlacita()) SJWorld.placitaHome(true) }
  } catch (e) { }
  setTimeout(function () {
    r = I.rec(); var W = r && r.walk;
    if (W && W.beach) { SJHouse3D.walk(0); r = I.rec(); W = r && r.walk }
    var S = r ? spots(r) : [], s = S.length ? pick(S) : null;
    if (W && s) { W.glide = null; W.lvl = s.lvl; SJHouse3D.walkTo(s.u, s.v, s.yaw, -6) }
    var hrs = 2 + Math.random() * 2;
    if (window.SJSleep) SJSleep.advance(hrs); else if (window.SJClock) SJClock.set(SJClock.get() + hrs);
    D.set(D.get() * 0.35, 'blackout');
    x.h = Math.min(100, Math.max(0, x.h) * 0.5 + 45); x.bo = (x.bo || 0) + 1; x.t = Date.now();
    var failed = false; if (Q && !Q.isDone('noblackout') && !x.fail && d0 < 4) { x.fail = Date.now(); failed = true }
    save(); paint();
    /* the bag: sometimes something's gone, sometimes something's new */
    var extra = '', roll = Math.random(), L = I.list().filter(function (it) { var d = I.get(it.id); return d && !d.nodrop && !ODD[it.id] && it.id !== 'trophy' });
    if (roll < 0.35 && L.length) { var gone = pick(L), gd = I.get(gone.id); I.remove(gone.id, 1); extra = ' ' + cap(gd.a || gd.name) + ' is gone.' }
    else if (roll < 0.7) { var ids = Object.keys(ODD), id = pick(ids); if (I.add(id, 1, null)) extra = ' Your bag has ' + ODD[id].a + ' in it.' }
    var tl = window.SJSleep ? SJSleep.label() : '';
    var line = (s ? PLACE[s.id] : 'Somewhere.') + ' ' + pick(MISSED) + extra;
    sp.textContent = tl;
    setTimeout(function () {
      O.classList.remove('on', 'txt'); var tun = O.firstChild; tun.style.opacity = '0'; tun.style.removeProperty('--r');
      BO.busy = false; LV = D.get(); hot8 = 0;
      say(line, 6000);
      if (failed) setTimeout(function () { Q.toast('Don\'t black out before the beach day', 'Failed.') }, 6300);
      emit({ h: x.h, blackout: x.bo, cause: cause, place: s && s.id }); paintQ(); if (failed && Q.repaint) Q.repaint();
      try { document.dispatchEvent(new CustomEvent('sj:blackout', { detail: { cause: cause, place: s && s.id, count: x.bo } })) } catch (e) { }
      SJHouse3D.req();
    }, 1500);
  }, 450);
}
function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1) }

/* ---------- the quest: get to the beach day (trip day 4, Wed) without blacking out ---------- */
if (Q) Q.define('noblackout', { t: 'Don\'t black out before the beach day', n: 4, hint: 'Wednesday is the beach day. Stay upright until then.', when: function () { return !hr().fail && day() < 4 } });
function paintQ() {
  if (!Q || Q.isDone('noblackout') || hr().fail) return; var d = day();
  if (d >= 4) Q.done('noblackout'); else if (d > 0) Q.set('noblackout', d);
}
document.addEventListener('sj:sleep', function () { setTimeout(paintQ, 50) });
setInterval(paintQ, 5000);
document.addEventListener('sj:who', function () { paint(); paintQ() });

window.SJHealth = {
  get: get, set: function (h) { set(h, 'set') }, hurt: hurt, heal: heal, blackout: function (c) { return blackout(c || 'drunk') },
  state: function () { return Object.assign({ busy: BO.busy, pending: BO.pending }, hr()) }, _reset: function () { delete HS[me()]; LS.set('sjH3Health', HS); paint() }
};
