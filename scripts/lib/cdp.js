/**
 * cdp.js — minimal Chrome DevTools Protocol client (no dependencies).
 *
 * Enough to launch headless Chrome/Edge, open pages, run JS in them, capture
 * console errors, take screenshots and print to PDF. Used by validate.js and
 * by anyone who wants to check a deck without installing Puppeteer.
 *
 * Requires Node 22+ (global WebSocket) and a Chromium-based browser.
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CANDIDATES = process.platform === 'win32' ? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
] : process.platform === 'darwin' ? [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
] : [
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
];

function findBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const c of CANDIDATES) if (fs.existsSync(c)) return c;
  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split('\n')[0].trim();
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch (e) {}
    await sleep(250);
  }
  throw new Error('browser did not answer ' + url);
}

class Session {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.listeners.forEach((fn) => fn(msg));
      }
    });
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(method + ' timed out')); }
      }, 30000);
    });
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('cannot connect to ' + wsUrl)), { once: true });
  });
  return new Session(ws);
}

class Browser {
  constructor(proc, port, userDataDir) {
    this.proc = proc;
    this.port = port;
    this.userDataDir = userDataDir;
    this.pages = [];
  }

  static async launch(opts = {}) {
    const bin = opts.binary || findBrowser();
    if (!bin) throw new Error('No Chrome/Edge/Chromium found. Set CHROME_PATH.');
    const port = opts.port || 9222 + Math.floor(Math.random() * 500);
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-cdp-'));
    const args = [
      '--headless=new',
      '--remote-debugging-port=' + port,
      '--user-data-dir=' + userDataDir,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=' + (opts.width || 1600) + ',' + (opts.height || 900),
      'about:blank',
    ];
    const proc = spawn(bin, args, { stdio: 'ignore' });
    const browser = new Browser(proc, port, userDataDir);
    await getJson('http://127.0.0.1:' + port + '/json/version');
    return browser;
  }

  async newPage(url, opts = {}) {
    const created = await getJson('http://127.0.0.1:' + this.port + '/json/new?' + encodeURIComponent(url), 1)
      .catch(async () => {
        // Newer Chrome requires PUT for /json/new.
        const res = await fetch('http://127.0.0.1:' + this.port + '/json/new?' + encodeURIComponent(url), { method: 'PUT' });
        return res.json();
      });
    const session = await connect(created.webSocketDebuggerUrl);
    const page = new Page(session, created.id, this);
    await page.init(opts);
    this.pages.push(page);
    return page;
  }

  async close() {
    for (const p of this.pages) p.session.close();
    try { this.proc.kill(); } catch (e) {}
    await sleep(200);
    try { fs.rmSync(this.userDataDir, { recursive: true, force: true }); } catch (e) {}
  }
}

class Page {
  constructor(session, targetId, browser) {
    this.session = session;
    this.targetId = targetId;
    this.browser = browser;
    this.errors = [];
    this.consoleErrors = [];
  }

  async init(opts) {
    const s = this.session;
    s.on((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails || {};
        this.errors.push(d.exception && d.exception.description ? d.exception.description : d.text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.consoleErrors.push((msg.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
    });
    await s.send('Page.enable');
    await s.send('Runtime.enable');
    if (opts.width && opts.height) {
      await s.send('Emulation.setDeviceMetricsOverride', {
        width: opts.width, height: opts.height, deviceScaleFactor: 1, mobile: false,
      });
    }
  }

  async navigate(url) {
    await this.session.send('Page.navigate', { url });
    await this.waitForLoad();
  }

  async waitForLoad(timeout = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const r = await this.eval('document.readyState');
      if (r === 'complete') return true;
      await sleep(120);
    }
    return false;
  }

  /** Evaluate an expression in the page and return its (JSON) value. */
  async eval(expression, awaitPromise = true) {
    const r = await this.session.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise,
    });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('eval failed: ' + (d.exception && d.exception.description ? d.exception.description : d.text));
    }
    return r.result.value;
  }

  async waitFor(expression, timeout = 8000, interval = 100) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try { if (await this.eval(expression)) return true; } catch (e) {}
      await sleep(interval);
    }
    return false;
  }

  /** A real, trusted mouse click at viewport coordinates — the only way to
   *  exercise code that (correctly) ignores synthetic events. */
  async click(x, y) {
    const base = { x, y, button: 'left', clickCount: 1, buttons: 1 };
    await this.session.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
    await sleep(30);
    await this.session.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  }

  /** A real key press dispatched through the browser's input pipeline. */
  async key(key, code) {
    const params = { key, code: code || key, windowsVirtualKeyCode: 0 };
    await this.session.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
    await this.session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  }

  async screenshot(file) {
    const r = await this.session.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  }

  async printToPDF(file, opts = {}) {
    const r = await this.session.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0,
      ...opts,
    });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  }

  async close() {
    this.session.close();
    try { await fetch('http://127.0.0.1:' + this.browser.port + '/json/close/' + this.targetId); } catch (e) {}
  }
}

module.exports = { Browser, Page, findBrowser, sleep };
