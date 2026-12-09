// House-in-3D walk check: every floor-plan space on both floors reachable on foot from the street
// (walls + furniture block, stairs switch floors), every doorway has a clear 0.9 m box on both sides,
// and every tour stop stands on a reachable, collision-free spot. Exits 1 on any failure.
//
//   python3 _dev/build.py && python3 -m http.server 8862   (or any server for the repo root)
//   node _dev/house3d_reach.mjs [url]      default url http://127.0.0.1:8862/review.html
//
// Launches headless Chrome with a throwaway profile, opens the House tab's 3D, runs SJHouse3D.reach().
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const url = process.argv[2] || 'http://127.0.0.1:8862/review.html';
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9400 + Math.floor(Math.random() * 400);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'h3reach-'));
const proc = spawn(chrome, ['--headless=new', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let code = 1;
try {
  let list;
  for (let i = 0; i < 50 && !list; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json() } catch { await sleep(200) } }
  const ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {};
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id] } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Page.enable');
  await send('Page.navigate', { url });
  let res = null;
  for (let i = 0; i < 120 && !res; i++) {
    await sleep(500);
    res = await ev(`(function(){ if (!window.SJHouse3D) return null; var w = document.getElementById('sjHouse3d');
      if (w && !window.SJHouse3D._R) { window.SJHouse3D.start(); return null }
      var R0 = window.SJHouse3D._R; if ((window.SJIn && !R0._gin) || (window.SJOut && !R0._gout)) return null;   /* wait for the party pieces (97g-in / 97g-out) to add their solids */
      var r = window.SJHouse3D.reach(); return r ? JSON.stringify(r) : null })()`);
  }
  if (!res) throw new Error('3D never started (no SJHouse3D / WebGL?)');
  const r = JSON.parse(res);
  const bad = (a) => a.filter(x => !x.ok);
  console.log(`reachable cells: ${r.cells}`);
  console.log(`spaces: ${r.spaces.length - bad(r.spaces).length}/${r.spaces.length} reachable`);
  bad(r.spaces).forEach(x => console.log(`  UNREACHABLE ${x.floor} ${x.id}`));
  console.log(`doors: ${r.doors.length - bad(r.doors).length}/${r.doors.length} clear (0.9 m each side)`);
  bad(r.doors).forEach(x => console.log(`  BLOCKED ${x.floor} door at ${x.at} by ${JSON.stringify(x.blocked)}`));
  console.log(`tour stops: ${r.stops.length - bad(r.stops).length}/${r.stops.length} ok`);
  bad(r.stops).forEach(x => console.log(`  BAD STOP ${x.id}`));
  console.log(r.ok ? 'PASS' : `FAIL (${r.fail})`);
  code = r.ok ? 0 : 1;
  ws.close();
} catch (e) { console.error('ERROR', e.message) }
proc.kill();
try { fs.rmSync(prof, { recursive: true, force: true }) } catch { }
process.exit(code);
