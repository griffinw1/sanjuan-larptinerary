/* 97f-gatewin: 12 windows on the gate street, one per person. Overlay layer inside the facade row (moves with its parallax),
   positioned from #facadeSvg's own window rects; the SVG itself is never edited, and windows near the c2 coquí or a diamond
   frog are skipped. Yours (SJ.who) is the most central visible window: lit in your colour at night, a flower box in your
   colour by day. Tap a window: the shutters swing open, that person leans out, and a line under the title says where they're
   sleeping (house.json layout, all tentative). Tap again to close. Guests: "Is this you?" + their name chip pulses.
   On phones only the visible windows are used (fewer than 12 fit). No storage. */
var SJ = window.SJ; if (!SJ) return;
var gate = document.getElementById('gate'); if (!gate) return;
var svg = gate.querySelector('#facadeSvg'), row = svg && svg.closest('.facades'); if (!row) return;
var T = SJ.T, esc = SJ.esc, PEOPLE = (T.people || []).slice(0, 12);
var layer = document.createElement('div'); layer.className = 'gw-layer'; row.appendChild(layer);
var line = null, openSlug = null;

function night() { return document.documentElement.getAttribute('data-theme') === 'dark' || gate.classList.contains('sky-night') }
function roomOf(p) {
  var L = T.house_layout; if (!L || !L.floors) return null; var n = String(p.name).toLowerCase(), hit = null;
  L.floors.forEach(function (f) { f.rooms.forEach(function (r) {
    var w = r.who; if (Array.isArray(w)) w = w.map(function (x) { return (SJ.PBY && SJ.PBY[x] && SJ.PBY[x].name) || x }).join(', ');
    var names = String(w || '').replace(/\(.*?\)/g, '').split(/\s*(?:,|\+|&| and )\s*/).map(function (x) { return x.trim().toLowerCase() });
    /* the site's words: "Upstairs Room 3", like the bed tags, floor plan and walk captions */
    var fl = /second|upper|2/i.test(f.name + f.id) ? 'Upstairs' : 'Downstairs';
    if (!hit && names.indexOf(n) >= 0) hit = fl + ' ' + r.name + (r.beds ? ' (' + r.beds.replace(/\s*\(.*?\)/g, '') + ')' : '');
  }) });
  return hit;
}
function blockers() {
  var out = []; [].forEach.call(svg.querySelectorAll('[data-egg],[data-dfrog]'), function (el) { var b = el.getBoundingClientRect(); if (b.width) out.push(b) });
  return out;
}
function layout() {
  var rr = row.getBoundingClientRect(), sk = gate.querySelector('.gate-sky').getBoundingClientRect(); if (!rr.width) return;
  var bl = blockers(), wins = [];
  [].forEach.call(svg.querySelectorAll('rect'), function (r) {
    if (r.getAttribute('rx') !== '11' || +r.getAttribute('width') !== 22 || r.classList.contains('dm-win')) return;
    var b = r.getBoundingClientRect();
    if (b.left < sk.left + 4 || b.right > sk.right - 4 || b.top < sk.top) return;
    if (bl.some(function (k) { return !(k.right < b.left - 14 || k.left > b.right + 14 || k.bottom < b.top - 14 || k.top > b.bottom + 14) })) return;
    wins.push(b);
  });
  var cx = sk.left + sk.width / 2;
  wins.sort(function (a, b) { return Math.abs(a.left + a.width / 2 - cx) - Math.abs(b.left + b.width / 2 - cx) });
  wins = wins.slice(0, PEOPLE.length);
  var me = SJ.who && SJ.who(), order = PEOPLE.slice();
  if (me) { var mi = order.findIndex(function (p) { return p.slug === me }); if (mi > 0) order.unshift(order.splice(mi, 1)[0]) }
  var nt = night();
  layer.innerHTML = wins.map(function (b, i) {
    var p = order[i], mine = p.slug === me, op = p.slug === openSlug;
    /* the button is a 44 px box centred on the window (tap target); the window art inside is the real window size */
    var bw = Math.max(44, b.width), bh = Math.max(44, b.height), cx0 = b.left - rr.left + b.width / 2, cy0 = b.top - rr.top + b.height / 2;
    var st = 'left:' + (cx0 - bw / 2).toFixed(1) + 'px;top:' + (cy0 - bh / 2).toFixed(1) + 'px;width:' + bw.toFixed(1) + 'px;height:' + bh.toFixed(1) + 'px;--ww:' + b.width.toFixed(1) + 'px;--wh:' + b.height.toFixed(1) + 'px;--pc:' + (p.color || '#888');
    return '<button type="button" class="gw-w tap' + (mine ? ' me' : '') + (op ? ' open' : '') + (nt ? ' nt' : '') + '" data-gw="' + p.slug + '" style="' + st + '" aria-label="' + esc(p.name) + '\'s window" aria-pressed="' + op + '">' +
      '<span class="gw-win"><span class="gw-in"></span><i class="gw-s l"></i><i class="gw-s r"></i>' + (mine ? '<i class="gw-box"></i>' : '') + '</span>' +
      '<span class="gw-n">' + (SJ.avatar ? SJ.avatar(p, 'gw-av') : '') + esc(p.name) + '</span></button>';
  }).join('');
}
function say(t) {
  if (!line) { var sub = gate.querySelector('.gate-sub'); if (!sub) return; line = document.createElement('p'); line.className = 'gw-line'; line.setAttribute('aria-live', 'polite'); sub.parentNode.insertBefore(line, sub.nextSibling) }
  line.textContent = t || ''; line.classList.toggle('on', !!t);
}
layer.addEventListener('click', function (e) {
  var b = e.target.closest('[data-gw]'); if (!b) return; e.stopPropagation();
  var s = b.dataset.gw, p = SJ.PBY && SJ.PBY[s]; if (!p) return;
  SJ.buzz && SJ.buzz(6);
  if (openSlug === s) { openSlug = null; b.classList.remove('open'); b.setAttribute('aria-pressed', 'false'); say(''); return }
  var prev = layer.querySelector('.gw-w.open'); if (prev) { prev.classList.remove('open'); prev.setAttribute('aria-pressed', 'false') }
  openSlug = s; b.classList.add('open'); b.setAttribute('aria-pressed', 'true');
  var me = SJ.who && SJ.who(), room = roomOf(p);
  if (!me) {
    say(p.name + '? Is this you? Tap your name below.');
    var chip = gate.querySelector('.who-b[data-slug="' + s + '"]');
    if (chip) { chip.scrollIntoView({ block: 'center', behavior: SJ.reduce ? 'auto' : 'smooth' }); chip.classList.remove('gw-pulse'); void chip.offsetWidth; chip.classList.add('gw-pulse') }
    return;
  }
  say(room ? (s === me ? 'You · ' : p.name + ' · ') + room + ' · tentative' : p.name + ' · no room in the plan yet');
});
var q = 0; function soon() { if (q) return; q = 1; setTimeout(function () { q = 0; if (gate.isConnected) layout() }, 80) }
layout(); setTimeout(layout, 400);
new MutationObserver(soon).observe(svg, { childList: true });
new MutationObserver(soon).observe(gate, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('resize', soon);
document.addEventListener('sj:who', soon);
window.SJGateWin = { layout: layout, open: function (s) { var b = layer.querySelector('[data-gw="' + s + '"]'); if (b) b.click() } };
