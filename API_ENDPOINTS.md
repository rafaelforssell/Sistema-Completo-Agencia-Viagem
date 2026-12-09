# Contrato da API REST assumido pelo frontend

Este documento descreve os endpoints que o frontend espera encontrar no backend
(Node.js/Express + PostgreSQL, especificado em outro prompt). Use-o como
especificação para implementar ou ajustar a API.

## Convenções gerais

- Base URL: definida em `API_BASE_URL` (variável de ambiente do frontend, nunca exposta ao browser).
- Autenticação: JWT Bearer. Todas as rotas abaixo, exceto `POST /auth/login`, exigem
  `Authorization: Bearer <token>`. O frontend nunca envia o token do browser — ele fica em
  cookie httpOnly no servidor Next.js e é anexado nas chamadas via proxy interno
  (`src/app/api/[...path]/route.ts`).
- Formato de erro padrão (qualquer status 4xx/5xx):
  ```json
  { "mensagem": "Descrição legível do erro", "detalhes": { } }
  ```
- Listagens paginadas retornam sempre:
  ```json
  {
    "dados": [ /* itens */ ],
    "total": 123,
    "pagina": 1,
    "porPagina": 10,
    "totalPaginas": 13
  }
  ```
  Query params comuns: `pagina` (1-indexed), `porPagina`, `busca` (texto livre),
  `ordenarPor`, `ordem` (`asc`|`desc`).
- Datas em ISO 8601 (`YYYY-MM-DD` para datas simples, `YYYY-MM-DDTHH:mm:ssZ` para timestamps).
- Valores monetários em `number` (BRL, ponto decimal), não em centavos.

## Autenticação

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/login` | Body `{ email, senha }`. Resposta `{ token, admin: { id, nome, email } }`. |
| GET | `/auth/me` | Retorna `{ id, nome, email }` do admin autenticado. |

## Clientes

| Método | Rota | Descrição |
|---|---|---|
| GET | `/clientes` | Lista paginada. Filtros: `busca`. |
| GET | `/clientes/:id` | Detalhe, incluindo `anexos[]` e `viagens[]` (resumo). |
| POST | `/clientes` | Cria cliente. |
| PUT | `/clientes/:id` | Atualiza cliente. |
| DELETE | `/clientes/:id` | Remove cliente. |

Campos: `nome`, `email?`, `telefone?`, `telefoneDdi?` (código do país, ex.: `+55`),
`dataNascimento?`, `numeroPassaporte?`, `validadePassaporte?`, `rg?`, `cpf?`, `cep?`,
`logradouro?`, `numero?`, `complemento?`, `bairro?`, `cidade?`, `estado?`, `observacoes?`.

## Viagens

| Método | Rota | Descrição |
|---|---|---|
| GET | `/viagens` | Lista paginada. Filtros: `busca`, `status`, `clienteId`. |
| GET | `/viagens/:id` | Detalhe, incluindo `cliente`, `trechos[]`, `passageiros[]`, `pagamentos[]`, `reembolsos[]`, `comissao?`, `vendas[]`, `anexos[]`. |
| GET | `/viagens/:id/resumo` | Guia completo: viagem + `cliente`, `trechos[]`, `passageiros[]`, `vendas[]` (itens com `fornecedorNome`), `pagamentos[]`, `contas[]`, `comissoes[]`, `reembolsos[]` e `totais: { totalVendido, pagoFornecedores, recebido, aReceber, comissao }`. |
| POST | `/viagens` | Cria a viagem **e, na mesma transação**, os trechos de voo, os passageiros, a comissão e a venda (a viagem sempre entra em Vendas). |
| PUT | `/viagens/:id` | Atualiza viagem. Se `trechos` vier, substitui todos; `comissao` faz upsert da comissão da viagem (`valor: 0` remove); mudar `status` sincroniza o status da(s) venda(s) vinculada(s). |
| DELETE | `/viagens/:id` | Remove viagem (cascata: passageiros, pagamentos, reembolsos). |
| POST | `/viagens/:id/voucher` | Gera o PDF do voucher no servidor (aéreo, hotéis, localizadores, transfer, passeios, seguro, carro, passageiros — **sem valores nem pagamentos**). Resposta `{ url, geradoEm }`. |

Campos: `clienteId`, `destino`, `dataIda`, `dataVolta`, `companhiaAerea?`, `localizador?`,
`tipoViagem?` (`ida` \| `ida_volta` \| `multidestino`, padrão `ida_volta`),
`status` (`orcamento` \| `confirmada` \| `em_andamento` \| `concluida` \| `cancelada`), `observacoes?`,
`trechos?`, `comissao?` (`{ valor, fornecedor? }`).

`trechos[]` (itinerário — um item por voo; conexões são trechos extras): `sentido` (`ida` \| `volta`),
`segmento?` (grupo do itinerário: 1 = ida, 2 = volta; no multidestino, Trecho 1..N — padrão derivado do `sentido`),
`numeroVoo?`, `companhia?`, `origemIata?`, `origemAeroporto?`, `destinoIata?`, `destinoAeroporto?`,
`partidaPrevista?`, `chegadaPrevista?` (horário **local do aeroporto**, `AAAA-MM-DDTHH:mm`, salvo como
UTC para ser exibido sem conversão de fuso), `terminalPartida?`, `terminalChegada?`, `aeronave?`,
`classe?`, `bagagem?`. A ordem do array é a ordem do itinerário.

Só no POST: `passageiros?` (mesmos campos de Passageiros; cada um também vira Cliente, como na rota
de passageiros) e `venda` (obrigatória): `{ dataVenda, observacoes?, numeroPedidoExtras?, itens[] }`
(mesmos campos de Vendas). O status da venda segue o da viagem: `orcamento` → `orcamento`,
`cancelada` → `cancelada`, demais → `confirmada`.

### Passageiros (membros da família, aninhados em uma viagem)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/viagens/:viagemId/passageiros` | Lista passageiros da viagem. |
| POST | `/viagens/:viagemId/passageiros` | Adiciona passageiro. |
| PUT | `/viagens/:viagemId/passageiros/:passageiroId` | Atualiza passageiro. |
| DELETE | `/viagens/:viagemId/passageiros/:passageiroId` | Remove passageiro. |

