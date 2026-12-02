/* 05-lang: "Spanish by default, English unlocked by a scavenger hunt".
   OFF BY DEFAULT. Turn it on for everyone with LANG_LOCK_ON = true (rebuild) or the KV key lpl_on = "1".
   While on: the whole site is translated to Spanish in the DOM (dictionary window.ES from data/es.json),
   an English note explains the joke, and 3 hidden 🔑 keys (riddles in Spanish, Home "Búsqueda" card) unlock
   English for EVERYONE through the KV key lpl_unlock = "<slug>~<unixSeconds>". Reset the hunt: lpl_unlock → "-".
   Owner bypass (this device only): ?lang=en (or ?lang=es), or localStorage sjLangDev = 'en' / 'es'.
   Local preview of the lock without touching the store: ?langlock=1, or localStorage sjLangLockDev = '1'.
   API: window.SJLang = {state, lang, setLang, refresh, translate, resetKeys}. */
var LANG_LOCK_ON = false;

var SJ = window.SJ; if (!SJ) return;
var ES = window.ES || {}, EX = ES.exact || {}, LSG = SJ.LS;
var KVB = 'https://keyvalue.immanuel.co/api/KeyVal', KVA = 'va3p6x28';
/* reads go through the shared KV queue (template kvFetch: max 4 in flight, dedupes queued GETs) */
function kvf(u, o) { return (window.SJ && window.SJ.kvFetch || fetch)(u, o) }
var K_ON = 'lpl_on', K_UNLOCK = 'lpl_unlock';
var rawLS = function (k) { try { return localStorage.getItem(k) } catch (e) { return null } };
var setLS = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch (e) { } };
var qs = (function () { try { return new URLSearchParams(location.search) } catch (e) { return { get: function () { return null } } } })();
var norm = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim() };

/* ---------- dictionary ---------- */
var REV = {}; Object.keys(EX).forEach(function (k) { var v = norm(EX[k]); if (v && v !== k && !EX[v]) REV[v] = k });
var PATS = (ES.patterns || []).map(function (p) { try { return [new RegExp(p[0]), p[1]] } catch (e) { return null } }).filter(Boolean);
function tr(s) {
  var n = norm(s); if (!n) return null;
  if (Object.prototype.hasOwnProperty.call(EX, n)) return EX[n];
  for (var i = 0; i < PATS.length; i++) {
    var m = PATS[i][0].exec(n);
    if (m) return PATS[i][1].replace(/\$(\d)/g, function (_, g) { var x = m[+g] || ''; return Object.prototype.hasOwnProperty.call(EX, x) ? EX[x] : (tr2(x) || x) });
  }
  return null;
}
function tr2(x) { /* one level of recursion for captured groups (names never match, so this is cheap) */
  for (var i = 0; i < PATS.length; i++) { var m = PATS[i][0].exec(x); if (m) return PATS[i][1].replace(/\$(\d)/g, function (_, g) { var y = m[+g] || ''; return Object.prototype.hasOwnProperty.call(EX, y) ? EX[y] : y }) }
  return null;
}
function wrapWs(orig, t) { var a = /^\s*/.exec(orig)[0], b = /\s*$/.exec(orig)[0]; return a + t + b }

