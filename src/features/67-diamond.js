/* 67-diamond: "Modo Diamante", the post-Golden-Ticket hunt. 15 diamond coquís + 15 diamond secrets = 30.
   This file is the core: state, unlock (the ticket cracks → shatters → reveal), theme (html.sj-diamond), the Home card
   with tiered clues, the endgame Diamond card, the lpd_<slug> sync, the boat.html bridge inbox, the frog factory and a
   small sprite-based FX engine. The 30 triggers + their payoff animations live in 99-diamond-hunt.js.

   Storage (localStorage, all per "bucket" = slug | 'guest' | 'dev:<slug>'):
     sjDiamond {bucket:{id:ts}} finds · sjDiamondOn {bucket:bool} · sjDiamondRev {bucket:ts} revealed
     sjDiamondOnAt {bucket:ts} · sjDiamondSeen {bucket:{id:countWhenFirstShown}} · sjDiamondDone {bucket:{ts,rank}}
     sjDiamondProg {bucket:{key:val}} multi-session progress · sjDiamondInbox [{who,id,ts,dev}] from boat.html
     sjDiamondAll {slug:mask} leaderboard cache · sjDiamondDev true = builder override (?diamond=1, ?diamond=0 clears)
   KV: lpd_<slug> = base36 of a 30-bit mask (bits 0–14 d1..d15, 15–29 s1..s15). ORDER IS PERMANENT. lpd_first = '<slug>~<ts>'.
   Dev override: finds go to 'dev:<slug>', never sync, unlock without the Golden Ticket.
   API: window.SJDiamond (see bottom). Events: 'sj:diamond' {id} on a find, 'sj:diamond-mode' {on} on toggle. */
var SJ = window.SJ, E = window.SJEggs2; if (!SJ || !E) return;
var T = SJ.T, LS = SJ.LS, esc = SJ.esc, reduce = !!SJ.reduce, KV = T.votes_store;
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var $ = function (s, r) { return (r || document).querySelector(s) };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };
var root = document.documentElement;

/* ---------- the 30 (order = bit order, append-only) ---------- */
var ITEMS = [
  ['d1', 'f', '⛵', 'Boat frog', 'Bring everyone. Even the maybes. Then three more.', 'The boat page: Tuesday\'s "Why the boat" link.', '"Why the boat" → drag "If N go" all the way to 15. The frog shows up by the price.'],
  ['d2', 'f', '🏰', 'Garita frog', 'Stand guard where the Spanish did. From above, up close.', 'Map → Satellite → El Morro.', 'Map → Satellite, then zoom all the way in (street level) on El Morro. It sits on the fort wall, just up and left of the El Morro pin.'],
  ['d3', 'f', '🚶', 'Fifteen-minute frog', 'Fifteen minutes from bed, on the way to the bars.', 'Map → the house pin → walking rings.', 'Map → tap the house → "Show 5 / 10 / 15-min walks". On the 15-min ring, west, toward La Placita.'],
  ['d4', 'f', '🤝', 'Settle-up frog', 'Pay someone back before you have to. Don\'t actually.', 'Money tab → Settle up.', 'Money → "Paid someone back already? Log it". Open it. Don\'t log anything.'],
  ['d5', 'f', '🌙', '2 AM frog', 'Arrival night ends later than the chart wants to show.', 'Days → "The week, hour by hour" → Saturday.', 'Week chart, Saturday\'s row at the 2 AM end. On a phone: ⇄ Timeline, then scroll all the way right.'],
  ['d6', 'f', '📚', 'Homework frog', 'Griffin read everything about the boats. Read everything Griffin read.', 'Vote → Boat → ⚖️ Compare options.', 'Boat compare → "See everything I looked at" → the bottom of the list.'],
  ['d7', 'f', '🌃', 'Loggia frog', 'Upstairs, outside, after dark.', 'The House → floor plan.', 'Floor plan → Upstairs → the balcony (the loggia). Dark mode only.'],
  ['d8', 'f', '🌆', 'Dusk frog', 'Check the sunset after it\'s happened.', 'Home → Right now in San Juan.', 'The Sunset tile, any time after real sunset in San Juan and before sunrise (AST).'],
  ['d9', 'f', '🪟', 'Window frog', 'One window in Old San Juan is the wrong color. Start over, lights off.', 'The welcome screen, in dark mode.', 'Dark mode on, then open the site with no # in the address so the welcome screen shows. One window glows ice blue.'],
  ['d10', 'f', '🧭', 'Tour frog', 'Finish the tour. All of it. Yes, the packing step.', 'Show me around.', 'Run "Show me around" to the last step (no Skip). The frog\'s on the card.'],
  ['d11', 'f', '📰', 'Ticker frog', 'It\'s in the facts. It doesn\'t stay put.', 'Home → the facts ticker at the bottom.', 'Facts ticker: it runs past once a loop. Hold the ticker to stop it, then tap.'],
  ['d12', 'f', '💌', 'Postcard frog', 'The last postcard has a back. Hold it.', 'Home → the week as postcards.', 'Long-press Friday\'s postcard until it flips over.'],
  ['d13', 'f', '🧳', 'Suitcase frog', 'Actually pack one bag. The frog\'s in the last thing.', 'Packing tab.', 'Tick every item in one packing list (ticks are per device). A frog climbs out of its heading.'],
  ['d14', 'f', '👻', 'Maybe frog', 'Unconfirmed. Like this frog.', 'Home → The squad → the maybes.', 'Tap Xander\'s dashed ghost 3 times.'],
  ['d15', 'f', '🛫', 'Wheels-up frog', 'Scrub to the end of the trip. Sorry.', 'Home → Next up → Scrub the week.', 'Drag the scrub slider all the way to the right end.'],
  ['s1', 's', '🧭', 'Full 360', 'One full lap around the island. On the map. Calm down.', 'Map tab, rotated.', 'Turn the map one full circle. Phone: full screen ⛶, then a two-finger twist. Computer: right-click + drag sideways.'],
  ['s2', 's', '🥾', 'Walk to the airport', 'Get to the flight home without an Uber.', 'Map → Fri → the airport.', 'Map → Fri chip → SJU airport pin → 🚶 Walk.'],
  ['s3', 's', '⏰', '4 AM', 'Sit on the worst stop of the week until it rings.', 'Home → Next up → Scrub the week.', 'Drag the scrub slider to Fri 4:00 AM ("Alarm. Lock up.") and keep your finger on it there for 4 seconds.'],
  ['s4', 's', '🌅', 'Sunset', 'Tap the sunset while it\'s happening. In San Juan.', 'Home → Right now in San Juan → Sunset.', 'Tap the Sunset tile between sunset and 30 minutes after, San Juan time.'],
  ['s5', 's', '📖', 'Party of six', 'Find out what the boat costs if half of us bail. Stay there.', 'The boat page.', '"Why the boat" → slide to 6 and keep your finger on the slider there for 3 seconds.'],
  ['s6', 's', '🧾', 'Splitwise', 'Change your mind about who\'s paying. A lot.', 'Money → Add a payment → Split between.', 'Flip Everyone ⇄ Just some people 6 times in 4 seconds. Don\'t press Add.'],
  ['s7', 's', '🙅', 'Read the skip', 'Read the case for doing nothing. Every time it\'s made.', 'The ⚖️ Compare popouts.', 'Open Details on the "Skip it" card in the Boat, ATV and Old San Juan compares. Any order, any day.'],
  ['s8', 's', '⏪', 'Rewind', 'Do the week backwards, fast.', 'Days tab.', 'Go Fri → Thu → … → Sat, one day at a time, in under 7 seconds.'],
  ['s9', 's', '🌑', 'New moon', 'Lights off. Hold the darkest night of the trip.', 'Dark mode, Days → Monday.', 'Dark mode, Days → Mon Mar 8, long-press the banner photo for 2 seconds.'],
  ['s10', 's', '💃', 'Conga line', 'Get all twelve of us in line. The dial knows who.', 'Home → Trip readiness.', 'Tap all 12 dots under the readiness dial, each once, within 15 seconds.'],
  ['s11', 's', '🥶', 'Boston', 'Check the weather somewhere worse. Repeatedly.', 'Home → Right now in San Juan.', 'Tap the Outside (temperature) tile 5 times, fast.'],
  ['s12', 's', '🛌', 'Free time', 'Add up the time nobody planned. In order.', 'Days → "The week, hour by hour" → the Free column.', 'Tap the Free cell of every day, Sat → Fri, in order.'],
  ['s13', 's', '🛩️', 'Wheels up', 'Don\'t tap the countdown. Hold it.', 'The countdown.', 'Hold the countdown for 3 seconds: the top-bar pill, or the welcome screen\'s countdown.'],
  ['s14', 's', '🐸', 'Coquí duet', 'Call them. They\'ll call back.', 'Dark mode → Home → Night sounds.', 'Double-tap the 🐸 Night sounds button, three times, with a beat between.'],
  ['s15', 's', '💡', 'Last one out', 'Be the last one up. Turn everything off.', 'The House → floor plan.', 'Tap every room on Upstairs, Downstairs and Outside within 90 seconds.']
].map(function (a, i) { return { id: a[0], kind: a[1], icon: a[2], name: a[3], t1: a[4], t2: a[5], t3: a[6], bit: i } });
var BY = {}; ITEMS.forEach(function (it) { BY[it.id] = it });
var TOTAL = ITEMS.length, FULL = (Math.pow(2, TOTAL) - 1); /* 30 bits, never bit 31 */
var LPS_FULL = Math.pow(2, 14) - 1; /* 'cn3': Golden Ticket */
var TRIP_DAY0 = Date.parse(T.countdown.start);

