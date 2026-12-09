/* 50-coqui: a night coquí chorus in dark mode. Off by default. A small frog button (dark mode only) turns it on;
   the choice is remembered (localStorage.sjCoquiSound), but audio only starts after a tap, as browsers require.
   Pure WebAudio synthesis ("co" + rising "quí"), a few frogs at random intervals, panned around you. */
var SJ = window.SJ; if (!SJ) return;
var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
var root = document.documentElement;
var want = !!SJ.LS.get('sjCoquiSound', false), ctx = null, master = null, frogs = [], playing = false;

var b = document.createElement('button');
b.type = 'button'; b.id = 'coquiBtn'; b.className = 'tap';
b.setAttribute('aria-label', 'Coquí sounds'); b.setAttribute('aria-pressed', 'false');
b.innerHTML = '<span class="cq-frog" aria-hidden="true">🐸</span><span class="cq-lbl">Coquís</span><span class="cq-st">off</span>';
/* lives in the page flow on Overview, under the coquí card (a floating pill covered card text) */
var row = document.createElement('div'); row.className = 'card cq-row';
row.innerHTML = '<div class="cq-txt"><b>Night sounds</b><span>A coquí chorus while you browse in bio bay mode. Off unless you turn it on.</span></div>';
row.appendChild(b);
var anchor = document.querySelector('.eggs-card'); if (anchor) anchor.parentNode.insertBefore(row, anchor.nextSibling); else document.body.appendChild(row);

function isDark() { return root.getAttribute('data-theme') === 'dark' }
function gated() { return document.body.classList.contains('gated') }

function call(f, t) {
  /* one call: "co" (short, ~1.1 kHz) then "quí" (a fast rise to ~2.2 kHz). Each frog has its own pitch. */
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.connect(g); g.connect(f.pan);
  var co = f.base, qui = f.base * 1.62;
  o.frequency.setValueAtTime(co, t);
  o.frequency.setValueAtTime(co * 1.05, t + 0.075);
  o.frequency.setValueAtTime(qui * 0.82, t + 0.13);
  o.frequency.exponentialRampToValueAtTime(qui, t + 0.25);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(f.vol, t + 0.012);
  g.gain.setValueAtTime(f.vol, t + 0.07);
  g.gain.linearRampToValueAtTime(0, t + 0.095);
  g.gain.linearRampToValueAtTime(f.vol * 1.15, t + 0.14);
  g.gain.setValueAtTime(f.vol * 1.15, t + 0.22);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.start(t); o.stop(t + 0.32);
}
function loop(f) {
  if (!playing) return;
  var t = ctx.currentTime + 0.05;
  if (in3d()) { f.timer = setTimeout(function () { loop(f) }, 2000); return }   /* the game has its own sound: no chorus on top of it */
  call(f, t); if (Math.random() < 0.35) call(f, t + 0.42); /* sometimes a double */
  f.timer = setTimeout(function () { loop(f) }, 1400 + Math.random() * 3600);
}
function start() {
  if (playing || !isDark() || gated() || document.hidden) return;
  try {
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0;
      /* a little echo so it sounds like it's coming from the trees, not your phone */
      var dl = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
      dl.delayTime.value = 0.23; fb.gain.value = 0.28; wet.gain.value = 0.35;
      master.connect(ctx.destination); master.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(ctx.destination);
      frogs = [0, 1, 2, 3, 4].map(function (k) {
        var p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
        if (p.pan) p.pan.value = -0.8 + k * 0.4 + (Math.random() - 0.5) * 0.2;
        p.connect(master);
        return { pan: p, base: 1050 + Math.random() * 260, vol: 0.05 + Math.random() * 0.05 * (k % 2 ? 0.6 : 1) };
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
    playing = true;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.6);
    frogs.forEach(function (f, k) { f.timer = setTimeout(function () { loop(f) }, 300 + k * 700 + Math.random() * 800) });
  } catch (e) { playing = false }
  sync();
}
function stop() {
  if (!playing) { sync(); return }
  playing = false;
  frogs.forEach(function (f) { clearTimeout(f.timer) });
  if (ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(function () { if (!playing && ctx) ctx.suspend() }, 1200) }
  sync();
}
function sync() {
  b.classList.toggle('on', want);
  b.setAttribute('aria-pressed', want ? 'true' : 'false');
  b.querySelector('.cq-st').textContent = want ? (playing ? 'on' : 'tap') : 'off';
  row.hidden = !isDark();
}
b.addEventListener('click', function (e) {
  e.stopPropagation();
  want = !want; SJ.LS.set('sjCoquiSound', want); SJ.buzz(want ? [8, 30, 8] : 8);
  if (want) { start(); SJ.toast('Coquís on. They do this all night. That\'s the whole trip.') } else { stop(); SJ.toast('Coquís off.') }
});
/* remembered "on": resume on the first tap anywhere (autoplay rules) */
document.addEventListener('pointerdown', function () { if (want && !playing) start() }, true);
document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
new MutationObserver(function () { if (!isDark()) stop(); sync() }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
sync();

/* game sound (the 3D house, pong, music, blips): on by default inside the walk, with its own speaker chip there.
   Night sounds still turns on everything, anywhere. */
var game = SJ.LS.get('sjGameSound', true) !== false;
function in3d() { return !!document.querySelector('#sjHouse3d.walking') }
window.SJSound = { on: function () { return playing || (game && in3d()) }, game: function () { return game },
  set: function (v) { game = !!v; SJ.LS.set('sjGameSound', game); try { document.dispatchEvent(new CustomEvent('sj:sound', { detail: game })) } catch (e) { } } };
window.SJCoqui = { start: function () { want = true; start() }, stop: function () { want = false; stop() }, playing: function () { return playing } };