/* ---------- DOM translation (WeakMap of originals; a Set so we can restore) ---------- */
var ORIG = new WeakMap(), SETV = new WeakMap(), TNODES = new Set();
var AORIG = new WeakMap(), AELS = new Set(), ATTRS = ['placeholder', 'aria-label', 'title'];
var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1 };
function skipped(el) {
  for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
    if (SKIP[e.nodeName] || e.isContentEditable) return true;
    if (e.hasAttribute('data-no-translate')) return true;
  }
  return false;
}
function doText(node) {
  var cur = node.nodeValue; if (!cur || cur.length > 2000) return;
  if (SETV.get(node) === cur) return;
  var n = norm(cur); if (!n || !/[A-Za-z]/.test(n)) return;
  if (skipped(node.parentNode)) return;
  var t = tr(n);
  if (t == null) {
    /* some JS copied our Spanish and wrote it back: remember the English it stands for */
    if (REV[n]) { ORIG.set(node, wrapWs(cur, REV[n])); SETV.set(node, cur); TNODES.add(node) }
    return;
  }
  if (norm(t) === n) return;
  ORIG.set(node, cur); var v = wrapWs(cur, t); SETV.set(node, v); TNODES.add(node); node.nodeValue = v;
}
function doAttrs(el) {
  if (!el.hasAttribute) return;
  for (var i = 0; i < ATTRS.length; i++) {
    var a = ATTRS[i]; if (!el.hasAttribute(a)) continue;
    var cur = el.getAttribute(a), rec = AORIG.get(el) || {};
    if (rec[a] && rec[a][1] === cur) continue;
    var t = tr(cur); if (t == null || norm(t) === norm(cur)) continue;
    if (skipped(el)) return;
    rec[a] = [cur, t]; AORIG.set(el, rec); AELS.add(el); el.setAttribute(a, t);
  }
}
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { doText(root); return }
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  if (root.nodeType === 1) { if (SKIP[root.nodeName]) return; if (root.closest && root.closest('[data-no-translate]')) return; doAttrs(root) }
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: function (n) {
      if (n.nodeType === 1) return (SKIP[n.nodeName] || n.hasAttribute('data-no-translate')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      return NodeFilter.FILTER_ACCEPT;
    }
  }), x;
  while ((x = w.nextNode())) { if (x.nodeType === 3) doText(x); else doAttrs(x) }
}
function restoreAll() {
  TNODES.forEach(function (n) { if (n.isConnected && SETV.get(n) === n.nodeValue) n.nodeValue = ORIG.get(n); SETV.delete(n) });
  TNODES.clear();
  AELS.forEach(function (el) { var rec = AORIG.get(el) || {}; for (var a in rec) { if (el.getAttribute(a) === rec[a][1]) el.setAttribute(a, rec[a][0]) } AORIG.delete(el) });
  AELS.clear();
}

/* ---------- observer: translate whatever gets added later; batched per frame ---------- */
var Q = [], raf = 0, mo = null;
function flush() {
  raf = 0; var q = Q; Q = [];
  if (lang === 'es') {
    for (var i = 0; i < q.length; i++) { var n = q[i]; if (n.isConnected) walk(n) }
    var tt = document.getElementById('toast'); if (tt) walk(tt);
  }
  ensureUI();
}
function queue(n) { Q.push(n); if (!raf) raf = requestAnimationFrame(flush) }
function observe(on) {
  if (on && !mo) {
    mo = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.type === 'childList') { for (var j = 0; j < r.addedNodes.length; j++) queue(r.addedNodes[j]) }
        else if (r.type === 'characterData') { if (SETV.get(r.target) !== r.target.nodeValue) queue(r.target) }
        else if (r.type === 'attributes') { var rec = AORIG.get(r.target), cv = r.target.getAttribute(r.attributeName); if (!(rec && rec[r.attributeName] && rec[r.attributeName][1] === cv)) queue(r.target) }
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else if (!on && mo) { mo.disconnect(); mo = null; Q = [] }
}

/* ---------- state ---------- */
var devLock = qs.get('langlock') === '1' || rawLS('sjLangLockDev') === '1';
var force = (qs.get('lang') || rawLS('sjLangDev') || '').toLowerCase(); if (force !== 'en' && force !== 'es') force = '';
var on = LANG_LOCK_ON || devLock || rawLS('sjLangOnCache') === '1';
var unlock = parseUnlock(rawLS('sjLangUnlock'));
var lang = 'en';
function parseUnlock(v) { var m = /^([a-z0-9]+)~(\d{6,})$/.exec(String(v || '').replace(/"/g, '')); return m ? { slug: m[1], ts: +m[2], raw: m[0] } : null }
function decide() {
  if (!on) return 'en';
  if (force) return force;
  if (unlock) return rawLS('sjLangPref') === 'es' ? 'es' : 'en';
  return 'es';
}
function apply() {
  var want = decide();
  observe(on);
  if (want !== lang) {
    lang = want;
    if (lang === 'es') walk(document.documentElement); else restoreAll();
  }
  document.documentElement.setAttribute('lang', lang);
  ensureUI();
}

/* ---------- KV store ---------- */
function kvGet(k) {
  return kvf(KVB + '/GetValue/' + KVA + '/' + k, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw r.status; return r.text() })
    .then(function (t) { try { var v = JSON.parse(t); return v == null ? '' : String(v) } catch (e) { return String(t || '') } });
}
function kvPut(k, v) { return fetch(KVB + '/UpdateValue/' + KVA + '/' + k + '/' + encodeURIComponent(v), { method: 'POST', mode: 'no-cors' }) }
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) };
function kvGetRetry(k, n) { return kvGet(k).catch(function (e) { if (n > 0) return wait(900).then(function () { return kvGetRetry(k, n - 1) }); throw e }) }

