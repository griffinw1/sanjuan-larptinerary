/* 97n-notes: real friends in the house, part 1 — notes on the downstairs fridge, plus the shared-store helpers the
   rooftop ghosts (97h-world-parkour) use.
   - Everyone gets one note (≤ 80 characters), stuck on the fridge door in their colour. The newest six show on the door;
     "Notes on the door" in the fridge sheet lists all of them and lets you write or take down yours.
   - Store: the same free KV store as the votes. lpn_<slug> = base64url({t, at}). Big values (ghosts) are chunked like the
     inbox: <key> = "<chunks>-<fnv32>", <key>_<i> = ≤190 chars each, chunks first, header last.
   - Reads are cached 2 min and only happen in the walk. Guests can read, not write.
   API window.SJShare {get, put, getBig, putBig, b64e, b64d}, window.SJNotes {open, all, load}. */
var SJ = window.SJ, H = window.SJHouse3D; if (!SJ || !H || !SJ.T || !SJ.T.votes_store) return;
var KV = SJ.T.votes_store, esc = SJ.esc, MAXT = 80, CH = 190, MAXCH = 14;

/* ---------- shared store ---------- */
function kvf(u, o) { return (SJ.kvFetch || fetch)(u, o) }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
function b64e(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
function b64d(s) { try { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))) } catch (e) { return null } }
function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 } return h.toString(36) }
function get(key, tries) {
  tries = tries || 3;
  return kvf(KV.base + '/GetValue/' + KV.app + '/' + encodeURIComponent(key), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json() })
    .then(function (v) { return typeof v === 'string' ? v : '' })
    .catch(function (e) { if (tries > 1) return wait(450 * (4 - tries)).then(function () { return get(key, tries - 1) }); throw e });
}
function put(key, val) { return fetch(KV.base + '/UpdateValue/' + KV.app + '/' + encodeURIComponent(key) + '/' + val, { method: 'POST', mode: 'no-cors' }).catch(function () { }) }
/* a long URL-safe string → chunks (null if it's too big) */
function putBig(key, s) {
  var n = Math.ceil(s.length / CH); if (!n || n > MAXCH) return Promise.resolve(false);
  var ps = []; for (var i = 0; i < n; i++) ps.push(put(key + '_' + i, s.slice(i * CH, (i + 1) * CH)));
  return Promise.all(ps).then(function () { return wait(500) }).then(function () { return put(key, n + '-' + fnv(s)) }).then(function () { return true });
}
function getBig(key) {
  return get(key).then(function (h) {
    var m = /^(\d{1,2})-([0-9a-z]{1,8})$/.exec(h || ''); if (!m) return null;
    var n = +m[1], ps = []; for (var i = 0; i < n; i++) ps.push(get(key + '_' + i));
    return Promise.all(ps).then(function (a) { var s = a.join(''); return fnv(s) === m[2] ? s : null });
  });
}
window.SJShare = { get: get, put: put, getBig: getBig, putBig: putBig, b64e: b64e, b64d: b64d };