Campos: `nome`, `parentesco?`, `dataNascimento?`, `numeroPassaporte?`,
`validadePassaporte?`, `numeroBilhete?`.

**Efeito colateral em `POST`**: todo passageiro criado também gera (ou
reaproveita) um registro em `Cliente` com os mesmos dados pessoais — assim
qualquer membro de família cadastrado em uma viagem também aparece na
listagem de clientes. A busca de reaproveitamento usa `numeroPassaporte`
quando informado, senão `nome` (case-insensitive).

## Pagamentos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/viagens/:viagemId/pagamentos` | Lista pagamentos da viagem. |
| POST | `/viagens/:viagemId/pagamentos` | Registra pagamento. |
| POST | `/viagens/:viagemId/pagamentos/lote` | Registra várias formas de uma vez: `{ fornecedor, dataPagamento, observacoes?, formas: [{ formaPagamento, recebimento, cartaoUtilizado?, valor, parcelas }] }`. Cada forma vira um pagamento. Resposta: array de pagamentos. |
| PUT | `/pagamentos/:id` | Atualiza pagamento. |
| DELETE | `/pagamentos/:id` | Remove pagamento. |

Campos: `fornecedor`, `formaPagamento` (`cartao_credito` \|
`cartao_debito` \| `pix` \| `boleto` \| `transferencia` \| `dinheiro`),
`recebimento` (`agencia` \| `operadora` \| `pendente`), `cartaoUtilizado?` (texto livre,
só guardado para cartão), `valor`, `parcelas`, `dataPagamento`, `observacoes?`.

Cada pagamento gera uma conta "a receber" vinculada, com status decidido por `recebimento`:
`agencia` → `pago` (entra nos totais); `operadora` → `pago`, fora dos totais (o cliente pagou
direto à operadora); `pendente` → `pendente` (a receber do cliente). Os campos antigos
`tipoCartao`, `nomeTitularTerceiro` e `companhiaAerea` ficam no banco só como histórico.