function readOn() {
  if (LANG_LOCK_ON || devLock) return Promise.resolve();
  return kvGetRetry(K_ON, 1).then(function (v) {
    var was = on; on = norm(v) === '1'; setLS('sjLangOnCache', on ? '1' : null);
    if (on !== was) apply();
    if (on) { startPoll(); return readUnlock() }
  }).catch(function () { });
}
function readUnlock() {
  if (!on) return Promise.resolve();
  return kvGetRetry(K_UNLOCK, 1).then(function (v) {
    var u = parseUnlock(v), was = unlock;
    unlock = u; setLS('sjLangUnlock', u ? u.raw : null);
    if (!!was !== !!u || (was && u && was.raw !== u.raw)) apply();
    if (u) announce(u);
  }).catch(function () { });
}
var pollT = 0;
function startPoll() {
  if (pollT) return;
  pollT = setInterval(function () { if (!document.hidden) { readUnlock(); if (!LANG_LOCK_ON && !devLock) kvGet(K_ON).then(function (v) { var o = norm(v) === '1'; if (o !== on) { on = o; setLS('sjLangOnCache', o ? '1' : null); apply() } }).catch(function () { }) } }, 60000);
  window.addEventListener('focus', function () { if (on) readUnlock() });
}
function nameOf(slug) { var p = SJ.PBY[slug]; return p ? p.name : 'Someone' }
function announce(u) {
  if (rawLS('sjLangUnlockSeen') === u.raw) return;
  setLS('sjLangUnlockSeen', u.raw);
  setTimeout(function () { SJ.toast('🇺🇸 ' + nameOf(u.slug) + ' unlocked English for everyone.', 4200) }, 600);
}

/* ---------- hunt ---------- */
var KEYS = ['k1', 'k2', 'k3'];
var RIDDLES = {
  k1: { r: 'Donde se juntan los doce cada noche, con un pavo real pintado en la pared mirándolos. Busca en el plano de La Casa, afuera, al ladito del agua.',
    h: 'Pista: pestaña «La Casa» → el plano → «Afuera». La llave está junto a la piscina.' },
  k2: { r: 'La fortaleza que mira al mar el domingo. Tiene cañones, gatos y demasiados turistas. La llave te espera en esa parada.',
    h: 'Pista: «Días» → domingo (Dom 7) → la parada de El Morro.' },
  k3: { r: 'El último día, antes de que salga el sol, alguien va a estar llorando en un Uber camino al aeropuerto. Mira la primera parada de ese día.',
    h: 'Pista: «Días» → viernes (Vie 12) → la primera parada, la de madrugada.' }
};
var found = (function () { try { var a = JSON.parse(rawLS('sjLangKeys') || '[]'); return Array.isArray(a) ? a.filter(function (k) { return KEYS.indexOf(k) >= 0 }) : [] } catch (e) { return [] } })();
function step() { for (var i = 0; i < KEYS.length; i++) if (found.indexOf(KEYS[i]) < 0) return KEYS[i]; return null }
var lastProgress = Date.now(), hintT = 0;
function armHint() { clearTimeout(hintT); hintT = setTimeout(function () { paintHunt() }, 120000 + 200) }
function hintDue() { return Date.now() - lastProgress >= 120000 }
var showHunt = function () { return on && !unlock };

function stopIdBy(dayIdx, test) {
  var d = SJ.T.days[dayIdx]; if (!d) return null;
  var s = d.stops.filter(test)[0]; return s && s.id;
}
var K2_ID = stopIdBy(1, function (s) { return /morro/i.test(s.title || '') });
var K3_ID = (SJ.T.days[6] && SJ.T.days[6].stops[0] && SJ.T.days[6].stops[0].id) || null;