/* ---------- notes ---------- */
function me() { return SJ.who && SJ.who() }
function people() { return (SJ.T.people || []).map(function (p) { return { slug: p.slug, name: p.name, color: (SJ.PBY && SJ.PBY[p.slug] && SJ.PBY[p.slug].color) || p.color || '#888' } }) }
var NOTES = SJ.LS.get('sjNotesCache', {}) || {}, at = 0, loading = null;
function load(force) {
  if (loading) return loading; if (!force && Date.now() - at < 120000) return Promise.resolve(NOTES);
  at = Date.now(); var got = {};
  loading = Promise.all(people().map(function (p) {
    return get('lpn_' + p.slug).then(function (v) { var j = null; try { j = JSON.parse(b64d(v) || 'null') } catch (e) { } if (j && typeof j.t === 'string' && j.t.trim()) got[p.slug] = { t: j.t.slice(0, MAXT), at: +j.at || 0 } })
      .catch(function () { if (NOTES[p.slug]) got[p.slug] = NOTES[p.slug] });
  })).then(function () {
    var mine = me(); if (mine && NOTES[mine] && NOTES[mine].pend) got[mine] = NOTES[mine];   /* yours, just written: the store can lag a few seconds */
    NOTES = got; SJ.LS.set('sjNotesCache', NOTES); loading = null; paintDoor(); if (P()) SJIn.panel.paint(); return NOTES;
  });
  return loading;
}
function list() { var P0 = people(); return P0.filter(function (p) { return NOTES[p.slug] }).map(function (p) { return { p: p, t: NOTES[p.slug].t, at: NOTES[p.slug].at } }).sort(function (a, b) { return b.at - a.at }) }
function save(text) {
  var s = me(); if (!s) return false; text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXT);
  var v = text ? b64e(JSON.stringify({ t: text, at: Date.now() })) : '';
  if (v.length > 200) { text = text.slice(0, 40); v = b64e(JSON.stringify({ t: text, at: Date.now() })) }   /* lots of emoji: shorter */
  if (text) NOTES[s] = { t: text, at: Date.now(), pend: 1 }; else delete NOTES[s];
  SJ.LS.set('sjNotesCache', NOTES); put('lpn_' + s, v || '-'); paintDoor();
  setTimeout(function () { if (NOTES[s]) delete NOTES[s].pend }, 15000);
  return true;
}

