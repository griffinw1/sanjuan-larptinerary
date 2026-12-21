/* 97a-ask: "Ask anything". A question goes to Griffin's Mac (later the always-on Mac mini), where Claude answers it
   from the trip plan; the answer comes back here. Relay: ntfy.sh (CORS-open, caches 12 h), topics below. The Mac side
   is ~/code/sanjuan-ask/ask_daemon.py (private, not in this repo).
     sjask-<k>-q  we post {id, who, q, t}        sjask-<k>-a  the Mac posts {id, who, a} or {id, err}
     sjask-<k>-hb the Mac posts every 15 min (ntfy.sh allows 250 posts/day per IP), so we can say whether it's awake
   History is per device (localStorage sjAsk). Mic = the browser's speech recognition where it exists. */
var SJ = window.SJ; if (!SJ) return;
var esc = SJ.esc, LS = SJ.LS;
var K = '71d11aaa189e', NT = 'https://ntfy.sh/', TQ = 'sjask-' + K + '-q', TA = 'sjask-' + K + '-a', THB = 'sjask-' + K + '-hb';
var $ = function (s, r) { return (r || document).querySelector(s) };
var H = LS.get('sjAsk', []) || [];                 /* [{id, q, t, a, err}] newest last */
function save() { LS.set('sjAsk', H.slice(-40)) }
function pending() { return H.filter(function (x) { return !x.a && !x.err && Date.now() - x.t < 12 * 3600e3 }) }

var MIC = window.SpeechRecognition || window.webkitSpeechRecognition;
var ICON = {
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
var IDEAS = ['What time do I need to be ready Saturday?', 'What do I bring on ATV day?', 'Where are we eating Thursday?', 'How do we get from the airport to the house?'];

/* ---------- panel ---------- */
var root = document.createElement('div'); root.id = 'skAsk'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Ask anything');
root.innerHTML = '<div class="sk-panel"><div class="sk-head"><div class="sk-grab"></div><div class="sk-ht"><b>Ask anything</b><span id="skUp">Checking…</span></div>' +
  '<button class="sk-x tap" type="button" aria-label="Close">' + ICON.x + '</button></div>' +
  '<div class="sk-body" id="skBody"></div>' +
  '<form class="sk-comp" id="skForm"><div class="sk-in"><textarea id="skQ" rows="1" maxlength="500" placeholder="Ask about the trip…" aria-label="Your question"></textarea>' +
  (MIC ? '<button class="sk-mic tap" type="button" id="skMic" aria-label="Speak your question">' + ICON.mic + '</button>' : '') +
  '<button class="sk-go tap" type="submit" aria-label="Send">' + ICON.send + '</button></div>' +
  '<p class="sk-note">Claude answers from the trip plan, on Griffin\'s laptop. Not private: don\'t put anything personal in here.</p></form></div>';
document.body.appendChild(root);
var body = $('#skBody', root), q = $('#skQ', root), up = $('#skUp', root);

function fmt(s) { return esc(s).replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>') }
function paint() {
  if (!H.length) {
    body.innerHTML = '<div class="sk-empty"><p>Ask about the plan, the house, food, money, what to pack. Answers come from what\'s on this site.</p>' +
      '<div class="sk-ideas">' + IDEAS.map(function (t) { return '<button type="button" class="sk-idea tap">' + esc(t) + '</button>' }).join('') + '</div></div>';
    return;
  }
  body.innerHTML = H.map(function (x) {
    var a = x.a ? '<div class="sk-b them">' + fmt(x.a) + '</div>'
      : x.err === 'limit' ? '<div class="sk-b them err">That\'s the daily limit. Ask Griffin directly.</div>'
      : x.err ? '<div class="sk-b them err">Couldn\'t answer that one. <button type="button" class="sk-retry" data-id="' + esc(x.id) + '">Try again</button></div>'
      : '<div class="sk-b them wait" aria-label="Thinking"><i></i><i></i><i></i>' + (Date.now() - x.t > 150e3 ? '<span>' + (online ? 'Still working on it…' : 'Waits until Griffin\'s laptop is on.') + '</span>' : '') + '</div>';
    return '<div class="sk-row me"><div class="sk-b me">' + fmt(x.q) + '</div></div><div class="sk-row">' + a + '</div>';
  }).join('');
  body.scrollTop = body.scrollHeight;
}

/* ---------- relay ---------- */
var online = null, es = null;
function checkUp() {
  return fetch(NT + THB + '/json?poll=1&since=35m', { cache: 'no-store' }).then(function (r) { return r.text() })
    .then(function (t) { online = /"event":"message"/.test(t) }).catch(function () { online = null })
    .then(function () {
      up.textContent = online ? 'Griffin\'s laptop is on · usually 15–40 s' : online === false ? 'Griffin\'s laptop is asleep · it answers when it wakes (within 12 h)' : 'Can\'t check right now';
      up.className = online ? 'on' : '';
    });
}
function got(m) {
  var o; try { o = JSON.parse(m.message || '{}') } catch (e) { return }
  var x = H.filter(function (y) { return y.id === o.id })[0]; if (!x || x.a) return;
  if (o.a) { x.a = String(o.a); delete x.err } else if (o.err) x.err = o.err;
  save(); paint(); dot();
  if (!root.classList.contains('on') && o.a) SJ.toast && SJ.toast('Your answer is in. Tap Ask to read it.');
}
function catchUp() {
  if (!pending().length) return;
  fetch(NT + TA + '/json?poll=1&since=12h', { cache: 'no-store' }).then(function (r) { return r.text() }).then(function (t) {
    t.split('\n').forEach(function (l) { if (!l) return; try { var ev = JSON.parse(l); if (ev.event === 'message') got(ev) } catch (e) { } });
  }).catch(function () { });
}
function listen() {
  if (es || !window.EventSource || !pending().length) return;
  es = new EventSource(NT + TA + '/sse?since=' + Math.floor((pending()[0].t - 60e3) / 1000));
  es.onmessage = function (e) { try { got(JSON.parse(e.data)) } catch (er) { } if (!pending().length) { es.close(); es = null } };
  es.onerror = function () { if (es) { es.close(); es = null } setTimeout(function () { catchUp(); listen() }, 8000) };
}
function send(text) {
  text = String(text || '').trim().slice(0, 500); if (!text) return;
  var who = SJ.who() || '';
  var x = { id: (who || 'anon') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q: text, t: Date.now() };
  H.push(x); save(); paint(); dot();
  fetch(NT + TQ, { method: 'POST', body: JSON.stringify({ id: x.id, who: who, q: text, t: x.t }) })
    .then(function (r) { if (!r.ok) throw 0 })
    .catch(function () { x.err = 'failed'; save(); paint() });
  listen();
}

/* ---------- composer + mic ---------- */
function grow() { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 140) + 'px' }
q.addEventListener('input', grow);
q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#skForm', root).requestSubmit() } });
$('#skForm', root).addEventListener('submit', function (e) { e.preventDefault(); stopMic(); send(q.value); q.value = ''; grow() });
body.addEventListener('click', function (e) {
  var i = e.target.closest('.sk-idea'); if (i) { send(i.textContent); return }
  var r = e.target.closest('.sk-retry'); if (r) { var x = H.filter(function (y) { return y.id === r.dataset.id })[0]; if (x) { H.splice(H.indexOf(x), 1); send(x.q) } }
});
var rec = null, base = '';
function stopMic() { if (rec) { try { rec.stop() } catch (e) { } } }
if (MIC) $('#skMic', root).addEventListener('click', function () {
  if (rec) { stopMic(); return }
  rec = new MIC(); rec.lang = (document.documentElement.lang || 'en').indexOf('es') === 0 ? 'es-PR' : 'en-US';
  rec.interimResults = true; rec.continuous = false; base = q.value ? q.value.replace(/\s*$/, ' ') : '';
  var mb = $('#skMic', root); mb.classList.add('on'); mb.setAttribute('aria-label', 'Stop listening'); SJ.buzz && SJ.buzz(10);
  rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; q.value = base + t; grow() };
  rec.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') SJ.toast && SJ.toast('Mic is blocked. Allow it for this site in your browser settings.') };
  rec.onend = function () { rec = null; mb.classList.remove('on'); mb.setAttribute('aria-label', 'Speak your question'); q.focus() };
  try { rec.start() } catch (e) { rec = null; mb.classList.remove('on') }
});

