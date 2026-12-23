#!/usr/bin/env node
/**
 * serve.js — zero-dependency static server for this presentation.
 *
 * Run from the project root:   node scripts/serve.js  [--port 8000]
 * Then open http://localhost:8000/ (deck) and /presenter.html (console).
 *
 * A server is needed because browsers refuse iframes, fetch and module
 * scripts over file://. Nothing else about the deck requires tooling.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const PORT = Number(arg('port', process.env.PORT || 8000));

/** Read files.deck out of presentation.config.js without executing it. */
function indexFile() {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'presentation.config.js'), 'utf8');
    const m = src.match(/deck\s*:\s*["']([^"']+)["']/);
    if (m) return m[1];
  } catch (e) {}
  return 'index.html';
}

const INDEX = indexFile();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch (e) { res.writeHead(400); return res.end('Bad request'); }
  if (pathname === '/' || pathname === '') pathname = '/' + INDEX;

  const target = path.normalize(path.join(ROOT, pathname));
  if (!target.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }

  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); return res.end('Not found: ' + pathname); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(target).pipe(res);
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('Port ' + PORT + ' is busy. Try: node scripts/serve.js --port ' + (PORT + 1));
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log('Deck       http://localhost:' + PORT + '/');
  console.log('Presenter  http://localhost:' + PORT + '/presenter.html');
  console.log('Ctrl+C to stop.');
});
