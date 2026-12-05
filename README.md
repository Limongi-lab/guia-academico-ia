# Guia Acadêmico IA

Assistente que responde dúvidas sobre normas da graduação da UFU e da UNIUBE a partir dos documentos oficiais. Cada resposta cita o artigo e a página de origem, e quando a norma não cobre a pergunta o sistema diz que não encontrou, em vez de inventar.

> Este é um projeto de portfólio e **não é um canal oficial** de nenhuma das duas instituições. Ele erra. Confira sempre o documento citado antes de decidir qualquer coisa.

**Situação:** funciona de ponta a ponta na minha máquina (banco, API e front). Decidi não hospedar por enquanto: com o reranker rodando em CPU, uma pergunta leva cerca de 28 segundos, e o reranker hospedado ainda não foi medido. A alternativa é o vídeo de demonstração e as instruções para rodar localmente. Os números de qualidade estão abaixo, incluindo os ruins.

## Resumo

- **O que faz:** responde perguntas sobre normas da graduação citando artigo, página e o texto do artigo, e recusa quando a norma não cobre.
- **Como medi:** duas listas de perguntas separadas (DEV para decidir, TESTE para confirmar), com a regra de cada mudança escrita antes de ver o resultado.
- **Resultado no TESTE:** 19 de 30 perguntas com a fonte certa e 5 de 5 recusas corretas. No DEV, 28 de 32. A diferença entre os dois é o principal ponto em aberto.
- **O que falta:** a latência (cerca de 28 s por pergunta, sem GPU) e o diagnóstico de 6 recusas indevidas.

## O problema

Regras de trancamento, aproveitamento de estudos, estágio e TCC estão espalhadas em PDFs de dezenas de páginas, com redações antigas e novas misturadas. Eu queria uma ferramenta que respondesse com a fonte na mão, e que soubesse dizer "isso não está nas normas".

## Como funciona

```
pergunta + instituição
  -> embedding da pergunta (bge-m3, local)
  -> busca vetorial no pgvector, filtrada pela instituição (30 candidatos)
  -> reranking com cross-encoder (bge-reranker-v2-m3), fica com os 10 melhores
  -> contexto montado por artigo (até 3 artigos, com todos os trechos irmãos)
  -> Gemini responde citando por número [n]
  -> validação: citação inexistente ou ausente derruba a resposta
  -> resposta + fontes com o texto do artigo e o link do PDF
```

## Interface

Front em React (Vite), sem biblioteca de componentes.

- Tela inicial com sugestões de pergunta e escolha entre UFU e UNIUBE. Enter envia e Shift+Enter quebra linha.
- As marcas `[n]` na resposta são clicáveis e abrem o texto do artigo citado, com o link do PDF.
- Quando o sistema recusa, a tela mostra o estado "não encontrei" e nenhuma fonte.
- Cada resposta mostra, de forma discreta, o tempo de busca e geração e os tokens, e tem um link para reportar problema, que abre uma issue pública do GitHub já preenchida (só é enviada se você criar a issue).
- Um robô acompanha a conversa e muda de pose conforme o estado: acenando, ouvindo enquanto você digita, pensando, apontando para as fontes, recusando e erro. Os olhos seguem o mouse, e as animações são desligadas para quem pede movimento reduzido no sistema.
- O robô é um desenho original em SVG feito em código, criado com ajuda do Claude. Não usa nenhum personagem de terceiros.

![Tela inicial](docs/tela-inicial.png)

Pontos que valem explicar:

- **Um trecho por artigo.** Resoluções são divididas por artigo; artigos longos (mais de uns 1.500 caracteres) viram partes que compartilham um mesmo artigo-pai. Procedimentos são divididos por passo e páginas web por seção.
- **Só a redação vigente.** O parser descarta dispositivos marcados como revogados e fica com a versão mais nova quando há "Redação dada por...". As marcas são removidas do texto.
- **A recusa não vem da busca.** Medi a distância vetorial e o score do reranker: nenhum dos dois separa pergunta sem resposta de pergunta válida. A recusa acontece na geração, em três degraus: sem contexto, nem chama o modelo; o modelo responde `NAO_ENCONTRADO`; ou a resposta é rejeitada por citar uma fonte que não está no contexto ou por não citar nenhuma.
- **O filtro de instituição vem do usuário.** No app, quem escolhe UFU ou UNIUBE está escolhendo o filtro da busca.

## Corpus

