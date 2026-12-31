// Desenha os ícones do aplicativo (PNG) sem programas externos. Uso: node ferramentas/icones.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const pasta = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'icones');
fs.mkdirSync(pasta, { recursive: true });
const cor = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// Retângulos em uma grade de 100 x 100: uma página de jornal com manchete, foto e colunas.
const pecas = [
  [26, 24, 48, 52, '#ffffff'], [32, 31, 36, 6, '#14202b'], [32, 42, 17, 15, '#1f5fbf'],
  ...[42, 47.5, 53].map(y => [53, y, 15, 3, '#8b9aa5']), ...[62, 67.5].map(y => [32, y, 36, 3, '#8b9aa5'])
];
function png(lado, escala, raio) {
  const S = 4, linhas = [];
  for (let y = 0; y < lado; y++) {
    const l = Buffer.alloc(1 + lado * 4);
    for (let x = 0; x < lado; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let i = 0; i < S * S; i++) {
        const u = (x + (i % S + .5) / S) / lado * 100, v = (y + (Math.floor(i / S) + .5) / S) / lado * 100;
        const dx = Math.max(raio - u, u - 100 + raio, 0), dy = Math.max(raio - v, v - 100 + raio, 0);
        if (raio && dx * dx + dy * dy > raio * raio) continue;
        const p = (u - 50) / escala + 50, q = (v - 50) / escala + 48;
        let c = '#1f5fbf';
        for (const [px, py, w, h, k] of pecas) if (p >= px && p < px + w && q >= py && q < py + h) c = k;
        const [cr, cg, cb] = cor(c); r += cr; g += cg; b += cb; a++;
      }
      if (a) l.set([r / a, g / a, b / a, a / (S * S) * 255].map(Math.round), 1 + x * 4);
    }
    linhas.push(l);
  }
  const bloco = (t, d) => { const c = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), k = Buffer.alloc(4); n.writeUInt32BE(d.length); k.writeUInt32BE(zlib.crc32(c)); return Buffer.concat([n, c, k]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(lado, 0); ih.writeUInt32BE(lado, 4); ih.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ih), bloco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), bloco('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(pasta, 'icone-192.png'), png(192, 1.15, 22));
fs.writeFileSync(path.join(pasta, 'icone-512.png'), png(512, 1.15, 22));
fs.writeFileSync(path.join(pasta, 'icone-mascara-512.png'), png(512, .85, 0));
console.log('Ícones criados');
