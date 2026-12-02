/* 96v-flipvote (Phase 4, Dec 2): voting In / Maybe / Pass on a Vote-tab activity card flips the card to a full-colour
   "You're in." / "Maybe." / "Pass." face mid-turn, holds it ~1.2 s, then flips back. Proto: research/proto/look/vote.html.
   - Runs after the core's castVote (document bubble listener, the core's is on #acts), and reads the result back from
     SJ.votes(), so tapping your current vote again (which clears it) doesn't flip. Only real taps: the swipe deck clicks the
     same buttons programmatically (isTrusted false) and has its own animation.
   - The face mirrors the card's honest save pill (Saving… → Saved / Didn't save) while it's up; the pill itself is untouched.
   - Height never changes (the face is an overlay); the turn pivots at the vote buttons so it happens where your thumb is.
     Every animation is cancelled when it lands. Tap the face to flip back early. Reduced motion: the face just appears. */
(function () {
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, reduce = SJ.reduce, esc = SJ.esc;
var WORD = { 2: ['You\'re in.', 'in'], 1: ['Maybe.', 'maybe'], 0: ['Pass.', 'pass'] };
var live = null;
function tally(aid) { var V = SJ.votes() || {}, y = 0, m = 0, n = 0; T.people.forEach(function (p) { var v = (V[p.slug] || {})[aid]; if (v === 2) y++; else if (v === 1) m++; else if (v === 0) n++ }); return y + ' in · ' + m + ' maybe · ' + n + ' pass' }
function stTxt(pill) {
  if (!pill) return ''; var st = pill._st;
  return st === 'saved' ? '✓ Saved. Everyone sees it.' : st === 'fail' ? '! Didn\'t save yet. Kept on this phone, retrying.' : 'Saving…';
}
function anim(el, kf, o) { try { return el.animate(kf, o) } catch (e) { return null } }
function finish(s) {
  if (!s || s.done) return; s.done = true; clearTimeout(s.hold); if (s.mo) s.mo.disconnect();
  s.anims.forEach(function (a) { try { a && a.cancel() } catch (e) { } });
  if (s.face) s.face.remove(); s.card.classList.remove('vf-on'); s.card.style.transformOrigin = '';
  if (live === s) live = null;
}
function flip(card, aid, v) {
  finish(live);
  var W = WORD[v], act = T.activities.filter(function (a) { return a.id === aid })[0] || {};
  var btns = card.querySelector('.vbtns'), cr = card.getBoundingClientRect(), br = btns ? btns.getBoundingClientRect() : cr;
  var y = Math.round(br.top - cr.top + br.height / 2);
  /* keep the face text on screen: centre it on the buttons, clamped to the visible part of the card */
  var visTop = Math.max(0, -cr.top + 70), visBot = Math.min(cr.height, innerHeight - cr.top - 80), cy = Math.max(visTop + 80, Math.min(visBot - 80, y));
  var s = { card: card, anims: [], done: false, face: null, hold: 0, mo: null };
  live = s;
  var face = document.createElement('div'); face.className = 'vf-face vk-' + W[1]; face.setAttribute('role', 'status');
  face.innerHTML = '<div class="vf-in" style="top:' + cy + 'px"><div class="vf-sm">' + esc((act.emoji ? act.emoji + ' ' : '') + (act.title || '')) + '</div><div class="vf-big">' + W[0] + '</div>' +
    '<div class="vf-t">' + esc(tally(aid)) + '</div><div class="vf-st"></div></div><i class="vf-shine" aria-hidden="true"></i>';
  s.face = face;
  var pill = card.querySelector('.sj-save'), stEl = face.querySelector('.vf-st');
  function paintSt() { var t = stTxt(pill); stEl.textContent = t; stEl.hidden = !t; face.classList.toggle('vf-fail', !!pill && pill._st === 'fail') }
  paintSt();
  if (pill) { s.mo = new MutationObserver(paintSt); s.mo.observe(pill, { attributes: true, childList: true, subtree: true }) }
  face.addEventListener('click', function (e) { e.stopPropagation(); back() });
  var dir = v === 0 ? -1 : 1;
  card.style.transformOrigin = '50% ' + y + 'px';
  function show() { card.classList.add('vf-on'); card.appendChild(face) }
  function back() {
    if (s.done || s.leaving) return; s.leaving = true; clearTimeout(s.hold);
    if (reduce) { finish(s); return }
    var o = anim(card, [{ transform: 'perspective(1400px) rotateY(0)' }, { transform: 'perspective(1400px) rotateY(' + (-90 * dir) + 'deg) scale(.96)' }], { duration: 170, easing: 'cubic-bezier(.55,0,.85,.45)', fill: 'forwards' });
    s.anims.push(o);
    if (!o) { finish(s); return }
    o.onfinish = function () {
      if (s.done) return; if (face) face.remove(); card.classList.remove('vf-on');
      var i = anim(card, [{ transform: 'perspective(1400px) rotateY(' + (90 * dir) + 'deg) scale(.96)' }, { transform: 'perspective(1400px) rotateY(0)' }], { duration: 300, easing: 'cubic-bezier(.22,.9,.32,1)' });
      s.anims.push(i); try { o.cancel() } catch (e) { }
      if (i) i.onfinish = function () { finish(s) }; else finish(s);
    };
  }
  if (reduce) { show(); s.hold = setTimeout(back, 1400); return }
  var out = anim(card, [{ transform: 'perspective(1400px) rotateY(0)' }, { transform: 'perspective(1400px) rotateY(' + (90 * dir) + 'deg) scale(.96)' }], { duration: 190, easing: 'cubic-bezier(.55,0,.85,.45)', fill: 'forwards' });
  s.anims.push(out);
  if (!out) { show(); s.hold = setTimeout(back, 1400); return }
  out.onfinish = function () {
    if (s.done) return; show();
    var inn = anim(card, [{ transform: 'perspective(1400px) rotateY(' + (-90 * dir) + 'deg) scale(.96)' }, { transform: 'perspective(1400px) rotateY(' + (6 * dir) + 'deg) scale(1.005)', offset: .72 }, { transform: 'perspective(1400px) rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.22,.9,.32,1)' });
    s.anims.push(inn); try { out.cancel() } catch (e) { }
    var sh = face.querySelector('.vf-shine'); if (sh) s.anims.push(anim(sh, [{ opacity: .9, transform: 'translateX(-60%)' }, { opacity: 0, transform: 'translateX(60%)' }], { duration: 560, easing: 'ease-out' }));
    s.hold = setTimeout(back, 1250);
  };
}
document.addEventListener('click', function (e) {
  if (!e.isTrusted) return;
  var b = e.target.closest && e.target.closest('#acts .vbtns .vb'); if (!b) return;
  var who = SJ.who(); if (!who) return;
  var g = b.parentNode, aid = g.dataset.act, card = document.getElementById('act-' + aid); if (!card) return;
  var v = ((SJ.votes() || {})[who] || {})[aid];
  if (v !== +b.dataset.v) { if (live && live.card === card) finish(live); return } /* cleared, not cast */
  flip(card, aid, v);
});
document.addEventListener('sj:tab', function () { if (live && SJ.cur() !== 'plans') finish(live) });
window.SJFlipVote = { flip: function (aid, v) { var c = document.getElementById('act-' + aid); if (c) flip(c, aid, v) } };
})();
