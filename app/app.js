'use strict';
// Aplicativo sem dependências. O conteúdo vem de dados/edicoes.json e dados/AAAA-MM-DD.json.
const tela = document.getElementById('tela'), recado = document.getElementById('recado');
const cache = new Map();
let edicoes = [], pedido = 0, instalar = null, observador = null, espera;

// Todo texto entra como texto puro, nunca como HTML.
function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  e.append(...filhos.flat().filter(f => f != null && f !== false));
  return e;
}
const desenho = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content; }; // só desenhos fixos deste arquivo
const ICONE = {
  salvar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.5M8.3 13.2l6.4 3.5"/></svg>'
};
const FOGOS = '<g stroke-width="4" stroke-linecap="round" fill="none"><path stroke="#ff6b4f" d="M380 90v-34M380 110v34M370 100h-34M390 100h34M373 93l-24-24M387 93l24-24M373 107l-24 24M387 107l24 24"/><path stroke="#ffd9c9" d="M960 70v-24M960 86v24M952 78h-24M968 78h24M954 72l-17-17M966 72l17-17M954 84l-17 17M966 84l17 17"/></g>';
const capa = fogos => `<svg viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3b47"/><stop offset="1" stop-color="#2b7482"/></linearGradient></defs><path fill="url(#ceu)" d="M0 0h1200v360H0z"/>${fogos ? FOGOS : ''}<path fill="#1f5f6d" d="M0 360V230h90v-40h80v60h70v-90h84v100h90v-50h86v50h260v-80h80v50h90v-90h96v70h80v-40h94v190z"/><path fill="#0a2b34" d="M0 360V290h140v-30h110v40h90v60zM860 360v-80h110v-40h110v50h120v70z"/><path fill="#ffd9c9" d="M160 278h12v12h-12zM190 278h12v12h-12zM220 278h12v12h-12zM160 304h12v12h-12zM220 304h12v12h-12zM990 258h12v12h-12zM1020 258h12v12h-12zM1050 258h12v12h-12zM990 286h12v12h-12zM1050 286h12v12h-12zM890 300h12v12h-12zM40 310h12v12h-12zM80 310h12v12h-12z"/><path fill="#e6f0f1" d="M500 200h180v160H500z"/><path fill="#b4d0d5" d="M640 200h40v160h-40z"/><path stroke="#e6f0f1" stroke-width="8" d="M476 225h24M476 255h24M476 285h24M476 315h24M680 225h24M680 255h24M680 285h24M680 315h24"/><path fill="#0d3b47" d="M530 230h90v80h-90z"/><path fill="#ff6b4f" d="M550 248h50v44h-50z"/><path stroke="#0d3b47" stroke-width="4" d="M575 310v50M545 310v50M605 310v50"/><path stroke="#ff6b4f" stroke-width="6" fill="none" d="M752 360V60M776 360V60M752 340l24-30-24-30 24-30-24-30 24-30-24-30 24-30-24-30 24-30M540 70h330M560 54h200M540 70l20-16M764 20l-200 34M764 20l100 50M764 20v40"/><path fill="#0a2b34" d="M832 70h40v34h-40z"/><path fill="#ffd9c9" d="M780 76h26v28h-26z"/><path stroke="#e6f0f1" stroke-width="3" fill="none" d="M590 70v64M590 134l-44 22M590 134l44 22"/><path fill="#ff6b4f" d="M534 156h112v18H534z"/></svg>`;

