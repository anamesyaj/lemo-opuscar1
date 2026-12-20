// usage: node render.mjs <outdir> <frames: "a-b" or "1,2,3"> [step] [quality]
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

const [, , outdir, spec, step = '1', qual = '0.96'] = process.argv;
fs.mkdirSync(outdir, { recursive: true });
const frames = [];
for (const part of spec.split(',')) {
  if (part.includes('-')) {
    const [a, b] = part.split('-').map(Number);
    for (let f = a; f <= b; f += +step) frames.push(f);
  } else {
    frames.push(+part);
  }
}

const root = process.env.WEB || path.resolve('web');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
};

const srv = http.createServer((q, s) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '');
  const p = path.join(root, rel || 'index.html');
  let st;
  try {
    st = fs.statSync(p);
  } catch {
    s.writeHead(404);
    return s.end();
  }
  if (!st.isFile()) {
    s.writeHead(404);
    return s.end();
  }
  const ct = MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';
  s.writeHead(200, { 'Content-Type': ct });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise((r) => srv.on('listening', r));

const port = srv.address().port;
const url = `http://localhost:${port}/index.html${process.env.HASH || ''}`;
const b = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ],
});

async function openPage() {
  const page = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('PAGE', m.text());
  });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
  if (await page.evaluate(() => window.err)) {
    console.log('page error');
    await page.close();
    throw new Error('window.err set on page');
  }
  return page;
}

const RECYCLE_EVERY = 65;
let pg = await openPage();
let sinceRecycle = 0;
let rendered = 0;
const t0 = Date.now();

async function evalFrame(f, q) {
  return pg.evaluate(([fr, ql]) => {
    if (window.location.hash === '#nd') window.DEBUG_ND = 1;
    if (window.location.hash === '#e') window.DEBUG_E = 1;
    window.renderFrame(fr);
    return document.getElementById('c').toDataURL('image/jpeg', ql);
  }, [f, q]);
}

for (const f of frames) {
  const outPath = path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`);
  if (process.env.RESUME && fs.existsSync(outPath)) continue;

  let d;
  try {
    d = await evalFrame(f, +qual);
  } catch (e) {
    console.log(`f${f} failed (${e.message.split('\n')[0]}); reopening page and retrying`);
    try { await pg.close(); } catch {}
    pg = await openPage();
    sinceRecycle = 0;
    d = await evalFrame(f, +qual);
  }

  fs.writeFileSync(outPath, Buffer.from(d.split(',')[1], 'base64'));
  rendered++;
  sinceRecycle++;
  if (rendered % 25 === 0) {
    const el = (Date.now() - t0) / 1000;
    console.log(`progress ${rendered}/${frames.length} (f${f}), ${(el / rendered).toFixed(2)} s/frame`);
  }
  if (sinceRecycle >= RECYCLE_EVERY && rendered < frames.length) {
    await pg.close();
    pg = await openPage();
    sinceRecycle = 0;
  }
}

const totalEl = (Date.now() - t0) / 1000;
console.log(`done ${rendered} frames (of ${frames.length}), ${(totalEl / Math.max(1, rendered)).toFixed(2)} s/frame`);
await pg.close();
await b.close();
srv.close();
