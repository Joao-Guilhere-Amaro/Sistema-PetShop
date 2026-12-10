# PetManager — plano de execução das etapas 3 a 6

Este documento é o **contrato de integração** entre as etapas 3, 4, 5 e 6 do
modelo de dados. Ele fixa nomes de models, campos, enums, relações (incluindo o
lado inverso em arquivos já existentes) e o fluxo de migração. O objetivo é que
cada etapa possa ser implementada por um agente diferente **sem divergência de
nomes nem quebra da cadeia de migrações**.

A fonte da verdade do projeto continua sendo:

- [`prisma/contract/`](../prisma/contract/) — o contrato Prisma 8 (PSL modular)
- [`docs/modelo-de-dados.md`](./modelo-de-dados.md) — decisões e regras que o
  contrato não garante

Este plano descreve as etapas; ao final da execução as decisões são
consolidadas em `docs/modelo-de-dados.md`.

---

## 0. Contexto obrigatório para quem executa uma etapa

Antes de escrever qualquer arquivo:

1. Ler `prisma.config.ts`, `prisma/db.ts`, `docs/modelo-de-dados.md` e **todos**
   os arquivos já existentes em `prisma/contract/` (`00-base`, `10-empresa`,
   `20-usuarios`, `30-clientes`, `40-servicos`).
2. Carregar a skill `prisma-8` (`skill` → `prisma-8`) e consultar
   `.agents/skills/prisma-8/references/contract.md` e
   `.agents/skills/prisma-8/references/migrations.md` antes de editar.
3. Conferir o estado atual:
   ```bash
   npm run contract:emit && npx prisma migration status
   ```
   O contrato emitido deve estar limpo e o banco local (`docker compose up -d`)
   na última migração aplicada.

## 1. Regras gerais (valem para todas as etapas)

- Diretório do contrato: **`prisma/contract/`** (o `prisma.config.ts` aponta um
  glob para ele). **Não** criar `prisma/schema/`.
- Um arquivo por domínio, prefixo numérico (`50-`, `60-`, …), todos começando
  com `// use prisma-8`. Enums ficam no arquivo do domínio a que pertencem
  (convenção já usada nas etapas 1 e 2 — ver `docs/modelo-de-dados.md` §2).
- Comentários e doc-comments (`///`) em português, explicando as regras de
  negócio e o que o contrato **não** garante.
- Nunca editar `prisma/contract.json` nem `prisma/contract.d.ts` à mão: eles são
  produtos de `npm run contract:emit`.
- Preservar a estratégia de IDs existente: `Int @id @default(autoincrement())`
  em tudo, exceto `Empresa` (id fixo `1`) e `LogAuditoria` (`BigInt`).
- Valores monetários **sempre** `Decimal(precision, scale)` — nunca `Float`.
- Datas: `DateTime` para instantes, `Date` para data de calendário, `Time` para
  hora do dia. `DateTime` já é `timestamptz(3)` no PostgreSQL.
- Reaproveitar o mixin `+Timestamps` (`00-base.prisma`) em toda tabela comum.
  A única exceção é `LogAuditoria`, que é insert-only e **não** tem `updatedAt`.
- Todo `onDelete`/`onUpdate` explícito nas relações. Histórico financeiro,
  fiscal e de estoque não é apagado: `Restrict`/`SetNull` em vez de `Cascade`
  (children próprios do documento, como itens, podem ser `Cascade`).
- `@@check(expression: sql`…`)` sempre em **uma linha** e com identificadores
  camelCase entre aspas duplas (o Postgres dobra para minúsculas).
- Não duplicar enum/model nem renomear model/campo existente. As únicas edições
  permitidas em arquivos de etapas anteriores são as **relações inversas e
  campos de origem listados na matriz do §2**.
- Não transformar o projeto em multi-tenant: **nenhum `empresaId`** em tabela
  nova (uma instalação = um banco).
- Não commitar no git. Não rodar `db reset`, `db update` nem apagar migrações.

## 2. Matriz de edições em arquivos já existentes

Cada linha só pode ser aplicada na etapa indicada (as etapas são sequenciais).

| Etapa | Arquivo existente | Edição (acrescentar) |
|---|---|---|
| 3 | `20-usuarios.prisma` (model `User`) | `movimentacoesEstoque MovimentacaoEstoque[]` |
| 4 | `20-usuarios.prisma` (model `User`) | `compras Compra[]` |
| 4 | `20-usuarios.prisma` (model `Funcionario`) | `vendas Venda[]` |
| 4 | `30-clientes.prisma` (model `Cliente`) | `vendas Venda[]` |
| 4 | `40-servicos.prisma` (model `Servico`) | `itensVenda ItemVenda[]` |
| 4 | `50-produtos.prisma` (model `Produto`) | `itensCompra ItemCompra[]`, `itensVenda ItemVenda[]` |
| 4 | `50-produtos.prisma` (model `Fornecedor`) | `compras Compra[]` |
| 4 | `50-produtos.prisma` (model `MovimentacaoEstoque`) | campos `compraId Int?`, `compra Compra?`, `vendaId Int?`, `venda Venda?` + `@@check` de origem única |
| 5 | `20-usuarios.prisma` (model `User`) | `caixas Caixa[]`, `estornos Estorno[]` |
| 5 | `50-produtos.prisma` (model `Fornecedor`) | `despesas Despesa[]` |
| 5 | `70-vendas.prisma` (model `Venda`) | `pagamentos Pagamento[]` |
| 6 | `20-usuarios.prisma` (model `User`) | `logsAuditoria LogAuditoria[]` |

