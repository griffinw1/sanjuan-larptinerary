/* 97v-fx: small JS hooks for sj-visual's CSS (Dec 6 loop).
   1. Adoquín scroll bar: the core sets #prog transform:scaleX(p); we mirror p into --p so CSS can reveal a
      fixed-size cobble pattern with clip-path instead of stretching it. */
var bar = document.getElementById('prog');
if (bar) {
  var sync = function () {
    var m = /scaleX\(([\d.]+)\)/.exec(bar.style.transform || '');
    var v = m ? m[1] : '0';
    if (bar.style.getPropertyValue('--p') !== v) bar.style.setProperty('--p', v);
    /* R8 playful: reach the end of the street and a coquí is sitting on the last cobble */
    var end = +v >= 0.995;
    if (end !== bar.classList.contains('vx-end')) { bar.classList.toggle('vx-end', end); frog.classList.toggle('on', end) }
  };
  var frog = document.createElement('span'); frog.className = 'vx-endfrog'; frog.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frog);
  new MutationObserver(sync).observe(bar, { attributes: true, attributeFilter: ['style'] });
  sync();
}

/* 2. Returning visitor gate (SYSTEMS 4.1): if you've picked your name before, "Enter as <Name> →" sits right under the
      departure board and the name grid folds away behind "Not <Name>?". Guests see the normal gate. The core's
      paintEnter() already labels the button, so this only moves it and toggles a class. */
(function () {
  var gate = document.getElementById('gate'), btn = document.getElementById('enterBtn'), board = document.getElementById('gateCount');
  if (!gate || !btn || !board || !window.SJ || !SJ.who || !document.body.classList.contains('gated')) return;
  var slug = SJ.who(), p = slug && SJ.PBY && SJ.PBY[slug];
  if (!p) return;
  var home = document.createComment('enterBtn home');
  btn.parentNode.insertBefore(home, btn);
  var box = document.createElement('div'); box.className = 'gb-back';
  var not = document.createElement('button'); not.type = 'button'; not.className = 'gb-not tap';
  not.textContent = 'Not ' + p.name + '?';
  board.parentNode.insertBefore(box, board.nextSibling);
  box.appendChild(btn); box.appendChild(not);
  /* DESIGN 5.4: for a returning visitor the tour is a quiet text link, not a second loud card */
  var tour = document.getElementById('gateTour');
  if (tour) { tour.classList.add('gb-tour'); tour.innerHTML = 'Show me around <span class="sjt-min">1 min</span>'; box.appendChild(tour) }
  gate.classList.add('gate-back');
  not.addEventListener('click', function () {
    gate.classList.remove('gate-back');
    home.parentNode.insertBefore(btn, home); box.remove();
    var g = document.getElementById('whoGrid'); if (g) g.scrollIntoView({ block: 'center', behavior: SJ.reduce ? 'auto' : 'smooth' });
    if (SJ.buzz) SJ.buzz(8);
  });
})();

/* 3. "PRONTO" / "HOY" rubber stamp on a day chip (DESIGN 4.P). Before the trip the Saturday chip says PRONTO; during
      the trip (San Juan time, AST = UTC-4) today's chip says HOY; after, nothing. Static stamp, no animation loop.
      Test with ?hoy=2027-03-08 (any trip date) or ?hoy=pre / ?hoy=post. */
(function () {
  var strip = document.getElementById('dchips'); if (!strip || !window.SJ) return;
  var days = (SJ.T && SJ.T.days) || [];
  var start = Date.UTC(2027, 2, 6, 4), n = days.length || 7; /* Sat Mar 6 00:00 AST */
  var q = /[?&]hoy=([^&]+)/.exec(location.search), now = Date.now();
  if (q) { var v = decodeURIComponent(q[1]); now = v === 'pre' ? start - 864e5 : v === 'post' ? start + 9 * 864e5 : Date.parse(v + 'T12:00:00-04:00') }
  function pick() {
    var i = Math.floor((now - start) / 864e5);
    if (i < 0) return { i: 0, w: 'Pronto' };
    if (i < n) return { i: i, w: 'Hoy' };
    return null;
  }
  function paint() {
    var s = pick();
    strip.querySelectorAll('.vx-stamp').forEach(function (e) { if (!s || e.parentNode.getAttribute('data-day') !== String(s.i)) e.remove() });
    if (!s) return;
    var chip = strip.querySelector('.dchip[data-day="' + s.i + '"]');
    if (!chip || chip.querySelector('.vx-stamp')) return;
    var st = document.createElement('i'); st.className = 'vx-stamp'; st.setAttribute('aria-hidden', 'true'); st.textContent = s.w;
    chip.appendChild(st); chip.classList.add('vx-stamped');
  }
  paint();
  new MutationObserver(function () { paint() }).observe(strip, { childList: true });
})();

