// Local development: serves docs/ at http://localhost:5173 and rebuilds whenever src/ changes.
//   npm run dev        (stop with Ctrl+C)
// Reload the browser after a rebuild (live reload is not possible under the site's strict CSP).
import { createServer } from 'node:http';
import { open } from 'node:fs/promises';
import { watch } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = 'docs';
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(normalize(ROOT))) { res.writeHead(403); return res.end(); }   // no access outside docs/
    const fh = await open(file, 'r');   // one handle: what was checked is what gets read
    try {
      if (!(await fh.stat()).isFile()) throw new Error('not a file');
      const body = await fh.readFile();
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    } finally { await fh.close(); }
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404 Not Found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`\n  サイト: http://localhost:${PORT}/\n  src/ を保存すると自動でビルドします（ブラウザは再読み込みしてください）\n`));

let timer = null, running = false, again = false;
const rebuild = () => {
  if (running) { again = true; return; }
  running = true;
  const t = Date.now();
  const p = spawn(process.execPath, ['build.mjs'], { stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (code) => {
    running = false;
    console.log(code === 0 ? `  ✔ ビルド完了 (${Date.now() - t}ms)` : '  ✖ ビルド失敗（上のエラーを確認）');
    if (again) { again = false; rebuild(); }
  });
};
watch('src', { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(rebuild, 150); });
watch('content', { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(rebuild, 150); });   // products / news edits rebuild too
rebuild();
