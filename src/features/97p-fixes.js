/* 97p-fixes: small cross-feature fixes that don't belong to one module.
   1) Picking your name on the gate sets who without firing sj:who (template gate handler), so the Now card, Scrub the
      week, week grid etc. kept showing "Who are you?" until a reload. When the gate closes with a different who than the
      last one announced, fire sj:who once. */
var SJ = window.SJ; if (!SJ) return;
var last = SJ.who();
document.addEventListener('sj:who', function () { last = SJ.who() });
document.addEventListener('sj:gate-closed', function () {
  var w = SJ.who(); if (w === last) return; last = w;
  document.dispatchEvent(new CustomEvent('sj:who'));
});