const comoData = d => { const [a, m, dia] = d.split('-').map(Number); return new Date(a, m - 1, dia); };
const porExtenso = d => { const s = comoData(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const curta = d => d.split('-').reverse().slice(0, 2).join('/');
const hojeLocal = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const simples = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const seguro = u => { try { return new URL(u).protocol === 'https:' ? u : null; } catch { return null; } };

function avisar(t) { recado.textContent = t; recado.classList.add('v'); clearTimeout(espera); espera = setTimeout(() => recado.classList.remove('v'), 2400); }

// Notícias salvas ficam só neste aparelho, com o texto completo.
const salvas = {
  ler() { try { const v = JSON.parse(localStorage.getItem('salvas')); return Array.isArray(v) ? v : []; } catch { return []; } },
  tem(id) { return this.ler().some(s => s.id === id); },
  alternar(n) {
    const l = this.ler(), havia = l.some(s => s.id === n.id);
    try { localStorage.setItem('salvas', JSON.stringify(havia ? l.filter(s => s.id !== n.id) : [n, ...l])); }
    catch { avisar('Não foi possível salvar neste aparelho'); return havia; }
    avisar(havia ? 'Removida das salvas' : 'Notícia salva');
    return !havia;
  }
};

async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return JSON.parse((await r.text()).replace(/(R\$|US\$) (?=\d)/g, '$1\u00a0')); }
async function carregarEdicao(d) { if (!cache.has(d)) cache.set(d, await json(`dados/${d}.json`)); return cache.get(d); }

const links = fontes => (fontes || []).filter(f => seguro(f.url)).map(f => el('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer' }, f.nome));
const noticia = (n, secao, data) => ({ ...n, secao, data, id: `${data}|${n.titulo}` });

async function enviar(n) {
  const url = n.fontes?.map(f => seguro(f.url)).find(Boolean) || '';
  try {
    if (navigator.share) await navigator.share({ title: n.titulo, text: `${n.titulo}\n\n${n.texto}`, url });
    else { await navigator.clipboard.writeText(`${n.titulo}\n\n${n.texto}\n${url}`); avisar('Notícia copiada'); }
  } catch (e) { if (e.name !== 'AbortError') avisar('Não foi possível compartilhar'); }
}

function cartao(n, comOrigem, aoMudar) {
  const b = el('button', { class: 'ic', type: 'button', 'aria-pressed': salvas.tem(n.id), 'aria-label': `Salvar: ${n.titulo}` }, desenho(ICONE.salvar));
  b.addEventListener('click', () => { b.setAttribute('aria-pressed', salvas.alternar(n)); aoMudar?.(); });
  return el('article', {},
    comOrigem && el('p', { class: 'de' }, `${n.secao}, edição de ${curta(n.data)}`),
    el('h3', {}, n.titulo), el('p', {}, n.texto),
    n.impacto && el('p', {}, el('strong', {}, `${n.impacto.rotulo}: `), n.impacto.texto),
    el('div', { class: 'linha' }, el('p', { class: 'fontes' }, n.quando ? `${n.quando} ` : null, links(n.fontes)), b,
      el('button', { class: 'ic', type: 'button', 'aria-label': `Compartilhar: ${n.titulo}`, onclick: () => enviar(n) }, desenho(ICONE.enviar))));
}

function grafico(g) {
  const maior = Math.max(...g.barras.map(b => Math.abs(b.valor))) || 1;
  return el('figure', {}, el('figcaption', {}, g.titulo),
    g.barras.map(b => el('div', { class: b.destaque ? 'barra x' : 'barra' }, el('span', {}, b.nome), el('div', {}, el('u', { style: `width:${Math.abs(b.valor) / maior * 58}%` }), b.rotulo))),
    g.nota && el('p', { class: 'nota' }, g.nota));
}

function secao(s, data) {
  return el('section', { id: `s-${s.id}`, 'aria-label': s.nome }, el('div', { class: 'in' }, el('h2', {}, s.nome),
    s.indicadores && el('div', { class: 'numeros' }, s.indicadores.map(i => el('div', {}, el('span', {}, i.nome), el('b', {}, i.valor), el('i', {}, i.detalhe)))),
    s.nota && el('p', { class: 'nota' }, s.nota.texto ? `${s.nota.texto} ` : null, links(s.nota.fontes)),
    s.grafico && grafico(s.grafico),
    s.itens.map(n => cartao(noticia(n, s.nome, data))),
    s.rodape && el('p', { class: 'nota' }, `${s.rodape.texto} `, links(s.rodape.fontes))));
}

