/* 97n-sound: a speaker chip in the 3D walk's HUD row (and the N key). Game sound is on by default in the walk;
   this mutes/unmutes it without touching Night sounds. State: localStorage sjGameSound, API window.SJSound (50-coqui). */
var SJ = window.SJ, H = window.SJHouse3D; if (!SJ || !H || !window.SJSound) return;
var IC = { on: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  off: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' };
var el = null;
function paint() {
  if (!el) return; var on = SJSound.game();
  el.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' + (on ? IC.on : IC.off) + '</svg>';
  el.classList.toggle('off', !on); el.setAttribute('aria-pressed', on ? 'true' : 'false');
  el.setAttribute('aria-label', on ? 'Sound on. Tap to mute' : 'Sound off. Tap to turn on'); el.title = on ? 'Mute (N)' : 'Sound on (N)';
}
function toggle() {
  var on = !SJSound.game(); SJSound.set(on); paint(); SJ.buzz && SJ.buzz(8);
  try { var O = window.SJOut; if (on && O && O.blip) O.blip(660, 70, 'sine', 0.06, 990) } catch (e) { }
  try { window.SJOut && SJOut.say && SJOut.say(on ? 'Sound on.' : 'Muted.', 1200) } catch (e) { }
}
function mount() {
  var top = document.querySelector('#sjHouse3d .hx-top'); if (!top) return;
  if (!el) { el = document.createElement('button'); el.type = 'button'; el.className = 'snd-chip tap';
    el.addEventListener('pointerdown', function (e) { e.stopPropagation() });
    el.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); toggle() }); paint() }
  if (el.parentNode !== top) top.appendChild(el);
}
setInterval(function () { if (document.querySelector('#sjHouse3d.walking')) mount() }, 600);
H.key(function (e, down) {
  var k = (e.key || '').toLowerCase(); if (k !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return false;
  var r = H._R; if (r && r.ginPanel) return false; if (down && !e.repeat) toggle(); return true;
});
document.addEventListener('sj:sound', paint);