/* ---------- dev override ---------- */
(function () {
  var m = /[?&]diamond=([01])/.exec(location.search); if (!m) return;
  LS.set('sjDiamondDev', m[1] === '1');
  if (m[1] === '1') setTimeout(function () { if (SJ.who() === 'griffin') SJ.toast('💎 Dev mode: Diamond unlocked on this device. Finds stay local. ?diamond=0 to leave.', 4200) }, 1200);
})();
/* builder override only works on Griffin's profile: nobody else can skip the Golden Ticket with ?diamond=1 */
function dev() { return SJ.who() === 'griffin' && !!LS.get('sjDiamondDev', false) }

/* ---------- state ---------- */
function who() { return SJ.who() }
function bucket() { var w = who() || 'guest'; return dev() ? 'dev:' + w : w }
function get(k) { return LS.get(k, {}) || {} }
function mine() { return get('sjDiamond')[bucket()] || {} }
function has(id) { return !!mine()[id] }
function count() { var m = mine(); return ITEMS.filter(function (it) { return m[it.id] }).length }
function countKind(k) { var m = mine(); return ITEMS.filter(function (it) { return it.kind === k && m[it.id] }).length }
function unlocked() { return dev() || (E.gold && E.gold()) }
function revealed() { return !!get('sjDiamondRev')[bucket()] }
function isOn() { return unlocked() && !!get('sjDiamondOn')[bucket()] }
function setKey(k, v) { var A = get(k); A[bucket()] = v; LS.set(k, A) }
function prog(k, v) { var A = get('sjDiamondProg'), b = A[bucket()] || {}; if (arguments.length > 1) { b[k] = v; A[bucket()] = b; LS.set('sjDiamondProg', A) } return b[k] }
function maskOf(rec) { var m = 0; ITEMS.forEach(function (it) { if (rec[it.id]) m |= (1 << it.bit) }); return m >>> 0 }
function bits(m) { var n = 0; for (var i = 0; i < TOTAL; i++) if (m & (1 << i)) n++; return n }

/* ---------- theme ---------- */
/* Two separate things, like gold:
   - the HUNT (isOn): the 30 Diamond finds, available after the Golden Ticket. body.dm-on.
   - Diamond MODE (themeOn): the ice-blue look + tap sparkles, the reward for the Diamond Ticket (all 30). html.sj-diamond.
     You can't turn the look on until you've earned it, same as gold mode and the Golden Ticket. */
function earned() { return count() >= TOTAL }
function themeOn() { return earned() && get('sjDiamondTheme')[bucket()] !== false }
function setTheme(on) { if (on && !earned()) return; setKey('sjDiamondTheme', !!on); applyTheme(); paintCard() }
function applyTheme() {
  var hunt = isOn(), th = themeOn();
  root.classList.toggle('sj-diamond', th);
  if (th && root.classList.contains('sj-gold')) { root.classList.remove('sj-gold'); var G = LS.get('sjGold', {}) || {}; G[who() || 'guest'] = false; LS.set('sjGold', G) }
  document.body.classList.toggle('dm-on', hunt);
  document.body.classList.toggle('dm-dev', hunt && dev());
  document.body.classList.toggle('dm-finished', th);
}
function setOn(on) {
  if (on && !unlocked()) return;   /* Diamond needs the Golden Ticket */
  setKey('sjDiamondOn', !!on);
  if (on && !get('sjDiamondOnAt')[bucket()]) setKey('sjDiamondOnAt', Date.now());
  applyTheme(); paintCard();
  document.dispatchEvent(new CustomEvent('sj:diamond-mode', { detail: { on: !!on } }));
}
/* the gold-mode button in the Secrets card flips us back to gold */
document.addEventListener('click', function (e) {
  if (!e.target.closest('.sje-goldbtn') || !themeOn()) return;
  setKey('sjDiamondTheme', false); applyTheme(); paintCard();
  setTimeout(function () { SJ.toast('Diamond mode off. Gold\'s back.') }, 80);
}, true);

/* ====================================================================================================
   FX engine: one lazily-created canvas, pre-rendered sprites, a rAF loop that stops when empty.
   No per-frame shadowBlur / fillText. Everything else (stamps, overlays) is DOM + WAAPI one-shots.
   ==================================================================================================== */
