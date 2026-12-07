/* 97v-icons: one monoline icon set for UI controls (DESIGN 1.1, Dec 6 loop).
   Same drawing rules as the bottom tab bar: 24px box, stroke currentColor, round caps, no fill.
   Paths are from Lucide (ISC licence) or the tab bar itself.
   window.SJIcon(name) → '<svg class="sji">…</svg>' (or '' if unknown).
   Re-skins the emoji in the More sheet tiles (.sheet-b > span) and the Decided-vs-open squares (.dc-ic), including
   anything rendered later (MutationObserver). Emoji that are content or jokes (coquí, eggs) are left alone. */
var P = {
  house: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  vote: '<path d="M7 11l3 3 7-7"/><path d="M20 12v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  map: '<path d="M14.1 5.55a2 2 0 0 0 1.8 0l3.66-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.56 2.27a2 2 0 0 1-1.78 0l-4.22-2.1a2 2 0 0 0-1.78 0l-3.66 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9l4.56-2.27a2 2 0 0 1 1.78 0z"/><path d="M15 5.76v15M9 3.24v15"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  check: '<path d="M21 10.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.5"/><path d="m9 11 3 3L22 4"/>',
  luggage: '<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2"/><path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M10 20h4"/><circle cx="16" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
  contrast: '<circle cx="12" cy="12" r="9.5"/><path d="M12 17.5a5.5 5.5 0 0 0 0-11z" fill="currentColor"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  sunrise: '<path d="M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  bed: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6M2 18h20"/>',
  castle: '<path d="M10 5V3M14 5V3M18 3v8M18 5H6M6 3v8M22 11H2"/><path d="M15 21v-3a3 3 0 0 0-6 0v3"/><path d="M22 9v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9"/>',
  boat: '<path d="M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4z"/><path d="M21 14 10 2 3 14h18z"/><path d="M10 2v16"/>',
  waves: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  tick: '<path d="M20 6 9 17l-5-5"/>',
  maybe: '<circle cx="12" cy="12" r="9.5"/><path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  wine: '<path d="M8 22h8M7 10h10M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/>'
};
function SJIcon(name) {
  return P[name] ? '<svg class="sji" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + P[name] + '</svg>' : '';
}
window.SJIcon = SJIcon;

/* emoji (variation selectors stripped) → icon */
var EMO = {
  '🏡': 'house', '🏠': 'house', '✈': 'plane', '🗺': 'map', '🍽': 'utensils', '✅': 'check', '🧳': 'luggage',
  '🌗': 'contrast', '💬': 'chat', '🌅': 'sunrise', '📅': 'calendar', '🗳': 'vote', '💸': 'money', '👀': 'eye',
  '🛏': 'bed', '🏰': 'castle', '⛵': 'boat', '🌊': 'waves', '🏍': 'mountain', '🥂': 'wine'
};
/* Decided rows are keyed by id, so activities get the right icon whatever emoji the data carries. */
var DC = { house: 'house', flights: 'plane', rooms: 'bed', a_oldsj: 'castle', a_boat: 'boat', a_jetski: 'waves',
  a_atv: 'mountain', dinners: 'wine', checklist: 'check' };

function skin(el, name) {
  if (!name || !P[name] || el.getAttribute('data-sji') === name) return;
  el.setAttribute('data-sji', name);
  el.innerHTML = SJIcon(name);
}
function key(t) { return (t || '').replace(/[️‍]/g, '').trim(); }
function scan(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.sheet-b > span:first-child').forEach(function (s) {
    if (s.children.length && !s.hasAttribute('data-sji')) return; /* avatars etc. */
    if (!s.hasAttribute('data-sji')) skin(s, EMO[key(s.textContent)]);
  });
  root.querySelectorAll('.dc-ic').forEach(function (s) {
    var row = s.closest('[data-dcid]');
    var id = row && row.getAttribute('data-dcid');
    skin(s, DC[id] || EMO[key(s.textContent)]);
  });
}
scan(document);
new MutationObserver(function (recs) {
  for (var i = 0; i < recs.length; i++) {
    var a = recs[i].addedNodes;
    for (var j = 0; j < a.length; j++) {
      var n = a[j];
      if (n.nodeType !== 1) continue;
      if (n.matches && (n.matches('.sheet-b, .dc-row, .dc-ic') || n.querySelector('.sheet-b, .dc-ic'))) { scan(n.parentNode || n); }
    }
  }
}).observe(document.body, { childList: true, subtree: true });