function convite() {
  if (!instalar) return null;
  const f = el('div', { class: 'faixa' }, el('div', { class: 'in' }, el('span', {}, 'Instale no celular para abrir com um toque.'),
    el('button', { class: 'bt', type: 'button', onclick: async () => { const i = instalar; instalar = null; f.remove(); await i.prompt(); } }, 'Instalar')));
  return f;
}

async function telaEdicao(data, vez) {
  const e = await carregarEdicao(data);
  if (vez !== pedido) return;
  const recente = data === edicoes[0].data;
  const partes = [...e.secoes.map(s => [s.id, s.curto || s.nome]), ...(e.agenda?.length ? [['agenda', 'Agenda']] : [])];
  const fichas = partes.map(([id, nome]) => el('button', { type: 'button', 'data-s': id, onclick: () => { document.documentElement.classList.add('suave'); document.getElementById(`s-${id}`).scrollIntoView(); } }, nome));
  const atrasada = recente && data < hojeLocal();
  tela.replaceChildren(
    el('header', { class: 'capa' }, el('div', { class: 'in' }, el('p', {}, `${porExtenso(data)}, ${e.hora}`), el('h1', {}, e.titulo)), desenho(capa(/-(12-31|01-01)$/.test(data)))),
    ...[atrasada && el('div', { class: 'faixa' }, el('div', { class: 'in' }, el('span', {}, `A edição de hoje ainda não saiu. Esta é a de ${curta(data)}.`))),
      !recente && el('div', { class: 'faixa' }, el('div', { class: 'in' }, el('span', {}, 'Esta é uma edição anterior.'), el('a', { href: '#hoje' }, 'Ver a mais recente'))), convite()].filter(Boolean),
    el('div', { class: 'essencial' }, el('div', { class: 'in' }, el('h2', {}, 'O essencial de hoje'), el('ul', {}, e.essencial.map(t => el('li', {}, t))))),
    el('div', { class: 'fichas' }, el('div', { role: 'group', 'aria-label': 'Ir para a seção' }, fichas)),
    ...e.secoes.map(s => secao(s, data)),
    ...(e.agenda?.length ? [el('section', { id: 's-agenda', 'aria-label': 'Para ficar de olho' }, el('div', { class: 'in' }, el('h2', {}, 'Para ficar de olho'),
      e.agenda.map(a => el('article', { class: 'data' }, el('b', {}, a.quando), el('div', {}, el('p', {}, a.texto), el('p', { class: 'fontes' }, links(a.fontes)))))))] : []));
  observador = new IntersectionObserver(v => {
    for (const x of v) if (x.isIntersecting) for (const f of fichas) {
      if (`s-${f.dataset.s}` === x.target.id) { f.setAttribute('aria-current', 'true'); f.parentElement.scrollTo({ left: f.offsetLeft - f.parentElement.offsetLeft - 20 }); }
      else f.removeAttribute('aria-current');
    }
  }, { rootMargin: '-20% 0px -75% 0px' });
  tela.querySelectorAll('section').forEach(s => observador.observe(s));
}

const topo = (t, p) => el('header', { class: 'topo' }, el('div', { class: 'in' }, el('h1', {}, t), p && el('p', {}, p)));