## Reembolsos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/reembolsos` | Lista paginada (visão geral). Filtros: `busca`, `status`, `viagemId`. |
| GET | `/viagens/:viagemId/reembolsos` | Lista reembolsos da viagem (sem paginação). |
| POST | `/viagens/:viagemId/reembolsos` | Cria reembolso. |
| PUT | `/reembolsos/:id` | Atualiza reembolso. |
| DELETE | `/reembolsos/:id` | Remove reembolso. |

Campos: `pagamentoId?`, `fornecedorId?`, `destino` (`cliente` \| `carteira_fornecedor`
— obrigatório informar `fornecedorId` quando `carteira_fornecedor`), `motivo`,
`valorSolicitado`, `valorAprovado?`, `status` (`solicitado` \| `em_analise` \|
`aprovado` \| `pago` \| `negado`), `dataSolicitacao`, `dataConclusao?`, `observacoes?`.

**Efeito colateral**: quando `destino = carteira_fornecedor` e o `status` chega
em `pago`, o backend cria (ou atualiza) automaticamente um crédito na carteira
digital do fornecedor (ver seção Fornecedores). Se o status sair de `pago` ou o
destino mudar para `cliente`, o crédito correspondente é removido.

## Contas (financeiro geral)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/contas` | Lista paginada. Filtros: `busca`, `natureza`, `status`. |
| GET | `/contas/resumo` | `{ totalAPagar, totalAReceber, totalAtrasado, saldoPorFonte: [{ fonte, saldo }], recebiveisHoje: { total, quantidade }, recebiveisAmanha: { total, quantidade } }`. "Hoje" é o dia no horário de Brasília; recebíveis = contas `a_receber` pendentes/atrasadas e contabilizáveis vencendo no dia. |
| POST | `/contas` | Cria conta. |
| PUT | `/contas/:id` | Atualiza conta. |
| DELETE | `/contas/:id` | Remove conta. |

Campos: `natureza` (`a_pagar` \| `a_receber`), `descricao`, `origem` (`cliente` \| `fornecedor`),
`origemNome`, `viagemId?`, `valor`, `vencimento`, `status` (`pendente` \| `pago` \| `atrasado` \| `cancelado`), `fonte?`, `observacoes?`.

## Comissionamento

| Método | Rota | Descrição |
|---|---|---|
| GET | `/comissoes` | Lista paginada. Filtros: `busca`, `status`, `viagemId`. Cada item traz a origem: `viagem: { id, destino, clienteNome }`. |
| POST | `/comissoes` | Cria comissão. |
| PUT | `/comissoes/:id` | Atualiza comissão. |
| DELETE | `/comissoes/:id` | Remove comissão. |

Campos: `viagemId`, `fornecedor?`, `valor` (comissão em R$),
`status` (`pendente` \| `recebida` \| `cancelada`), `dataPrevista?`, `dataRecebimento?`.
(O modelo antigo em percentual foi descontinuado; comissões antigas foram convertidas para
`valor = valorBruto × percentual / 100`.)

## Anexos (documentos)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/anexos` | Filtros (ao menos um obrigatório): `clienteId`, `viagemId`, `passageiroId`. |
| POST | `/anexos` | `multipart/form-data` com `arquivo`, `tipo` (`passaporte` \| `rg` \| `cpf` \| `visto` \| `outro`) e um de `clienteId`/`viagemId`/`passageiroId`. |
| DELETE | `/anexos/:id` | Remove o anexo (e o arquivo armazenado). |

Resposta de cada anexo inclui `url` (link de download direto, pode ser um
storage assinado) e `tamanhoBytes`, `mimeType`, `nomeArquivo`.

## Painel / Resumo / Alertas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/dashboard/metricas` | `{ totalClientes, viagensAtivas, viagensPorStatus: { emCotacao, emAndamento, finalizadas }, proximosCheckIns, aniversariantesSemana, passaportesVencendoEm30Dias, contasAPagar, contasAReceber }`. |
| GET | `/atividades?limite=20` | Feed cronológico (mais recente primeiro) de eventos: viagens próximas, pagamentos pendentes, reembolsos em aberto, clientes novos, viagens concluídas. |
| GET | `/alertas` | Filtros: `lido` (boolean), `tipo` (`checkin` \| `aniversario` \| `passaporte` \| `termino` \| `recebimento`). `recebimento`: conta a receber vencendo hoje (urgente) ou amanhã (atenção). Nunca inclui alertas excluídos. |
| PATCH | `/alertas/:id/lido` | Marca um alerta como lido. |
| PATCH | `/alertas/lidos` | Marca **todos** os alertas pendentes como lidos. |
| DELETE | `/alertas/:id` | Descarta o alerta (não volta a aparecer, mesmo que a condição que o gerou continue verdadeira). |

