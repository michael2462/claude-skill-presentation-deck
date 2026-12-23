#!/usr/bin/env node
/**
 * scaffold.js — create a new presentation project from the skill's template.
 *
 * Usage
 *   node scaffold.js --name "Quarterly Review" --dir ./decks/quarterly-review
 *                    [--slug quarterly-review] [--lang en] [--text-dir ltr]
 *                    [--canvas 1920x1080] [--prototype] [--live-edit]
 *                    [--slide-management] [--force]
 *
 * Copies assets/template into --dir, fills every placeholder, derives
 * per-presentation namespaces from the slug, and verifies the result.
 * The installed template is never modified.
 *
 * Node >= 16, no dependencies, Windows/macOS/Linux.
 */
const fs = require('fs');
const path = require('path');

const TEMPLATE_DIR = path.resolve(__dirname, '..', 'assets', 'template');
const TEXT_EXT = new Set(['.html', '.js', '.css', '.md', '.json', '.svg', '.bat', '.sh', '.txt']);
const CONFLICT_FILES = ['index.html', 'presenter.html', 'presentation.config.js'];

function parseArgs(argv) {
  const out = { flags: new Set() };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) { out[key] = next; i++; }
    else out.flags.add(key);
  }
  return out;
}

function slugify(s) {
  return String(s)
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'presentation';
}

function shortId(seed) {
  let h = 5381;
  const s = seed + '|' + Date.now();
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36).slice(0, 6);
}

function die(msg) {
  console.error('scaffold: ' + msg);
  process.exit(1);
}

function copyTree(from, to, opts) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (opts.skip.has(entry.name)) continue;
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst, opts);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (TEXT_EXT.has(ext)) {
      let text = fs.readFileSync(src, 'utf8');
      for (const [token, value] of Object.entries(opts.replacements)) {
        text = text.split(token).join(value);
      }
      text = applyBlocks(text, opts.features);
      if (entry.name === 'presentation.config.js') text = applyFeatures(text, opts.features);
      fs.writeFileSync(dst, text, 'utf8');
    } else {
      fs.copyFileSync(src, dst);
    }
    opts.written.push(path.relative(opts.root, dst).split(path.sep).join('/'));
  }
}

/** Template content between <FEATURE>-BLOCK markers is kept only when that
 *  feature is on; the marker lines themselves always come out. */
const BLOCKS = { 'PROTOTYPE-BLOCK': 'prototype', 'LIVE-EDIT-BLOCK': 'liveEdit' };

function applyBlocks(text, features) {
  const lines = text.split('\n');
  const out = [];
  let dropping = false;
  for (const raw of lines) {
    const line = raw.replace(/\r$/, '');
    const start = Object.keys(BLOCKS).find((n) => line.includes(n + ':START'));
    if (start) { dropping = !features[BLOCKS[start]]; continue; }
    if (Object.keys(BLOCKS).some((n) => line.includes(n + ':END'))) { dropping = false; continue; }
    if (!dropping) out.push(line);
  }
  return out.join('\n');
}

function applyFeatures(text, features) {
  for (const [key, value] of Object.entries(features)) {
    const re = new RegExp('(' + key + '\\s*:\\s*)(true|false)');
    text = text.replace(re, '$1' + String(value));
  }
  return text;
}

/** Every local href/src referenced by the generated HTML must exist. */
function checkReferences(root) {
  const problems = [];
  for (const file of ['index.html', 'presenter.html']) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) { problems.push('missing ' + file); continue; }
    const html = fs.readFileSync(full, 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') || ref.startsWith('mailto:')) continue;
      const target = path.join(root, ref.split('?')[0]);
      if (!fs.existsSync(target)) problems.push(file + ' references missing file: ' + ref);
    }
  }
  return problems;
}

function checkPlaceholders(root, written) {
  const problems = [];
  for (const rel of written) {
    const ext = path.extname(rel).toLowerCase();
    if (!TEXT_EXT.has(ext)) continue;
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    const left = text.match(/__[A-Z_]+__/g);
    if (left) problems.push(rel + ' still contains ' + [...new Set(left)].join(', '));
  }
  return problems;
}

function main() {
  const args = parseArgs(process.argv);
  if (args.flags.has('help') || !args.name || !args.dir) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\*\*?|^ \* ?/gm, '').trim());
    process.exit(args.name && args.dir ? 0 : 1);
  }
  if (!fs.existsSync(TEMPLATE_DIR)) die('template not found at ' + TEMPLATE_DIR);

  const title = String(args.name);
  const slug = slugify(args.slug || title);
  const lang = args.lang || 'en';
  const textDir = args['text-dir'] || (['he', 'ar', 'fa', 'ur'].includes(lang) ? 'rtl' : 'ltr');
  const canvas = String(args.canvas || '1920x1080').toLowerCase().split('x');
  const canvasW = parseInt(canvas[0], 10) || 1920;
  const canvasH = parseInt(canvas[1], 10) || 1080;
  const root = path.resolve(process.cwd(), args.dir);

  if (fs.existsSync(root)) {
    const clash = CONFLICT_FILES.filter((f) => fs.existsSync(path.join(root, f)));
    if (clash.length && !args.flags.has('force')) {
      die('target already contains ' + clash.join(', ') + '\n'
        + '       choose an empty directory, or pass --force to overwrite those files.');
    }
  }

  const replacements = {
    __TITLE__: title.replace(/"/g, '&quot;'),
    __SLUG__: slug,
    __ID__: slug + '-' + shortId(slug),
    __LANG__: lang,
    __DIR__: textDir,
    __CANVAS_W__: String(canvasW),
    __CANVAS_H__: String(canvasH),
  };

  const features = {
    prototype: args.flags.has('prototype'),
    liveEdit: args.flags.has('live-edit'),
    slideManagement: args.flags.has('slide-management'),
  };

  const skip = new Set();
  if (!features.prototype) {
    // Nothing prototype-related ships in a deck that has no prototype:
    // no example app, no bridge script, no placeholder capture.
    skip.add('prototype');
    skip.add('prototype-bridge.js');
    skip.add('prototype-fallback.svg');
  }
  if (!features.liveEdit) { skip.add('live-edit.js'); skip.add('live-edit.css'); }

  const written = [];
  copyTree(TEMPLATE_DIR, root, { replacements, features, skip, written, root });

  const problems = [...checkPlaceholders(root, written), ...checkReferences(root)];
  if (problems.length) {
    console.error('\nGenerated with problems:');
    problems.forEach((p) => console.error('  ! ' + p));
    process.exitCode = 1;
  }

  const rel = path.relative(process.cwd(), root) || '.';
  console.log('Created "' + title + '" in ' + rel + ' (' + written.length + ' files)');
  console.log('  slug           ' + slug);
  console.log('  canvas         ' + canvasW + 'x' + canvasH);
  console.log('  language       ' + lang + ' / ' + textDir);
  console.log('  channel        ' + slug + '-deck');
  console.log('  storage prefix ' + slug + ':');
  console.log('  features       ' + (Object.entries(features).filter(([, v]) => v).map(([k]) => k).join(', ') || 'defaults'));
  console.log('\nNext:');
  console.log('  cd ' + rel);
  console.log('  node scripts/serve.js');
  console.log('  open http://localhost:8000/  and  http://localhost:8000/presenter.html');
  console.log('\nThen: edit styles/theme.css for this presentation\'s visual direction,');
  console.log('write the slides in index.html, and the notes in content/notes.js.');
}

main();
