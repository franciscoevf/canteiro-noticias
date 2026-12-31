// Desenha os ícones do aplicativo (PNG) sem programas externos. Uso: node ferramentas/icones.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const pasta = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'icones');
fs.mkdirSync(pasta, { recursive: true });
const cor = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// Retângulos em uma grade de 100 x 100: prédio em forma de chip, com pinos e a peça içada.
const pecas = [
  ...[42, 52, 62, 72].flatMap(y => [[22, y, 56, 4, '#e6f0f1']]),
  [30, 36, 40, 46, '#ffffff'], [60, 36, 10, 46, '#b4d0d5'], [36, 43, 28, 24, '#0d3b47'], [42, 48, 16, 14, '#ff6b4f'],
  [38, 72, 5, 10, '#0d3b47'], [47.5, 72, 5, 10, '#0d3b47'], [57, 72, 5, 10, '#0d3b47'],
  [28, 24, 44, 7, '#ff6b4f'], [49, 14, 2, 10, '#e6f0f1']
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
        let c = '#0d3b47';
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
