/* 40-gatesky: the gate's sky matches the real time in San Juan (AST = UTC-4, no daylight saving).
   Dawn / day / dusk / night gradients, the sun moving along an arc between real sunrise and sunset (NOAA formula for
   San Juan's lat/lng), and at night the moon in its actual phase with a few stars. Plus one line of copy.
   Test overrides: ?skyt=21:30 (fake AST time) or ?sky=dawn|day|dusk|night. */
var SJ = window.SJ; if (!SJ) return;
var gate = document.getElementById('gate'); if (!gate) return;
var skyEl = gate.querySelector('.gate-sky'), sun = gate.querySelector('.gate-sun'); if (!skyEl) return;
var LAT = 18.45, LNG = -66.06, R = Math.PI / 180;

/* ---------- astronomy (good to a couple of minutes, which is plenty for a gradient) ---------- */
function sunTimes(d) {
  var start = Date.UTC(d.getUTCFullYear(), 0, 0), N = Math.floor((d - start) / 864e5);
  var g = 2 * Math.PI / 365 * (N - 1);
  var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  var ha = Math.acos(Math.cos(90.833 * R) / (Math.cos(LAT * R) * Math.cos(decl)) - Math.tan(LAT * R) * Math.tan(decl)) / R;
  /* minutes after UTC midnight → AST minutes */
  return { rise: 720 - 4 * (LNG + ha) - eq - 240, set: 720 - 4 * (LNG - ha) - eq - 240 };
}
function moonPhase(d) { var p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) / 29.530588853; return p - Math.floor(p) } /* 0 new → .5 full → 1 */
function astNow() {
  var d = new Date(), m = /[?&]skyt=(\d\d?):(\d\d)/.exec(location.search);
  var min = ((d.getUTCHours() * 60 + d.getUTCMinutes() - 240) % 1440 + 1440) % 1440;
  if (m) min = (+m[1]) * 60 + (+m[2]);
  return { d: d, min: min };
}
function fmt(min) { var h = Math.floor(min / 60), mm = Math.floor(min % 60), ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap }

/* ---------- layers ---------- */
var layer = document.createElement('div'); layer.className = 'sjsky'; layer.setAttribute('aria-hidden', 'true');
layer.innerHTML = '<div class="sjsky-stars"></div><div class="sjsky-moon"><i></i></div>';
skyEl.insertBefore(layer, skyEl.firstChild);
var moon = layer.querySelector('.sjsky-moon'), shade = moon.querySelector('i');
var cap = document.createElement('p'); cap.className = 'sjsky-cap'; cap.setAttribute('aria-live', 'off');
var gc = document.getElementById('gateCount'); if (gc) gc.parentNode.insertBefore(cap, gc.nextSibling);

function line(phase, min) {
  var t = fmt(min) + ' in San Juan. ';
  if (phase === 'dawn') return t + 'Sunrise. Nobody in this group has seen one on purpose.';
  if (phase === 'day') return t + (min < 720 ? 'Sun\'s up. Beach chairs are free.' : 'Sun\'s out. It\'s always out.');
  if (phase === 'dusk') return t + 'Sunset. Someone take the group photo.';
  /* which night it is (after midnight = the night before), San Juan's cutoff (1 AM Sun–Thu, 2 AM Fri–Sat nights), and La Placita's
     week (Thu–Sat busy, Wed OK, Sun–Tue dead) */
  var dow = new Date(Date.now() - 4 * 3600e3).getUTCDay(), night = min < 240 ? (dow + 6) % 7 : dow, cut = (night === 5 || night === 6) ? 120 : 60;
  var dead = night === 0 || night === 1 || night === 2;
  if (min >= 1260) return t + (dead ? 'La Placita is dead tonight. It usually is, this early in the week.' : 'La Placita is getting started.');
  if (min < cut) return t + (dead ? 'Last call at ' + (cut / 60) + '. La Placita didn\'t bother tonight.' : 'La Placita is still going. Last call at ' + (cut / 60) + '.');
  if (min < 240) return t + 'Bars stopped selling at ' + (cut / 60) + ' AM. The group chat did not.';
  return t + 'On Friday, this is when the airport Uber shows up.';
}
function paint() {
  if (!document.body.contains(gate)) { clearInterval(iv); return }
  var now = astNow(), st = sunTimes(now.d), min = now.min, phase;
  if (min < st.rise - 40 || min > st.set + 40) phase = 'night';
  else if (min < st.rise + 35) phase = 'dawn';
  else if (min > st.set - 40) phase = 'dusk';
  else phase = 'day';
  var force = /[?&]sky=(dawn|day|dusk|night)/.exec(location.search); if (force) phase = force[1];
  gate.classList.remove('sky-dawn', 'sky-day', 'sky-dusk', 'sky-night'); gate.classList.add('sky-' + phase);
  var H = skyEl.clientHeight || 260, W = skyEl.clientWidth || innerWidth;
  /* arc: t=0 at one horizon, 1 at the other; the body sits behind the facades near the ends */
  function arc(t, size) {
    t = Math.max(-0.05, Math.min(1.05, t));
    var x = 0.1 + 0.8 * t, y = 0.78 - Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * 0.66;
    return { left: (x * W - size / 2) + 'px', top: (y * H - size / 2) + 'px' };
  }
  if (phase === 'night') {
    var span = 1440 - (st.set - st.rise), since = (min - st.set + 1440) % 1440;
    var p = arc(since / span, 54); moon.style.left = p.left; moon.style.top = p.top;
    var ph = moonPhase(now.d), d = 54;
    /* shadow disc slides across: covers at new moon, gone at full */
    var off = ph < 0.5 ? -(ph / 0.5) * d : ((1 - ph) / 0.5) * d;
    shade.style.transform = 'translateX(' + off.toFixed(1) + 'px)';
    moon.title = ph < 0.03 || ph > 0.97 ? 'New moon' : Math.abs(ph - 0.5) < 0.03 ? 'Full moon' : (ph < 0.5 ? 'Waxing' : 'Waning');
  } else if (sun) {
    var q = arc((min - st.rise) / (st.set - st.rise), sun.offsetWidth || 150);
    sun.style.left = q.left; sun.style.top = q.top; sun.style.marginLeft = '0';
  }
  cap.textContent = line(phase, min);
}
var iv = setInterval(paint, 30000);
addEventListener('resize', paint);
paint();
