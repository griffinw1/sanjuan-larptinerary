/* 97v-homecut: DESIGN 6.1 Home cut, done from the outside (practical unclaimed a/c/e/f). Nothing is deleted:
   existing nodes are MOVED into closed <details class="vx-fold"> rows (same look as the Now card's "+2 more"), so
   every module that repaints by id/innerHTML keeps working. A MutationObserver re-applies after repaints.
   Folds: 1 Scrub the week · 2 If it rains · 3 Trip readiness · 4 Secrets (ticket, clues, diamond, night sounds;
   the frog-dots card stays visible) · 5 Decided board capped at 4 rows + "See all N". */
var home = document.getElementById('overview'); if (!home) return;
var OPEN = {};                                   /* remember open folds across repaints (per page load) */

function fold(key, nodes, label, meta) {
  nodes = nodes.filter(Boolean); if (!nodes.length) return null;
  var d = home.querySelector('details.vx-fold[data-k="' + key + '"]');
  if (!d) {
    d = document.createElement('details'); d.className = 'vx-fold'; d.dataset.k = key;
    d.innerHTML = '<summary class="tap"><span class="vx-fl"></span><span class="vx-fm"></span></summary><div class="vx-fb"></div>';
    nodes[0].parentNode.insertBefore(d, nodes[0]);
    d.addEventListener('toggle', function () {
      OPEN[key] = d.open;
      if (d.open) window.dispatchEvent(new Event('resize'));   /* let sliders/canvases inside re-measure */
    });
  }
  if (OPEN[key]) d.open = true;
  var body = d.querySelector('.vx-fb');
  nodes.forEach(function (n) { if (n.parentNode !== body) body.appendChild(n) });
  d.querySelector('.vx-fl').textContent = label;
  d.querySelector('.vx-fm').textContent = meta || '';
  return d;
}
function headFor(node, re) {           /* the .sec-head right before a card, if its text matches */
  var h = node && node.previousElementSibling;
  return h && h.classList.contains('sec-head') && (!re || re.test(h.textContent)) ? h : null;
}
function seeAll(db) {
  var btn = db.querySelector('.vx-seeall'), n = db.querySelectorAll('.dc-rows > .dc-row').length, on = db.classList.contains('vx-all');
  if (btn) { btn.textContent = on ? 'Show fewer' : 'See all ' + n; btn.setAttribute('aria-expanded', String(on)) }
}
var busy = false;
function apply() {
  if (busy) return; busy = true;
  try {
    /* 1. Scrub the week (duplicates Now's "Next up") */
    var nu = document.getElementById('nextUp');
    if (nu) fold('scrub', [nu], 'Scrub the week', 'Day by day, hour by hour');

    /* 2. If it rains: the Plan B head + its card inside #homeExtra (re-rendered by the core) */
    var he = document.getElementById('homeExtra');
    if (he) {
      var rh = [].filter.call(he.querySelectorAll(':scope > .sec-head'), function (h) { return /rains/i.test(h.textContent) })[0];
      var rc = rh && rh.nextElementSibling;
      if (rh && rc) { var n = rc.querySelectorAll('li, .rain-i, .row').length; fold('rain', [rh, rc], 'If it rains', n ? n + ' indoor backups' : 'Indoor backups') }
    }

    /* 3. Trip readiness: head + dial card */
    var hy = home.querySelector('.hm-hype');
    if (hy) {
      var pct = (hy.querySelector('.hm-dial') || {}).textContent || '';
      var m = /(\d+)\s*%/.exec(pct);
      fold('ready', [headFor(hy, /ready/i), hy], 'Trip readiness', m ? m[1] + '% ready' : '');
    }

    /* 4. Secrets: everything after the frog-dots card (chip slot, secrets card, diamond, night sounds) */
    var eg = home.querySelector('.eggs-card'), sc = document.getElementById('secretsCard');
    if (eg && sc) {
      var parts = [home.querySelector('.sc-home'), sc, document.getElementById('diamondCard'), home.querySelector('.cq-row')]
        .filter(function (n) { return n && home.contains(n) });
      var cnt = /(\d+)\s*\/\s*(\d+)/.exec((sc.querySelector('.sje-head') || sc).textContent || '');
      var f = fold('secrets', parts, 'Secrets + night sounds', cnt ? cnt[1] + ' / ' + cnt[2] + ' found' : '');
      if (f && f.previousElementSibling !== eg && eg.parentNode === f.parentNode) eg.parentNode.insertBefore(f, eg.nextSibling);
    }

    /* 5. Decided board: 4 rows, then "See all N" (CSS hides the rest until .vx-all) */
    var db = document.getElementById('decidedBoard'), rows = db && db.querySelector('.dc-rows');
    if (rows) {
      var all = rows.querySelectorAll(':scope > .dc-row').length, btn = db.querySelector('.vx-seeall');
      db.classList.toggle('vx-cap', all > 4);
      if (all > 4) {
        if (!btn) {
          btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vx-seeall tap';
          btn.addEventListener('click', function () { var on = db.classList.toggle('vx-all'); seeAll(db); if (!on) db.scrollIntoView({ block: 'nearest' }) });
        }
        if (btn.previousElementSibling !== rows) rows.parentNode.insertBefore(btn, rows.nextSibling);
        seeAll(db);
      } else if (btn) btn.remove();
    }
  } finally { setTimeout(function () { busy = false }, 0) }
}
apply();
var t = 0;
new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; apply() }, 30) })
  .observe(home, { childList: true, subtree: true });
document.addEventListener('sj:tab', function () { if (SJ.cur && SJ.cur() === 'overview') apply() });

/* The tour + search point at the frog card, which stays outside the fold, so they need nothing. If anything asks to
   scroll to a node inside a closed fold (e.g. a search jump to #secretsCard), open it first. */
var _siv = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = function () {
  var f = this.closest && this.closest('details.vx-fold:not([open])'); if (f) f.open = true;
  return _siv.apply(this, arguments);
};