var FX = (function () {
  var cv = null, cx = null, P = [], running = false, DPR = Math.min(2, window.devicePixelRatio || 1), last = 0, S = {};
  function ensure() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.className = 'dm-fx'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv); cx = cv.getContext('2d'); size();
    addEventListener('resize', size);
  }
  function size() { if (!cv) return; cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px' }
  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; fn(c.getContext('2d'), w, h || w); return c }
  function spr(name, col) {
    var k = name + (col || ''); if (S[k]) return S[k];
    var c;
    if (name === 'spark') c = mk(64, 64, function (g) { /* 4-point star with a soft core */
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, col || 'rgba(235,250,255,1)'); gr.addColorStop(.25, 'rgba(160,225,255,.55)'); gr.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.fillStyle = col || '#F4FCFF'; g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(35, 29, 62, 32); g.quadraticCurveTo(35, 35, 32, 62); g.quadraticCurveTo(29, 35, 2, 32); g.quadraticCurveTo(29, 29, 32, 2); g.fill();
    });
    else if (name === 'glow') c = mk(64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col || 'rgba(127,216,240,.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) });
    else if (name === 'puff') c = mk(96, 96, function (g) { var gr = g.createRadialGradient(48, 48, 4, 48, 48, 48); gr.addColorStop(0, col || 'rgba(235,235,230,.85)'); gr.addColorStop(.6, 'rgba(200,200,195,.35)'); gr.addColorStop(1, 'rgba(180,180,175,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96) });
    else if (name === 'shard') c = mk(40, 40, function (g) { /* a random glass triangle */
      var p = [[4 + Math.random() * 10, 2], [38, 10 + Math.random() * 14], [6 + Math.random() * 18, 38]];
      var gr = g.createLinearGradient(0, 0, 40, 40); gr.addColorStop(0, 'rgba(240,252,255,.95)'); gr.addColorStop(.5, col || 'rgba(127,216,240,.75)'); gr.addColorStop(1, 'rgba(58,123,213,.85)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke();
    });
    else if (name === 'gem') c = mk(40, 40, function (g) {
      g.fillStyle = col || '#7FD8F0'; g.beginPath(); g.moveTo(8, 14); g.lineTo(14, 6); g.lineTo(26, 6); g.lineTo(32, 14); g.lineTo(20, 34); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(8, 14); g.lineTo(14, 6); g.lineTo(20, 14); g.closePath(); g.fill();
      g.fillStyle = 'rgba(20,60,120,.28)'; g.beginPath(); g.moveTo(20, 14); g.lineTo(32, 14); g.lineTo(20, 34); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, 14); g.lineTo(32, 14); g.moveTo(14, 6); g.lineTo(20, 14); g.lineTo(26, 6); g.stroke();
    });
    else if (name === 'flake') c = mk(32, 32, function (g) { g.strokeStyle = col || '#fff'; g.lineWidth = 2; g.lineCap = 'round'; g.translate(16, 16); for (var i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -13); g.moveTo(0, -8); g.lineTo(-4, -11); g.moveTo(0, -8); g.lineTo(4, -11); g.stroke() } });
    else if (name === 'dot') c = mk(16, 16, function (g) { g.fillStyle = col || '#fff'; g.beginPath(); g.arc(8, 8, 7, 0, 7); g.fill() });
    else if (name === 'streak') c = mk(64, 8, function (g, w, h) { var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, col || 'rgba(255,255,255,.95)'); g.fillStyle = gr; g.fillRect(0, 2, w, 4) });
    S[k] = c; return c;
  }
  function loop(ts) {
    var dt = last ? Math.min(3, (ts - last) / 16.67) : 1; last = ts;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    for (var i = P.length - 1; i >= 0; i--) {
      var p = P[i]; if (!p) continue;
      if (p.delay > 0) { p.delay -= dt; continue }
      p.t += dt;
      var k = p.t / p.life; if (k >= 1) { P.splice(i, 1); continue }
      if (p.step) p.step(p, dt, k);
      p.vx *= Math.pow(p.dr, dt); p.vy = p.vy * Math.pow(p.dr, dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      var a = p.a * (p.fin && k < p.fin ? k / p.fin : 1) * (k > p.fout ? (1 - k) / (1 - p.fout) : 1);
      if (a <= 0.003) continue;
      var s = p.s + (p.s1 - p.s) * k, w = s * (p.ar || 1);
      cx.globalAlpha = a; cx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      if (p.rot || p.face) { cx.setTransform(DPR, 0, 0, DPR, p.x * DPR, p.y * DPR); cx.rotate(p.face ? Math.atan2(p.vy, p.vx) : p.rot); cx.drawImage(p.img, -w / 2, -s / 2, w, s); cx.setTransform(1, 0, 0, 1, 0, 0) }
      else cx.drawImage(p.img, (p.x - w / 2) * DPR, (p.y - s / 2) * DPR, w * DPR, s * DPR);
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    if (P.length && !document.hidden) requestAnimationFrame(loop);
    else { running = false; last = 0; P.length = 0; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height) }
  }
  function add(p) {
    if (reduce) return;
    ensure();
    P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, dr: 0.985, t: 0, life: 60, s: 12, s1: null, rot: 0, vr: 0, a: 1, fin: 0, fout: 0.6, add: false, delay: 0 }, p));
    var q = P[P.length - 1]; if (q.s1 == null) q.s1 = q.s;
    if (P.length > 700) P.splice(0, P.length - 700);
    if (!running) { running = true; requestAnimationFrame(loop) }
  }
  /* burst(x, y, opts): n particles out of a point */
  function burst(x, y, o) {
    o = o || {};
    var n = o.n || 20;
    for (var i = 0; i < n; i++) {
      var ang = o.ang != null ? o.ang + (Math.random() - .5) * (o.spread != null ? o.spread : Math.PI * 2) : Math.random() * Math.PI * 2;
      var sp = (o.speed || 4) * (0.4 + Math.random() * 0.8);
      add({
        x: x + (Math.random() - .5) * (o.jit || 0), y: y + (Math.random() - .5) * (o.jit || 0), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        g: o.g != null ? o.g : 0.08, dr: o.dr || 0.97, life: (o.life || 60) * (0.7 + Math.random() * 0.6), img: typeof o.img === 'function' ? o.img(i) : o.img || spr('spark'),
        s: (o.size || 14) * (0.6 + Math.random() * 0.8), s1: o.size1 != null ? o.size1 * (0.6 + Math.random() * 0.8) : null,
        rot: Math.random() * 6, vr: (o.spin != null ? o.spin : 0.1) * (Math.random() - .5), add: o.add !== false, fout: o.fout || 0.55, fin: o.fin || 0,
        delay: (o.delay || 0) + Math.random() * (o.stagger || 0), step: o.step, a: o.a || 1, face: o.face, ar: o.ar
      });
    }
  }
  /* prismatic sparkle: rainbow-tinted stars */
  var PRISM = ['rgba(255,170,190,1)', 'rgba(255,230,150,1)', 'rgba(170,255,200,1)', 'rgba(150,220,255,1)', 'rgba(200,170,255,1)'];
  function prism(x, y, n, speed) { burst(x, y, { n: n || 26, speed: speed || 5, g: 0.05, life: 55, size: 16, size1: 4, img: function (i) { return spr('spark', PRISM[i % PRISM.length]) } }) }
  function shatter(x, y, n) { burst(x, y, { n: n || 18, speed: 6, g: 0.32, dr: 0.985, life: 70, size: 14, spin: 0.5, add: false, fout: 0.7, img: function () { return spr('shard') } }) }
  return { add: add, burst: burst, prism: prism, shatter: shatter, spr: spr, clear: function () { P.length = 0 } };
})();

