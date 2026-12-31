// Confere todas as edições em docs/dados e recria a lista docs/dados/edicoes.json.
// Uso: node ferramentas/validar.mjs   (sai com erro se algo estiver errado)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'dados');
const erros = [], lista = [];
const texto = v => typeof v === 'string' && v.trim().length > 0;

for (const arq of fs.readdirSync(pasta).filter(a => /^\d{4}-\d{2}-\d{2}\.json$/.test(a)).sort().reverse()) {
  const erro = m => erros.push(`${arq}: ${m}`);
  let e;
  try { e = JSON.parse(fs.readFileSync(path.join(pasta, arq), 'utf8')); } catch (x) { erro(`JSON inválido (${x.message})`); continue; }
  const fontes = (l, onde) => {
    if (!Array.isArray(l) || !l.length) return erro(`${onde} está sem fonte`);
    for (const f of l) { let ok = texto(f?.nome); try { ok &&= new URL(f.url).protocol === 'https:'; } catch { ok = false; } if (!ok) erro(`${onde} tem fonte inválida`); }
  };
  if (e.data !== arq.slice(0, 10)) erro('a data não bate com o nome do arquivo');
  if (!texto(e.titulo) || !texto(e.hora)) erro('falta titulo ou hora');
  if (!Array.isArray(e.essencial) || e.essencial.length !== 3) erro('"essencial" precisa de 3 destaques');
  else {
    const titulos = (e.secoes || []).flatMap(s => (s.itens || []).map(n => n.titulo));
    for (const d of e.essencial) if (!texto(d?.texto) || !titulos.includes(d?.noticia)) erro(`destaque sem notícia correspondente: ${d?.texto}`);
  }
  const ids = (e.secoes || []).map(s => s.id).join(',');
  if (ids !== 'ia,linkedin,obras,economia,cripto') erro(`seções fora do padrão: ${ids}`);
  for (const s of e.secoes || []) {
    if (!texto(s.nome) || !Array.isArray(s.itens)) { erro(`seção ${s.id} incompleta`); continue; }
    if (!s.itens.length && !texto(s.nota?.texto)) erro(`seção ${s.id} vazia precisa de uma nota`);
    const titulos = new Set();
    for (const n of s.itens) {
      if (!texto(n.titulo) || !texto(n.texto) || !texto(n.quando)) erro(`item incompleto em ${s.id}: ${n.titulo}`);
      if (n.impacto && (!texto(n.impacto.rotulo) || !texto(n.impacto.texto))) erro(`impacto incompleto: ${n.titulo}`);
      if (['ia', 'linkedin', 'obras', 'economia'].includes(s.id) && !n.impacto) erro(`falta impacto: ${n.titulo}`);
      if (titulos.has(n.titulo)) erro(`título repetido: ${n.titulo}`);
      titulos.add(n.titulo);
      fontes(n.fontes, `"${n.titulo}"`);
    }
    if (['economia', 'cripto'].includes(s.id)) {
      if (s.indicadores?.length !== 4 || !s.indicadores.every(i => texto(i.nome) && texto(i.valor) && texto(i.detalhe))) erro(`${s.id} precisa de 4 indicadores completos`);
      fontes(s.nota?.fontes, `indicadores de ${s.id}`);
    }
    if (s.grafico && !s.grafico.barras?.every(b => texto(b.nome) && texto(b.rotulo) && Number.isFinite(b.valor))) erro(`gráfico inválido em ${s.id}`);
  }
  if (!Array.isArray(e.agenda) || e.agenda.length > 3) erro('"agenda" deve ter até 3 datas');
  else for (const a of e.agenda) { if (!texto(a.quando) || !texto(a.texto)) erro('data incompleta na agenda'); fontes(a.fontes, `agenda ${a.quando}`); }
  const palavras = JSON.stringify(e, (k, v) => ['url', 'id', 'data', 'curto', 'valor', 'noticia'].includes(k) && typeof v !== 'object' && k !== 'valor' ? undefined : v)
    .replace(/"[a-z]+":/g, ' ').split(/[^\p{L}\p{N}.,$%°º]+/u).filter(p => /[\p{L}\p{N}]/u.test(p)).length;
  if (palavras > 1150) erro(`longa demais: ${palavras} palavras (máximo 1150)`);
  console.log(`${arq}: ${palavras} palavras, ${(e.secoes || []).reduce((t, s) => t + (s.itens?.length || 0), 0)} itens`);
  lista.push({ data: e.data, titulo: e.titulo });
}
if (!lista.length) erros.push('nenhuma edição encontrada');
if (erros.length) { console.error('ERROS\n- ' + erros.join('\n- ')); process.exit(1); }
fs.writeFileSync(path.join(pasta, 'edicoes.json'), JSON.stringify(lista, null, 1) + '\n');
console.log(`OK: ${lista.length} edição(ões) na lista`);