function telaBuscar(vez) {
  const campo = el('input', { type: 'search', id: 'busca', placeholder: 'Ex.: cobre, Selic, agentes', 'aria-label': 'Buscar notícias', enterkeyhint: 'search' });
  const saida = el('div', { 'aria-live': 'polite' }, el('p', { class: 'nota' }, 'Busca nas edições dos últimos 90 dias.'));
  let base = null, t;
  const buscar = async () => {
    const termos = simples(campo.value.trim()).split(/\s+/).filter(Boolean);
    if (termos.join('').length < 2) { saida.replaceChildren(el('p', { class: 'nota' }, 'Digite pelo menos duas letras.')); return; }
    if (!base) {
      const r = await Promise.allSettled(edicoes.slice(0, 90).map(e => carregarEdicao(e.data)));
      base = r.filter(x => x.status === 'fulfilled').flatMap(({ value: e }) => e.secoes.flatMap(s => s.itens.map(n => noticia(n, s.nome, e.data))))
        .map(n => ({ n, t: simples([n.titulo, n.texto, n.impacto?.texto, n.secao, ...(n.fontes || []).map(f => f.nome)].join(' ')) }));
    }
    if (vez !== pedido) return;
    const achou = base.filter(b => termos.every(x => b.t.includes(x))).slice(0, 60);
    saida.replaceChildren(el('p', { class: 'nota' }, achou.length ? `${achou.length} ${achou.length === 1 ? 'notícia encontrada' : 'notícias encontradas'}` : 'Nenhuma notícia com essas palavras.'), ...achou.map(b => cartao(b.n, true)));
  };
  campo.addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 200); });
  tela.replaceChildren(topo('Buscar'), el('div', { class: 'in' }, campo, saida));
}

function telaSalvas() {
  const l = salvas.ler();
  tela.replaceChildren(topo('Salvas', 'Guardadas só neste celular.'), el('div', { class: 'in' }, l.length ? l.map(n => cartao(n, true, telaSalvas)) : el('p', { class: 'nota' }, 'Toque no marcador de uma notícia para guardá-la aqui.')));
}

function telaEdicoes() {
  tela.replaceChildren(topo('Edições'), el('div', { class: 'in lista' }, edicoes.map(e => el('a', { href: `#edicao-${e.data}` }, el('span', {}, porExtenso(e.data)), el('b', {}, e.titulo)))));
}

async function abrir() {
  const vez = ++pedido, rota = location.hash.slice(1) || 'hoje', data = rota.match(/^edicao-(\d{4}-\d{2}-\d{2})$/)?.[1];
  observador?.disconnect();
  document.documentElement.classList.remove('suave');
  const aba = data ? 'edicoes' : ['buscar', 'salvas', 'edicoes'].includes(rota) ? rota : 'hoje';
  document.querySelectorAll('#menu a').forEach(a => a.hash === `#${aba}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try {
    if (aba === 'salvas') telaSalvas();
    else {
      if (!edicoes.length || aba === 'hoje') { const l = await json('dados/edicoes.json'); if (vez !== pedido) return; edicoes = l; }
      if (aba === 'buscar') telaBuscar(vez);
      else if (data) await telaEdicao(data, vez);
      else if (aba === 'edicoes') telaEdicoes();
      else {
        // Se a edição mais nova falhar, mostra a anterior.
        try { await telaEdicao(edicoes[0].data, vez); }
        catch (e) { if (!edicoes[1]) throw e; console.warn('Edição mais nova indisponível', e); await telaEdicao(edicoes[1].data, vez); }
      }
    }
  } catch (e) {
    if (vez !== pedido) return;
    console.error(e);
    tela.replaceChildren(topo('Sem conexão'), el('div', { class: 'aviso' }, el('p', {}, 'Não consegui carregar esta edição. Verifique a internet e tente de novo.'), el('button', { class: 'bt', type: 'button', onclick: abrir }, 'Tentar de novo')));
  }
  if (vez === pedido) scrollTo(0, 0);
}

addEventListener('hashchange', abrir);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; const c = tela.querySelector('.capa'); if (c && !tela.querySelector('.faixa .bt')) c.after(convite()); });
addEventListener('appinstalled', () => avisar('Aplicativo instalado'));
// Ao voltar para o aplicativo, procura edição nova sem interromper a leitura à toa.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !edicoes.length || (location.hash && location.hash !== '#hoje')) return;
  try { const l = await json('dados/edicoes.json'); if (l[0].data !== edicoes[0].data) abrir(); } catch { /* sem internet: mantém a edição aberta */ }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
abrir();
