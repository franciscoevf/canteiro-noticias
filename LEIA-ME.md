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

Ao mudar qualquer arquivo do aplicativo (não as edições em `docs/dados`), aumente o número em `noticias-v9` no `docs/sw.js` e `VERSAO` no `docs/app.js`. É isso que faz o celular trocar de versão sozinho.

## Manchete

A manchete (`titulo`) traz um fato só, o mais importante do dia, com verbo e em até 10 palavras. Não junte assuntos com "e": os outros já aparecem em `essencial`. O fato precisa ser uma notícia da edição e o primeiro item de `essencial`. Sem exagero, sem pergunta e sem afirmar mais do que a fonte confirma.

## Exatidão

- `hora` é a hora real de Brasília no momento de publicar (comando `date`), nunca uma estimativa.
- Todo número precisa aparecer em uma das fontes ligadas à notícia. Se não aparecer, tire o número ou troque a fonte.

## Critério dos posts do LinkedIn

Até 6 posts públicos dos últimos 7 dias. O post só entra se ensinar algo que o leitor possa usar ou testar: ferramenta em uso (qual, em que tarefa e como), resultado concreto, método que dá para copiar ou lição de quem implantou. Prioridade: (1) IA em obras, engenharia, planejamento, orçamento e BIM; (2) IA para criar software: agentes, programação, testes e custos; (3) IA na gestão de pequenas empresas. Fica de fora: frase motivacional, previsão genérica, opinião sem exemplo, propaganda sem demonstração, venda de curso, "comente EU QUERO" e número sem explicar como foi medido. Valem profissionais que mostram o próprio trabalho, não só nomes famosos; procure brasileiros primeiro. Cada item: nome e cargo no título; ferramenta, o que a pessoa fez e resultado no texto; e uma linha "Como aplicar". Avise quando o autor vende a ferramenta. Reações só desempatam. Não complete com post fraco ou antigo: entregue menos e diga quantos passaram. No arquivo da edição, "Como aplicar" vai em `impacto.rotulo` e é obrigatório.