23 fontes cadastradas em `fontes.json` (17 da UFU, 6 da UNIUBE). Hoje 13 documentos geram **493 trechos** (416 de resoluções, 24 passos de procedimentos, 53 de páginas). Os outros 10 ainda não foram processados: tabela de atividades complementares, PPC do curso, Resolução CONGRAD 92/2023, guia da PROGRAD, calendário e páginas da UNIUBE, e a tabela do PIAC, que é PDF escaneado e precisa de OCR. Os PDFs não são versionados; o script baixa tudo.

## Como avaliei

Duas listas de perguntas com resposta e fonte esperadas, escritas por mim a partir dos documentos:

- **DEV** (`avaliacao/perguntas.jsonl`): 40 perguntas, das quais 32 têm resposta na norma, 7 são perguntas que a norma não cobre (devem ser recusadas) e 1 está pendente. Usei para decidir tudo.
- **TESTE** (`avaliacao/perguntas_teste.jsonl`): 35 perguntas, 30 com resposta e 5 sem. Estágio da UFU e UNIUBE têm 15 perguntas cada. Não ajustei a geração olhando para ele.

Regras que segui: a regra de adoção de cada mudança era escrita antes de ver o resultado; mudança que não passava na regra não entrava, mesmo parecendo boa; nunca ajustei nada no conjunto de TESTE. Uma ressalva honesta: **o TESTE foi usado quatro vezes**. Três delas foram para decidir a busca (híbrida, filtro de instituição e reranker) e a quarta é a avaliação final de geração abaixo.

O avaliador mede **recusa correta**, **recusa indevida** e **citação correta** (a fonte esperada aparece entre as citadas). Ele **não confere o conteúdo** do texto da resposta: acertar a fonte não garante que a resposta esteja certa.

## Resultados

### Geração, conjunto de TESTE (configuração final)

Modelo `gemini-3.5-flash-lite`, 3 artigos no contexto, reranker local com pool de 30.

| | Resultado |
|---|---|
| Perguntas com resposta na norma (30) | **19 com a fonte certa (63,3%)**, 9 recusadas indevidamente (30,0%), 2 respondidas com a fonte errada |
| Perguntas sem resposta na norma (5) | **5 recusadas corretamente (100%)** |
| Tokens por pergunta (média) | 1.005 de entrada, 38 de saída |
| Latência do Gemini | média 3,4 s, mediana 2,9 s, máximo 17,5 s |

No DEV a mesma configuração chega a 28 de 32 (87,5%). **A diferença para o TESTE é grande** e não dá para atribuir só a ruído em 30 perguntas. O que sei: das 11 perguntas do TESTE que falharam, 5 (q119, q125, q127, q128, q129, todas de estágio da UFU) já eram falhas de recuperação conhecidas, quer dizer, o artigo certo nem chega ao contexto. As outras 6 recusas indevidas (q100, q106, q108, q114, q116, q120) ainda não foram diagnosticadas.

### Recuperação (hit@k por artigo ou passo esperado)

| Configuração | DEV @1 / @3 / @5 / @10 | TESTE @1 / @3 / @5 / @10 |
|---|---|---|
| Só vetorial | 0,58 / 0,74 / 0,81 / 0,90 | 0,60 / 0,70 / 0,70 / 0,73 |
| + filtro de instituição | 0,61 / 0,81 / 0,81 / 0,90 | 0,60 / 0,70 / 0,70 / 0,77 |
| + reranker (pool 30) | **0,71 / 0,87 / 0,94 / 0,94** | **0,63 / 0,77 / 0,80 / 0,83** |
| Híbrida (vetorial + texto, RRF) | descartada | 0,37 / 0,53 / 0,70 / 0,73 |

Esses números foram medidos antes da correção do parser descrita abaixo, que mexeu em 8 trechos de 493. Não repeti a medição de recuperação depois disso. O filtro de instituição quase não aparece no TESTE porque os enunciados já citam a instituição.

### Geração, o que tentei no DEV

Todas as linhas usam o mesmo modelo. "Fonte certa" é sobre as 32 perguntas com resposta; "recusa correta" sobre as 7 sem resposta.

| Variação | Recusa indevida | Fonte certa | Recusa correta | Tokens de entrada | Decisão |
|---|---|---|---|---|---|
| Base (3 artigos) | 4/32 | 27/32 | 6/7 | 760 | ponto de partida |
| 6 artigos no contexto | 4/32 | 27/32 | 5/7 | 1.730 | não adotada: mais que dobra os tokens sem ganho |
| Agrupar por artigo antes do reranker | 5/32 | 26/32 | 6/7 | 958 | não adotada |
| Regra de prompt contra conteúdo ausente | 4/32 | 27/32 | 6/7 | 829 | não adotada: sem efeito |
| Correção do parser (abaixo) | 3/32 | 28/32 | 6/7 | 768 | adotada |
| Marca de lacuna no texto + regra de prompt | 4/32 | 27/32 | 5/7 | 832 | revertida |

