/* 97z-master: Master mode + the perfect game.
   100% = every standing quest + every coqui + everything left behind in the house. Not counted: the ones tied to a trip day or a night
   (they expire), "don't black out" (you can fail it for good) and the perfect game (a bonus, open to everyone).
   At 100% Master mode unlocks: people shoot far better, the meter runs faster, no arc preview, and four hard quests. Your name goes
   gold on the leaderboards (stats x.mast: 1 = unlocked, 2 = all four done). Perfect game = win Solo 10 without missing (stats x.perf). */
var SJ = window.SJ, Q = window.SJQuest; if (!SJ || !Q || !window.SJGame) return;
var LS = SJ.LS, MQ = ['m_king', 'm_pool', 'm_roof', 'm_ko'], SKIP = /^(d\d_|lu_|m_|noblackout$|pong_perfect$)/;
function me() { return (SJ.who && SJ.who()) || 'you' }
function all() { return LS.get('sjMaster', {}) || {} }
function rec() { return all()[me()] || {} }
function save(p) { var a = all(); a[me()] = Object.assign(rec(), p); LS.set('sjMaster', a) }
function synced() { try { return +(SJGames.stats.mine().x || {}).mast || 0 } catch (e) { return 0 } }
function unlocked() { return !!rec().u || synced() > 0 }
function on() { return unlocked() && rec().on === 1 }
function isCore(id) { return !SKIP.test(id) }
function core() { return Q.ids().filter(isCore) }
function tally() {
  var c = core(), f = window.SJFrogs, n = window.SJFinds, t = { q: c.filter(Q.isDone).length, qn: c.length, f: 0, fn: 0, i: 0, in: 0 };
  try { t.f = f.n(); t.fn = f.total } catch (e) { } try { t.i = n.count(); t.in = n.total } catch (e) { } return t;
}
function pct() { var t = tally(), a = t.q + t.f + t.i, b = t.qn + t.fn + t.in; return b ? Math.floor(100 * a / b) : 0 }
function line() { if (on()) { var d = MQ.filter(Q.isDone).length; return 'Master mode: ' + d + ' of ' + MQ.length + ' done' } var t = tally(); return pct() + '% done. ' + t.q + '/' + t.qn + ' quests, ' + t.f + '/' + t.fn + ' coqu\u00eds, ' + t.i + '/' + t.in + ' things left behind.' }
function set(v) { if (!unlocked()) return; save({ u: 1, on: v ? 1 : 0 }); Q.repaint(); if (v) SJGame.banner('Master mode', 'Everyone\'s better. New quests.') }
function hit(id, n, abs) { if (!on() || !n) return; if (abs) Q.set(id, n); else Q.progress(id, n) }
function when() { return on() }
Q.define('pong_perfect', { t: 'Throw a perfect game', hint: 'Solo pong. Win without missing once.' });
Q.define('m_king', { t: 'Beat the whole house at pong', n: 11, hint: 'King of the table, all 11 in a row.', when: when });
Q.define('m_pool', { t: 'Win pool pong, lose 3 cups or fewer', hint: '1 v 1 or 2 v 2.', when: when });
Q.define('m_roof', { t: 'Run the rooftops under 2:15', hint: 'Go out front, pick the rooftops.', when: when });
Q.define('m_ko', { t: 'Knock out 10 people', n: 10, hint: 'Press X next to anyone.', when: when });
function check() {
  if (document.hidden) return; var R = window.SJHouse3D && SJHouse3D._R; if (!R || !R.walk) return;
  if (!unlocked() && pct() >= 100 && window.SJFrogs && window.SJFinds) {
    var st = document.querySelector('#sjHouse3d .h3-stage'); if (st && st.querySelector('.gx-done.on')) return;
    save({ u: 1, on: 1 }); try { SJGames.stats.x('mast', 1) } catch (e) { } SJGame.banner('100%. Master mode unlocked', 'It\'s on. Turn it off in the menu.'); SJ.buzz && SJ.buzz([20, 60, 20, 60, 40]);
  } else if (unlocked() && synced() < 2 && MQ.every(Q.isDone)) { try { SJGames.stats.x('mast', 2) } catch (e) { } SJGame.banner('Master mode beat', 'You get the star on the leaderboard.') }
}
setInterval(check, 2500);
window.SJMaster = { on: on, unlocked: unlocked, set: set, pct: pct, line: line, tally: tally, core: core, isCore: isCore, quests: function () { return MQ.slice() }, hit: hit, check: check };
