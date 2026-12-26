// 无头浏览器（Edge / Chrome）+ DevTools 协议测试底座，零 npm 依赖，Node.js 22+。
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HTML_PATH = path.join(ROOT, '八字排盘-大运流年可视化.html');
export const HTML_URL = pathToFileURL(HTML_PATH).href;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function findBrowser() {
  const list = [process.env.BAZI_BROWSER];
  if (process.platform === 'win32') {
    const pf = process.env['PROGRAMFILES'] || 'C:/Program Files';
    const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)';
    const local = process.env['LOCALAPPDATA'] || '';
    list.push(
      path.join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
      path.join(pf, 'Microsoft/Edge/Application/msedge.exe'),
      path.join(pf, 'Google/Chrome/Application/chrome.exe'),
      path.join(pf86, 'Google/Chrome/Application/chrome.exe'),
      path.join(local, 'Google/Chrome/Application/chrome.exe'),
    );
  } else if (process.platform === 'darwin') {
    list.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    list.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  for (const p of list) if (p && existsSync(p)) return p;
  throw new Error('找不到 Chrome / Edge。请安装浏览器，或设置环境变量 BAZI_BROWSER 指向浏览器可执行文件。');
}

export async function launch({ width = 1280, height = 1000 } = {}) {
  const exe = findBrowser();
  const profile = mkdtempSync(path.join(tmpdir(), 'bazi-test-'));
  const proc = spawn(exe, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', `--user-data-dir=${profile}`,
    '--remote-debugging-port=0', `--window-size=${width},${height}`, HTML_URL,
  ], { stdio: 'ignore' });

  let port = 0;
  for (let i = 0; i < 150; i++) {
    const f = path.join(profile, 'DevToolsActivePort');
    if (existsSync(f)) {
      try {
        const lines = readFileSync(f, 'utf8').split(/\r?\n/);
        if (+lines[0] > 0) { port = +lines[0]; break; }
      } catch {}
    }
    if (proc.exitCode !== null) throw new Error('浏览器提前退出，exitCode=' + proc.exitCode);
    await sleep(100);
  }
  if (!port) throw new Error('等待浏览器调试端口超时');

  let wsUrl = '';
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(x => x.type === 'page' && x.url.startsWith('file:')) || list.find(x => x.type === 'page');
      if (page) wsUrl = page.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(150);
  }
  if (!wsUrl) { proc.kill(); throw new Error('找不到页面调试目标'); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push((d.exception && d.exception.description) || d.text);
    }
  };
  const send = (method, params = {}) => new Promise(res => {
    const n = ++id;
    pending.set(n, res);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await sleep(1500);

  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) {
      throw new Error('页面内异常: ' + JSON.stringify(r.result.exceptionDetails));
    }
    return r.result.result.value;
  };
  const reload = async (wait = 1600) => { await send('Page.reload'); await sleep(wait); };
  const setViewport = async (w, h = 900, mobile = w < 600) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await sleep(150);
  };

  let closed = false;
  const close = async () => {
    if (closed) return; closed = true;
    try { ws.close(); } catch {}
    try { proc.kill(); } catch {}
    await sleep(250);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  };
  return { send, ev, reload, setViewport, errors, close };
}

export function createReporter() {
  let passes = 0, fails = 0;
  return {
    ok(name, cond, extra) {
      if (cond) { passes++; console.log('  OK  ' + name); }
      else {
        fails++; console.log('  BAD ' + name);
        if (extra !== undefined) {
          let t;
          try { t = JSON.stringify(extra); } catch { t = String(extra); }
          console.log('      ' + String(t).slice(0, 700));
        }
      }
    },
    get passes() { return passes; },
    get fails() { return fails; },
  };
}