/* ---------- the fridge door ---------- */
var D = null;   /* { r, c, t, m } */
function lighten(hex, k) { var n = parseInt(String(hex).slice(1), 16) || 0x888888, r = n >> 16, g = (n >> 8) & 255, b = n & 255; return 'rgb(' + [r, g, b].map(function (x) { return Math.round(x + (255 - x) * k) }).join(',') + ')' }
function wrap(x, s, w, max) { var words = s.split(' '), L = [], cur = ''; words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (x.measureText(t).width > w && cur) { L.push(cur); cur = wd } else cur = t }); if (cur) L.push(cur); if (L.length > max) { L = L.slice(0, max); L[max - 1] = L[max - 1].replace(/.{0,2}$/, '…') } return L }
function paintDoor() {
  if (!D) return; var c = D.c, x = c.getContext('2d'), W = c.width, N = list().slice(0, 6), SANS = '"Outfit", system-ui, sans-serif';
  x.clearRect(0, 0, W, W);
  var slots = N.length ? N : [{ p: { name: 'You', color: '#F2C14E' }, t: 'Leave a note. Everyone sees it.', blank: 1 }];
  slots.forEach(function (n, i) {
    var col = i % 2, row = (i / 2) | 0, sw = 232, sx = 12 + col * 256, sy = 10 + row * 166, rot = ((i * 37) % 7 - 3) * 0.012;
    x.save(); x.translate(sx + sw / 2, sy + 76); x.rotate(rot); x.translate(-sw / 2, -76);
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(4, 6, sw, 150);
    x.fillStyle = n.blank ? '#FFE27A' : lighten(n.p.color, 0.62); x.fillRect(0, 0, sw, 150);
    x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(0, 0, sw, 14);
    x.fillStyle = '#1E232B'; x.textBaseline = 'top'; x.font = '800 24px ' + SANS; x.fillText(n.blank ? 'Notes' : n.p.name, 14, 20, sw - 28);
    x.font = '600 21px ' + SANS; wrap(x, n.t, sw - 28, 4).forEach(function (l, k) { x.fillText(l, 14, 52 + k * 24) });
    x.restore();
  });
  D.t.needsUpdate = true; H.req();
}
function attach(r) {
  if (D && D.r === r) return; var fr = null;
  /* the bar fridge's own door (97g-in-bar swaps FURN's box for a working fridge); the notes swing open with it */
  var gf = r.root.getObjectByName('giFridge'); if (gf) gf.traverse(function (o) { var q = o.geometry && o.geometry.parameters; if (!fr && o.isMesh && q && q.depth === 0.05 && Math.abs(q.height - 0.99) < 0.01) fr = o });
  if (!fr) return; var T = r.T, c = document.createElement('canvas'); c.width = c.height = 512;
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  var m = new T.Mesh(new T.PlaneGeometry(0.46, 0.46), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  m.position.set(0.1, 0.2, 0.0262); fr.add(m);   /* upper door, above the "Pay Noah" sticky (97f-screens) */
  D = { r: r, c: c, t: t, m: m }; paintDoor();
}
H.hook(function (r) { if (r.walk && !r.walk.beach && (!D || D.r !== r)) { attach(r); load(false) } return false });
setInterval(function () { var r = H._R; if (r && r.walk && !r.walk.beach && !document.hidden) load(false) }, 120000);
document.addEventListener('sj:who', function () { paintDoor() });

/* ---------- the sheet ---------- */
function P() { return window.SJIn && SJIn.panel && SJIn.panel.id === 'notes' }
function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago' }
function open() {
  if (!window.SJIn || !SJIn.panel) return; load(true);
  SJIn.panel.open('notes', {
    title: 'Notes on the fridge',
    line: function () { var n = list().length; return me() ? (n ? n + ' up. One each, 80 characters. Everyone sees them.' : 'Nothing up yet. One each, 80 characters. Everyone sees them.') : 'Pick your name to leave one.' },
    html: function () {
      var mine = me(), L = list(), h = '<div class="nt-list">' + (L.length ? L.map(function (n) { return '<div class="nt-row"><i style="background:' + esc(n.p.color) + '"></i><b>' + esc(n.p.slug === mine ? 'You' : n.p.name) + '</b><span>' + esc(n.t) + '</span><em>' + (n.at ? ago(n.at) : '') + '</em></div>' }).join('') : '<p class="nt-none">Empty fridge door.</p>') + '</div>';
      if (mine) h += '<label class="nt-w"><input class="nt-in" type="text" maxlength="' + MAXT + '" placeholder="Your note" autocomplete="off" enterkeyhint="done"><small class="nt-n">' + MAXT + '</small></label>';
      return h;
    },
    chips: function () { var s = me(); return s ? [{ k: 'save', label: NOTES[s] ? 'Replace mine' : 'Stick it up', pri: 1 }].concat(NOTES[s] ? [{ k: 'del', label: 'Take mine down' }] : []).concat([{ k: 'back', label: 'Close' }]) : [{ k: 'back', label: 'Close' }] },
    near: function (r, W) { return W && W.lvl === 'f1' && Math.hypot(W.u + 0.94, W.v - 1.6) < 2.6 },
    pick: function (k) {
      var inp = document.querySelector('.gi-panel .nt-in');
      if (k === 'back') { SJIn.panel.close(); return }
      if (k === 'del') { save(''); SJIn.panel.paint(); SJIn.say && SJIn.say('Taken down.', 1400); return }
      if (k === 'save') { var v = inp && inp.value.trim(); if (!v) { if (inp) inp.focus(); return } save(v); if (inp) inp.value = ''; SJIn.panel.paint(); SJIn.say && SJIn.say('On the fridge.', 1400); try { window.SJQuest && SJQuest.done('note') } catch (e) { } }
    }
  });
  setTimeout(function () { var inp = document.querySelector('.gi-panel .nt-in'); if (inp && NOTES[me()]) inp.value = NOTES[me()].t; upd() }, 30);
}
function upd() { var inp = document.querySelector('.gi-panel .nt-in'), n = document.querySelector('.gi-panel .nt-n'); if (inp && n) n.textContent = String(MAXT - inp.value.length) }
/* typing in the note box: keys go to the box, not to walking; Enter saves */
['keydown', 'keyup', 'keypress'].forEach(function (t) {
  document.addEventListener(t, function (e) {
    if (!e.target || !e.target.classList || !e.target.classList.contains('nt-in')) return;
    if (t === 'keydown' && e.key === 'Enter') { e.preventDefault(); var b = document.querySelector('.gi-panel .gi-chip[data-k="save"]'); if (b) b.click() }
    if (e.key !== 'Escape') e.stopPropagation();
  }, true);
});
document.addEventListener('input', function (e) { if (e.target && e.target.classList && e.target.classList.contains('nt-in')) upd() }, true);

window.SJNotes = { open: open, all: function () { return list() }, load: load, save: save };
