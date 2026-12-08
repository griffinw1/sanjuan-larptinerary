/* 97f-knock: knock on either outside door (walk mode). Tap the front door or door B → two soft knocks (WebAudio, only if
   the site's sound is on, i.e. Night sounds are playing) or, silent, a 60 ms shake + buzz. The walk caption swaps for 3 s:
   before the trip "Nobody's home. N days, H hours." · during it "It's open. You live here now." · after "Checked out."
   Hit boxes live on layer 5 (never drawn, skipped by other raycasts) at the doorA / doorB label spots; no per-frame work beyond the caption hold. */
var SJ = window.SJ; if (!SJ) return;
var G = null, ac = null, hold = null;
function sound() { try { return !!(window.SJCoqui && SJCoqui.playing()) } catch (e) { return false } }
function line() {
  var C = SJ.T.countdown || {}, now = SJ.now ? +SJ.now() : Date.now(), s = Date.parse(C.start), e = Date.parse(C.end);
  var q = /[?&]now=([^&]+)/.exec(location.search); if (q) { var t = Date.parse(decodeURIComponent(q[1])); if (!isNaN(t)) now = t }
  if (now >= e) return 'Checked out.';
  if (now >= s) return 'It\'s open. You live here now.';
  var h = Math.floor((s - now) / 36e5), d = Math.floor(h / 24); h -= d * 24;
  return 'Nobody\'s home. ' + d + ' day' + (d === 1 ? '' : 's') + ', ' + h + ' hour' + (h === 1 ? '' : 's') + '.';
}
function build(rec) {
  var T = rec.T; G = new T.Group(); G.name = 'sjKnock';
  var mat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  (rec.labels || []).forEach(function (l) {
    if (!/^door[AB]$/.test(l.id)) return;
    var s = l.p[0] < 0 ? -1 : 1, m = new T.Mesh(new T.BoxGeometry(0.5, 2.3, 2.2), mat);
    m.position.set(l.p[0] - s * 0.9, 1.1, l.p[2]); m.userData.door = l.id; m.layers.set(5); G.add(m);   /* layer 5: never drawn, invisible to every other raycast (tap-to-walk, bed tags) */
  });
  rec.root.add(G);
}
function hook(rec) {
  var W = rec.walk, on = !!(W && !W.beach && !W.over);
  if (on && !G) build(rec);
  if (G && G.visible !== on) G.visible = on;
  if (hold) { var el = document.querySelector('#sjHouse3d .h3-ws'); if (Date.now() > hold.until || !on) { if (el && el.textContent === hold.msg) el.textContent = hold.prev; hold = null } else if (el && el.textContent !== hold.msg) { hold.prev = el.textContent; el.textContent = hold.msg } }
  return false;
}
function knock() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    [0, 0.19].forEach(function (dt) {
      var t = ac.currentTime + 0.02 + dt, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.14);
      var n = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.04), ac.sampleRate), d = n.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      var b = ac.createBufferSource(), f = ac.createBiquadFilter(), g2 = ac.createGain(); b.buffer = n; f.type = 'lowpass'; f.frequency.value = 900; g2.gain.value = 0.25;
      b.connect(f); f.connect(g2); g2.connect(ac.destination); b.start(t);
    });
  } catch (e) { }
}
function shake(st) {
  if (SJ.reduce || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  try { st.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 60 }) } catch (e) { }
}
function hit(rec, cx, cy) {
  if (!G || !G.visible) return null; var T = rec.T, r = rec.canvas.getBoundingClientRect(), nd = new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  var rc = new T.Raycaster(); rc.layers.set(5); rc.setFromCamera(nd, rec.cam); var h = rc.intersectObjects(G.children, false)[0];
  if (h) { var r0 = new T.Raycaster(); r0.setFromCamera(nd, rec.cam); var w = r0.intersectObject(rec.root, true)[0]; if (w && w.distance < h.distance - 0.6) return null }   /* a wall is in the way */
  return h && h.distance < 8 ? h.object : null;
}
function doKnock(rec) {
  var st = rec.canvas.parentNode;
  if (sound()) knock(); else { shake(st); SJ.buzz && SJ.buzz(12) }
  var el = document.querySelector('#sjHouse3d .h3-ws'), msg = line();
  if (el) { var prev = hold ? hold.prev : el.textContent; el.textContent = msg; hold = { msg: msg, prev: prev, until: Date.now() + 3000 }; setTimeout(function () { SJHouse3D.req() }, 3050) }
}
function wire(rec) {
  var st = rec.canvas.parentNode, down = null;
  st.addEventListener('pointerdown', function (e) { if (e.target === rec.canvas) down = { x: e.clientX, y: e.clientY, t: Date.now() } }, true);
  st.addEventListener('pointerup', function (e) {
    if (!down || !rec.walk || e.target !== rec.canvas) { down = null; return }
    var d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = Date.now() - down.t; down = null;
    if (d > 10 || dt > 600 || rec.noTap) return;
    if (!hit(rec, e.clientX, e.clientY)) return;
    rec.noTap = 1; setTimeout(function () { rec.noTap = 0 }, 400); doKnock(rec);
  }, true);
}
var tries = 0, iv = setInterval(function () {
  var rec = window.SJHouse3D && SJHouse3D._R;
  if (rec && rec.canvas && rec.root) { clearInterval(iv); SJHouse3D.hook(hook); wire(rec) } else if (++tries > 2400) clearInterval(iv);
}, 250);
window.SJKnock = { line: line, knock: function () { var r = window.SJHouse3D && SJHouse3D._R; if (r) doKnock(r) }, boxes: function () { return G } };
