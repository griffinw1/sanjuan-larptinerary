/* 97i-play: a Home card that says plainly the house is playable and that there are quests, with one big way in.
   Sits right under "Your 4 before Mar 6" (or the Your trip card). Lists your next 3 open house quests (SJQuest, 97h-sys)
   and how many are done; "Walk in" drops you into the 3D walk (SJBridge.walkIn), "Beach" into the beach walk.
   Guests (no one picked): hidden. */
var SJ = window.SJ; if (!SJ) return;
var esc = SJ.esc;
var card = document.createElement('div'); card.className = 'card pl-card'; card.id = 'sjPlay'; card.hidden = true;

function me() { return SJ.who && SJ.who() }
function quests() {
  var Q = window.SJQuest; if (!Q || !Q.active) return null;
  var st = Q.state() || { done: {} }, ids = [], done = 0;
  try { ids = Q.active() } catch (e) { }
  Object.keys(st.done || {}).forEach(function (id) { if (st.done[id]) done++ });
  return { open: ids.map(function (id) { var d = Q.get(id) || {}; return { id: id, t: d.t || id, hint: d.hint || '' } }), done: done };
}
/* pong leaderboard, top 5 + you (everyone's synced numbers; SJGames.stats) */
var LBR = null, lbAt = 0;
function lbMini() {
  var G = window.SJGames; if (!G || !G.stats) return '';
  if (!LBR || Date.now() - lbAt > 60000) { lbAt = Date.now(); G.stats.board(function (rows) { LBR = rows; soon() }) }
  if (!LBR) return '';
  return lbList('Beer pong leaderboard', 'p', 'r', 5) + lbPerf() + lbList('Pool pong leaderboard', 'q', 'rq', 3);
}
function lbPerf() {
  var R = LBR.filter(function (x) { return x.s && x.s.x && x.s.x.perf }).sort(function (a, b) { return b.s.x.perf - a.s.x.perf }); if (!R.length) return '';
  return '<div class="pl-qh">Perfect games</div><ol class="pl-lb">' + R.map(function (x, i) { return '<li class="' + (x.me ? 'me' : '') + '"><span class="pl-lr">' + (i + 1) + '</span><i style="background:' + esc(x.color || '#888') + '"></i><b>' + esc(x.me ? 'You' : x.name) + '</b><span>' + x.s.x.perf + '</span></li>' }).join('') + '</ol>';
}
function lbList(title, k, rk, n) {   /* table pong and pool pong are separate */
  var R = LBR.map(function (x) { var s = x.s || {}, p = s[k] || {}; return { x: x, r: s[rk] || 0, w: p.w || 0, g: p.g || 0, c: p.c || 0 } }).filter(function (y) { return y.g }).sort(function (a, b) { return b.r - a.r || b.w - a.w });
  if (!R.length) return k === 'q' ? '' : '<div class="pl-qh">' + title + '</div><p class="pl-p">Nobody has played yet. The table is out back.</p>';
  var mi = R.findIndex(function (y) { return y.x.me }), show = R.slice(0, n); if (mi >= n) show.push(R[mi]);
  return '<div class="pl-qh">' + title + '</div><ol class="pl-lb">' + show.map(function (y) { var i = R.indexOf(y);
    return '<li class="' + (y.x.me ? 'me' : '') + '"><span class="pl-lr">' + (i + 1) + '</span><i style="background:' + esc(y.x.color || '#888') + '"></i><b>' + esc(y.x.me ? 'You' : y.x.name) + (y.x.s && y.x.s.x && y.x.s.x.mast ? ' <em class="lb-m">Master</em>' : '') + '</b><span>' + y.w + '–' + (y.g - y.w) + ' · ' + y.c + ' cups</span></li>' }).join('') + '</ol>';
}
function render() {
  var s = me(), anchor = document.getElementById('sjQuests');
  if (!anchor || anchor.hidden) anchor = document.getElementById('youCard');
  if (!anchor) return;
  if (card.previousElementSibling !== anchor) anchor.parentNode.insertBefore(card, anchor.nextSibling);
  if (!s) { card.hidden = true; return }
  var q = quests();
  card.hidden = false;
  card.innerHTML =
    '<div class="pl-h"><div><div class="eyebrow">The game</div><h3>Play the house</h3></div>' +
    (q && q.done ? '<span class="pl-n">' + q.done + ' done</span>' : '') + '</div>' +
    '<p class="pl-p">It\'s a game of the actual house. Walk around, play pong against everybody, do the quests.</p>' +
    (q && q.open.length ? '<div class="pl-qh">Quests</div><ul class="pl-q">' + q.open.map(function (x) {
      return '<li><span class="pl-b" aria-hidden="true"></span><span><b>' + esc(x.t) + '</b>' + (x.hint ? '<i>' + esc(x.hint) + '</i>' : '') + '</span></li>' }).join('') + '</ul>' : '') +
    lbMini() +
    '<div class="pl-go"><button type="button" class="pl-btn pri tap" data-pl="h">Play <span aria-hidden="true">→</span></button>' +
    '<button type="button" class="pl-btn tap" data-pl="b">Walk to the beach</button></div>';
}
card.addEventListener('click', function (e) {
  var b = e.target.closest('[data-pl]'); if (!b) return; SJ.buzz && SJ.buzz(6);
  if (window.SJBridge) SJBridge.walkIn(b.dataset.pl === 'b' ? 'b' : 'h'); else SJ.go && SJ.go('lodging');
});
var q = 0; function soon() { if (q) return; q = 1; setTimeout(function () { q = 0; render() }, 80) }
['sj:who', 'sj:tab', 'sj:quest', 'sj:stats', 'sj:ready', 'sj:find', 'sj:gate-closed', 'sj:sleep'].forEach(function (ev) { document.addEventListener(ev, soon) });
document.addEventListener('visibilitychange', function () { if (!document.hidden) soon() });
render(); setTimeout(render, 700); setTimeout(render, 2000);
window.SJPlay = { render: render };