function keyBtn(id) {
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'lang-key tap'; b.dataset.key = id; b.setAttribute('data-no-translate', '');
  b.setAttribute('aria-label', 'Una llave'); b.textContent = '🔑';
  return b;
}
function placeKeys() {
  var cur = showHunt() ? step() : null;
  document.querySelectorAll('.lang-key').forEach(function (k) { if (k.dataset.key !== cur) k.remove() });
  if (!cur) return;
  if (cur === 'k1') {
    var fp = document.getElementById('sjFloorplan'), stage = fp && fp.querySelector('.fp-stage');
    var segOn = fp && fp.querySelector('.fp-segb.on'), isOut = segOn && segOn.dataset.fpf === 'out';
    var pool = fp && fp.querySelector('[data-fp="opool"]');
    var k = document.querySelector('.lang-key[data-key="k1"]');
    if (!stage || !isOut || !pool) { if (k) k.remove(); return }
    if (!k || k.parentNode !== stage) { if (k) k.remove(); k = keyBtn('k1'); k.classList.add('lk-abs'); stage.appendChild(k) }
    var sr = stage.getBoundingClientRect(), pr = pool.getBoundingClientRect();
    if (!pr.width) return;
    k.style.left = Math.round(pr.left - sr.left + pr.width * 0.5 - 22) + 'px'; k.style.top = Math.round(pr.top - sr.top + pr.height * 0.56) + 'px';
  } else {
    var id = cur === 'k2' ? K2_ID : K3_ID, li = id && document.getElementById(id), bd = li && li.querySelector('.bd');
    if (!bd || bd.querySelector('.lang-key')) return;
    var b2 = keyBtn(cur), h = bd.querySelector('h4');
    if (h) h.appendChild(b2); else bd.insertBefore(b2, bd.firstChild);
  }
}
document.addEventListener('click', function (e) {
  var k = e.target.closest && e.target.closest('.lang-key'); if (!k) return;
  e.preventDefault(); e.stopPropagation();
  var id = k.dataset.key; if (found.indexOf(id) >= 0) return;
  found.push(id); setLS('sjLangKeys', JSON.stringify(found));
  lastProgress = Date.now(); armHint(); SJ.buzz(18);
  var r = k.getBoundingClientRect(); try { SJ.confetti(40, r.left + r.width / 2, r.top + r.height / 2) } catch (x) { }
  k.remove();
  var n = found.length;
  SJ.toast(n < 3 ? '🔑 Llave ' + n + ' de 3. La próxima pista está en Inicio.' : '🔑 ¡Las 3 llaves! Ve a Inicio y desbloquea el inglés.', 3400);
  paintHunt(); placeKeys();
}, true);

