/* 65-secretchip: the low-key "🐸 3/14" secrets chip (after Aspen's eggs chip). Desktop: in the top bar before the
   countdown. Phones / narrow: a small pill bottom-left, level with the inbox button (which sits bottom-right).
   Tap → a dropdown (bottom sheet on phones): stat tiles, pips, a deadpan note, the next unfound clue (rotates each open),
   "See all clues →". Reads window.SJEggs2 (60-eggs2) and the core's sjEggs; pulses on the 'sj:secret' event. */
var SJ = window.SJ; if (!SJ) return;
var E = window.SJEggs2; if (!E) return;
var esc = SJ.esc, reduce = !!SJ.reduce;
var $ = function (s, r) { return (r || document).querySelector(s) };
var COQ = ['c1', 'c2', 'c3', 'c4', 'c5'];
var COQCLUE = ['One is in the coquí heading on Home.', 'One is on the welcome screen.', 'One is on the map tab.', 'One hides in a weekday.', 'One is in the footer.'];

function state() {
  var f = E.found(), meta = E.meta(), eg = SJ.LS.get('sjEggs', {}) || {};
  var coq = COQ.map(function (c) { return !!eg[c] });
  return { meta: meta, got: meta.map(function (m) { return f.indexOf(m.id) >= 0 }), coq: coq, n: E.count(), total: E.total };
}

/* ---------- the chip ---------- */
var chip = document.createElement('button');
chip.type = 'button'; chip.className = 'sc-chip tap'; chip.setAttribute('aria-haspopup', 'dialog'); chip.setAttribute('aria-expanded', 'false');
chip.innerHTML = '<span class="sc-f" aria-hidden="true">🐸</span><b class="sc-n">0/14</b>';
var nc = $('#navCount'), tr = $('.top-right');
var wide = matchMedia('(min-width:1100px)');
/* Never floating over content. Three homes, best first:
   'bar'  : its own chip in the top bar (wide screens where the section tabs still fit)
   'pill' : a segment inside the countdown pill ("95d · 🐸4"), when the pill is showing (≥380px)
   'home' : an in-flow row above the Secrets card on Home (tiny phones, where the core hides the pill) */
var days = document.createElement('span'); days.className = 'sc-days';
var homeSlot = document.createElement('div'); homeSlot.className = 'sc-home';
var mode = '';
function compactDays() {
  var now = Date.now(), s = Date.parse(SJ.T.countdown.start), e = Date.parse(SJ.T.countdown.end);
  if (now < s) { var ms = s - now; return ms >= 864e5 ? Math.floor(ms / 864e5) + 'd' : Math.max(1, Math.floor(ms / 36e5)) + 'h'; } // floor: matches the gate board + Now card
  if (now < e) return 'Day ' + Math.floor((now - s) / 864e5);
  return '👋';
}
function setMode(m) {
  mode = m;
  chip.classList.toggle('in-pill', m === 'pill'); chip.classList.toggle('in-home', m === 'home');
  if (nc) nc.classList.toggle('sc-has', m === 'pill');
  if (m === 'bar') tr.insertBefore(chip, nc && nc.parentNode === tr ? nc : tr.firstChild);
  else if (m === 'pill') { if (days.parentNode !== nc) nc.appendChild(days); nc.appendChild(chip); days.textContent = compactDays() }
  else {
    var sc = document.getElementById('secretsCard'), anchor = sc || $('.eggs-card');
    if (anchor && homeSlot.parentNode !== anchor.parentNode) anchor.parentNode.insertBefore(homeSlot, sc || anchor.nextSibling);
    homeSlot.appendChild(chip);
  }
  paintChip();
}
function place() {
  if (!tr) return setMode('home');
  if (wide.matches) {
    setMode('bar');
    var dt = document.getElementById('dtabs');
    if (!dt || dt.scrollWidth <= dt.clientWidth + 1) return;
  }
  if (nc && getComputedStyle(nc).display !== 'none') return setMode('pill');
  setMode('home');
}
var rt = 0; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(place, 150) });
setInterval(function () { if (mode === 'pill') days.textContent = compactDays() }, 60000);
function paintChip() {
  var s = state(), D = window.SJDiamond, dm = !!(D && D.on());
  if (dm) s = { n: D.count(), total: D.total };
  $('.sc-f', chip).textContent = dm ? '💎' : '🐸';
  $('.sc-n', chip).textContent = mode === 'pill' ? String(s.n) : s.n + '/' + s.total;
  chip.setAttribute('aria-label', (dm ? 'Modo Diamante: ' : 'Secrets: ') + s.n + ' of ' + s.total + ' found');
  chip.classList.toggle('gold', !dm && s.n >= s.total);
  chip.classList.toggle('dia', dm); chip.classList.toggle('dev', dm && D.dev());
}
place();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