/* the top bar "Play" button: always one tap from the walk, on every tab, phone and desktop (label folds like Tell Griffin's) */
(function topBtn() {
  var tr = document.querySelector('.topbar .top-right'), who = document.getElementById('whoPill');
  if (!tr || document.getElementById('playBtn')) return;
  var b = document.createElement('button'); b.className = 'talkbtn tap pl-top'; b.id = 'playBtn'; b.type = 'button';
  b.setAttribute('aria-label', 'Play the house game'); b.title = 'Play the house game';
  b.innerHTML = '<svg class="sji" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg><span class="tl-lbl">Play</span>';
  b.addEventListener('click', function () { SJ.buzz && SJ.buzz(6); if (window.SJBridge) SJBridge.walkIn('h'); else SJ.go && SJ.go('lodging') });
  tr.insertBefore(b, who || tr.firstChild);
})();

/* popups in the 3D walk never need a click: every card/toast hides itself ~4 s after it shows (a little longer if the
   cursor is resting on it), and right away when you start walking. Covers Found / bag / mirror / towel toasts (.ff-toast),
   At the curb (.fc-card) and Bring today (.fd-card). Their own buttons still work while they're up. */
(function autoHide() {
  var SEL = '.ff-toast.on, .fc-card.on, .fd-card.on', seen = new Map(), MS = 4200;
  function moving(W) { var k = W && W.keys; if (!k) return false; for (var x in k) if (/^[wasdq]$|^arrow(up|down)$/.test(x)) return true; return !!(W.joy && (W.joy.x || W.joy.y)) }
  setInterval(function () {
    var st = document.querySelector('#sjHouse3d .h3-stage'); if (!st) { seen.clear(); return }
    var R = window.SJHouse3D && SJHouse3D._R, W = R && R.walk, now = Date.now(), live = new Set();
    st.querySelectorAll(SEL).forEach(function (el) {
      live.add(el);
      var key = el.innerHTML.length + ':' + el.className, s = seen.get(el);
      if (!s || s.key !== key) { s = { t: now, key: key }; seen.set(el, s) }   /* new content = new clock */
      var hover = el.matches(':hover') && !(W && SJHouse3D.aim && SJHouse3D.aim());
      if (moving(W) && now - s.t > 600 || now - s.t > (hover ? MS * 2 : MS)) { el.classList.remove('on'); seen.delete(el) }
    });
    seen.forEach(function (v, el) { if (!live.has(el)) seen.delete(el) });
  }, 250);
})();