Os campos/relações novos devem ser inseridos no fim do corpo do model, antes de
`+Timestamps`. Não reordenar campos existentes.

## 3. Fluxo de execução de cada etapa

Cada etapa termina com contrato emitido, migração planejada **e aplicada**, e
banco verificado. Comandos, sempre a partir da raiz do repositório:

```bash
npm run contract:emit                 # regenera contract.json/contract.d.ts
npx prisma migration plan --name <slug_da_etapa>
npx prisma db migrate                 # aplica e avança o ref `db`
npx prisma db verify                  # assinatura + schema batem com o contrato
npx prisma migration status           # confirma "Up to date"
```

Regras do fluxo:

- O `migration plan` usa a origem padrão (`migrations/app/refs/db.json`), que ao
  final da etapa anterior aponta para a última migração aplicada. **Não** passar
  `--from` nem `--from @empty`.
- O plano desta etapa é **aditivo**: só `createTable`/`createIndex`/`addColumn`
  e constraints. Se aparecer operação destrutiva ou pergunta de perda de dados,
  **parar e relatar** (não responder `--delete`).
- Conferir o pacote gerado em `migrations/app/<timestamp>_<slug>/` (nome do
  diretório, `migration.json.from` = hash da etapa anterior).
- Se o `contract emit` falhar, corrigir o PSL até passar. Erros de PSL não se
  resolvem com `db update`.
- O banco é o PostgreSQL local do `docker compose` definido em `.env`.
- Se o comando falhar por timeout, repetir uma vez; se persistir, parar e
  relatar o erro exato.

Slugs de migração:

| Etapa | Slug |
|---|---|
| 3 | `etapa3_produtos_estoque` |
| 4 | `etapa4_compras_vendas` |
| 5 | `etapa5_pagamentos_caixa_despesas` |
| 6 | `etapa6_configuracoes_auditoria` |

## 4. Etapa 3 — Produtos, categorias, fornecedores e estoque

**Arquivo novo:** `prisma/contract/50-produtos.prisma`
**Edição:** `20-usuarios.prisma` — `User.movimentacoesEstoque`
**Migração:** `etapa3_produtos_estoque`

Conteúdo do arquivo (seguir exatamente nomes, tipos e atributos):