`Alerta` inclui `severidade` (`info` \| `atencao` \| `urgente`), `titulo`, `descricao`,
`data`, e opcionalmente `clienteId`/`viagemId` para navegação.

## Fornecedores

| Método | Rota | Descrição |
|---|---|---|
| GET | `/fornecedores` | Lista paginada. Filtros: `busca`, `tipo`. |
| POST | `/fornecedores` | Cria fornecedor. |
| PUT | `/fornecedores/:id` | Atualiza fornecedor. |
| DELETE | `/fornecedores/:id` | Remove fornecedor. |

Campos: `nome`, `tipo` (`companhia_aerea` \| `hotel` \| `operadora` \| `seguradora` \|
`transfer` \| `aluguel_carro` \| `passeios` \| `cruzeiro` \| `ingressos` \| `outro`),
`email?`, `email2?`, `telefone?`, `telefone2?`, `telefone3?`, `site?`, `cidade?`, `pais?`,
`descricaoServicos?`, `observacoes?`, `contatos?` (array de `{ nome, funcao? }` —
pessoas de contato no fornecedor, ex.: executiva de contas, vendedor, T.I.).

### Carteira digital

| Método | Rota | Descrição |
|---|---|---|
| GET | `/fornecedores/:id/carteira` | `{ saldo, movimentos[] }`. `saldo` é sempre calculado (créditos - débitos), nunca armazenado. |
| POST | `/fornecedores/:id/carteira/movimentos` | Registra um movimento manual (uso da carteira numa compra, ajuste). |
| DELETE | `/fornecedores/:id/carteira/movimentos/:movimentoId` | Remove um movimento manual. |

Campos de cada movimento: `tipo` (`credito` \| `debito`), `valor`, `descricao?`,
`data`. Cada movimento também expõe `origem` (`manual` \| `reembolso`) e, quando
`origem = reembolso`, `reembolsoId` — esses são gerados automaticamente e não
devem ser criados/removidos direto por aqui (ver seção Reembolsos).

## Integrações

| Método | Rota | Descrição |
|---|---|---|
| GET | `/integracoes/voo/:numero?data=AAAA-MM-DD` | Busca um voo pelo número (ex.: `LA3400`) e data de partida (local) via AeroDataBox (RapidAPI). `data` é obrigatória. Requer `AERODATABOX_API_KEY` no backend — sem ela, responde 400 com mensagem explicando. 404 quando não há esse voo nessa data. |

Resposta (não é salva na viagem, só pré-preenche o trecho): `status` (status da
AeroDataBox: `Expected`, `Departed`, `Arrived`, `Canceled`, ...), `companhia`
(`{ nome, iata?, icao? }`), `voo` (`{ numero, iata, codeshare }`), `aeronave?`
(`{ registro?, modelo? }`) e `partida`/`chegada` (`{ aeroporto, cidade?, iata,
icao?, terminal?, portao?, bagagem?, atrasoMinutos?, horarioPrevisto?,
horarioEstimado? }`). Os horários vêm como `AAAA-MM-DDTHH:mm` na hora local de
cada aeroporto (a hora do bilhete).

Usado em cada trecho de voo do formulário de viagem pra pré-preencher companhia,
aeroportos, horários e terminais a partir do número do voo — o usuário sempre
revisa antes de salvar.

## Vendas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/vendas` | Lista paginada. Filtros: `busca`, `tipo` (retorna vendas com ao menos um item desse tipo), `status`, `clienteId`. |
| GET | `/vendas/:id` | Detalhe (resumo da venda), incluindo `itens[]` (com `fornecedorNome`), `numeroPedidoExtras[]`, `cliente` e `viagem?`. |
| POST | `/vendas` | Cria venda vinculada a `clienteId`, com um ou mais `itens`. **`numeroPedido` é gerado pelo backend** (`PED-000123`, sequencial). |
| PUT | `/vendas/:id` | Atualiza venda (substitui `itens` por completo quando enviado). |
| DELETE | `/vendas/:id` | Remove venda. |

