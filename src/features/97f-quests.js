/* 97f-quests: "Your 4 before Mar 6" (spec'd as 5; Pay Noah is left to the Now card above, but still gates READY). Home, right under the Your trip card. Every row fills itself from state the site
   already has (no manual ticks) and taps to where you fix it:
     1 Pay Noah (same rule as Your number / the fridge sticky)   2 Vote on every plan (SJ.votes)
     3 Dinner vote (sjDinnerVote)   4 Pack your bag (outfits suitcase not the untouched starter)
     5 Walk to the beach (reached the water once in the 3D beach walk; flag `_beach` in sjFinds)
   Done rows fold into "N done". All done → a READY stamp lands on the card once (per person per device). Guests: hidden. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, LS = SJ.LS, esc = SJ.esc;
var card = document.createElement('div'); card.className = 'card fq-card'; card.id = 'sjQuests'; card.hidden = true;
var showDone = false;

function me() { return SJ.who && SJ.who() }
function paid(s) {
  if ((LS.get('sjTicks', {}) || {}).payback) return true;
  var C = T.house && T.house.costs, share = 0; if (!C) return false;
  C.rows.forEach(function (r) { if (/house share/i.test(r.label)) share = r.low });
  var sum = 0; try { if (window.SJMoney) SJMoney.entries().forEach(function (e) { if (e.k === 's' && e.p === s && e.st !== 'denied' && e.w !== '*' && e.w.indexOf('noah') >= 0) sum += e.a }) } catch (x) { }
  return share > 0 && sum >= Math.round(share * 100) - 1;
}
function share() { var C = T.house && T.house.costs, v = 0; if (C) C.rows.forEach(function (r) { if (/house share/i.test(r.label)) v = r.low }); return v }
function rows(s) {
  var out = [];
  /* Pay Noah isn't a row: the Now card at the top of Home already owns it. It still gates READY (see render). */
  var V = (SJ.votes && SJ.votes()) || {}, mine = V[s] || {}, open = (T.activities || []).filter(function (a) { return a.status === 'vote' });
  var left = open.filter(function (a) { return mine[a.id] == null }).length;
  out.push({ id: 'vote', t: left ? 'Vote on every plan · ' + left + ' left' : 'Vote on every plan', ok: !left, go: 'plans' });
  var dv = (LS.get('sjDinnerVote', {}) || {})[s];
  out.push({ id: 'dinner', t: 'Dinner vote: pick how fancy', ok: !!(dv && Object.keys(dv).length), go: 'dinner' });
  var bag = false; try { bag = !!(window.SJFit && SJFit.enc(SJFit.rec(s)) !== 'bp') } catch (x) { }
  out.push({ id: 'bag', t: 'Pack your bag (Packing tab)', ok: bag, go: 'bag' });
  var f = (LS.get('sjFinds', {}) || {})[s] || {};
  out.push({ id: 'beach', t: 'Walk to the beach in 3D (438 m)', ok: !!f._beach, go: 'beach' });
  return out;
}
function render() {
  var s = me(), you = document.getElementById('youCard');
  if (!you) return;
  if (card.parentNode !== you.parentNode || card.previousElementSibling !== you) you.parentNode.insertBefore(card, you.nextSibling);
  if (!s) { card.hidden = true; card.innerHTML = ''; return }
  var R = rows(s), done = R.filter(function (r) { return r.ok }), todo = R.filter(function (r) { return !r.ok }), payOk = s === 'noah' || paid(s), all = !todo.length && payOk;
  var ready = LS.get('sjQuestsReady', {}) || {}, land = all && !ready[s];
  card.hidden = false;
  card.innerHTML = '<div class="fq-h"><div><div class="eyebrow">Before Mar 6</div><h3>Your ' + R.length + '</h3></div>' + (all ? '' : '<span class="fq-n">' + done.length + '/' + R.length + '</span>') + '</div>' +
    (all ? '<p class="fq-all">All set. See you in San Juan.</p>' : !todo.length ? '<p class="fq-all">Last one: pay Noah, top of this page.</p>' : '<ul class="fq-l">' + todo.map(function (r) { return li(r) }).join('') + '</ul>') +
    (done.length && todo.length ? '<button type="button" class="fq-done tap" data-fqd aria-expanded="' + showDone + '">' + done.length + ' done ' + (showDone ? '▴' : '▾') + '</button>' +
      (showDone ? '<ul class="fq-l dn">' + done.map(function (r) { return li(r) }).join('') + '</ul>' : '') : '') +
    (all ? '<span class="fq-stamp' + (land && !SJ.reduce ? ' land' : '') + '" aria-label="Ready">READY</span>' : '');
  if (land) { ready[s] = Date.now(); LS.set('sjQuestsReady', ready); SJ.buzz && SJ.buzz([10, 40, 20]) }
}
function li(r) {
  return '<li><button type="button" class="fq-r tap' + (r.ok ? ' ok' : '') + '" data-fq="' + r.go + '"><span class="fq-b" aria-hidden="true"></span><span class="fq-t">' + esc(r.t) + '</span>' + (r.ok ? '' : '<span class="fq-go" aria-hidden="true">›</span>') + '</button></li>';
}
card.addEventListener('click', function (e) {
  if (e.target.closest('[data-fqd]')) { showDone = !showDone; render(); return }
  var b = e.target.closest('[data-fq]'); if (!b) return; SJ.buzz && SJ.buzz(6);
  var g = b.dataset.fq;
  if (g === 'money' || g === 'plans') return SJ.go(g);
  if (g === 'dinner') { SJ.go('plans'); setTimeout(function () { var d = document.getElementById('dinnerVote'); if (d) d.scrollIntoView({ block: 'start', behavior: SJ.reduce ? 'auto' : 'smooth' }) }, 120); return }
  if (g === 'bag') { if (window.SJFit) SJFit.open('bag'); else SJ.go('packing'); return }
  if (g === 'beach') { if (window.SJBridge) SJBridge.walkIn('b'); else SJ.go('lodging') }
});

/* the beach flag: set the first time you reach the water in the 3D beach walk (tour stop or free walk) */
function hook(rec) {
  var W = rec.walk; if (!W || !W.beach || !rec.beach) return false;
  var s = me() || 'guest', at = W.mode === 'free' ? (rec.beach.project(W.u, W.v).s >= 434) : (rec.beach.stops[W.i] && rec.beach.stops[W.i].id === 'water');
  if (!at) return false;
  var F = LS.get('sjFinds', {}) || {}; F[s] = F[s] || {}; if (F[s]._beach) return false;
  F[s]._beach = Date.now(); LS.set('sjFinds', F); render(); return false;
}
var tries = 0, iv = setInterval(function () { if (window.SJHouse3D && SJHouse3D.hook) { clearInterval(iv); SJHouse3D.hook(hook) } else if (++tries > 40) clearInterval(iv) }, 250);

var q = 0; function soon() { if (q) return; q = 1; setTimeout(function () { q = 0; render() }, 60) }
['sj:who', 'sj:votes', 'sj:tab', 'sj:ready', 'sj:find', 'sj:gate-closed'].forEach(function (ev) { document.addEventListener(ev, soon) });
document.addEventListener('visibilitychange', function () { if (!document.hidden) soon() });
render(); setTimeout(render, 600);
window.SJQuests = { render: render, rows: function () { return me() ? rows(me()) : [] } };
