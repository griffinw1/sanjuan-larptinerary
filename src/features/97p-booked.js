/* 97p-booked: Griffin's "booked" ticks are shared (systems 2.1). No redeploy to show Booked for all 12.
   KV lpb_all = base36 bitmask over the PERMANENT append-only id list ORDER (never reorder; append new ids at the end).
   Only Griffin (or the item's owner) writes: tapping Done on one of these items asks "Marks it booked for all 12. Sure?".
   On load the bits are OR'd into T.booking[].done at runtime, so every module that reads b.done (Booking tab, Now card,
   Decided board, readiness dial) sees it; the "Still a vote; …" lead in the item text becomes "Booked.".
   Undo: Griffin gets an "Undo booked" link on shared-booked items in the Booking tab. Event: 'sj:booked'. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc, LS = SJ.LS, KV = T.votes_store, KEY = 'lpb_all';
var ORDER = ['oldsjguide', 'fajardo', 'carabali', 'jetski', 'nicedinners', 'airport', 'cancel'];
var BY = {}; T.booking.forEach(function (b) { BY[b.id] = b });
var ORIG = {}; ORDER.forEach(function (id) { var b = BY[id]; if (b) ORIG[id] = { done: !!b.done, text: b.text } });
var bits = LS.get('sjBookedAll', 0) || 0;
var STILL = /Still a vote; this is what gets booked if it holds\.\s*/;

function canWrite(id) { var me = SJ.who(), b = BY[id]; if (!me || !b) return false; return me === 'griffin' || (b.owner && b.owner.toLowerCase().replace(/\W/g, '') === me.replace(/\W/g, '')) }
function has(id) { var i = ORDER.indexOf(id); return i >= 0 && !!(bits & (1 << i)) }
var ACT_BOOK = { atv: 'carabali', boat: 'fajardo', jetski: 'jetski', oldsj: 'oldsjguide' };
function apply() {
  ORDER.forEach(function (id) {
    var b = BY[id], o = ORIG[id]; if (!b || !o) return;
    var on = o.done || has(id); b.done = on;
    b.text = has(id) && !o.done ? String(o.text).replace(STILL, 'Booked. ') : o.text;
  });
  /* Days-tab stops: a booked activity stops saying "Up for a vote" and shows "Booked" */
  (T.days || []).forEach(function (d) {
    (d.stops || []).forEach(function (s) {
      var act = s.vote || s._pbkVote; if (!act || !ACT_BOOK[act]) return;
      if (!('_pbkBooked' in s)) s._pbkBooked = !!s.booked;
      var bk = SJ.actBooked(act);
      if (bk) { s._pbkVote = act; delete s.vote; s.booked = true }
      else { s.vote = act; delete s._pbkVote; s.booked = s._pbkBooked }
    });
  });
}
/* Days tab was rendered before this file ran: flip the stop pills in place */
function paintStops() {
  (T.days || []).forEach(function (d) {
    (d.stops || []).forEach(function (s) {
      var act = s.vote || s._pbkVote; if (!act || !ACT_BOOK[act] || !s.id) return;
      var li = document.getElementById(s.id); if (!li) return;
      var bk = SJ.actBooked(act);
      li.classList.toggle('vote', !bk); li.classList.toggle('pbk-booked', bk);
      li.querySelectorAll('.pill.vote, .pill.pbk-done').forEach(function (p) {
        if (bk) { p.className = 'pill done pbk-done'; p.textContent = 'Booked' }
        else { p.className = 'pill vote'; p.textContent = p.closest('.meta') ? 'Up for a vote' : 'Vote' }
      });
      li.querySelectorAll('.links [data-go="plans"], .vote-inline').forEach(function (x) { x.hidden = bk });
    });
  });
}
function rerender() {
  /* the core re-renders Booking / Your trip / votes on setWho; same person, so nothing else changes */
  var w = SJ.who(); if (w) SJ.setWho(w); else document.dispatchEvent(new CustomEvent('sj:who'));
  paintStops();
  document.dispatchEvent(new Event('sj:booked'));
  paintUndo();
}
function url(val) { return KV.base + (val == null ? '/GetValue/' : '/UpdateValue/') + KV.app + '/' + KEY + (val == null ? '' : '/' + val) }
function read(tries) {
  tries = tries || 3;
  return (SJ.kvFetch || fetch)(url(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() })
    .then(function (v) { v = String(typeof v === 'string' ? v : '').replace(/"/g, ''); return !v || v === '-' ? 0 : (parseInt(v, 36) || 0) })
    .catch(function () { if (tries > 1) return new Promise(function (r) { setTimeout(r, 500) }).then(function () { return read(tries - 1) }); throw 0 });
}
function write(n) {
  var val = n ? n.toString(36) : '-';
  return fetch(url(val), { method: 'POST', mode: 'no-cors' }).catch(function () { })
    .then(function () { return new Promise(function (r) { setTimeout(r, 400) }) })
    .then(function () { return read(2) }).then(function (back) { return back === n }, function () { return false });
}
function setBits(n, quiet) {
  var changed = n !== bits; bits = n; LS.set('sjBookedAll', bits); apply(); if (changed || !quiet) rerender();
}

/* ---------- confirm bar ---------- */
var bar = document.createElement('div'); bar.className = 'pbk-bar'; bar.hidden = true; bar.setAttribute('role', 'alertdialog');
document.body.appendChild(bar);
var pending = null;
function ask(id, on) {
  pending = { id: id, on: on };
  bar.innerHTML = '<span>' + (on ? 'Marks <b>' + esc(BY[id].title) + '</b> booked for all 12. Sure?' : 'Mark <b>' + esc(BY[id].title) + '</b> not booked for everyone?') + '</span>' +
    '<span class="pbk-btns"><button type="button" class="btn sm tap" data-pbk="yes">Yes</button><button type="button" class="lk tap" data-pbk="no">Cancel</button></span>';
  bar.hidden = false; SJ.buzz(8);
  var y = bar.querySelector('[data-pbk=yes]'); if (y) y.focus({ preventScroll: true });
}
bar.addEventListener('click', function (e) {
  var b = e.target.closest('[data-pbk]'); if (!b || !pending) return;
  var p = pending; pending = null; bar.hidden = true;
  if (b.dataset.pbk !== 'yes') return;
  var i = ORDER.indexOf(p.id), n = p.on ? (bits | (1 << i)) : (bits & ~(1 << i));
  setBits(n);
  if (p.on) SJ.confetti(18);
  write(n).then(function (ok) { SJ.toast(ok ? (p.on ? 'Booked, for everyone.' : 'Un-booked for everyone.') : 'Couldn\'t save it for the group. Try again in a minute.', 3000) });
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !bar.hidden) { bar.hidden = true; pending = null } });

/* Griffin's Done taps on shared items: intercept before the core's local tick */
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-tick]'); if (!t || t.disabled) return;
  var id = t.dataset.tick; if (ORDER.indexOf(id) < 0 || !canWrite(id)) return;
  e.stopPropagation(); e.preventDefault();
  ask(id, !has(id));
}, true);