Uma venda é um "carrinho": tem vários itens (ex.: hotel + aéreo + transfer no
mesmo pedido), cada um com seu próprio tipo, fornecedor e valor. O valor total
(`valorTotal`) é calculado pelo backend como a soma dos itens — não é um campo
de entrada. Itens com `foraDoTotal: true` não entram nessa soma.

Campos da venda: `clienteId`, `viagemId?`, `status` (`orcamento` \| `confirmada` \|
`cancelada`), `dataVenda`, `observacoes?`, `numeroPedidoExtras?` (array de
`{ numero, descricao? }` — números de referência extras, ex.: localizador da
cia aérea, confirmação do hotel), `itens` (array, obrigatório ao menos 1 item).

Campos de cada item (`itens[]`): `tipo` (`viagem` \| `aereo` \| `hotel` \|
`transfer` \| `seguro` \| `cruzeiro` \| `passeio` \| `aluguel_carro` \|
`ingressos` \| `outro`), `fornecedorId?` (fornecedor responsável por esse item
específico — é assim que um pacote fechado com uma operadora pode ter um item
de hotel apontando para o fornecedor do hotel), `descricao?`, `valor`,
`dataAluguel?` e `seguroCompleto?` (só fazem sentido quando `tipo = aluguel_carro`),
`foraDoTotal?` (padrão `false` — marca um item que já está incluso em outro,
ex.: o hotel dentro do pacote; ele aparece na venda mas não soma no `valorTotal`),
`comissao?` (comissão do item em R$), `nome?` (nome do hotel/passeio/transfer/seguro),
`dataInicio?` / `dataFim?` (check-in/check-out, vigência, data do passeio) e
`regimeAlimentacao?` (hotel: "Sem refeição", "Café da manhã", "Meia pensão", "Pensão completa",
"All inclusive").

Quando algum item das vendas (não canceladas) de uma viagem tem `comissao`, a comissão principal
da viagem passa a ser a **soma** delas — recalculada ao criar/editar a viagem ou a venda.

## CRM

### Leads (funil)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/crm/leads` | Lista paginada. Filtros: `busca`, `etapa`. |
| GET | `/crm/leads/:id` | Detalhe. |
| POST | `/crm/leads` | Cria lead. |
| PUT | `/crm/leads/:id` | Atualiza lead. |
| PATCH | `/crm/leads/:id/etapa` | Move o lead entre etapas do funil. Body `{ etapa }`. |
| DELETE | `/crm/leads/:id` | Remove lead. |

Campos: `nome`, `email?`, `telefone?`, `origem?`, `etapa` (`novo` \| `contato` \|
`proposta` \| `fechado` \| `perdido`), `clienteId?`, `valorEstimado?`, `observacoes?`.

### Interações (timeline)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/crm/interacoes` | Filtros opcionais: `leadId` ou `clienteId`. Sem filtro, devolve as 200 interações mais recentes (timeline geral). Cada interação traz `nome` (do lead ou cliente). Sem paginação. |
| POST | `/crm/interacoes` | Cria interação vinculada a `leadId` OU `clienteId` (exatamente um). |
| DELETE | `/crm/interacoes/:id` | Remove interação. |

Campos: `leadId?`, `clienteId?`, `tipo` (`ligacao` \| `email` \| `whatsapp` \|
`reuniao` \| `nota`), `descricao`, `data`.

### Tarefas (follow-up)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/crm/tarefas` | Filtros: `leadId?`, `clienteId?`, `concluida?`. Sem paginação. |
| POST | `/crm/tarefas` | Cria tarefa. |
| PUT | `/crm/tarefas/:id` | Atualiza tarefa (inclui marcar `concluida`). |
| DELETE | `/crm/tarefas/:id` | Remove tarefa. |

Campos: `leadId?`, `clienteId?` (não pode ter os dois), `titulo`, `descricao?`,
`dataVencimento`, `concluida?`.

---

Os tipos completos usados pelo frontend estão em
[`src/types/entities.ts`](src/types/entities.ts) e devem ser a fonte de verdade
para os formatos de request/response ao implementar o backend.
