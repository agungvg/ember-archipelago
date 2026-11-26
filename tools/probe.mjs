// One-off probe: load a shot URL and report the plane's projected NDC position.
// Usage: node tools/probe.mjs <url>
import { spawn } from 'node:child_process';
import http from 'node:http';

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const url = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJson(path) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: 9222, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}
const chrome = spawn(CHROME, ['--headless', '--no-sandbox', '--disable-gpu-sandbox',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=9222', '--window-size=1280,720', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' });
let ws, msgId = 0; const pending = new Map();
function send(method, params = {}) {
  return new Promise((res, rej) => {
    const id = ++msgId; pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej(new Error('timeout ' + method)); } }, 10000);
  });
}
try {
  await sleep(2500);
  const targets = await getJson('/json/list');
  const page = targets.find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const d = JSON.parse(ev.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id).res(d.result); pending.delete(d.id); }
  };
  await send('Page.enable');
  await send('Page.navigate', { url });
  // poll for __shotReady
  let ready = false;
  for (let i = 0; i < 120; i++) {
    await sleep(1000);
    try {
      const r = await send('Runtime.evaluate', { expression: 'window.__shotReady', returnByValue: true });
      if (r?.result?.value === true) { ready = true; break; }
    } catch (e) { /* keep polling */ }
  }
  console.log('ready:', ready);
  const r = await send('Runtime.evaluate', { expression: 'window.__planeScreen()', returnByValue: true });
  console.log('planeScreen:', JSON.stringify(r?.result?.value ?? r));
  const e = await send('Runtime.evaluate', { expression: 'window.__perf', returnByValue: true });
  console.log('perf:', JSON.stringify(e?.result?.value));
} finally {
  try { ws?.close(); } catch {}
  chrome.kill('SIGKILL');
}
process.exit(0);
