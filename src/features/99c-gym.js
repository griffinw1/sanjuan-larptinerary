/* 99c-gym: Griffin's optional Planet Fitness sessions, Sun–Thu. Shown ONLY when SJ.who() === 'griffin':
   - Days tab: an "Planet Fitness (optional)" stop slotted into that day's timeline (li.stop.gym, id gym-dN).
   - Week chart: a personal block in "My week" via SJ.wgExtra (95-weekgrid). `opt` = doesn't eat into free hours.
   - Map: a pin + place card through SJMap3D.addPlace / removePlace (86m-map3d). Trip view only (no day chip).
   Everyone else sees nothing. Nothing here is in trip.json; nothing is written anywhere (no KV, no localStorage).
   Slots are ~60 min door to door: Uber ~10 min each way + ~40 min lifting (Griffin does quick lifts).
   Verified Dec 2 2026 on Google Maps: 1511 Av. Juan Ponce de León Ste 1, San Juan 00909 (Ciudadela de Santurce),
   open 24 hours, (787) 919-0220, 4.3 (918). Day pass ~$10 is unverified (a Yelp review); free with a PF Black Card. */
var SJ = window.SJ; if (!SJ) return;
var T = SJ.T, esc = SJ.esc;
var OWNER = 'griffin';
var GYM = {
  id: 'gym', name: 'Planet Fitness Ciudadela', short: 'Planet Fitness 💪', lat: 18.44575, lng: -66.06679, cat: 'activity', letter: '💪',
  note: 'Just you. 1511 Av. Juan Ponce de León, Ciudadela, Santurce. Open 24 hours. Uber ~8 min from the house.', zoom: 16
};
var ADDR = 'Planet Fitness, 1511 Av. Juan Ponce de León, San Juan, PR 00909';
/* day index → slot. a/b = leave the house / back at the house (24 h). before = the stop it sits ahead of on the Days list. */
var SLOTS = [
  { di: 1, a: '16:00', b: '17:00', before: 's1-dinner', why: 'After the forts and the nap, before drinks at 6:30.' },
  { di: 2, a: '16:00', b: '17:00', before: 's2-dinner', why: 'The ATV van is back by ~3:30 at the latest. Rinse the mud off after, not before.' },
  { di: 3, a: '17:00', b: '18:00', before: 's3-chill', why: 'Back from the boat at 4:30. Dinner is at the house whenever.' },
  { di: 4, a: '07:45', b: '08:45', before: 's4-cars', why: 'Tuesday was a house night, so Wednesday morning is free. Back for coffee at 9.' },
  { di: 5, a: '16:15', b: '17:15', before: 's5-sunset', why: 'After packing, an hour to shower before sunset drinks at 6:15.' }
];
function hm(v) { var m = /^(\d{1,2}):(\d{2})$/.exec(v); return +m[1] * 60 + +m[2] }
function fmt(v, ap) { var m = hm(v), h = Math.floor(m / 60), mi = m % 60; return ((h + 11) % 12 + 1) + ':' + (mi < 10 ? '0' : '') + mi + (ap ? (h < 12 ? ' AM' : ' PM') : '') }
function mine() { return SJ.who && SJ.who() === OWNER }
function dirUrl() {
  var h = (T.places || []).filter(function (p) { return p.cat === 'home' })[0];
  return 'https://www.google.com/maps/dir/?api=1' + (h ? '&origin=' + h.lat + ',' + h.lng : '') + '&destination=' + encodeURIComponent(ADDR) + '&travelmode=driving';
}

/* ---------- Days tab ---------- */
function stopHTML(s) {
  return '<div class="tm">' + esc(fmt(s.a)) + '</div><div class="bd"><div class="meta gym-meta"><span class="pill gym">Optional</span><span class="pill gym-you">Just you</span></div>' +
    '<h4>Planet Fitness (optional)</h4>' +
    '<p>Uber ~8 min each way · open 24 hours. Leave ' + esc(fmt(s.a, 1)) + ', ~40 min of lifting, back by ' + esc(fmt(s.b, 1)) + '. ' + esc(s.why) + '</p>' +
    '<p class="gym-fine">Ciudadela, 1511 Av. Ponce de León. Day pass ~$10 (unverified), free with a PF Black Card.</p>' +
    '<div class="links"><a class="lk tap" href="' + esc(dirUrl()) + '" target="_blank" rel="noopener">🗺️ Directions ↗</a>' +
    '<button type="button" class="lk tap" data-gym-map>📍 On the map</button></div></div>';
}
function paintDays() {
  [].slice.call(document.querySelectorAll('#daysRail li.stop.gym')).forEach(function (li) { li.remove() });
  if (!mine()) return;
  SLOTS.forEach(function (s) {
    var ol = document.querySelector('#day' + s.di + ' .tl'); if (!ol) return;
    var li = document.createElement('li'); li.className = 'stop gym'; li.id = 'gym-d' + s.di; li.innerHTML = stopHTML(s);
    var ref = document.getElementById(s.before); ol.insertBefore(li, ref && ref.parentNode === ol ? ref : null);
  });
}
document.addEventListener('click', function (e) {
  if (!e.target.closest('[data-gym-map]')) return;
  SJ.buzz && SJ.buzz(6); SJ.go && SJ.go('map-tab');
  var t = 0; (function tryFly() { if (window.SJMap3D && !SJMap3D.failed) { SJMap3D.fly('gym'); return } if (++t < 40) setTimeout(tryFly, 150) })();
});

/* ---------- week chart ---------- */
SJ.wgExtra = SJ.wgExtra || [];
SJ.wgExtra.push(function (subj, di) {
  if (subj !== OWNER || !mine()) return [];
  return SLOTS.filter(function (s) { return s.di === di }).map(function (s) {
    return { id: 'gym-d' + di, di: di, a: hm(s.a), b: hm(s.b), cat: 'own', cls: 'wg-gym', opt: true, own: true,
      kind: 'Optional · just you', title: 'Planet Fitness (optional)', lab: 'Gym', labs: ['Planet Fitness', 'Gym'], ico: '🏋️',
      note: 'Uber ~8 min each way, ~40 min lifting. Open 24 hours. Doesn\'t count against your free hours.' };
  });
});

/* ---------- map ---------- */
function paintMap() {
  if (!window.SJMap3D || !SJMap3D.addPlace) return;
  if (mine()) SJMap3D.addPlace(GYM); else SJMap3D.removePlace(GYM.id);
}

function paint() { paintDays(); paintMap(); if (window.SJWeekGrid) SJWeekGrid.render() }
paint();
document.addEventListener('sj:who', function () { setTimeout(paint, 0) });
window.SJGym = { slots: SLOTS, place: GYM, paint: paint };