```prisma
// use prisma-8
//
// PetManager — catálogo de produtos, fornecedores e estoque.
//
// O saldo de estoque NÃO é armazenado: é a soma das movimentações do produto
// (ver docs/modelo-de-dados.md §5, regra 6). Compra recebida gera ENTRADA e
// venda de produto gera SAIDA (etapa 4); perdas e acertos manuais usam
// AJUSTE_ENTRADA/AJUSTE_SAIDA. Serviço não movimenta estoque (regra 8).

/// Unidade de medida em que o produto é comprado/vendido.
enum UnidadeMedida {
  @@type("pg/text@1")
  UNIDADE = "UNIDADE"
  CAIXA = "CAIXA"
  PACOTE = "PACOTE"
  FRASCO = "FRASCO"
  QUILOGRAMA = "QUILOGRAMA"
  GRAMA = "GRAMA"
  LITRO = "LITRO"
  MILILITRO = "MILILITRO"
  OUTRO = "OUTRO"
}

/// Sentido da movimentação de estoque.
///
/// A quantidade é sempre positiva; o sinal é dado pelo tipo, para que o saldo
/// seja um `SUM` simples. AJUSTE_ENTRADA/AJUSTE_SAIDA cobrem acertos manuais
/// (inventário, perda, vencimento) sem criar um tipo ambíguo.
enum TipoMovimentacaoEstoque {
  @@type("pg/text@1")
  ENTRADA = "ENTRADA"
  SAIDA = "SAIDA"
  AJUSTE_ENTRADA = "AJUSTE_ENTRADA"
  AJUSTE_SAIDA = "AJUSTE_SAIDA"
}

/// Categoria do catálogo de produtos.
model CategoriaProduto {
  id        Int       @id @default(autoincrement())
  nome      String    @unique
  descricao String?
  ativo     Boolean   @default(true)
  produtos  Produto[]
  +Timestamps

  @@index([ativo])
}

/// Fornecedor de produtos (e credor de despesas a partir da etapa 5).
///
/// `cnpj` é opcional e único: o cadastro rápido no balcão não pode ser
/// bloqueado e o PostgreSQL aceita vários NULLs em coluna única. Apagar um
/// fornecedor com histórico é bloqueado pela aplicação (`ativo = false`).
model Fornecedor {
  id                Int       @id @default(autoincrement())
  razaoSocial       String
  nomeFantasia      String?
  cnpj              String?   @unique
  inscricaoEstadual String?
  email             String?
  telefone          String?
  logradouro        String?
  numero            String?
  complemento       String?
  bairro            String?
  cidade            String?
  uf                String(storage: char, length: 2)?
  cep               String(storage: varchar, length: 9)?
  observacoes       String?
  ativo             Boolean   @default(true)
  produtos          Produto[]
  +Timestamps

  @@index([razaoSocial])
  @@index([ativo])
}

/// Produto do catálogo (não é serviço: serviço fica em `Servico`).
///
/// `precoCusto` é o custo de reposição atual e `precoVenda` o preço de tabela;
/// o valor efetivamente praticado numa compra/venda é congelado no item
/// correspondente (`ItemCompra.custoUnitario`, `ItemVenda.precoUnitario`).
/// `estoqueMinimo` é usado apenas para alerta de reposição — o saldo é derivado
/// de `MovimentacaoEstoque`, nunca de uma coluna.
model Produto {
  id            Int                     @id @default(autoincrement())
  nome          String
  descricao     String?
  sku           String?                 @unique
  codigoBarras  String?                 @unique
  unidade       UnidadeMedida           @default(UNIDADE)
  precoCusto    Decimal(precision: 10, scale: 2) @default(0)
  precoVenda    Decimal(precision: 10, scale: 2) @default(0)
  estoqueMinimo Decimal(precision: 12, scale: 3) @default(0)
  ativo         Boolean                 @default(true)
  categoriaId   Int?
  categoria     CategoriaProduto?       @relation(fields: [categoriaId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  fornecedorId  Int?
  fornecedor    Fornecedor?             @relation(fields: [fornecedorId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  movimentacoes MovimentacaoEstoque[]
  +Timestamps

  @@index([nome])
  @@index([ativo])
  @@check(expression: sql`"precoCusto" >= 0`, name: "produto_preco_custo_nao_negativo")
  @@check(expression: sql`"precoVenda" >= 0`, name: "produto_preco_venda_nao_negativo")
  @@check(expression: sql`"estoqueMinimo" >= 0`, name: "produto_estoque_minimo_nao_negativo")
}

/// Movimentação de estoque — a única fonte do saldo do produto.
///
/// Na etapa 4 recebe `compraId`/`vendaId` opcionais para apontar a origem
/// (regra 6); quando ambos são nulos, a origem é um ajuste manual. O valor
/// `custoUnitario` congela o custo da entrada para relatório de margem.
model MovimentacaoEstoque {
  id            Int                      @id @default(autoincrement())
  produtoId     Int
  produto       Produto                  @relation(fields: [produtoId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  tipo          TipoMovimentacaoEstoque
  quantidade    Decimal(precision: 12, scale: 3)
  custoUnitario Decimal(precision: 10, scale: 2)?
  motivo        String?
  observacoes   String?
  dataHora      DateTime                 @default(now())
  usuarioId     Int?
  usuario       User?                    @relation(fields: [usuarioId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  +Timestamps

  @@index([tipo])
  @@index([dataHora])
  @@check(expression: sql`quantidade > 0`, name: "movimentacao_estoque_quantidade_positiva")
  @@check(expression: sql`"custoUnitario" IS NULL OR "custoUnitario" >= 0`, name: "movimentacao_estoque_custo_nao_negativo")
}
```

**Regras que o contrato não garante** (documentar no cabeçalho do arquivo):
- não há como impedir duas movimentações de ajuste no mesmo instante;
- o saldo nunca pode ficar negativo: validar na aplicação (compra/venda);
- `AJUSTE_ENTRADA`/`AJUSTE_SAIDA` exigem `motivo` preenchido — regra de app.

**Aceite da etapa 3:**
- [ ] `50-produtos.prisma` criado e `20-usuarios.prisma` só com a linha
      `movimentacoesEstoque MovimentacaoEstoque[]`.
- [ ] `npm run contract:emit` sem erro e `storageHash` mudou.
- [ ] Migração `etapa3_produtos_estoque` planejada e aplicada; `db verify` OK.
- [ ] `migrations/app/refs/db.json` aponta para o hash novo.

---

## 5. Etapa 4 — Compras e vendas

**Arquivos novos:** `prisma/contract/60-compras.prisma`,
`prisma/contract/70-vendas.prisma`
**Edições:** matriz do §2 (linhas da etapa 4)
**Migração:** `etapa4_compras_vendas`

### 5.1 `60-compras.prisma`