/* DOM overlay helpers */
function layer(cls, html, parent) { var d = document.createElement('div'); d.className = 'dm-layer ' + (cls || ''); d.setAttribute('aria-hidden', 'true'); if (html) d.innerHTML = html; (parent || document.body).appendChild(d); return d }
function kill(el, ms) { setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el) }, ms) }
function anim(el, kf, o) { if (!el || !el.animate) return { onfinish: null, finished: Promise.resolve() }; return el.animate(kf, o) }
function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r } }

/* reduced motion: one still card per find, no movement */
function still(it, sub) {
  var d = layer('dm-still', '<div class="dm-still-in"><span class="dm-still-i">' + it.icon + '</span><b>' + esc(it.name) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>');
  kill(d, 2200);
}

/* ---------- the frog factory ---------- */
/* one shared <defs> so every inline frog can use url(#dmGlass) */
(function () {
  var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute';
  s.innerHTML = '<defs><linearGradient id="dmGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8FBFF"/><stop offset=".35" stop-color="#8FE0F7"/><stop offset=".7" stop-color="#4C9BE6"/><stop offset="1" stop-color="#2A56B0"/></linearGradient>' +
    '<linearGradient id="dmGlint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<clipPath id="dmFrogClip"><ellipse cx="16" cy="20" rx="9" ry="7"/><circle cx="11" cy="12" r="4"/><circle cx="21" cy="12" r="4"/></clipPath></defs>';
  document.body.appendChild(s);
})();
var FROG_INNER = '<g class="dm-frog-g"><ellipse cx="16" cy="20" rx="9" ry="7" fill="url(#dmGlass)"/><circle cx="11" cy="12" r="4" fill="url(#dmGlass)"/><circle cx="21" cy="12" r="4" fill="url(#dmGlass)"/>' +
  '<circle cx="7" cy="26" r="2" fill="#6FC6EE"/><circle cx="25" cy="26" r="2" fill="#6FC6EE"/>' +
  '<path d="M7.5 19L16 13.5 24.5 19 16 27z M16 13.5V27 M7.5 19h17" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".7"/>' +
  '<circle cx="11" cy="11.5" r="1.6" fill="#0B2547"/><circle cx="21" cy="11.5" r="1.6" fill="#0B2547"/><circle cx="10.4" cy="10.9" r=".55" fill="#fff"/><circle cx="20.4" cy="10.9" r=".55" fill="#fff"/>' +
  '<path d="M12 22.5q4 2.4 8 0" stroke="#1D4F94" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
  '<g clip-path="url(#dmFrogClip)"><rect class="dm-glint" x="-14" y="0" width="9" height="32" fill="url(#dmGlint)" transform="skewX(-20)"/></g>' +
  '<ellipse cx="13" cy="17" rx="3" ry="1.4" fill="#fff" opacity=".55" transform="rotate(-25 13 17)"/></g>';
function frogBtn(id, extra) {
  var b = document.createElement('button'); b.type = 'button'; b.className = 'dfrog tap ' + (extra || ''); b.setAttribute('data-dfrog', id);
  b.setAttribute('aria-label', 'A blue glass coquí'); b.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + FROG_INNER + '</svg>';
  return b;
}
/* inside another SVG: a <g> at (x, y) with a 44px-ish hit circle */
function frogG(id, x, y, scale) {
  return '<g class="dfrog-g" data-dfrog="' + id + '" role="button" tabindex="0" aria-label="A blue glass coquí" transform="translate(' + x + ',' + y + ') scale(' + (scale || 1) + ')">' +
    '<circle r="22" fill="transparent"/><g transform="translate(-16,-18)">' + FROG_INNER + '</g></g>';
}
/* a found frog leaves; ctx gets x/y */
function catchFrog(el, id) {
  if (!isOn()) return;
  var c = center(el);
  if (!reduce) {
    FX.shatter(c.x, c.y, 16); FX.prism(c.x, c.y, 22, 4);
    anim(el, [{ transform: (el.style.transform || '') + ' scale(1)', opacity: 1 }, { transform: (el.style.transform || '') + ' scale(1.6)', opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
  }
  setTimeout(function () { el.classList.add('dm-gone') }, reduce ? 0 : 250);
  find(id, { x: c.x, y: c.y, el: el });
}
document.addEventListener('click', function (e) {
  var f = e.target.closest('[data-dfrog]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  catchFrog(f, f.getAttribute('data-dfrog'));
}, true);
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  var f = e.target.closest && e.target.closest('.dfrog-g'); if (!f) return; e.preventDefault(); catchFrog(f, f.getAttribute('data-dfrog'));
});

/* ---------- finding ---------- */
var EFFECTS = {}; /* id → function(ctx), registered by 99-diamond-hunt */
var badge = document.createElement('div'); badge.className = 'dm-badge'; badge.setAttribute('aria-live', 'polite'); document.body.appendChild(badge);
function popBadge(html) { badge.innerHTML = html; badge.classList.remove('on'); void badge.offsetWidth; badge.classList.add('on'); clearTimeout(badge._t); badge._t = setTimeout(function () { badge.classList.remove('on') }, 2800) }
function play(id, ctx) {
  var it = BY[id]; ctx = ctx || {};
  try { if (reduce) { if (EFFECTS[id] && EFFECTS[id].still) EFFECTS[id].still(ctx); still(it, ctx.sub) } else if (EFFECTS[id]) EFFECTS[id](ctx); else FX.prism(ctx.x || innerWidth / 2, ctx.y || innerHeight / 2, 30) } catch (err) { if (window.console) console.warn('diamond fx', id, err) }
}
function find(id, ctx) {
  var it = BY[id]; if (!it || !isOn()) return false;
  ctx = ctx || {};
  play(id, ctx);
  var A = get('sjDiamond'), b = bucket(), rec = A[b] || {}, isNew = !rec[id];
  var line = ctx.line || LINES[id];
  if (line) setTimeout(function () { SJ.toast(line, 4200) }, ctx.toastDelay || 350);
  if (!isNew) return false;
  rec[id] = Date.now(); A[b] = rec; LS.set('sjDiamond', A);
  SJ.buzz([10, 40, 10, 40, 24]);
  var n = count();
  setTimeout(function () { popBadge('<span class="dm-bd-i">💎</span><span><b>' + n + ' / ' + TOTAL + '</b> · ' + esc(it.name) + '</span>') }, 200);
  paintCard(); applyTheme();
  document.dispatchEvent(new CustomEvent('sj:diamond', { detail: { id: id } }));
  schedulePush();
  if (n >= TOTAL) setTimeout(finish, 2600);
  return true;
}
var LINES = {
  d1: 'Frog on the boat. 15 people. We\'re 12. Somebody\'s bringing friends.',
  d2: 'Diamond coquí on the garita. The Spanish stood guard here for 250 years. You zoomed.',
  d3: '15 minutes on foot. The frog made it. You\'ll take an Uber.',
  d4: 'Found it in the settle-up section. Nobody has ever opened that.',
  d5: '2 AM, Saturday. The frog\'s still out. So are you.',
  d6: 'Bottom of the list. Griffin read all of it. Now so have you.',
  d7: 'Frog on the balcony. Upstairs gets the night air.',
  d8: 'After sunset. Coquís start at dusk. Right on time.',
  d9: 'One light on in Old San Juan. It was the frog.',
  d10: 'You finished the tour. Nobody finishes the tour.',
  d11: 'Caught it mid-ticker. Fact: you have too much time.',
  d12: 'Wish you were here. You were.',
  d13: 'One bag, fully packed. Eleven people haven\'t started.',
  d14: 'Unconfirmed frog. Like half the flights.',
  d15: 'Wheels up, Fri 6:54 AM. The frog\'s going back to Boston.',
  s1: 'Full 360. The British tried to take San Juan in 1797. They left after two weeks.',
  s3: '4 AM. Two Ubers. Nobody\'s packed.',
  s4: 'Sunset. Somebody in Condado is filming it vertically.',
  s5: 'Six people. That\'s not a spring break, that\'s a book club.',
  s6: 'Anna N. made a Splitwise for this. Use it.',
  s7: 'You read the skip option three times. Respect.',
  s8: 'Rewind complete. You\'re in Boston. It\'s cold.',
  s9: 'New moon, Mar 8. Darkest night of the trip. The pool lights will have to do.',
  s10: '12 people. 2 bathrooms. Form a line.',
  s13: 'Preview of Mar 6, 11:08 AM. Be at Logan by 9.',
  s14: 'They answered. They\'ll do that until 5 AM.',
  s15: 'Lights off. Someone left the AC on 62.'
};

/* ---------- boat.html bridge: finds made there land in sjDiamondInbox ---------- */
function mergeInbox() {
  var box = LS.get('sjDiamondInbox', []) || []; if (!box.length) return;
  var keep = [], got = [];
  box.forEach(function (x) {
    var mineNow = (x.who || 'guest') === (who() || 'guest') && !!x.dev === dev();
    if (!mineNow || !BY[x.id]) { keep.push(x); return }
    var A = get('sjDiamond'), b = bucket(), rec = A[b] || {};
    if (!rec[x.id]) { rec[x.id] = x.ts || Date.now(); A[b] = rec; LS.set('sjDiamond', A); got.push(x.id) }
  });
  LS.set('sjDiamondInbox', keep);
  if (got.length) {
    paintCard(); applyTheme(); schedulePush();
    got.forEach(function (id) { document.dispatchEvent(new CustomEvent('sj:diamond', { detail: { id: id } })) });
    setTimeout(function () { SJ.toast('💎 From the boat page: ' + got.map(function (id) { return BY[id].name }).join(' + ') + '. Saved.') }, 900);
    if (count() >= TOTAL) setTimeout(finish, 2600);
  }
}
addEventListener('storage', function (e) { if (e.key === 'sjDiamondInbox') mergeInbox() });
document.addEventListener('visibilitychange', function () { if (!document.hidden) mergeInbox() });

/* ====================================================================================================
   Sync: lpd_<slug> (OR-merged; profile → device needs no reload, this module reads storage live)
   ==================================================================================================== */
var ALL = LS.get('sjDiamondAll', {}) || {}, FIRST = LS.get('sjDiamondFirst', '') || '';
var dirty = LS.get('sjDiamondDirty', false), busy = false;
function kurl(op, key, v) { return KV.base + '/' + op + '/' + KV.app + '/' + encodeURIComponent(key) + (v != null ? '/' + encodeURIComponent(v) : '') }
function kget(key, tries) {
  tries = tries || 3;
  return kvf(kurl('GetValue', key), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { return typeof v === 'string' ? v : '' })
    .catch(function (e) { if (tries > 1) return new Promise(function (r) { setTimeout(r, 500) }).then(function () { return kget(key, tries - 1) }); throw e });
}
function kmask(slug) { return kget('lpd_' + slug).then(function (v) { var n = parseInt(v, 36); return isNaN(n) ? 0 : (n & FULL) >>> 0 }) }
function kput(key, v) { return fetch(kurl('UpdateValue', key, v), { method: 'POST', mode: 'no-cors' }).catch(function () { }) }
function applyRemote(m) {
  var me = who(); if (!me || !m) return false;
  var A = get('sjDiamond'), rec = A[me] || {}, ch = false, now = Date.now();
  ITEMS.forEach(function (it) { if ((m & (1 << it.bit)) && !rec[it.id]) { rec[it.id] = now; ch = true } });
  if (ch) { A[me] = rec; LS.set('sjDiamond', A) }
  return ch;
}
/* push(slugOverride) — the override exists only so a throwaway slug can be tested; real pushes use who() */
function push(as) {
  var me = as || who(); if (!me || busy || (dev() && !as)) return Promise.resolve();
  var real = get('sjDiamond')[me] || {};
  busy = true;
  return kmask(me).catch(function () { return -1 }).then(function (srv) {
    if (srv < 0) throw 0;
    if (!as && applyRemote(srv)) { real = get('sjDiamond')[me] || {}; paintCard(); applyTheme() }
    var loc = maskOf(real); if (!loc && !srv) { ALL[me] = 0; return }
    var m = (srv | loc | (as ? 0 : (ALL[me] || 0))) >>> 0, v = m.toString(36);
    ALL[me] = m; LS.set('sjDiamondAll', ALL);
    if (srv === m) { dirty = false; LS.set('sjDiamondDirty', false); return }
    return kput('lpd_' + me, v).then(function () { return new Promise(function (r) { setTimeout(r, 700) }) })
      .then(function () { return kmask(me) }).then(function (back) { dirty = back !== m; LS.set('sjDiamondDirty', dirty) });
  }).catch(function () { dirty = true; LS.set('sjDiamondDirty', true) }).then(function () { busy = false });
}
var pushT = 0;
function schedulePush() { if (dev()) return; clearTimeout(pushT); pushT = setTimeout(push, 400) }
/* leaderboard read: only people whose lps_ is the full Golden Ticket can have Diamond finds */
function loadBoard(lps) {
  lps = lps || (window.SJSecretSync && SJSecretSync.all()) || {};
  var q = T.people.map(function (p) { return p.slug }).filter(function (s) { return (lps[s] >>> 0) === LPS_FULL || s === who() });
  function w() { if (!q.length) return Promise.resolve(); var s = q.shift(); return kmask(s).then(function (m) { ALL[s] = (s === who() && dirty) ? ((ALL[s] || 0) | m) >>> 0 : m }).catch(function () { }).then(w) }
  var f = kget('lpd_first', 2).then(function (v) { if (/^[a-z0-9-]+~\d+$/.test(v || '')) { FIRST = v.split('~')[0]; LS.set('sjDiamondFirst', FIRST) } }).catch(function () { });
  return Promise.all([w(), w(), f]).then(function () { LS.set('sjDiamondAll', ALL); paintCard() });
}
function boardMask(slug) {
  if (slug === who() && !dev()) return (maskOf(get('sjDiamond')[slug] || {}) | (ALL[slug] || 0)) >>> 0;
  return (ALL[slug] || 0) >>> 0;
}
function claimFirst() {
  var me = who(); if (!me || dev()) return;
  kget('lpd_first', 2).then(function (v) {
    if (/^[a-z0-9-]+~\d+$/.test(v || '')) { FIRST = v.split('~')[0]; LS.set('sjDiamondFirst', FIRST); return }
    return kput('lpd_first', me + '~' + Math.floor(Date.now() / 1000)).then(function () { return new Promise(function (r) { setTimeout(r, 800) }) })
      .then(function () { return kget('lpd_first') }).then(function (b) { if (/~/.test(b || '')) { FIRST = b.split('~')[0]; LS.set('sjDiamondFirst', FIRST); paintCard() } });
  }).catch(function () { });
}
setTimeout(function () { mergeInbox(); if (!dev() && who()) push().then(function () { if (isOn()) loadBoard() }) }, 3500);
[15000, 40000].forEach(function (ms) { setTimeout(function () { if (dirty) push() }, ms) });
setInterval(function () { if (dirty) push() }, 60000);
addEventListener('online', function () { if (dirty) push() });

/* ====================================================================================================
   Clues: 1 riddle (always) · 2 where (5 more finds since first shown, someone else found it, or 72 h on)
   · 3 exact (6+ people found it, or it's Mar 6). The last 3 unfound are blind until someone else finds them.
   ==================================================================================================== */
function others(it) {
  var me = who(), out = [];
  T.people.forEach(function (p) { if (p.slug !== me && (boardMask(p.slug) & (1 << it.bit))) out.push(p.name) });
  return out;
}
function seen() { return get('sjDiamondSeen')[bucket()] || {} }
function markSeen(ids) { var A = get('sjDiamondSeen'), b = A[bucket()] || {}, ch = false, n = count(); ids.forEach(function (id) { if (b[id] == null) { b[id] = n; ch = true } }); if (ch) { A[bucket()] = b; LS.set('sjDiamondSeen', A) } }
function tierOf(it, unfoundLeft) {
  if (has(it.id)) return { found: true };
  var o = others(it), n = count(), s = seen()[it.id], onAt = get('sjDiamondOnAt')[bucket()] || Date.now();
  if (o.length >= 6 || Date.now() >= TRIP_DAY0) return { tier: 3, o: o };
  if (o.length) return { tier: 2, o: o };
  if (unfoundLeft <= 3) return { blind: true, o: o };
  if ((s != null && n - s >= 5) || Date.now() - onAt >= 72 * 3600e3) return { tier: 2, o: o };
  return { tier: 1, o: o };
}
function clueRows() {
  var left = TOTAL - count(), shown = [];
  var html = ITEMS.map(function (it) {
    var t = tierOf(it, left), cls = t.found ? 'got' : t.blind ? 'blind' : 't' + t.tier;
    if (!t.found) shown.push(it.id);
    var body = t.found ? '<b>' + esc(it.name) + '</b><small>' + esc(it.t1) + '</small>' :
      t.blind ? '<b>???</b><small>No clue. One of the last three. Ask around.</small>' :
        '<b>???</b><small>' + esc(it.t1) + '</small>' + (t.tier >= 2 ? '<small class="dm-t2"><i>Where:</i> ' + esc(it.t2) + '</small>' : '') + (t.tier >= 3 ? '<small class="dm-t3"><i>Exactly:</i> ' + esc(it.t3) + '</small>' : '');
    var soc = !t.found && t.o && t.o.length ? '<small class="dm-soc">' + esc(t.o.length === 1 ? t.o[0] + ' found this one.' : t.o.slice(0, 2).join(', ') + (t.o.length > 2 ? ' + ' + (t.o.length - 2) + ' more' : '') + ' found this one.') + '</small>' : '';
    return '<li class="' + cls + '"><span class="dm-ci" aria-hidden="true">' + (t.found ? it.icon : it.kind === 'f' ? '🐸' : '?') + '</span><span class="dm-ct">' + body + soc + '</span>' + (t.found ? '<span class="dm-tick" aria-label="found">✓</span>' : '<span class="dm-tier" title="Clue level">' + (t.blind ? '·' : t.tier) + '</span>') + '</li>';
  }).join('');
  markSeen(shown);
  return html;
}
var clueIx = 0;
function nextClue() {
  var left = TOTAL - count();
  var pool = ITEMS.filter(function (it) { var t = tierOf(it, left); return !t.found && !t.blind });
  if (!pool.length) return left ? null : '';
  var it = pool[clueIx++ % pool.length];
  return { text: it.t1, i: (clueIx - 1) % pool.length + 1, of: pool.length, kind: it.kind };
}

/* ====================================================================================================
   Home: crack on the Golden Ticket → shatter → the Diamond card
   ==================================================================================================== */
var card = document.createElement('section'); card.className = 'card dm-card'; card.id = 'diamondCard'; card.hidden = true;
function placeCard() {
  var sc = document.getElementById('secretsCard'); if (!sc) return;
  if (card.parentNode !== sc.parentNode || card.previousElementSibling !== sc) sc.parentNode.insertBefore(card, sc.nextSibling);
}
var CRACK = '<svg class="dm-crack" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true"><path d="M152 0 L146 22 L160 38 L141 57 L156 74 L138 96 L149 120 M146 22 L124 30 M160 38 L188 44 M141 57 L118 66 M156 74 L182 86"/></svg>';
function decorateTicket() {
  var tk = $('#secretsCard .sje-ticket'); if (!tk) return;
  var need = unlocked() && !revealed();
  var has = tk.querySelector('.dm-crack');
  if (need && !has) {
    tk.classList.add('dm-cracked'); tk.setAttribute('role', 'button'); tk.setAttribute('tabindex', '0'); tk.setAttribute('aria-label', 'Golden Ticket. It\'s cracked. Tap it.');
    tk.querySelector('.sje-tk-in').insertAdjacentHTML('beforeend', CRACK + '<span class="dm-crack-hint">Something\'s under the ticket. Tap it.</span>');
    var hint = LS.get('sjDiamondHint', {}) || {};
    if (!hint[bucket()]) { hint[bucket()] = 1; LS.set('sjDiamondHint', hint); setTimeout(function () { SJ.buzz(30); SJ.toast('Something\'s under the ticket.', 3600) }, 5200) } /* after 60-eggs2's own Golden Ticket toast */
  } else if (!need && has) { tk.classList.remove('dm-cracked'); has.remove(); var h = tk.querySelector('.dm-crack-hint'); if (h) h.remove(); tk.removeAttribute('role'); tk.removeAttribute('aria-label') }
}
function shatterTicket(tk) {
  setKey('sjDiamondRev', Date.now());
  var r = tk.getBoundingClientRect();
  SJ.buzz([40, 30, 80]);
  if (!reduce) {
    /* 9 clip-path shards of the gold foil fall away */
    var cuts = [[0, 0, 38, 0, 30, 45, 0, 38], [38, 0, 66, 0, 52, 40, 30, 45], [66, 0, 100, 0, 100, 30, 52, 40], [0, 38, 30, 45, 22, 100, 0, 100], [30, 45, 52, 40, 60, 72, 22, 100],
      [52, 40, 100, 30, 100, 62, 60, 72], [22, 100, 60, 72, 74, 100], [60, 72, 100, 62, 100, 100, 74, 100]];
    var box = layer('dm-shards'); box.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    var html = tk.outerHTML;
    cuts.forEach(function (c, i) {
      var pts = []; for (var k = 0; k < c.length; k += 2) pts.push(c[k] + '% ' + c[k + 1] + '%');
      var s = document.createElement('div'); s.className = 'dm-shard'; s.style.clipPath = 'polygon(' + pts.join(',') + ')'; s.innerHTML = html; box.appendChild(s);
      var cxp = c.filter(function (_, k) { return k % 2 === 0 }).reduce(function (a, b) { return a + b }, 0) / (c.length / 2) - 50;
      anim(s, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + (cxp * 1.4) + 'px,-18px) rotate(' + (cxp / 6) + 'deg)', opacity: 1, offset: .18 },
        { transform: 'translate(' + (cxp * 3) + 'px,' + (innerHeight * .7) + 'px) rotate(' + (cxp * 1.6 + (i % 2 ? 40 : -40)) + 'deg)', opacity: 0 }], { duration: 1500 + i * 60, delay: i * 35, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
    });
    kill(box, 2200);
    tk.style.visibility = 'hidden';
    setTimeout(function () { tk.style.visibility = ''; anim(tk, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }) }, 1300);
    FX.prism(r.left + r.width / 2, r.top + r.height / 2, 60, 7);
    FX.shatter(r.left + r.width / 2, r.top + r.height / 2, 24);
  }
  decorateTicket();
  paintCard(true);
}
document.addEventListener('click', function (e) { var tk = e.target.closest('.sje-ticket.dm-cracked'); if (tk && unlocked() && !revealed()) { e.preventDefault(); shatterTicket(tk) } });
document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.sje-ticket.dm-cracked')) { e.preventDefault(); shatterTicket(e.target.closest('.sje-ticket')) } });

function fmtDate(ts) { var d = new Date(ts); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() }
function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]) }
function diamondHTML() {
  var me = who() ? SJ.PBY[who()] : null, done = get('sjDiamondDone')[bucket()] || {};
  return '<div class="dm-dcard tilt"><div class="dm-dcard-in"><div class="dm-dc-top"><span>MODO DIAMANTE</span><span>' + (FIRST && me && FIRST === me.slug ? '💎 FIRST' : 'No. ' + (me ? String(T.people.indexOf(me) + 1).padStart(3, '0') : '000')) + '</span></div>' +
    '<div class="dm-dc-title">Diamond Ticket</div><div class="dm-dc-name">' + esc(me ? me.name : 'A guest') + ' found all 44.</div>' +
    '<div class="dm-dc-meta"><span>Finished ' + esc(fmtDate(done.ts || Date.now())) + '</span>' + (done.rank ? '<span>' + ord(done.rank) + ' of ' + T.people.length + '</span>' : '') + (dev() ? '<span>dev run</span>' : '') + '</div>' +
    '<div class="dm-dc-fine">Redeemable for the aux on the catamaran. Probably. Ask Griffin.</div></div></div>';
}
function paintCard(fresh) {
  placeCard(); decorateTicket();
  /* dev override without a Golden Ticket: there's no ticket to crack, so the card shows straight away */
  if (!unlocked() || (!revealed() && !(dev() && !E.gold()))) { card.hidden = true; return }
  card.hidden = false;
  var on = isOn(), n = count(), f = countKind('f'), s = countKind('s');
  var openList = card.querySelector('details') ? card.querySelector('details').open : false;
  if (!on) {
    var seenOn = !!get('sjDiamondOnAt')[bucket()];
    card.className = 'card dm-card off';
    card.innerHTML = '<div class="dm-gem" aria-hidden="true"></div><div class="eyebrow">Under the ticket</div><h3>Modo Diamante</h3>' +
      '<p class="dm-lead">' + (seenOn ? 'The Diamond hunt is paused. ' + n + ' of 30 found.' : '15 more coquís. 15 more secrets. Harder. Find all 30 for the Diamond Ticket, which unlocks Diamond mode. Start?') + '</p>' +
      '<div class="dm-row"><button class="btn tap dm-on" type="button">' + (seenOn ? 'Resume the hunt' : 'Start the hunt') + '</button>' + (seenOn ? '' : '<button class="btn ghost tap dm-later" type="button">Not now</button>') + '</div>' +
      (dev() ? '<p class="dm-devnote">Dev mode (this device only). Finds stay local and never sync. <a href="?diamond=0">Leave dev mode</a></p>' : '');
  } else {
    card.className = 'card dm-card on';
    card.innerHTML = (n >= TOTAL ? diamondHTML() : '') +
      '<div class="dm-head"><div><div class="eyebrow">Modo Diamante' + (dev() ? ' · dev' : '') + '</div><h3>' + n + ' / ' + TOTAL + ' found</h3></div><div class="dm-meter" aria-hidden="true"><i style="width:' + (n / TOTAL * 100) + '%"></i></div></div>' +
      '<div class="dm-stats"><div><b>' + f + '<i>/15</i></b><span>Diamond coquís</span></div><div><b>' + s + '<i>/15</i></b><span>Diamond secrets</span></div><div class="' + (n >= TOTAL ? 'dia' : '') + '"><b>' + (n >= TOTAL ? '💎' : '🔒') + '</b><span>Diamond card</span></div></div>' +
      '<p class="dm-lead">Blue glass frogs, smaller than the first five, plus secrets. All doable on a phone. Nothing here votes, books or spends anything. Clues get better as you find more, as other people find them, and on Mar 6.</p>' +
      '<details class="dm-list"' + (openList ? ' open' : '') + '><summary><span class="sje-chev" aria-hidden="true">▸</span><span class="dm-show">See all clues</span><span class="dm-hide">Hide clues</span></summary><ul>' + clueRows() + '</ul></details>' +
      '<div class="dm-row">' + (earned() ? '<button class="btn sm tap dm-theme" type="button">' + (themeOn() ? 'Diamond mode: on' : 'Turn on Diamond mode') + '</button>' : '<span class="dm-locknote">🔒 Diamond mode unlocks with the Diamond Ticket (all 30).</span>') + '<button class="btn ghost sm tap dm-off" type="button">Pause the hunt</button>' + (dev() ? '<button class="btn ghost sm tap dm-devreset" type="button">Reset dev finds</button>' : '') + '</div>' +
      (dev() ? '<p class="dm-devnote">Dev mode (this device only). Finds stay local and never sync. <a href="?diamond=0">Leave dev mode</a></p>' : '');
  }
  if (fresh && !reduce) { anim(card, [{ opacity: 0, transform: 'translateY(16px) scale(.97)', filter: 'brightness(1.6)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' }); setTimeout(function () { var y = card.getBoundingClientRect().top + scrollY - 90; scrollTo({ top: y, behavior: 'instant' }) }, 60) }
}
card.addEventListener('click', function (e) {
  if (e.target.closest('button.dm-on')) { /* button only: body also carries .dm-on while Diamond is on */
    setOn(true); SJ.buzz([10, 40, 10]);
    if (!reduce) { var r = card.getBoundingClientRect(); FX.prism(r.left + r.width / 2, r.top + 40, 70, 8) }
    SJ.toast('Diamond hunt: on. 30 more. The frogs are blue.', 3800); return;
  }
  if (e.target.closest('.dm-later')) { card.classList.add('later'); SJ.toast('It\'ll be here. Under the ticket.'); return }
  if (e.target.closest('.dm-off')) { setOn(false); SJ.toast('Hunt paused. Your finds are kept.'); return }
  if (e.target.closest('.dm-theme')) { var t = !themeOn(); setTheme(t); SJ.buzz(10); SJ.toast(t ? '💎 Diamond mode on.' : 'Diamond mode off.'); return }
  if (e.target.closest('.dm-devreset')) { var A = get('sjDiamond'); delete A[bucket()]; LS.set('sjDiamond', A); var P = get('sjDiamondProg'); delete P[bucket()]; LS.set('sjDiamondProg', P); var D = get('sjDiamondDone'); delete D[bucket()]; LS.set('sjDiamondDone', D); paintCard(); applyTheme(); document.dispatchEvent(new CustomEvent('sj:diamond', { detail: { id: null } })); SJ.toast('Dev finds cleared.') }
});

/* endgame */
function finish() {
  var D = get('sjDiamondDone'); if (D[bucket()]) { paintCard(); return }
  var others = T.people.filter(function (p) { return p.slug !== who() && (boardMask(p.slug) >>> 0) === FULL }).length;
  D[bucket()] = { ts: Date.now(), rank: others + 1 }; LS.set('sjDiamondDone', D);
  if (others === 0) claimFirst();
  setKey('sjDiamondTheme', true); applyTheme(); paintCard();
  SJ.toast('💎 Diamond Ticket. All 30. Diamond mode is unlocked: check Home.', 5000); SJ.buzz([30, 60, 30, 60, 120]);
  if (!reduce) {
    var k = 0, iv = setInterval(function () { FX.prism(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.2 + Math.random() * 0.4), 50, 8); FX.shatter(innerWidth * Math.random(), -10, 10); if (++k > 6) clearInterval(iv) }, 260);
  }
}
/* finisher perk: ice-blue tap sparkles */
document.addEventListener('pointerdown', function (e) {
  if (reduce || !document.body.classList.contains('dm-finished')) return;
  if (e.target.closest('input,textarea,.mapstage,#map,#lb')) return;
  FX.burst(e.clientX, e.clientY, { n: 5, speed: 2, g: 0, life: 32, size: 12, size1: 2 });
}, { passive: true });