function paintHunt() {
  var c = document.getElementById('lpHunt'); if (!c) return;
  var cur = step(), n = found.length;
  var dots = KEYS.map(function (k) { return '<i class="' + (found.indexOf(k) >= 0 ? 'on' : '') + '">' + (found.indexOf(k) >= 0 ? '🔑' : '') + '</i>' }).join('');
  var list = KEYS.filter(function (k) { return found.indexOf(k) >= 0 || k === cur }).map(function (k, i) {
    var done = found.indexOf(k) >= 0;
    return '<li class="' + (done ? 'done' : 'cur') + '"><b>' + (i + 1) + '.</b> <span>' + RIDDLES[k].r + '</span>' + (done ? ' <em>✓ encontrada</em>' : (hintDue() ? '<div class="lp-hint">' + RIDDLES[k].h + '</div>' : '')) + '</li>';
  }).join('');
  c.innerHTML = '<div class="eyebrow">Búsqueda · ' + n + ' de 3 llaves</div>' +
    '<h3>🔑 Encuentra las llaves, libera el inglés</h3>' +
    '<p class="soft">Hay 3 llaves escondidas en el sitio. Encuéntralas y desbloqueas el inglés para los 12. Noah, Pablo: esto es con ustedes. Los demás, a sufrir.</p>' +
    '<div class="lp-dots">' + dots + '</div><ol class="lp-rid">' + list + '</ol>' +
    (cur ? '' : '<button class="btn tap lp-unlock" type="button">🔓 Desbloquear inglés para todos</button><div class="lp-status soft" aria-live="polite"></div>');
}
function ensureHuntCard() {
  var c = document.getElementById('lpHunt');
  if (!showHunt()) { if (c) c.remove(); return }
  if (c && c.isConnected) return;
  var yc = document.getElementById('youCard'); if (!yc) return;
  c = document.createElement('div'); c.id = 'lpHunt'; c.className = 'card lp-hunt'; c.setAttribute('data-no-translate', '');
  yc.parentNode.insertBefore(c, yc.nextSibling); paintHunt();
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.lp-unlock'); if (!b || b.disabled) return;
  b.disabled = true; SJ.buzz(20);
  var st = document.querySelector('#lpHunt .lp-status'), who = SJ.who() || 'guest';
  var val = who.replace(/[^a-z0-9]/g, '') + '~' + Math.floor(Date.now() / 1000);
  if (st) st.textContent = 'Guardando…';
  var tries = 0;
  (function attempt() {
    tries++;
    kvPut(K_UNLOCK, val).catch(function () { }).then(function () { return wait(900) }).then(function () { return kvGet(K_UNLOCK) })
      .then(function (v) { if (norm(v).replace(/"/g, '') !== val) throw 0; done() })
      .catch(function () { if (tries < 4) return wait(1200).then(attempt); if (st) st.textContent = 'El servidor no quiso. Intenta otra vez en un minuto.'; b.disabled = false });
  })();
  function done() {
    unlock = parseUnlock(val); setLS('sjLangUnlock', val); setLS('sjLangUnlockSeen', val); setLS('sjLangPref', null);
    try { SJ.confetti(160) } catch (x) { }
    apply();
    SJ.toast('🇺🇸 ' + (who === 'guest' ? 'You' : nameOf(who)) + ' unlocked English for everyone.', 4200);
  }
});

/* ---------- English note: banner, gate note, how-it-works sheet ---------- */
var NOTE = '🇵🇷 The site\'s in Spanish until Noah or Pablo finds the English switch. It\'s a scavenger hunt in Spanish. Bug them.';
function ensureBanner() {
  var b = document.getElementById('lpBanner'), want = showHunt();
  if (!want) { if (b) b.remove(); } else if (!b) {
    var top = document.querySelector('header.topbar'); if (top) {
      b = document.createElement('div'); b.id = 'lpBanner'; b.setAttribute('data-no-translate', ''); b.setAttribute('lang', 'en');
      b.innerHTML = '<span>' + SJ.esc(NOTE) + '</span> <button type="button" class="lp-how tap">How it works</button>';
      top.parentNode.insertBefore(b, top.nextSibling);
    }
  }
  var g = document.getElementById('lpGateNote'), gc = document.querySelector('#gate .gate-card');
  if (!want || !gc) { if (g) g.remove(); } else if (!g) {
    var t = gc.querySelector('.gate-title') || gc.firstChild;
    g = document.createElement('p'); g.id = 'lpGateNote'; g.setAttribute('data-no-translate', ''); g.setAttribute('lang', 'en');
    g.innerHTML = SJ.esc(NOTE) + ' <button type="button" class="lp-how tap">How it works</button>';
    t.parentNode.insertBefore(g, t.nextSibling);
  }
}
function openHow() {
  var s = document.getElementById('lpHow');
  if (!s) {
    s = document.createElement('div'); s.id = 'lpHow'; s.setAttribute('data-no-translate', ''); s.setAttribute('lang', 'en');
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'How the Spanish lock works');
    s.innerHTML = '<div class="lp-how-card card"><button class="lp-x tap" type="button" aria-label="Close">✕</button>' +
      '<div class="eyebrow">Why is everything in Spanish</div><h3>Because we\'re going to Puerto Rico.</h3>' +
      '<p>The whole site is in Spanish for everyone. Noah and Pablo speak it. The rest of you don\'t, so you need them.</p>' +
      '<ul><li>Three 🔑 keys are hidden on the site. The riddles are on Home, in a card called <b>Búsqueda</b>, written in Spanish.</li>' +
      '<li>Each key you find reveals the next riddle. Just tap. No codes to type.</li>' +
      '<li>After the third key, a button unlocks English for <b>all 12 of us</b>, on every phone.</li>' +
      '<li>After that there\'s an ES / EN switch in the top bar if you miss the Spanish.</li></ul>' +
      '<p class="soft">Anyone can technically solve it. It\'s just a lot faster if you read Spanish. Times, prices and names didn\'t change.</p>' +
      '<button class="btn tap lp-x" type="button" style="width:100%">Got it</button></div>';
    document.body.appendChild(s);
  }
  requestAnimationFrame(function () { s.classList.add('on') });
}
document.addEventListener('click', function (e) {
  if (e.target.closest && e.target.closest('.lp-how')) { e.preventDefault(); e.stopPropagation(); SJ.buzz(8); openHow(); return }
  var s = document.getElementById('lpHow');
  if (s && s.classList.contains('on') && (e.target === s || (e.target.closest && e.target.closest('.lp-x')))) s.classList.remove('on');
}, true);
document.addEventListener('keydown', function (e) { var s = document.getElementById('lpHow'); if (e.key === 'Escape' && s && s.classList.contains('on')) s.classList.remove('on') });

/* ---------- ES / EN toggle (after the unlock) ---------- */
function ensureToggle() {
  var t = document.getElementById('lpLang'), want = on && !!unlock && !force;
  /* phones: the top bar is full, so the switch lives in the More sheet */
  var g = document.getElementById('sheetGrid'), sb = document.getElementById('lpLangSheet');
  if (!want || !g || g.dataset.mode === 'who') { if (sb) sb.remove() }
  else {
    if (!sb) {
      sb = document.createElement('button'); sb.id = 'lpLangSheet'; sb.type = 'button'; sb.className = 'sheet-b tap'; sb.setAttribute('data-no-translate', '');
      sb.addEventListener('click', function () { SJ.buzz(8); setLS('sjLangPref', lang === 'es' ? 'en' : 'es'); apply() });
      g.appendChild(sb);
    }
    var lbl = lang === 'es' ? '<span>🇺🇸</span>English' : '<span>🇵🇷</span>Español';
    if (sb.innerHTML !== lbl) sb.innerHTML = lbl;
  }
  if (!want) { if (t) t.remove(); return }
  if (!t) {
    var tr0 = document.querySelector('.topbar .top-right'); if (!tr0) return;
    t = document.createElement('button'); t.id = 'lpLang'; t.type = 'button'; t.className = 'tap'; t.setAttribute('data-no-translate', '');
    t.setAttribute('aria-label', 'Switch language');
    tr0.insertBefore(t, tr0.firstChild);
    t.addEventListener('click', function () { SJ.buzz(8); setLS('sjLangPref', lang === 'es' ? 'en' : 'es'); apply() });
  }
  var h = '<b class="' + (lang === 'es' ? 'on' : '') + '">ES</b><b class="' + (lang === 'en' ? 'on' : '') + '">EN</b>';
  if (t.innerHTML !== h) t.innerHTML = h;
}

var uiPending = false;
function ensureUI() {
  if (uiPending) return; uiPending = true;
  try { ensureBanner(); ensureHuntCard(); ensureToggle(); placeKeys(); } finally { uiPending = false }
}

/* ---------- boot ---------- */
apply();
if (on) { startPoll(); readUnlock() }
readOn();
armHint();
document.addEventListener('sj:tab', function () { if (on) setTimeout(ensureUI, 60) });
document.addEventListener('sj:gate-closed', function () { if (on) ensureUI() });
window.addEventListener('resize', function () { if (on) placeKeys() });
document.addEventListener('click', function (e) { if (on && e.target.closest && e.target.closest('#sjFloorplan .fp-segb')) setTimeout(placeKeys, 80) });

window.SJLang = {
  state: function () { return { lockOn: on, lang: lang, unlock: unlock, force: force, keys: found.slice(), step: step() } },
  lang: function () { return lang },
  setLang: function (l) { setLS('sjLangPref', l === 'es' ? 'es' : 'en'); apply() },
  refresh: function () { return readOn().then(readUnlock) },
  translate: tr,
  hint: function () { lastProgress = Date.now() - 120001; paintHunt() },
  resetKeys: function () { found = []; setLS('sjLangKeys', null); lastProgress = Date.now(); paintHunt(); placeKeys() }
};
