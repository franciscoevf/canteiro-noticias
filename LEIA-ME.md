# Canteiro de Notícias

Aplicativo de notícias para Android, instalado pelo navegador. Sem servidor próprio e sem programas externos.

| Pasta | O que tem |
|---|---|
| `docs/` | O aplicativo. É a pasta que a hospedagem publica como site (o projeto inteiro é público no GitHub). |
| `docs/dados/` | Uma edição por dia (`AAAA-MM-DD.json`) e a lista `edicoes.json`. |
| `ferramentas/validar.mjs` | Confere as edições e recria a lista. Recusa edição com erro. |
| `ferramentas/servidor.mjs` | Abre o aplicativo neste computador, em http://localhost:8765. |
| `ferramentas/icones.mjs` | Redesenha os ícones. |

## Nova edição

1. Crie `docs/dados/AAAA-MM-DD.json` com a mesma estrutura da edição mais recente.
2. Rode `node ferramentas/validar.mjs`. Só publique se terminar com `OK`.

Cada destaque de `essencial` tem `texto` e `noticia` (o título exato da notícia que ele abre). Cada seção pode ter `nota`, `indicadores`, `grafico` e `rodape`. Os textos são sempre exibidos como texto puro.

## Mudança no aplicativo

Ao mudar a lista de arquivos em `docs/sw.js`, troque também `noticias-v1` por `noticias-v2`, e assim por diante.
