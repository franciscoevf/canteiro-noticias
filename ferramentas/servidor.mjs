// Abre o aplicativo neste computador para teste: node ferramentas/servidor.mjs  ->  http://localhost:8765
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
http.createServer((q, r) => {
  let p;
  try { p = path.join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { r.writeHead(400).end(); return; }
  if (p.endsWith(path.sep)) p += 'index.html';
  if (!p.startsWith(raiz + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { r.writeHead(404).end('Não encontrado'); return; }
  r.writeHead(200, { 'Content-Type': `${tipos[path.extname(p)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-cache' });
  fs.createReadStream(p).pipe(r);
}).listen(8765, '127.0.0.1', () => console.log('http://localhost:8765'));
