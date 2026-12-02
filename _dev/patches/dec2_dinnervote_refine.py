# Dec 2: dinner vote refinements (89c). Run once from the repo root: python3 -I _dev/patches/dec2_dinnervote_refine.py
p='src/features/89c-dinnervote.js'; s=open(p,encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a[:70]; s=s.replace(a,b)

rep("""    /* one flag, top-left: your pick wins, then leading/tied, then the option's tag (the gold ring still marks the leader) */
    (on ? '<span class="dv-flag me">✓ Your pick</span>' : lead ? '<span class="dv-flag">' + (t.lead.length > 1 ? 'Tied' : 'Leading') + '</span>' : (o.tag ? '<span class="dv-flag soft">' + esc(o.tag) + '</span>' : '')) +
    '<span class="dv-txt"><span class="dv-nm">' + o.emoji + ' ' + esc(o.name) + '</span><span class="dv-pl">' + esc(f(o, nid, 'place')) + '</span>' + beliTag(f(o, nid, 'beli')) +
    '<span class="dv-pr">' + esc(f(o, nid, 'price')) + '<small> pp</small>' + (cnt ? '<span class="dv-cnt">' + cnt + '</span>' : '') + '</span></span>' +
    '</button>' +""",
"""    /* flags, top-left: your pick, then leading/tied. The option's tag ("Current plan") always stays, stacked under them */
    '<span class="dv-flags">' + (on ? '<span class="dv-flag me">✓ Your pick</span>' : lead ? '<span class="dv-flag">' + (t.lead.length > 1 ? 'Tied' : 'Leading') + '</span>' : '') +
    (o.tag ? '<span class="dv-flag soft">' + esc(o.tag) + '</span>' : '') + '</span>' +
    '<span class="dv-txt"><span class="dv-nm">' + o.emoji + ' ' + esc(o.name) + '</span><span class="dv-pl">' + esc(f(o, nid, 'place')) + '</span>' + beliTag(f(o, nid, 'beli')) +
    '<span class="dv-pr">' + esc(f(o, nid, 'price')) + '<small> pp</small>' + (cnt ? '<span class="dv-cnt">' + cnt + '</span>' : '') + '</span>' +
    (f(o, nid, 'when') ? '<span class="dv-wh">' + esc(f(o, nid, 'when')) + '</span>' : '') +
    (f(o, nid, 'dr') ? '<span class="dv-dr">' + esc(f(o, nid, 'dr')) + '</span>' : '') + '</span>' +
    '</button>' +
    (f(o, nid, 'food') ? '<button class="dv-see tap" data-dvfood="' + esc(f(o, nid, 'food')) + '">See ' + esc(shortName(f(o, nid, 'food'))) + ' →</button>' : '') +""")

rep("""function info(o, nid) {""", """function shortName(n) { return String(n).replace(/ Bar & Grill$/, '') }
function info(o, nid) {""")
rep("""'</b><span>' + esc(f(o, nid, 'place')) + ' · <b>' + esc(f(o, nid, 'price')) + ' pp all-in</b></span></div>' +""",
"""'</b><span>' + esc(f(o, nid, 'place')) + ' · <b>' + esc(f(o, nid, 'price')) + ' pp all-in</b>' + (f(o, nid, 'dr') ? ', ' + esc(f(o, nid, 'dr')) : '') + '</span>' +
    (f(o, nid, 'when') ? '<span>' + esc(f(o, nid, 'when')) + '</span>' : '') + '</div>' +
    (f(o, nid, 'food') ? '<button class="dv-rest tap" data-dvfood="' + esc(f(o, nid, 'food')) + '">See the restaurant →<small>' + esc(f(o, nid, 'food')) + ' on the Food tab: menu, hours, what to order</small></button>' : '') +""")

rep("""  var rows = OPTS.slice().sort(function (a, b) {""",
"""  var rows = OPTS.filter(function (o) { return t[o.n].length }).sort(function (a, b) {""")
rep("""aria-pressed="' + (mine === 'a') + '">🤷 Fine with anything</button></div>' +""",
"""aria-pressed="' + (mine === 'a') + '">' + (mine === 'a' ? '✓ ' : '🤷 ') + 'Fine with anything</button></div>' +""")

rep("""    '<p class="soft dv-lead">Two nights, one pick each. Tap a photo to vote, tap again to take it back. <b>i</b> = details. Prices are per person, all-in.</p>' +""",
"""    '<p class="soft dv-lead">Already voted on how many nights? This picks what those two nights actually are. Tap a photo to vote, tap again to take it back. <b>i</b> = details.</p>' +
    '<p class="dv-lead2">Pick what you\\'d actually want to spend. Nobody\\'s judging, and the group goes with whatever wins.</p>' +
    '<p class="dv-lead3">Per person, food + tax + tip. Drinks included where it says so.</p>' +""")

rep("""      '<span class="dv-sum">' + (t.voted ? t.voted + ' voted' + (lt ? ' · leading: ' + lt.emoji + ' ' + esc(lt.name) : t.lead.length ? ' · tied' : '') : 'Not decided: it\\'s a vote') +""",
"""      '<span class="dv-sum"><b class="dv-nd">Not decided yet</b> · ' + (t.voted ? t.voted + ' voted' + (lt ? ' · leading: ' + lt.emoji + ' ' + esc(lt.name) : t.lead.length ? ' · tied' : '') : 'nobody\\'s voted') +""")

rep("""window.scrollTo({ top: y, behavior: SJ.reduce === true ? 'instant' : 'smooth' }) } }, 80);""",
"""window.scrollTo({ top: y, behavior: 'instant' }) } }, 80);""")

rep("""  if (!card.contains(e.target)) return;""",
"""  var fd = e.target.closest('[data-dvfood]');
  if (fd) { e.preventDefault(); goFood(fd.dataset.dvfood); return }
  if (!card.contains(e.target)) return;""")
rep("""  clearTimeout(render._s); render._s = setTimeout(function () { put(me).then(render).catch(""",
"""  if (o[nid]) render._t = 1;
  clearTimeout(render._s); render._s = setTimeout(function () { put(me).then(function () { if (render._t) { render._t = 0; SJ.toast('Got it. Everyone can see your pick.') } render() }).catch(""")

rep("""/* ---------- loading: one sweep at a time, lazy ---------- */""",
"""/* ---------- "See the restaurant": the Food tab card with that exact h4 (the private-room summary cards are skipped) ---------- */
function nrm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]/g, '') }
function foodCard(name) {
  var want = nrm(name), hit = null;
  document.querySelectorAll('#foodWrap .fitem:not(.rd-pvcard) > h4').forEach(function (h) { if (!hit && nrm(h.textContent) === want) hit = h.closest('.fitem') });
  if (!hit) return null;
  var box = hit.closest('.night') || hit; /* a Food filter chip could be hiding it */
  if (box.style.display === 'none') { var all = document.querySelector('#foodWrap [data-rf="all"]'); if (all) all.click() }
  return hit;
}
function goFood(name) {
  SJ.buzz(6);
  if (window.SJSearch && SJSearch.jump) { SJSearch.jump('food', function () { return foodCard(name) }); return }
  SJ.go('food');
  setTimeout(function () { var c = foodCard(name); if (c) window.scrollTo({ top: Math.max(0, c.getBoundingClientRect().top + scrollY - 90), behavior: 'instant' }) }, 120);
}

/* ---------- loading: one sweep at a time, lazy ---------- */""")
open(p,'w',encoding='utf-8').write(s)
print('ok')