Com 32 perguntas, diferença de uma pergunta é ruído, por isso as regras pediam pelo menos duas a mais.

## Experimentos que não entraram

Cada item foi testado contra uma regra definida antes do resultado. O que não passou ficou fora do sistema, e os resultados continuam em `avaliacao/resultados/`.

- **Busca híbrida (vetorial + texto com RRF).** A busca textual sozinha foi fraca (DEV 0,45 / 0,48 / 0,55 / 0,71) e a híbrida piorou no TESTE (0,37 no @1, contra 0,60 da vetorial). Ficou no repositório como resultado negativo.
- **Agrupar trechos por artigo.** Falhou a regra no DEV e quebra os procedimentos, porque os passos de um procedimento compartilham o mesmo artigo-pai.
- **Mais contexto.** Passar de 3 para 6 artigos custou 128% mais tokens e piorou a recusa correta.
- **Regra de prompt contra inventar conteúdo.** Não mudou nada nos números.
- **Marcar lacunas conhecidas.** O Art. 122 (fórmula do CRA) é imagem no PDF. Coloquei uma marca "[conteúdo não extraído do PDF]" no texto e uma regra no prompt para recusar. Piorou o DEV e foi revertido. Na pergunta da fórmula (q056) o modelo chegou a escrever que o conteúdo não foi extraído, mas fora do formato exato pedido (`NAO_ENCONTRADO` sozinho), e foi contado como resposta.
- **Comparar modelos.** Tentei o `gemini-3.5-flash`, e o plano gratuito barrou com erro 429 depois de 25 chamadas (cota de 20 por dia). Não tenho essa comparação.

## Um bug que a avaliação achou

A pergunta "qual o CRA mínimo para pedir exame de suficiência?" era recusada, embora a resposta estivesse no Art. 157. Olhando o texto que o modelo recebia, os incisos I a IV do caput não estavam lá. A causa era o parser: ao detectar uma versão antiga ("I" repetido, com a nova marcada como "Redação dada"), ele comparava só o rótulo do inciso em todo o artigo. O inciso I do caput era apagado porque o § 1º também tinha um inciso I. Corrigi para comparar dentro do mesmo parágrafo. O efeito real foi pequeno: 8 trechos de 493 mudaram e uma pergunta do DEV passou a ser respondida (27 para 28 de 32).

## Limitações conhecidas

- **Latência:** na minha máquina (CPU, 8 threads, sem GPU) o reranker leva 19,4 s com 30 candidatos, 12,3 s com 20 e 8,0 s com 10. O embedding da pergunta leva 0,2 s e a busca no banco é desprezível. A primeira chamada leva cerca de 50 s por causa da partida a frio. Pelo servidor, uma pergunta completa levou 28,5 s. Há um adaptador para um reranker hospedado (`reranking_http.py`, modelo `bge-reranker-v2-m3` na Novita), mas ainda não consegui medi-lo contra a API real, então está marcado como experimental.
- **Fórmulas em imagem:** as fórmulas do CRA e do MGA (Arts. 122 e 123 das Normas Gerais) não entram no corpus. O modelo às vezes inventa a fórmula.
- **Dispositivos revogados são descartados de propósito.** Perguntas do tipo "esse requisito ainda vale?" são recusadas (q020 e q021 do DEV), porque a norma antiga não está no corpus.
- **Falhas de recuperação conhecidas:** q034 (o Art. 111 não aparece), q046 e as cinco de estágio da UFU no TESTE.
- **Seis recusas indevidas do TESTE sem diagnóstico.**
- **Avaliação pequena:** 32 perguntas no DEV e 30 no TESTE. O TESTE foi usado quatro vezes.
- **Corpus incompleto:** 10 de 23 fontes ainda sem trechos.
- **Limites da API em memória:** o limite por IP e o teto diário de tokens somem quando o processo reinicia e não valem com mais de um worker.
- **Privacidade:** a pergunta vai para a API do Gemini e, se o reranker hospedado estiver ligado, também para a Novita. No plano gratuito do Gemini o Google pode usar o conteúdo para melhorar produtos. O link "Reportar problema" abre uma issue pública com a pergunta já preenchida; ela só é publicada se a pessoa criar a issue. Não escreva dados pessoais.

## Como foi feito

Escrevi os testes antes do código e a implementação foi feita por um agente de código (Antigravity). Nada entrava sem `pytest` e `ruff` rodando na minha máquina, e o resumo do agente nunca valia como prova. Os testes e várias decisões foram feitos com ajuda do Claude, em um ambiente separado com uma implementação de referência descartável: cada suíte só era entregue depois de ser testada com mutações (alterar o código de propósito e conferir que algum teste falha). Mais de 500 testes de backend (`pytest`, 80 deles precisam do banco) e 107 de front (`vitest`).