```prisma
// use prisma-8
//
// PetManager — compras de produtos e recebimento no estoque.
//
// Regra 7: a compra NÃO movimenta estoque na criação. Ela nasce PENDENTE; o
// ato explícito de recebimento grava `dataRecebimento`, muda o status para
// RECEBIDA e cria uma ENTRADA de estoque por item, na mesma transação.
// Cancelar não apaga: muda o status para CANCELADA (histórico preservado).
//
// `numero` é o documento/NF do fornecedor, opcional e único quando informado.
// `valorTotal` é um snapshot mantido pela aplicação a partir dos itens
// (quantidade x custoUnitario); não é calculado pelo banco.

/// Situação da compra no seu ciclo de vida.
enum StatusCompra {
  @@type("pg/text@1")
  PENDENTE = "PENDENTE"
  RECEBIDA = "RECEBIDA"
  CANCELADA = "CANCELADA"
}

/// Compra de produtos junto a um fornecedor.
model Compra {
  id              Int                       @id @default(autoincrement())
  numero          String?                   @unique
  fornecedorId    Int
  fornecedor      Fornecedor                @relation(fields: [fornecedorId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  dataCompra      DateTime                  @default(now())
  dataRecebimento DateTime?
  status          StatusCompra              @default(PENDENTE)
  valorTotal      Decimal(precision: 12, scale: 2) @default(0)
  observacoes     String?
  usuarioId       Int?
  usuario         User?                     @relation(fields: [usuarioId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  itens           ItemCompra[]
  movimentacoes   MovimentacaoEstoque[]
  +Timestamps

  @@index([dataCompra])
  @@index([status])
  @@check(expression: sql`"valorTotal" >= 0`, name: "compra_valor_total_nao_negativo")
  @@check(expression: sql`"dataRecebimento" IS NULL OR "dataRecebimento" >= "dataCompra"`, name: "compra_recebimento_apos_compra")
}

/// Item da compra — quantidade e custo congelados no momento da compra.
///
/// Sem subtotal armazenado: o valor da linha é `quantidade * custoUnitario`,
/// derivado na aplicação/relatório (mesmo padrão de `AgendamentoServico`).
model ItemCompra {
  id            Int     @id @default(autoincrement())
  compraId      Int
  compra        Compra  @relation(fields: [compraId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  produtoId     Int
  produto       Produto @relation(fields: [produtoId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  quantidade    Decimal(precision: 12, scale: 3)
  custoUnitario Decimal(precision: 10, scale: 2)
  +Timestamps

  @@check(expression: sql`quantidade > 0`, name: "item_compra_quantidade_positiva")
  @@check(expression: sql`"custoUnitario" >= 0`, name: "item_compra_custo_nao_negativo")
}
```

### 5.2 `70-vendas.prisma`

```prisma
// use prisma-8
//
// PetManager — vendas (produtos e/ou serviços) e seus itens.
//
// Regra 2: `ItemVenda` guarda `descricao` e `precoUnitario` CONGELADOS no
// momento da venda; mudar o catálogo depois não reescreve o histórico.
// Regra 9: o item é produto XOR serviço — validado pelo contrato via CHECK.
// Regra 3/4: a venda tem N itens e receberá N pagamentos na etapa 5.
//
// `subtotal`, `desconto` e `valorTotal` são snapshots mantidos pela aplicação
// na mesma transação; o banco só garante a coerência aritmética básica.
// Cancelar não apaga: muda `status` para CANCELADA e registra
// `canceladaEm`/`motivoCancelamento` (histórico imutável, regra 11).

/// Situação da venda no seu ciclo de vida.
enum StatusVenda {
  @@type("pg/text@1")
  ABERTA = "ABERTA"
  CONCLUIDA = "CONCLUIDA"
  CANCELADA = "CANCELADA"
}

/// Venda realizada no balcão.
///
/// `clienteId` é opcional para permitir venda de consumidor final; quando
/// informado, o cliente não pode ser apagado (Restrict). `funcionarioId` é o
/// vendedor/atendente responsável, opcional.
model Venda {
  id                 Int                       @id @default(autoincrement())
  numero             String?                   @unique
  dataVenda          DateTime                  @default(now())
  status             StatusVenda               @default(ABERTA)
  clienteId          Int?
  cliente            Cliente?                  @relation(fields: [clienteId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  funcionarioId      Int?
  funcionario        Funcionario?              @relation(fields: [funcionarioId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  subtotal           Decimal(precision: 12, scale: 2) @default(0)
  desconto           Decimal(precision: 12, scale: 2) @default(0)
  valorTotal         Decimal(precision: 12, scale: 2) @default(0)
  observacoes        String?
  canceladaEm        DateTime?
  motivoCancelamento String?
  itens              ItemVenda[]
  movimentacoes      MovimentacaoEstoque[]
  +Timestamps

  @@index([dataVenda])
  @@index([status])
  @@check(expression: sql`"subtotal" >= 0`, name: "venda_subtotal_nao_negativo")
  @@check(expression: sql`"desconto" >= 0`, name: "venda_desconto_nao_negativo")
  @@check(expression: sql`"valorTotal" >= 0`, name: "venda_valor_total_nao_negativo")
  @@check(expression: sql`"desconto" <= "subtotal"`, name: "venda_desconto_nao_excede_subtotal")
}

/// Item da venda — produto OU serviço, nunca os dois.
///
/// `produtoId` e `servicoId` são opcionais apenas para permitir o XOR. O CHECK
/// `item_venda_produto_xor_servico` exige exatamente um dos dois preenchido.
/// `descricao` é o snapshot do nome e `precoUnitario` o preço praticado; não há
/// FK obrigatória para o preço atual do catálogo (regra 2).
model ItemVenda {
  id            Int      @id @default(autoincrement())
  vendaId       Int
  venda         Venda    @relation(fields: [vendaId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  produtoId     Int?
  produto       Produto? @relation(fields: [produtoId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  servicoId     Int?
  servico       Servico? @relation(fields: [servicoId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  descricao     String
  quantidade    Decimal(precision: 12, scale: 3) @default(1)
  precoUnitario Decimal(precision: 10, scale: 2)
  desconto      Decimal(precision: 10, scale: 2) @default(0)
  +Timestamps

  @@check(expression: sql`quantidade > 0`, name: "item_venda_quantidade_positiva")
  @@check(expression: sql`"precoUnitario" >= 0`, name: "item_venda_preco_nao_negativo")
  @@check(expression: sql`"desconto" >= 0`, name: "item_venda_desconto_nao_negativo")
  @@check(expression: sql`"desconto" <= "precoUnitario" * quantidade`, name: "item_venda_desconto_nao_excede_linha")
  @@check(expression: sql`(("produtoId" IS NULL) <> ("servicoId" IS NULL))`, name: "item_venda_produto_xor_servico")
}
```