/* ---------- undo link (Booking tab, Griffin) ---------- */
function paintUndo() {
  var W = document.getElementById('bookingWrap'); if (!W) return;
  ORDER.forEach(function (id) {
    var btn = W.querySelector('.bk-item [data-tick="' + id + '"]'); if (!btn) return;
    var item = btn.closest('.bk-item'), u = item.querySelector('.pbk-undo');
    var show = has(id) && !ORIG[id].done && canWrite(id);
    if (show && !u) { u = document.createElement('button'); u.type = 'button'; u.className = 'lk tap pbk-undo'; u.textContent = 'Undo booked'; u.dataset.pbkundo = id; (item.querySelector('.meta') || item).appendChild(u) }
    else if (!show && u) u.remove();
  });
}
document.addEventListener('click', function (e) { var u = e.target.closest('[data-pbkundo]'); if (u) ask(u.dataset.pbkundo, false) });
var bw = document.getElementById('bookingWrap'); if (bw) new MutationObserver(function () { clearTimeout(paintUndo._t); paintUndo._t = setTimeout(paintUndo, 60) }).observe(bw, { childList: true });

/* is this activity's booking done (shared bit or done:true in trip.json)? */
SJ.actBooked = function (actId) { var b = BY[ACT_BOOK[actId]]; return !!(b && b.done) };
window.SJBooked = { has: has, ids: ORDER.slice(), bits: function () { return bits } };
if (bits) { apply(); setTimeout(rerender, 0) }
else paintStops();
document.addEventListener('sj:tab', function () { setTimeout(paintStops, 0) });
(SJ.whenIdle || setTimeout)(function () { read().then(function (n) { if (n !== bits) setBits(n, true) }, function () { }) }, 500);