/* ---------- wiring ---------- */
new MutationObserver(function () { placeCard(); decorateTicket() }).observe(document.getElementById('overview') || document.body, { childList: true, subtree: true });
document.addEventListener('sj:who', function () { applyTheme(); paintCard(); mergeInbox() });
document.addEventListener('sj:secret', function () { setTimeout(function () { applyTheme(); paintCard() }, 950) });
document.addEventListener('click', function (e) { if (e.target.closest('.coqui,.svgcoqui')) setTimeout(function () { applyTheme(); paintCard() }, 950) }, true);
document.addEventListener('sj:tab', function () { if (SJ.cur() === 'overview' && isOn()) { var d = card.querySelector('details'); if (d && d.open) paintCard() } });
applyTheme(); paintCard();
setTimeout(mergeInbox, 600);
document.dispatchEvent(new CustomEvent('sj:diamond-mode', { detail: { on: isOn() } })); /* 65's chip painted before we existed */

/* shared gesture helpers for 99-diamond-hunt */
function longPress(sel, ms, cb, opts) {
  var timer = null, sx = 0, sy = 0, el = null, fired = 0, firedEl = null, armed = false;
  document.addEventListener('pointerdown', function (e) {
    if (!isOn()) return;
    var t = e.target.closest(sel); if (!t || (opts && opts.test && !opts.test(t, e))) return;
    el = t; sx = e.clientX; sy = e.clientY; clearTimeout(timer);
    if (opts && opts.start) opts.start(t, e);
    armed = false;
    timer = setTimeout(function () { timer = null; fired = Date.now(); armed = true; firedEl = el; cb(el, { x: sx, y: sy }) }, ms);
  }, true);
  function cancel() { if (timer && opts && opts.cancel) opts.cancel(el); clearTimeout(timer); timer = null }
  /* the click that ends a fired press is swallowed however long the finger stayed down (timed from the release) */
  document.addEventListener('pointerup', function () { if (armed) { fired = Date.now(); armed = false } cancel() }, true); document.addEventListener('pointercancel', cancel, true);
  document.addEventListener('pointermove', function (e) { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel() }, true);
  document.addEventListener('click', function (e) { if (fired && Date.now() - fired < 600 && firedEl && firedEl.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation() } fired = 0 }, true); /* immediate: other capture listeners on document (e.g. the postcard un-flip) must not see it */
  /* phones: a long press would open the copy / save-image menu and cancel the hold */
  document.addEventListener('contextmenu', function (e) { if (isOn() && e.target.closest && e.target.closest(sel)) e.preventDefault() }, true);
}

window.SJDiamond = {
  items: function () { return ITEMS.slice() }, total: TOTAL, on: isOn, themeOn: themeOn, earned: earned, setTheme: setTheme, unlocked: unlocked, revealed: revealed, dev: dev,
  count: count, countKind: countKind, has: has, find: find, play: play, setOn: setOn, nextClue: nextClue,
  prog: prog, frogBtn: frogBtn, frogG: frogG, catchFrog: catchFrog, fx: FX, layer: layer, kill: kill, anim: anim, center: center, still: still, longPress: longPress,
  effects: EFFECTS, lines: LINES, item: function (id) { return BY[id] },
  mask: function () { return maskOf(mine()) }, boardMask: boardMask, first: function () { return FIRST }, full: FULL, loadBoard: loadBoard,
  push: push, paint: paintCard,
  force: function (id) { if (!isOn()) return 'diamond mode is off'; return find(id, { x: innerWidth / 2, y: innerHeight / 2, forced: true }) }
};