### 5.3 Edições no arquivo da etapa 3 (`50-produtos.prisma`)

No model `MovimentacaoEstoque`, acrescentar **antes** de `+Timestamps`:

```prisma
  compraId      Int?
  compra        Compra?                  @relation(fields: [compraId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  vendaId       Int?
  venda         Venda?                   @relation(fields: [vendaId], references: [id], onDelete: SetNull, onUpdate: Cascade)
```

E acrescentar este `@@check` (uma linha) junto dos outros:

```prisma
  @@check(expression: sql`NOT ("compraId" IS NOT NULL AND "vendaId" IS NOT NULL)`, name: "movimentacao_estoque_origem_unica")
```

No model `Produto`: `itensCompra ItemCompra[]` e `itensVenda ItemVenda[]`.
No model `Fornecedor`: `compras Compra[]`.

### 5.4 Regras de aplicação (documentar nos cabeçalhos)

- Compra só gera `MovimentacaoEstoque` de `ENTRADA` no recebimento, uma por
  item, com `compraId` preenchido e `custoUnitario` do item.
- Venda de **produto** gera `SAIDA` por item de produto; venda de **serviço**
  não movimenta estoque.
- Venda cancelada: não apaga itens/movimentações; cria `SAIDA`/estornos
  compensatórios na etapa 5 se necessário.
- Coerência `valorTotal = subtotal - desconto` e `subtotal = Σ itens` é da
  aplicação.

**Aceite da etapa 4:**
- [ ] Arquivos `60-compras.prisma` e `70-vendas.prisma` criados.
- [ ] Edições do §2 (etapa 4) aplicadas exatamente, sem tocar em mais nada.
- [ ] `contract emit` OK, migração `etapa4_compras_vendas` aplicada, `db verify` OK.

---

## 6. Etapa 5 — Pagamentos, caixa e financeiro

**Arquivos novos:** `prisma/contract/80-pagamentos.prisma`,
`prisma/contract/85-caixa.prisma`, `prisma/contract/88-despesas.prisma`
**Edições:** `70-vendas.prisma` (`Venda.pagamentos`), `50-produtos.prisma`
(`Fornecedor.despesas`), `20-usuarios.prisma` (`User.caixas`,
`User.estornos`)
**Migração:** `etapa5_pagamentos_caixa_despesas`

### 6.1 `80-pagamentos.prisma`

```prisma
// use prisma-8
//
// PetManager — pagamentos de venda e estornos.
//
// Regra 4: uma venda aceita VÁRIOS pagamentos (formas misturadas). A soma dos
// pagamentos aprovados deve cobrir `Venda.valorTotal` — coerência da aplicação.
// Regra 5: estorno é um registro NOVO que referencia o pagamento; o valor
// estornado é somado pela aplicação para impedir estorno acima do pago.
// Regra 11: nada é apagado nem sobrescrito; status muda, valores não.

/// Forma de pagamento aceita no balcão.
enum FormaPagamento {
  @@type("pg/text@1")
  DINHEIRO = "DINHEIRO"
  PIX = "PIX"
  CARTAO_DEBITO = "CARTAO_DEBITO"
  CARTAO_CREDITO = "CARTAO_CREDITO"
  TRANSFERENCIA = "TRANSFERENCIA"
  CHEQUE = "CHEQUE"
  CONVENIO = "CONVENIO"
  OUTRO = "OUTRO"
}

/// Situação do pagamento.
enum StatusPagamento {
  @@type("pg/text@1")
  PENDENTE = "PENDENTE"
  APROVADO = "APROVADO"
  CANCELADO = "CANCELADO"
  ESTORNADO = "ESTORNADO"
}

/// Pagamento de uma venda.
///
/// `dataPagamento` só é preenchida quando o valor é efetivamente recebido;
/// pagamento pendente não entra no caixa (regra 10). `parcelas` só faz sentido
/// em cartão de crédito. `codigoAutorizacao` é opcional e único quando existe.
model Pagamento {
  id                 Int             @id @default(autoincrement())
  vendaId            Int
  venda              Venda           @relation(fields: [vendaId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  forma              FormaPagamento
  status             StatusPagamento @default(PENDENTE)
  valor              Decimal(precision: 12, scale: 2)
  dataPagamento      DateTime?
  parcelas           Int             @default(1)
  bandeira           String?
  codigoAutorizacao  String?         @unique
  observacoes        String?
  estornos           Estorno[]
  movimentacoesCaixa MovimentacaoCaixa[]
  +Timestamps

  @@index([status])
  @@index([forma])
  @@index([dataPagamento])
  @@check(expression: sql`"valor" > 0`, name: "pagamento_valor_positivo")
  @@check(expression: sql`"parcelas" > 0`, name: "pagamento_parcelas_positivas")
}

/// Estorno (total ou parcial) de um pagamento.
///
/// Não altera `Pagamento.valor`: o total estornado é `SUM(Estorno.valor)`.
/// `motivo` é obrigatório — estorno sem justificativa não pode existir.
model Estorno {
  id          Int       @id @default(autoincrement())
  pagamentoId Int
  pagamento   Pagamento @relation(fields: [pagamentoId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  valor       Decimal(precision: 12, scale: 2)
  motivo      String
  estornadoEm DateTime  @default(now())
  usuarioId   Int?
  usuario     User?     @relation(fields: [usuarioId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  +Timestamps

  @@index([estornadoEm])
  @@check(expression: sql`"valor" > 0`, name: "estorno_valor_positivo")
}
```