/* ---------- open / close ---------- */
function open(preset) {
  root.classList.add('on'); document.documentElement.classList.add('sk-lock'); paint(); checkUp(); catchUp(); listen();
  if (preset) q.value = preset; grow(); setTimeout(function () { if (matchMedia('(pointer:fine)').matches) q.focus() }, 250);
}
function close() { stopMic(); root.classList.remove('on'); document.documentElement.classList.remove('sk-lock') }
$('.sk-x', root).addEventListener('click', close);
root.addEventListener('click', function (e) { if (e.target === root) close() });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('on')) close() });
document.addEventListener('click', function (e) { var b = e.target.closest('[data-open-ask]'); if (!b || root.contains(b)) return; e.preventDefault(); open(b.getAttribute('data-open-ask') || '') });

/* ---------- entry points: a Home bar under the Now card, and a tile in the More sheet ---------- */
function dot() { var n = H.filter(function (x) { return x.a && !x.read }).length; document.querySelectorAll('.sk-bar .sk-dot').forEach(function (d) { d.hidden = !n }) }
function homeBar() {
  var now = document.querySelector('#overview [aria-label="Now"]') || document.querySelector('#overview .card');
  if (!now || document.querySelector('.sk-bar')) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'sk-bar tap'; b.setAttribute('data-open-ask', '');
  b.innerHTML = '<span class="sk-bar-t">Ask anything about the trip…</span>' + (MIC ? '<span class="sk-bar-mic">' + ICON.mic + '</span>' : '') + '<i class="sk-dot" hidden></i>';
  now.parentNode.insertBefore(b, now.nextSibling); dot();
}
function sheetTile() {
  var g = document.getElementById('sheetGrid'); if (!g || g.dataset.mode === 'who' || g.querySelector('[data-open-ask]')) return;
  var t = document.createElement('button'); t.className = 'sheet-b tap'; t.setAttribute('data-open-ask', '');
  t.innerHTML = '<span>' + (window.SJIcon ? SJIcon('maybe') : '?') + '</span>Ask anything';
  t.addEventListener('click', function () { var c = document.getElementById('sheetBg'); c && c.click() });
  g.insertBefore(t, g.firstChild);
}
homeBar(); sheetTile();
new MutationObserver(function () { homeBar(); sheetTile() }).observe(document.body, { childList: true, subtree: true });
root.addEventListener('transitionend', function () { if (root.classList.contains('on')) { H.forEach(function (x) { if (x.a) x.read = 1 }); save(); dot() } });
catchUp(); listen();
window.SJAsk = { open: open, send: send, history: function () { return H } };