/* ---------- the dropdown ---------- */
var drop = document.createElement('div'); drop.className = 'sc-drop'; drop.setAttribute('role', 'dialog'); drop.setAttribute('aria-label', 'Secrets'); drop.hidden = true;
var bg = document.createElement('div'); bg.className = 'sc-bg'; bg.hidden = true;
document.body.appendChild(bg); document.body.appendChild(drop);
var clueIx = 0;
function note(n, t) {
  if (n === 0) return 'Nothing yet. They\'re not hiding that well.';
  if (n < 4) return 'A start. Most people stop here.';
  if (n < 9) return 'Halfway-ish. Keep poking things.';
  if (n < t) return 'Close. The last few are the annoying ones.';
  return 'All of them. Nobody asked you to, and yet.';
}
function renderDiamond(D) {
  var n = D.count(), f = D.countKind('f'), sg = D.countKind('s'), c = D.nextClue(), items = D.items();
  var pips = items.map(function (it, i) { return (i === 15 ? '<span class="sc-sep"></span>' : '') + '<i class="' + (D.has(it.id) ? 'on ' : '') + (it.kind === 'f' ? 'd' : 'ds') + '"></i>' }).join('');
  drop.innerHTML = '<div class="sc-grab" aria-hidden="true"></div><div class="sc-k">Modo Diamante · ' + n + ' of ' + D.total + (D.dev() ? ' · dev' : '') + '</div>' +
    '<div class="sc-stats dia"><div><b>' + f + '<i>/15</i></b><span>Diamond coquís</span></div><div><b>' + sg + '<i>/15</i></b><span>Diamond secrets</span></div><div class="' + (n >= D.total ? 'dia' : '') + '"><b>' + (n >= D.total ? '💎' : '🔒') + '</b><span>Diamond card</span></div></div>' +
    '<div class="sc-pips dia" aria-hidden="true">' + pips + '</div>' +
    '<p class="sc-note">' + esc(n === 0 ? 'Zero. These ones actually hide.' : n < 8 ? 'Harder than the first set. On purpose.' : n < 20 ? 'Deep in it now. Nobody will ask how.' : n < D.total ? 'The last ones are mean. Ask around.' : 'All 30. All 44. Go outside.') + '</p>' +
    (c ? '<div class="sc-clue"><small>Riddle · ' + c.i + ' of ' + c.of + (c.kind === 'f' ? ' · frog' : ' · secret') + '</small>' + esc(c.text) + '</div>' : c === null ? '<div class="sc-clue"><small>Blind</small>The last three have no clues until someone else finds them.</div>' : '<div class="sc-clue"><small>Done</small>Your Diamond card is on Home.</div>') +
    '<button class="sc-all tap" type="button">See all clues <span aria-hidden="true">→</span></button>';
}
function render() {
  var D = window.SJDiamond; if (D && D.on()) return renderDiamond(D);
  var s = state(), cq = s.coq.filter(Boolean).length, sg = s.got.filter(Boolean).length;
  var unfound = [];
  s.meta.forEach(function (m, i) { if (!s.got[i]) unfound.push(m.clue) });
  s.coq.forEach(function (g, i) { if (!g) unfound.push(COQCLUE[i]) });
  var clue = unfound.length ? unfound[clueIx % unfound.length] : null;
  var pips = s.coq.map(function (g) { return '<i class="' + (g ? 'on c' : 'c') + '"></i>' }).join('') + '<span class="sc-sep"></span>' + s.got.map(function (g) { return '<i class="' + (g ? 'on' : '') + '"></i>' }).join('');
  drop.innerHTML = '<div class="sc-grab" aria-hidden="true"></div><div class="sc-k">Secrets · ' + s.n + ' of ' + s.total + '</div>' +
    '<div class="sc-stats"><div><b>' + cq + '<i>/5</i></b><span>Coquís</span></div><div><b>' + sg + '<i>/' + s.meta.length + '</i></b><span>Secrets</span></div><div class="' + (s.n >= s.total ? 'gold' : '') + '"><b>' + (s.n >= s.total ? '🎟️' : '🔒') + '</b><span>Golden Ticket</span></div></div>' +
    '<div class="sc-pips" aria-hidden="true">' + pips + '</div>' +
    '<p class="sc-note">' + esc(note(s.n, s.total)) + '</p>' +
    (clue ? '<div class="sc-clue"><small>Try this' + (unfound.length > 1 ? ' · ' + ((clueIx % unfound.length) + 1) + ' of ' + unfound.length : '') + '</small>' + esc(clue) + '</div>' : '<div class="sc-clue"><small>Done</small>Golden Ticket\'s on Home. Gold mode is in there too.</div>') +
    '<button class="sc-all tap" type="button">See all clues <span aria-hidden="true">→</span></button>';
}
function position() {
  if (innerWidth < 760) { drop.classList.add('sheet'); drop.style.left = drop.style.top = ''; return }
  drop.classList.remove('sheet');
  var r = chip.getBoundingClientRect(), w = drop.offsetWidth || 320;
  var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
  if (r.bottom + drop.offsetHeight + 20 > innerHeight) { drop.style.left = left + 'px'; drop.style.top = Math.max(12, r.top - drop.offsetHeight - 10) + 'px' }
  else { drop.style.left = left + 'px'; drop.style.top = (r.bottom + 10) + 'px' }
}
function open() {
  render(); drop.hidden = false; bg.hidden = false; chip.setAttribute('aria-expanded', 'true');
  position(); requestAnimationFrame(function () { drop.classList.add('on'); bg.classList.add('on') });
  clueIx++; SJ.buzz(6);
}
function close() {
  if (drop.hidden) return;
  drop.classList.remove('on'); bg.classList.remove('on'); chip.setAttribute('aria-expanded', 'false');
  setTimeout(function () { if (!drop.classList.contains('on')) { drop.hidden = true; bg.hidden = true } }, reduce ? 0 : 200);
}
chip.addEventListener('click', function (e) { e.stopPropagation(); drop.hidden ? open() : close() });
bg.addEventListener('click', close);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() });
addEventListener('resize', function () { if (!drop.hidden) position() });
drop.addEventListener('click', function (e) {
  if (!e.target.closest('.sc-all')) return;
  close(); SJ.buzz(8); SJ.go('overview');
  setTimeout(function () {
    var D = window.SJDiamond, c = D && D.on() && document.getElementById('diamondCard') || document.getElementById('secretsCard'); if (!c) return;
    var d = c.querySelector('details'); if (d) d.open = true;
    var y = c.getBoundingClientRect().top + scrollY - 80; window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    if (window.SJSearch) window.SJSearch.pulse(c);
  }, 60);
});
/* swipe the sheet down to close */
var sy = null;
drop.addEventListener('touchstart', function (e) { sy = e.touches[0].clientY }, { passive: true });
drop.addEventListener('touchend', function (e) { if (sy != null && e.changedTouches[0].clientY - sy > 60) close(); sy = null });

/* ---------- live updates ---------- */
function bump() {
  paintChip(); if (!drop.hidden) render();
  if (reduce) return;
  chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
}
document.addEventListener('sj:secret', bump);
document.addEventListener('sj:diamond', bump);
document.addEventListener('sj:diamond-mode', function () { paintChip(); if (!drop.hidden) render() });
document.addEventListener('click', function (e) { if (e.target.closest('.coqui,.svgcoqui')) setTimeout(bump, 120) }, true);
document.addEventListener('sj:who', function () { paintChip(); close() });