### 6.2 `85-caixa.prisma`

```prisma
// use prisma-8
//
// PetManager — caixa diário e suas movimentações.
//
// Regra 10: despesa pendente NÃO sai do caixa; só o pagamento efetivo gera
// `MovimentacaoCaixa`. O saldo do caixa é derivado
// (`valorAbertura + entradas - saídas`), nunca armazenado.
// Apenas UM caixa pode estar ABERTO por instalação: garantido pelo índice
// único parcial `uq_caixa_aberto`.
// Regra 11: caixa fechado não é apagado; correções são novas movimentações.

/// Situação do caixa.
enum StatusCaixa {
  @@type("pg/text@1")
  ABERTO = "ABERTO"
  FECHADO = "FECHADO"
}

/// Sentido da movimentação de caixa. O valor é sempre positivo; o sinal é
/// dado pelo tipo. AJUSTE_ENTRADA/AJUSTE_SAIDA cobrem acertos manuais.
enum TipoMovimentacaoCaixa {
  @@type("pg/text@1")
  SUPRIMENTO = "SUPRIMENTO"
  SANGRIA = "SANGRIA"
  VENDA = "VENDA"
  DESPESA = "DESPESA"
  ESTORNO = "ESTORNO"
  AJUSTE_ENTRADA = "AJUSTE_ENTRADA"
  AJUSTE_SAIDA = "AJUSTE_SAIDA"
}

/// Período de operação do caixa (abertura e fechamento).
model Caixa {
  id              Int                 @id @default(autoincrement())
  usuarioId       Int?
  usuario         User?               @relation(fields: [usuarioId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  dataAbertura    DateTime            @default(now())
  dataFechamento  DateTime?
  status          StatusCaixa         @default(ABERTO)
  valorAbertura   Decimal(precision: 12, scale: 2) @default(0)
  valorFechamento Decimal(precision: 12, scale: 2)?
  observacoes     String?
  movimentacoes   MovimentacaoCaixa[]
  +Timestamps

  @@index([dataAbertura])
  @@index([status], unique: true, where: sql`"status" = 'ABERTO'`, name: "uq_caixa_aberto")
  @@check(expression: sql`"valorAbertura" >= 0`, name: "caixa_valor_abertura_nao_negativo")
  @@check(expression: sql`"valorFechamento" IS NULL OR "valorFechamento" >= 0`, name: "caixa_valor_fechamento_nao_negativo")
  @@check(expression: sql`"dataFechamento" IS NULL OR "dataFechamento" >= "dataAbertura"`, name: "caixa_fechamento_apos_abertura")
}

/// Lançamento no caixa. Exatamente uma origem: pagamento, despesa ou ajuste.
///
/// `pagamentoId`/`despesaId` são opcionais e mutuamente exclusivos na prática
/// (validar na aplicação). Quando ambos são nulos, a movimentação é um
/// suprimento/sangria/ajuste manual.
model MovimentacaoCaixa {
  id          Int                  @id @default(autoincrement())
  caixaId     Int
  caixa       Caixa                @relation(fields: [caixaId], references: [id], onDelete: Restrict, onUpdate: Cascade)
  tipo        TipoMovimentacaoCaixa
  valor       Decimal(precision: 12, scale: 2)
  descricao   String
  dataHora    DateTime             @default(now())
  pagamentoId Int?
  pagamento   Pagamento?           @relation(fields: [pagamentoId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  despesaId   Int?
  despesa     Despesa?             @relation(fields: [despesaId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  +Timestamps

  @@index([tipo])
  @@index([dataHora])
  @@check(expression: sql`"valor" > 0`, name: "movimentacao_caixa_valor_positivo")
}
```

### 6.3 `88-despesas.prisma`