## Como rodar

Pré-requisitos: Python 3.14 com [uv](https://docs.astral.sh/uv/), Docker, Node 18 ou mais novo e uma chave da API do Gemini. Os dois modelos de embedding e reranking têm cerca de 2,2 GB cada e são baixados na primeira execução.

```bash
docker compose up -d
uv sync --group embeddings

uv run python scripts/baixar_fontes.py
uv run python scripts/inspecionar_texto.py
uv run python scripts/extrair_paginas_fagen.py
uv run python scripts/gerar_chunks.py
uv run python scripts/carregar_banco.py
```

A chave fica só em variável de ambiente, nunca em arquivo:

```bash
export GEMINI_API_KEY="..."
export GUIA_ORIGENS_CORS="http://localhost:5173"
uv run python scripts/servir.py
```

No Windows (PowerShell) troque `export X="..."` por `$env:X = "..."`. Em outro terminal:

```bash
cd web
npm install
npm run dev
Para apontar o front para outra API, copie `web/.env.example` para `web/.env` e ajuste `VITE_API_URL`.
```

O front abre em `http://localhost:5173` e usa `VITE_API_URL` (padrão `http://127.0.0.1:8000`).

### Configuração do servidor

| Variável | Padrão | O que faz |
|---|---|---|
| `GEMINI_API_KEY` | (obrigatória) | chave do Gemini |
| `GUIA_MODELO_LLM` | `gemini-3.5-flash-lite` | modelo usado |
| `GUIA_RERANKER` | `local` | `local` ou `http` (experimental) |
| `GUIA_K_CANDIDATOS` / `GUIA_K_RECUPERACAO` | 30 / 10 | pool da busca e quantos seguem após o rerank |
| `GUIA_MAX_ARTIGOS` | 3 | artigos no contexto |
| `GUIA_ORIGENS_CORS` | vazio | origens permitidas, separadas por vírgula |
| `GUIA_LIMITE_POR_MINUTO` | 10 | requisições por IP por minuto |
| `GUIA_TETO_TOKENS` | sem teto | teto diário de tokens |
| `GUIA_CONFIAR_PROXY` | não | usa `X-Forwarded-For` para identificar o IP |
| `GUIA_DATABASE_URL` | `postgresql://guia:guia@127.0.0.1:5432/guia` | banco |

As credenciais do `docker-compose.yml` são só de desenvolvimento.

### API

- `GET /saude` devolve `{"status": "ok"}`.
- `POST /perguntar` recebe `{"pergunta": "...", "instituicao": "ufu" | "uniube"}` (pergunta de 1 a 500 caracteres) e devolve a resposta, se recusou e por quê, as citações (artigo, documento, link e texto do artigo), os tempos e os tokens. Erros: 422 (entrada inválida), 429 (limite, com `Retry-After`), 502 (falha do modelo), 503 (teto diário) e 500, todos com mensagem fixa que não expõe detalhes internos.

### Avaliação e testes

```bash
uv run pytest -q
cd web && npm test

uv run python scripts/avaliar_recuperacao.py --rerank --instituicao-da-fonte --rotulo meu-teste
uv run python scripts/avaliar_geracao.py --modelo gemini-3.5-flash-lite --rotulo meu-teste --pausa 5
```

Sem o Docker ligado, os testes que precisam do banco são pulados. Os resultados das rodadas ficam em `avaliacao/resultados/`. A avaliação de geração chama o Gemini uma vez por pergunta, então respeite a cota do seu plano com `--pausa`.

## Estrutura

```
src/guia/         ingestão, banco, busca, reranking, geração, API
scripts/          coleta, chunking, carga, avaliação e servidor
tests/            testes do backend
web/              front React (Vite)
avaliacao/        perguntas (DEV e TESTE) e resultados de cada rodada
fontes.json       fontes e prioridades
SOURCES.md        links e observações de cada documento
```

## Próximos passos

- [x] Hospedagem: decidi não hospedar por ora; a demonstração é em vídeo e o projeto roda localmente.
- [ ] Diagnosticar as seis recusas indevidas do TESTE.
- [ ] Medir o reranker hospedado.
- [ ] Decidir se o sistema deve avisar que um dispositivo foi revogado ou substituído.
- [ ] Processar as 10 fontes que faltam (atividades complementares, PPC, OCR do PIAC).
- [ ] Repetir a avaliação de recuperação com o corpus corrigido.

## Licença

MIT
