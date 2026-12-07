/* 85-food: restaurant details + "private room / good for 12" badges + a filter on the Food tab.
   Data: SJ.T.restaurant_details (from data/restaurant_details.json, merged by _dev/build.py).
   Adds a details block to every Food card (.fitem) and to meal stops on the Days tab, matched by name. */
var SJ = window.SJ; if (!SJ || !SJ.T.restaurant_details) return;
var D = SJ.T.restaurant_details, esc = SJ.esc;
var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') };
var base = function (s) { return norm(String(s || '').split('(')[0]) };
var KEYS = Object.keys(D).map(function (k) { return { k: k, n: norm(k), b: base(k) } });
function find(name) {
  var n = norm(name), b = base(name); if (!b) return null;
  for (var i = 0; i < KEYS.length; i++) { if (KEYS[i].n === n || KEYS[i].b === b) return D[KEYS[i].k] }
  for (var j = 0; j < KEYS.length; j++) { var kb = KEYS[j].b; if (kb.length > 4 && (n.indexOf(kb) >= 0 || b.indexOf(kb) >= 0)) return D[KEYS[j].k] }
  return null;
}
/* Curated by hand from restaurant_details.json (keyword guessing got "no private room" wrong). Edit these lists to change badges. */
var PRIVATE = ['vianda', 'mariopagan', 'maro', 'elmasalla', 'elasador'];
var FOR12 = PRIVATE.concat(['santaella', 'casitamiramar', 'elasador', 'lacuevadelmar', 'laplacitadesanturce', 'cocinaalfondo']);
var SMALL = ['cuicuiviejosanjuan', 'manzanadejava', 'furtivospeakeasy', 'caferegina', 'spiga', 'lucia', 'luciapatisseriecafe'];
function keyOf(d) { for (var k in D) if (D[k] === d) return base(k); return '' }
function tags(d) {
  var g = (d.groups || '') + ' ' + (d.good_to_know || ''), out = [], k = keyOf(d);
  if (PRIVATE.indexOf(k) >= 0) out.push(['private', 'Private room']);
  if (FOR12.indexOf(k) >= 0) out.push(['twelve', 'Good for 12']);
  if (/walk-?in/i.test((d.book && d.book.method) || '') || /walk-?in/i.test(g)) out.push(['walkin', 'Walk-in']);
  if (/no reservations|doesn.t take reservations|takes no reservations/i.test(g + ' ' + (d.hours || ''))) out.push(['norez', '⚠️ No reservations']);
  if (SMALL.indexOf(k) >= 0) out.push(['small', '🤏 Tight for 12: call or split tables']);
  return out;
}
function block(d, compact) {
  var t = tags(d), bk = d.book || {};
  var rows = [];
  if (d.hours) rows.push(['Hours', d.hours]);
  if (d.groups) rows.push(['Groups', d.groups]);
  if (d.dress) rows.push(['Dress', d.dress]);
  if (d.order && d.order.length && compact) rows.push(['Order', d.order.join(' · ')]); /* food cards already show an Order line */
  if (d.good_to_know) rows.push(['Tip', d.good_to_know]);
  var links = '';
  if (d.menu_url) links += '<a class="lk tap" href="' + esc(d.menu_url) + '" target="_blank" rel="noopener">Menu ↗</a>';
  var mi = d.menu_images || [];
  if (mi.length) links += '<button class="lk tap" data-lb="' + esc(mi[0].file) + '" data-cap="' + esc('Menu' + (d.menu_seen ? ' (' + d.menu_seen + ')' : '') + ' · ' + (mi[0].credit || '')) + '">Menu photo' + (mi.length > 1 ? 's (' + mi.length + ')' : '') + '</button>';
  if (!d.menu_url && !mi.length && d.menu_note) rows.unshift(['Menu', d.menu_note]);
  if (mi.length > 1) rows.unshift(['Menu', '<menu>' + mi.map(function (m, i) { return '<button class="rd-mi tap" data-lb="' + esc(m.file) + '" data-cap="' + esc('Menu ' + (i + 1) + ' · ' + (m.credit || '')) + '"><img loading="lazy" src="' + esc(m.file) + '" alt="Menu page ' + (i + 1) + '"></button>' }).join('') + '</menu>']);
  if (bk.url) links += '<a class="lk tap" href="' + esc(bk.url) + '" target="_blank" rel="noopener">' + esc(bk.method && !/phone/i.test(bk.method) ? 'Book on ' + bk.method : 'Book') + ' ↗</a>';
  else if (bk.method && !/walk/i.test(bk.method)) links += '<span class="chip">' + esc(/walk/i.test(bk.method) ? 'Walk-in' : 'Book by ' + bk.method) + '</span>';
  if (d.address) links += '<a class="lk tap" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.address) + '" target="_blank" rel="noopener">Map ↗</a>';
  return '<div class="rd' + (compact ? ' rd-c' : '') + '">' +
    (t.length ? '<div class="rd-tags">' + t.map(function (x) { return '<span class="rd-tag rd-' + x[0] + '">' + x[1] + '</span>' }).join('') + '</div>' : '') +
    (d.beli ? '<div class="rd-beli"><b class="' + (d.beli.avg >= 8.5 ? 'hi' : d.beli.avg >= 7.5 ? 'mid' : 'lo') + '">' + Number(d.beli.avg).toFixed(1) + '</b> Beli · ' + esc(d.beli.n) + ' ratings</div>' : '') +
    (d.price ? '<div class="rd-price">' + esc(d.price) + (d.verified === false ? ' <span class="rd-unv">unconfirmed</span>' : '') + '</div>' : '') +
    (links ? '<div class="rd-links">' + links + '</div>' : '') +
    (rows.length ? '<details class="rd-more"><summary>Hours, groups, what to order</summary>' + rows.map(function (r) { var v = String(r[1]), raw = v.indexOf('<menu>') === 0; return '<div class="rd-row"><span>' + r[0] + '</span><span' + (raw ? ' class="rd-mis"' : '') + '>' + (raw ? v.replace(/^<menu>|<\/menu>$/g, '') : esc(v)) + '</span></div>' }).join('') + '</details>' : '') +
    '</div>';
}
function decorate() {
  /* Food tab cards */
  document.querySelectorAll('#food .fitem').forEach(function (card) {
    if (card.querySelector('.rd')) return; var h = card.querySelector('h4'); var d = h && find(h.textContent); if (!d) return;
    card.insertAdjacentHTML('beforeend', block(d, false));
    /* the price lives in .rd-price now (with "unconfirmed"); don't print it twice in the subtitle */
    var sb = card.querySelector(':scope > .sub');
    if (sb && d.price) { var segs = sb.textContent.split(/\s+\u00b7\s+/), keep = segs.filter(function (x) { return !/\$/.test(x) }); if (keep.length < segs.length) sb.textContent = keep.join(' \u00b7 ') }
    card.dataset.rtags = tags(d).map(function (x) { return x[0] }).join(' ');
  });
  /* meal / bar stops on the Days tab */
  document.querySelectorAll('#days li.stop[id] .bd').forEach(function (bd) {
    if (bd.querySelector('.rd')) return; var h = bd.querySelector('h4'); if (!h) return;
    var title = h.textContent.replace(/^(dinner|lunch|breakfast|brunch|drinks|coffee|dessert|big dinner|early dinner)\s*:\s*/i, '');
    var d = find(title); if (!d) return;
    var anchor = bd.querySelector('.mine'); var html = block(d, true);
    if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else bd.insertAdjacentHTML('beforeend', html);
  });
  filterBar();
}
function filterBar() {
  var wrap = document.getElementById('foodWrap'); if (!wrap || wrap.querySelector('.rd-filter')) return;
  var NIGHTS = (SJ.T.food || {}).nights || [];
  /* current-plan places already have their own night card right below the lead: list only the backups here (no doubles) */
  var priv = Object.keys(D).filter(function (k) { return tags(D[k]).some(function (t) { return t[0] === 'private' }) })
    .filter(function (k) { var nm = k.replace(/\s*\(.*\)$/, ''); return !NIGHTS.some(function (n) { return base(n.name) === base(nm) }) });
  var bar = document.createElement('div'); bar.className = 'rd-filter';
  bar.innerHTML = '<div class="card rd-privcard"><div class="eyebrow">For 12 of us</div><h3 style="margin:.1em 0 .3em">Backups with a private room</h3>' +
    '<p class="soft" style="margin:0 0 10px">If the vote kills a current pick or the room is taken. One table, our own room, nobody shushing us.</p><div class="rd-privlist">' +
    /* full cards (photos + details + drive/walk) for every private-room place, including ones with no Food card of their own */
    priv.map(function (k) {
      var d = D[k], nm = k.replace(/\s*\(.*\)$/, ''), RP = SJ.T.restaurant_photos || {}, ph = (RP[k] || []).slice(0, 3);
      var night = ((SJ.T.food || {}).nights || []).filter(function (n) { return base(n.name) === base(nm) })[0];
      return '<div class="card fitem rd-pvcard" data-rtags="private twelve">' + (night ? '<span class="pill later" style="margin-bottom:6px">Current plan · ' + esc(night.dow) + ' Mar ' + esc(night.dnum) + ' · vote open</span>' : '<span class="pill later" style="margin-bottom:6px">Backup</span>') +
        '<h4>' + esc(nm) + '</h4><div class="sub">' + esc(d.area || '') + '</div>' +
        (ph.length ? '<div class="ostrip">' + ph.map(function (p) { return '<figure class="oph tap" data-lb="' + esc(p.file) + '" data-cap="' + esc(nm + ' · ' + (p.credit || '')) + '"><img loading="lazy" src="' + esc(p.file) + '" alt="' + esc(p.alt || nm) + '"></figure>' }).join('') + '</div>' : '') + '</div>';
    }).join('') + '</div></div>' +
    '<div class="rd-chips" role="group" aria-label="Filter places"><button class="tap on" data-rf="all">All</button><button class="tap" data-rf="private">Private room</button><button class="tap" data-rf="twelve">Good for 12</button><button class="tap" data-rf="walkin">Walk-in</button></div>';
  /* after the current-plan night cards (Vianda / Mario Pagán), so the plan reads first and backups second */
  var head = wrap.querySelector('.sec-head'), first = head && head.nextElementSibling && head.nextElementSibling.classList.contains('nights') ? head.nextElementSibling : head;
  if (first) first.parentNode.insertBefore(bar, first.nextSibling); else wrap.prepend(bar);
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rf]'); if (!b) return; SJ.buzz(6);
    bar.querySelectorAll('[data-rf]').forEach(function (x) { x.classList.toggle('on', x === b) });
    var f = b.dataset.rf;
    document.querySelectorAll('#food .fitem').forEach(function (c) {
      var show = f === 'all' || (' ' + (c.dataset.rtags || '') + ' ').indexOf(' ' + f + ' ') >= 0;
      var night = c.closest('.night'); (night || c).style.display = show ? '' : 'none';
    });
  });
}
decorate();
document.addEventListener('sj:tab', function () { setTimeout(decorate, 50) });
new MutationObserver(function () { clearTimeout(decorate._t); decorate._t = setTimeout(decorate, 150) }).observe(document.getElementById('main'), { childList: true, subtree: true });
