// Screenshot tool for the rebuild: drives the headless-shell Chrome over CDP,
// one fresh chrome per shot (the SwiftShader GPU process degrades across
// navigations), waits for window.__shotReady, captures 1280x720 JPEG,
// and reports console errors + frame-time stats from the page.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CHROME = process.env.CHROME
  || (process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const PORT = 9222;
const BASE = process.argv[2] || 'http://localhost:8080';
const OUT = process.argv[3] || 'screenshots';
const SHOTS = JSON.parse(process.argv[4] || JSON.stringify([
  ['1-chase-ring', '?shot=chase-ring&seed=1'],
  ['2-cockpit-landing', '?shot=cockpit-landing&seed=1'],
  ['3-storm-drop', '?shot=storm-drop&seed=1'],
  ['4-map-debrief', '?shot=map-debrief&seed=1'],
]));

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevTools(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('devtools never came up');
}

let exitCode = 0;
let totalErrors = 0;
for (const [name, query] of SHOTS) {
  const chrome = spawn(CHROME, [
    '--headless', '--no-sandbox', '--disable-gpu-sandbox',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    `--remote-debugging-port=${PORT}`, '--window-size=1280,720', '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
  try {
    await waitForDevTools();
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(BASE + '/' + query)}`, { method: 'PUT' })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    const errors = [];
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') errors.push('exception: ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 400));
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('console.error: ' + JSON.stringify(msg.params.args).slice(0, 400));
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('log: ' + msg.params.entry.text.slice(0, 300));
    };
    // Short timeouts: a frame can occupy the renderer main thread for
    // seconds under SwiftShader, so poll quickly and let a response slip in.
    const send = (method, params = {}, timeoutMs = 5000) => new Promise((res) => {
      const mid = ++id; pending.set(mid, res);
      ws.send(JSON.stringify({ id: mid, method, params }));
      setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); res({ result: {}, timedOut: true }); } }, timeoutMs);
    });
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    let ready = false;
    for (let i = 0; i < 240; i++) {
      const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      if (r.result?.result?.value) { ready = true; break; }
      await sleep(250);
    }
    if (!ready) console.log(`${name}: WARNING __shotReady never fired`);
    // The page freezes its loop after frame 8; wait until perf is populated.
    let perf = {};
    for (let i = 0; i < 60; i++) {
      const r = await send('Runtime.evaluate', { expression: 'JSON.stringify({perf: window.__perf, errors: window.__errors})', returnByValue: true });
      try { perf = JSON.parse(r.result?.result?.value || '{}'); } catch { perf = {}; }
      if (perf.perf && perf.perf.n) break;
      await sleep(1000);
    }
    let buf = null;
    for (let attempt = 0; attempt < 2 && !buf; attempt++) {
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }, 240000);
      if (shot.result?.data) buf = Buffer.from(shot.result.data, 'base64');
      else { console.log(`${name}: capture attempt ${attempt + 1} empty, retrying`); await sleep(2000); }
    }
    if (!buf) { console.log(`${name}: FAILED to capture`); }
    else {
      writeFileSync(join(OUT, name + '.jpg'), buf);
      totalErrors += errors.length + (perf.errors || []).length;
      console.log(`${name}.jpg  ${(buf.length / 1024).toFixed(0)} KiB  ready=${ready}  perf=${JSON.stringify(perf.perf)}  pageErrors=${(perf.errors || []).length}  cdpErrors=${errors.length}`);
      if (errors.length) console.log('  ' + errors.join('\n  '));
      if ((perf.errors || []).length) console.log('  page: ' + perf.errors.join(' | ').slice(0, 500));
    }
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    await sleep(1000);
  }
}
console.log(`console errors total: ${totalErrors}`);
if (totalErrors > 0) exitCode = 2;
process.exit(exitCode);