/* 4. Food night cards (DESIGN 4.2): the long description paragraph clamps to 3 lines with a More / Less toggle.
      Applied after every Food render (MutationObserver on #foodWrap). CSS lives in 97v-polish.css. */
(function () {
  var fw = document.getElementById('foodWrap'); if (!fw) return;
  function clamp() {
    fw.querySelectorAll('.night .fitem > p:not(.vx-cl):not(.vx-ord)').forEach(function (p) {
      if (/^\s*Order:/.test(p.textContent)) { p.classList.add('vx-ord'); return }
      p.classList.add('vx-cl');
      (function () {
        if (p.offsetParent ? p.scrollHeight <= p.clientHeight + 2 : p.textContent.length < 170) { p.classList.add('vx-fits'); return }
        var b = document.createElement('button'); b.type = 'button'; b.className = 'vx-more tap'; b.textContent = 'More';
        b.setAttribute('aria-expanded', 'false');
        b.addEventListener('click', function () {
          var open = p.classList.toggle('vx-open'); b.textContent = open ? 'Less' : 'More'; b.setAttribute('aria-expanded', String(open));
        });
        p.insertAdjacentElement('afterend', b);
      })();
    });
  }
  clamp();
  new MutationObserver(function () { clamp() }).observe(fw, { childList: true, subtree: false });
})();

/* 6. "Show me around again" lives in the footer once the tour's been finished (DESIGN 6.1h). The big first-time card stays
      on Home. The tile node itself moves, so 90-home's click listener and repaint keep working. */
(function () {
  var foot = document.querySelector('footer > div'); if (!foot) return;
  var sep = document.createElement('span'); sep.className = 'vx-tsep'; sep.textContent = ' · ';
  function place() {
    var t = document.querySelector('.hm-tour'); if (!t) return;
    if (t.classList.contains('small')) {
      if (t.parentNode !== foot) { t._home = t._home || { p: t.parentNode, n: t.nextSibling }; foot.appendChild(sep); foot.appendChild(t); t.classList.add('vx-foot') }
    } else if (t.parentNode === foot && t._home) {
      t._home.p.insertBefore(t, t._home.n && t._home.n.parentNode === t._home.p ? t._home.n : null); sep.remove(); t.classList.remove('vx-foot');
    }
  }
  place();
  document.addEventListener('sj:tour-end', function () { setTimeout(place, 0) });
})();

/* 7. PAGADO stamp (DESIGN 6.P): when "I paid <name>" goes through (confirm OK → money repaints inside the same click),
      a coral rubber stamp slams onto the hero for ~2.6s, then leaves (a claim may still be waiting to confirm). */
(function () {
  var mw = document.getElementById('moneyWrap'); if (!mw) return;
  var armed = false;
  mw.addEventListener('click', function (e) {
    if (!e.target.closest('.mn-hero-paid')) return;
    armed = true; setTimeout(function () { armed = false }, 0);   /* the repaint (if confirmed) lands before this */
  }, true);
  new MutationObserver(function () {
    if (!armed) return; armed = false;
    var hero = mw.querySelector('.mn-me'); if (!hero) return;
    var s = document.createElement('div');
    s.className = 'vx-pagado'; s.setAttribute('aria-hidden', 'true'); s.textContent = 'Pagado';
    hero.classList.add('vx-stamped'); hero.appendChild(s);
    setTimeout(function () { s.classList.add('out') }, 2200);
    setTimeout(function () { s.remove() }, 2700);
  }).observe(mw, { childList: true });
})();