```prisma
// use prisma-8
//
// PetManager — despesas operacionais.
//
// Despesa PENDENTE não movimenta caixa (regra 10). Ao ser paga, a aplicação
// grava `pagoEm`, muda o status para PAGA e cria a `MovimentacaoCaixa` de
// DESPESA. Cancelar não apaga: muda o status (regra 11).
// `vencimento` é data de calendário (`Date`), sem hora.

/// Situação da despesa.
enum StatusDespesa {
  @@type("pg/text@1")
  PENDENTE = "PENDENTE"
  PAGA = "PAGA"
  CANCELADA = "CANCELADA"
}

/// Categoria da despesa, para relatório gerencial.
enum CategoriaDespesa {
  @@type("pg/text@1")
  ALUGUEL = "ALUGUEL"
  AGUA = "AGUA"
  ENERGIA = "ENERGIA"
  INTERNET = "INTERNET"
  TELEFONE = "TELEFONE"
  SALARIOS = "SALARIOS"
  ENCARGOS = "ENCARGOS"
  MARKETING = "MARKETING"
  MANUTENCAO = "MANUTENCAO"
  INSUMOS = "INSUMOS"
  IMPOSTOS = "IMPOSTOS"
  OUTROS = "OUTROS"
}

/// Despesa operacional do estabelecimento.
model Despesa {
  id                 Int              @id @default(autoincrement())
  descricao          String
  categoria          CategoriaDespesa @default(OUTROS)
  fornecedorId       Int?
  fornecedor         Fornecedor?      @relation(fields: [fornecedorId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  valor              Decimal(precision: 12, scale: 2)
  vencimento         Date
  pagoEm             DateTime?
  status             StatusDespesa    @default(PENDENTE)
  observacoes        String?
  canceladaEm        DateTime?
  motivoCancelamento String?
  movimentacoesCaixa MovimentacaoCaixa[]
  +Timestamps

  @@index([status])
  @@index([vencimento])
  @@index([categoria])
  @@check(expression: sql`"valor" > 0`, name: "despesa_valor_positivo")
}
```

**Aceite da etapa 5:**
- [ ] Três arquivos criados; edições do §2 (etapa 5) aplicadas.
- [ ] Índice parcial `uq_caixa_aberto` presente na migração (constraint
      `CREATE UNIQUE INDEX ... WHERE "status" = 'ABERTO'`).
- [ ] `contract emit` OK, migração `etapa5_pagamentos_caixa_despesas` aplicada,
      `db verify` OK.

---

## 7. Etapa 6 — Configurações e auditoria

**Arquivos novos:** `prisma/contract/90-configuracoes.prisma`,
`prisma/contract/95-auditoria.prisma`
**Edição:** `20-usuarios.prisma` — `User.logsAuditoria`
**Migração:** `etapa6_configuracoes_auditoria`

### 7.1 `90-configuracoes.prisma`

As três tabelas singleton (`ConfiguracaoSistema`, `ConfiguracaoAgendamento`,
`ConfiguracaoRecibo`) seguem o padrão de `Empresa`: `id Int @id @default(1)`
+ `@@check(expression: sql`id = 1`)`. Ausência de linha = configuração padrão.

