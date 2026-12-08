/* 97d-floor3d: "Stack the floors" on the House floor plan (70-floorplan). One button tips the plan into an exploded
   isometric view: Downstairs at the bottom, Upstairs floating above it, so you can see which room sits over which.
   Tap a floor in the stack to drop back to the flat plan on that floor. Pure CSS transforms on the existing panels; the
   floor plan's own code and state are untouched (it switches floors through its own buttons). */
var SJ = window.SJ; if (!SJ) return;

function ensure() {
  var wrap = document.getElementById('sjFloorplan'); if (!wrap || wrap.querySelector('.d3-isob')) return;
  var seg = wrap.querySelector('.fp-seg'), stage = wrap.querySelector('.fp-stage'); if (!seg || !stage) return;
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'd3-isob tap'; b.setAttribute('aria-pressed', 'false');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5" opacity=".55"/></svg><span>Stack the floors</span>';
  seg.parentNode.insertBefore(b, seg.nextSibling);
  b.addEventListener('click', function () { set(wrap, !stage.classList.contains('d3-iso')) });
  /* in the stack, a tap picks the floor instead of a room */
  stage.addEventListener('click', function (e) {
    if (!stage.classList.contains('d3-iso')) return;
    var p = e.target.closest('.fp-panel'); if (!p) return;
    e.preventDefault(); e.stopPropagation();
    set(wrap, false);
    var sb = wrap.querySelector('.fp-segb[data-fpf="' + p.dataset.fpp + '"]'); if (sb && !sb.classList.contains('on')) sb.click();
  }, true);
}
function set(wrap, on) {
  var stage = wrap.querySelector('.fp-stage'), b = wrap.querySelector('.d3-isob'); if (!stage || !b) return;
  stage.classList.toggle('d3-iso', on);
  wrap.classList.toggle('d3-isowrap', on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.querySelector('span').textContent = on ? 'Back to the flat plan' : 'Stack the floors';
  if (SJ.buzz) SJ.buzz(8);
}
ensure();
document.addEventListener('sj:ready', ensure);
document.addEventListener('sj:tab', function () { setTimeout(ensure, 40) });
var lod = document.getElementById('lodging');
if (lod) new MutationObserver(function () { clearTimeout(ensure._t); ensure._t = setTimeout(ensure, 60) }).observe(lod, { childList: true, subtree: true });
