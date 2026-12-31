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
  ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  salvar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.5M8.3 13.2l6.4 3.5"/></svg>'
};
// Um símbolo por assunto, para reconhecer a seção de relance.
const SIMBOLO = Object.fromEntries(Object.entries({
  ia: '<path d="M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  linkedin: '<path d="M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5"/>',
  obras: '<path d="M3 18h18M5 18v-3a7 7 0 0 1 14 0v3M10 8.4V13M14 8.4V13M10 8.3V6h4v2.3"/>',
  economia: '<path d="M4 4v16h16M7 15l4-4 3 3 6-7M16 7h4v4"/>',
  cripto: '<circle cx="12" cy="12" r="9"/><path d="M9.5 8h4a2 2 0 0 1 0 4h-4zM9.5 12h4.5a2 2 0 0 1 0 4H9.5zM11 6v2M11 16v2"/>',
  agenda: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17h6"/>'
}).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));
const simbolo = id => el('span', { class: `sim t-${id}` }, SIMBOLO[id] ? desenho(SIMBOLO[id]) : null);
const titulo = (id, nome) => el('div', { class: 'tit' }, simbolo(id), el('h2', {}, nome));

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

function cartao(n, comOrigem, aoMudar, ancora) {
  const b = el('button', { class: 'ic', type: 'button', 'aria-pressed': salvas.tem(n.id), 'aria-label': `Salvar: ${n.titulo}` }, desenho(ICONE.salvar));
  b.addEventListener('click', () => { b.setAttribute('aria-pressed', salvas.alternar(n)); aoMudar?.(); });
  return el('article', { id: ancora, tabindex: ancora && '-1' },
    comOrigem && el('p', { class: 'de' }, `${n.secao}, edição de ${curta(n.data)}`),
    el('h3', {}, n.titulo), el('p', {}, n.texto),
    n.impacto && el('p', { class: 'efeito' }, el('strong', {}, n.impacto.rotulo), n.impacto.texto[0].toUpperCase() + n.impacto.texto.slice(1)),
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
  return el('section', { id: `s-${s.id}`, class: `t-${s.id}`, 'aria-label': s.nome }, el('div', { class: 'in' }, titulo(s.id, s.nome),
    s.indicadores && el('div', { class: 'numeros' }, s.indicadores.map(i => el('div', {}, el('span', {}, i.nome), el('b', {}, i.valor), el('i', {}, i.detalhe)))),
    s.nota && el('p', { class: 'nota' }, s.nota.texto ? `${s.nota.texto} ` : null, links(s.nota.fontes)),
    s.grafico && grafico(s.grafico),
    s.itens.map((n, i) => cartao(noticia(n, s.nome, data), false, null, `n-${s.id}-${i}`)),
    s.rodape && el('p', { class: 'nota' }, `${s.rodape.texto} `, links(s.rodape.fontes))));
}

// Cada destaque abre a notícia completa nesta mesma tela e mostra as fontes dela.
function destaque(d, e) {
  for (const s of e.secoes) {
    const i = s.itens.findIndex(n => n.titulo === d.noticia);
    if (i < 0) continue;
    return el('li', { class: `t-${s.id}` },
      el('button', { class: 'ir', type: 'button', onclick: () => abrirNoticia(`n-${s.id}-${i}`) }, simbolo(s.id), el('span', {}, el('small', {}, s.curto || s.nome), el('strong', {}, d.texto)), desenho(ICONE.ir)),
      el('p', { class: 'fontes', style: 'margin:0' }, 'Fonte: ', links(s.itens[i].fontes)));
  }
  return el('li', {}, el('strong', {}, d.texto));
}
function abrirNoticia(id) {
  const a = document.getElementById(id);
  tela.querySelector('.alvo')?.classList.remove('alvo');
  a.classList.add('alvo');
  history.pushState({ noticia: id }, ''); // o botão voltar do Android retorna aos destaques
  a.focus({ preventScroll: true });
  a.scrollIntoView();
}

function cotacoes(e) {
  const l = e.secoes.flatMap(s => s.id === 'economia' ? s.indicadores || [] : s.id === 'cripto' ? (s.indicadores || []).slice(0, 2) : []);
  return l.length ? el('div', { class: 'cotacoes' }, el('ul', { 'aria-label': 'Cotações', tabindex: '0' }, l.map(i => {
    const v = i.detalhe.match(/[+−-]\d+(?:,\d+)?%/)?.[0], dia = i.detalhe.match(/\d{1,2}\/\d{1,2}/)?.[0];
    return el('li', {}, el('span', {}, i.nome), el('b', {}, i.valor), v ? el('span', { class: v[0] === '+' ? 'sobe' : 'cai' }, v) : null, dia ? `${v ? ' ' : ''}em ${dia}` : null);
  }))) : null;
}

// Alguns navegadores escurecem a página mesmo quando ela pede para não fazer isso.
// O modo inverso (ver app.css) garante o visual claro neles; em Edições dá para ligar ou desligar.
const tom = {
  ler() { try { return localStorage.getItem('modo-claro'); } catch { return null; } },
  ligado() { return (this.ler() || (/SamsungBrowser/.test(navigator.userAgent) || matchMedia('(prefers-color-scheme: dark)').matches ? 'inverso' : 'normal')) === 'inverso'; },
  mudar() { const v = this.ligado() ? 'normal' : 'inverso'; try { localStorage.setItem('modo-claro', v); } catch { /* sem armazenamento */ } this.aplicar(); },
  aplicar() {
    const sim = this.ligado(), antiga = document.getElementById('camada');
    document.documentElement.classList.toggle('inverso', sim);
    if (!sim) antiga?.remove();
    else if (!antiga) {
      const c = el('canvas', { id: 'camada', width: 208, height: 208, 'aria-hidden': 'true' }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 208, 208);
      document.body.append(c);
    }
  }
};
tom.aplicar();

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
  const partes = [['inicio', 'Destaques'], ...e.secoes.map(s => [s.id, s.curto || s.nome]), ...(e.agenda?.length ? [['agenda', 'Agenda']] : [])];
  const fichas = partes.map(([id, nome]) => el('button', { type: 'button', 'data-s': id, onclick: () => id === 'inicio' ? scrollTo(0, 0) : document.getElementById(`s-${id}`).scrollIntoView() }, nome));
  const atrasada = recente && data < hojeLocal();
  tela.replaceChildren(
    el('header', { class: 'marca' }, el('div', { class: 'in' }, el('b', {}, 'Canteiro de Notícias'), el('span', {}, `${porExtenso(data)}, ${e.hora}`))),
    el('div', { class: 'fichas' }, el('div', { role: 'group', 'aria-label': 'Ir para a seção' }, fichas)),
    el('div', { id: 's-inicio' }, el('div', { class: 'capa' }, el('div', { class: 'in' }, el('p', { class: 'rot' }, 'Manchete do dia'), el('h1', { class: 'abertura' }, e.titulo))), ...[atrasada && el('div', { class: 'faixa' }, el('div', { class: 'in' }, el('span', {}, `A edição de hoje ainda não saiu. Esta é a de ${curta(data)}.`))),
      !recente && el('div', { class: 'faixa' }, el('div', { class: 'in' }, el('span', {}, 'Esta é uma edição anterior.'), el('a', { href: '#hoje' }, 'Ver a mais recente'))), convite(), cotacoes(e)].filter(Boolean),
      el('div', { class: 'in' }, el('div', { class: 'essencial' }, el('p', { class: 'rot' }, 'O essencial de hoje'), el('ol', {}, e.essencial.map(d => destaque(d, e)))))),
    ...e.secoes.map(s => secao(s, data)),
    ...(e.agenda?.length ? [el('section', { id: 's-agenda', class: 't-agenda', 'aria-label': 'Para ficar de olho' }, el('div', { class: 'in' }, titulo('agenda', 'Para ficar de olho'),
      e.agenda.map(a => el('article', { class: 'data' }, el('b', {}, a.quando), el('div', {}, el('p', {}, a.texto), el('p', { class: 'fontes' }, links(a.fontes)))))))] : []));
  observador = new IntersectionObserver(v => {
    for (const x of v) if (x.isIntersecting) for (const f of fichas) {
      if (`s-${f.dataset.s}` === x.target.id) { f.setAttribute('aria-current', 'true'); f.parentElement.scrollTo({ left: f.offsetLeft - f.parentElement.offsetLeft - 20 }); }
      else f.removeAttribute('aria-current');
    }
  }, { rootMargin: '-20% 0px -75% 0px' });
  tela.querySelectorAll('#s-inicio, section').forEach(s => observador.observe(s));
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
  tela.replaceChildren(topo('Edições'), el('div', { class: 'in lista' }, edicoes.map(e => el('a', { href: `#edicao-${e.data}` }, el('span', {}, porExtenso(e.data)), el('b', {}, e.titulo)))),
    el('div', { class: 'in' }, el('p', { class: 'nota' }, sobre()),
      el('button', { class: 'bt leve', type: 'button', onclick: () => tom.mudar() }, 'Trocar o modo de cor')));
}
// Ajuda a descobrir problemas de aparelho. Só aparece na tela; nada é enviado.
const VERSAO = 9; // o mesmo número do cache em sw.js
function sobre() {
  const u = navigator.userAgent, m = u.match(/(SamsungBrowser|EdgA?|OPR|Firefox)\/(\d+)/) || u.match(/(Chrome)\/(\d+)/);
  const nome = m ? `${{ SamsungBrowser: 'Samsung Internet', EdgA: 'Edge', Edg: 'Edge', OPR: 'Opera' }[m[1]] || m[1]} ${m[2]}` : 'navegador não identificado';
  return `Versão ${VERSAO}, ${nome}, celular no modo ${matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'}`;
}

async function abrir() {
  const vez = ++pedido, rota = location.hash.slice(1) || 'hoje', data = rota.match(/^edicao-(\d{4}-\d{2}-\d{2})$/)?.[1];
  observador?.disconnect();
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
// Versão nova do aplicativo: procura ao abrir e ao voltar para a tela, e recarrega sozinho.
if ('serviceWorker' in navigator) {
  let tinhaVersao = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinhaVersao) location.reload(); tinhaVersao = true; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(console.error);
}
abrir();