```prisma
// use prisma-8
//
// PetManager — configurações da instalação (uma empresa por banco).
//
// As tabelas singleton usam o mesmo padrão de `Empresa` (`id` fixo em 1 +
// CHECK `id = 1`); a ausência da linha significa "usar os padrões". Não há
// `empresaId` aqui: cada instalação tem o seu banco (README).
// `HorarioFuncionamento` não é singleton: uma linha por dia da semana.

/// Tema visual preferido da instalação.
enum TemaSistema {
  @@type("pg/text@1")
  CLARO = "CLARO"
  ESCURO = "ESCURO"
  SISTEMA = "SISTEMA"
}

/// Dia da semana do horário de funcionamento.
enum DiaSemana {
  @@type("pg/text@1")
  SEGUNDA = "SEGUNDA"
  TERCA = "TERCA"
  QUARTA = "QUARTA"
  QUINTA = "QUINTA"
  SEXTA = "SEXTA"
  SABADO = "SABADO"
  DOMINGO = "DOMINGO"
}

/// Configurações gerais da instalação (linha única).
model ConfiguracaoSistema {
  id                     Int         @id @default(1)
  nomeSistema            String      @default("PetManager")
  fusoHorario            String      @default("America/Maceio")
  moeda                  String(storage: char, length: 3) @default("BRL")
  tema                   TemaSistema @default(SISTEMA)
  permiteVendaSemEstoque Boolean     @default(false)
  alertaEstoqueBaixo     Boolean     @default(true)
  diasAlertaVencimento   Int         @default(30)
  +Timestamps

  @@check(expression: sql`id = 1`, name: "configuracao_sistema_instalacao_unica")
  @@check(expression: sql`"diasAlertaVencimento" >= 0`, name: "configuracao_sistema_alerta_nao_negativo")
}

/// Horário de funcionamento por dia da semana (uma linha por dia).
///
/// `abertura`/`fechamento` são horários do dia (`Time`); quando `aberto` é
/// falso podem ser nulos. O CHECK garante o intervalo quando o dia é aberto.
model HorarioFuncionamento {
  id         Int      @id @default(autoincrement())
  diaSemana  DiaSemana @unique
  aberto     Boolean  @default(true)
  abertura   Time?
  fechamento Time?
  +Timestamps

  @@check(expression: sql`("aberto" = false) OR ("abertura" IS NOT NULL AND "fechamento" IS NOT NULL)`, name: "horario_funcionamento_aberto_precisa_intervalo")
  @@check(expression: sql`"abertura" IS NULL OR "fechamento" IS NULL OR "fechamento" > "abertura"`, name: "horario_funcionamento_intervalo_valido")
}

/// Parâmetros da agenda de serviços (linha única).
model ConfiguracaoAgendamento {
  id                                Int     @id @default(1)
  duracaoPadraoMinutos              Int     @default(30)
  intervaloEntreAgendamentosMinutos Int     @default(0)
  antecedenciaMinimaMinutos         Int     @default(0)
  diasAntecedenciaMaxima            Int     @default(90)
  limiteCancelamentoHoras           Int     @default(24)
  permiteEncaixe                    Boolean @default(true)
  confirmacaoAutomatica             Boolean @default(false)
  +Timestamps

  @@check(expression: sql`id = 1`, name: "configuracao_agendamento_instalacao_unica")
  @@check(expression: sql`"duracaoPadraoMinutos" > 0`, name: "configuracao_agendamento_duracao_positiva")
  @@check(expression: sql`"intervaloEntreAgendamentosMinutos" >= 0`, name: "configuracao_agendamento_intervalo_nao_negativo")
  @@check(expression: sql`"antecedenciaMinimaMinutos" >= 0`, name: "configuracao_agendamento_antecedencia_nao_negativa")
  @@check(expression: sql`"diasAntecedenciaMaxima" >= 0`, name: "configuracao_agendamento_dias_maximos_nao_negativos")
  // Nome encurtado de `configuracao_agendamento_limite_cancelamento_nao_negativo`:
  // o wire name do Prisma 8 reserva 9 bytes para o hash e o prefixo aceita no
  // máximo 54 bytes (`CONTRACT.WIRE_NAME_PREFIX_TOO_LONG`).
  @@check(expression: sql`"limiteCancelamentoHoras" >= 0`, name: "configuracao_agendamento_cancelamento_nao_negativo")
}

/// Personalização do recibo impresso (linha única).
model ConfiguracaoRecibo {
  id                Int     @id @default(1)
  cabecalho         String?
  rodape            String?
  exibirLogo        Boolean @default(true)
  exibirCnpj        Boolean @default(true)
  exibirEndereco    Boolean @default(true)
  exibirTelefone    Boolean @default(true)
  observacoesPadrao String?
  +Timestamps

  @@check(expression: sql`id = 1`, name: "configuracao_recibo_instalacao_unica")
}
```

### 7.2 `95-auditoria.prisma`

```prisma
// use prisma-8
//
// PetManager — trilha de auditoria.
//
// Regra 12: registro SÓ de inserção. `BigInt` como PK para não esgotar o
// espaço de `Int` num histórico que cresce sempre; sem `updatedAt` de
// propósito. `entidadeId` é texto e NÃO tem FK: o log precisa sobreviver à
// exclusão do registro auditado. `usuarioId` usa SetNull pelo mesmo motivo.
// Gravar o log é responsabilidade da aplicação (middleware/serviço), não do
// banco: o contrato não dispara auditoria.

/// Ação registrada na auditoria.
enum AcaoAuditoria {
  @@type("pg/text@1")
  CRIACAO = "CRIACAO"
  ATUALIZACAO = "ATUALIZACAO"
  EXCLUSAO = "EXCLUSAO"
  CONSULTA = "CONSULTA"
  LOGIN = "LOGIN"
  LOGOUT = "LOGOUT"
  EXPORTACAO = "EXPORTACAO"
  OUTRO = "OUTRO"
}

/// Evento auditado do sistema.
model LogAuditoria {
  id              BigInt          @id @default(autoincrement())
  acao            AcaoAuditoria
  entidade        String?
  entidadeId      String?
  descricao       String?
  dadosAnteriores Json(storage: jsonb)?
  dadosNovos      Json(storage: jsonb)?
  ip              String?
  userAgent       String?
  usuarioId       Int?
  usuario         User?           @relation(fields: [usuarioId], references: [id], onDelete: SetNull, onUpdate: Cascade)
  criadoEm        DateTime        @default(now())

  @@index([criadoEm])
  @@index([acao])
  @@index([entidade, entidadeId])
}
```

**Aceite da etapa 6:**
- [ ] Dois arquivos criados; `User.logsAuditoria` acrescentado.
- [ ] `LogAuditoria` **sem** `+Timestamps` e com PK `BigInt`.
- [ ] `contract emit` OK, migração `etapa6_configuracoes_auditoria` aplicada,
      `db verify` OK.

---

## 8. Encerramento

Depois das quatro etapas, o lead consolida em `docs/modelo-de-dados.md`:
tabela de arquivos (§2), decisões por domínio (§4), regras implementadas (§5) e
pendências atualizadas (§6). Este plano permanece como registro do contrato de
integração usado entre os agentes.
