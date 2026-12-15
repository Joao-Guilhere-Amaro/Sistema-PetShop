# PetManager — modelo de dados (contrato Prisma 8 RC)

Este documento registra **decisões**, **regras que o contrato não garante** e
**pendências** do modelo de dados do PetManager. O contrato em si está em
[`prisma/contract/`](../prisma/contract/) e é a fonte da verdade.

## 1. Versão e fluxo

| Item | Valor |
|---|---|
| `prisma` (CLI) | `8.0.0-rc.42` |
| `@prisma/orm-postgres` | `8.0.0-rc.28` |
| Fluxo | contract-first (`contract.prisma` + `prisma contract emit`) |
| Banco | PostgreSQL 18 (`postgres18` + `postgresDriver`) |

Artefatos gerados, comitados no repositório:

- `prisma/contract.json` — IR canônica do contrato
- `prisma/contract.d.ts` — tipos TypeScript

Nunca edite esses dois arquivos à mão; rode `npm run contract:emit`.

Estado atual do contrato: **27 models + mixin `Timestamps`**, **17 enums** e 6
migrações aplicadas (cadeia completa em §7.3). O contrato de integração usado
entre as etapas 3–6 está em
[`plano-etapas-3-6.md`](./plano-etapas-3-6.md).

## 2. Organização modular (verificada nesta versão)

O Prisma 8 RC **permite** um contrato dividido em vários arquivos `.prisma`,
desde que a entrada seja um glob e **cada arquivo comece com
`// use prisma-8`** (sem a diretiva o arquivo é ignorado e, se nenhum arquivo
a tiver, o emit falha com `PSL_NO_OPTED_IN_SCHEMA_FILES`).

`prisma.config.ts`:

```ts
contract: {
  path: './prisma/contract/*.prisma',
  requiredCapabilities: [...postgres18, ...postgresDriver],
},
output: './prisma',
```

O `output` é necessário: sem ele o emit colocaria os artefatos em
`prisma/contract/`, quebrando o import relativo de `db.ts`.

Todos os arquivos são interpretados como **um único contrato**. Mixins,
enums e relações podem ser referenciados entre arquivos (verificado). A ordem
lexicográfica dos nomes (`00-`, `10-`, …) é só convenção de leitura.

Divisão por domínio:

| Arquivo | Conteúdo |
|---|---|
| `00-base.prisma` | mixin `Timestamps` |
| `10-empresa.prisma` | `Empresa` |
| `20-usuarios.prisma` | `User`, `Funcionario`, enum `PapelUsuario` |
| `30-clientes.prisma` | `Cliente`, `Animal`, `AnexoAnimal`, enums `Especie` e `SexoAnimal` |
| `40-servicos.prisma` | `Servico`, `Agendamento`, `AgendamentoServico`, enum `StatusAgendamento` |
| `50-produtos.prisma` | `CategoriaProduto`, `Fornecedor`, `Produto`, `MovimentacaoEstoque`, enums `UnidadeMedida` e `TipoMovimentacaoEstoque` |
| `60-compras.prisma` | `Compra`, `ItemCompra`, enum `StatusCompra` |
| `70-vendas.prisma` | `Venda`, `ItemVenda`, enum `StatusVenda` |
| `80-pagamentos.prisma` | `Pagamento`, `Estorno`, enums `FormaPagamento` e `StatusPagamento` |
| `85-caixa.prisma` | `Caixa`, `MovimentacaoCaixa`, enums `StatusCaixa` e `TipoMovimentacaoCaixa` |
| `88-despesas.prisma` | `Despesa`, enums `StatusDespesa` e `CategoriaDespesa` |
| `90-configuracoes.prisma` | `ConfiguracaoSistema`, `HorarioFuncionamento`, `ConfiguracaoAgendamento`, `ConfiguracaoRecibo`, enums `TemaSistema` e `DiaSemana` |
| `95-auditoria.prisma` | `LogAuditoria`, enum `AcaoAuditoria` |

Cada enum fica no arquivo do domínio a que pertence, e não no `00-base`. A
mudança é puramente de organização: o `storageHash` permaneceu idêntico
(`9ecb5d9c…`) ao mover os enums, portanto não gerou migração.

**Adaptação em relação à estrutura pedida originalmente.** O pedido previa
`prisma/schema/` com um arquivo por model (ex.: `produto.prisma`) e os enums em
arquivos `*.enum.prisma` separados. O projeto já havia adotado, nas etapas 1 e
2, `prisma/contract/` com **um arquivo por domínio** e cada enum no arquivo do
domínio; as etapas 3 a 6 seguiram essa mesma convenção (`@prisma/contract/`,
prefixo numérico, `// use prisma-8`). O mapeamento é: `categoria-produto`,
`fornecedor`, `produto` e `estoque` → `50-produtos.prisma`; `compra` →
`60-compras.prisma`; `venda` → `70-vendas.prisma`; `pagamento` →
`80-pagamentos.prisma`; `caixa` → `85-caixa.prisma`; `despesa` →
`88-despesas.prisma`; `configuracao` → `90-configuracoes.prisma`; `auditoria`
→ `95-auditoria.prisma`. Nenhum model ou enum se perdeu — mudou apenas o
agrupamento físico dos arquivos, decisão registrada em
[`plano-etapas-3-6.md`](./plano-etapas-3-6.md).

O contrato tem hoje **27 models + o mixin `Timestamps`** e **17 enums**. O
`storageHash` atual é `aa3bacc1…` (ver §7.3).

## 3. Compatibilidade com o contrato original

O contrato original tinha `User` e `Post`:

- `User`: `id`, `email` (`@unique`), `username`, `name`, `createdAt`,
  `updatedAt` mantêm os mesmos tipos e unicidade. Os campos novos são todos
  opcionais ou têm default, então a evolução é **aditiva** (nenhum `DROP`/
  `ALTER TYPE`).
- `Post`: **removido** por não pertencer a nenhum domínio do petshop. A
  remoção foi feita antes do primeiro baseline aplicado (banco vazio), então
  não houve migração destrutiva nem perda de dados. A referência `User.posts`
  saiu junto.

Uma migração de baseline do contrato antigo reproduz exatamente o hash
`de0326a8209b6a1a2663b6c532079b8e86f21dae6728979fa9cb63826a867b5e`,
o que confirma que nada do original foi reinterpretado.

`Post` não existe mais no contrato. Como o baseline só foi aplicado depois
da remoção, nenhuma migração de `DROP TABLE` precisou ser escrita.

As etapas 3 a 6 foram **puramente aditivas**: cada uma criou tabelas, colunas,
índices e constraints, sem reinterpretar nenhum campo, tipo ou nome existente.
Nenhuma migração gerou `DROP`/`ALTER TYPE`/pergunta de perda de dados. O
contrato de integração usado entre as etapas (nomes de relations, edições
permitidas nos arquivos anteriores) está em
[`plano-etapas-3-6.md`](./plano-etapas-3-6.md).

## 4. Decisões de modelagem por domínio

### 4.1 Empresa — uma instalação, um banco

Cada instalação tem seu próprio banco (requisito do projeto). Portanto **não
existe `empresaId` em nenhuma tabela**: seria uma FK redundante repetida em
todas as tabelas, sempre com o mesmo valor.

A cardinalidade "no máximo uma empresa" é garantida no banco:

```prisma
id Int @id @default(1)
@@check(expression: sql`id = 1`, name: "empresa_instalacao_unica")
```

- A primeira inserção, sem informar `id`, grava a linha `1`.
- Uma segunda inserção é recusada pelo `CHECK`.
- Ausência de linha = instalação ainda não configurada.

**Limitação:** o contrato não impede deixar a tabela vazia nem apagar a única
linha. A aplicação deve (a) tratar "sem empresa" como instalação não
configurada, (b) bloquear `DELETE` de `Empresa`, e (c) rodar o seed inicial.

### 4.2 Usuário e funcionário

Relação **1:1 opcional** (`Funcionario.userId Int? @unique`):

- Nem todo funcionário tem login (banhista, tosador).
- Nem todo usuário é funcionário (administrador).
- `onDelete: SetNull`: apagar o usuário **não** apaga o funcionário, porque
  agendamentos e vendas futuros apontarão para ele.
- `@unique` em `userId` é o que garante a cardinalidade 1:1 (sem ele o
  contrato falha com `PSL_NON_UNIQUE_BACKRELATION`).

`papel` é um enum com CHECK gerado (`User_papel_check_…`). Permissões finas
por recurso **não** foram modeladas no banco: a matriz aprovada vive na
aplicação (`src/modules/auth/domain/permissoes.ts`) e é aplicada pelos guards
`autenticar`/`autorizar` da API. Ver §6.

Regras de objeto aplicadas na camada de aplicação
(`src/modules/auth/domain/politicas.ts`):

- só `ADMIN` cria conta `ADMIN` ou promove alguém a `ADMIN`;
- `GERENTE` só cria/edita `ATENDENTE`, `TOSADOR` e `VETERINARIO` e nunca toca
  conta `ADMIN`;
- desativar conta: `ADMIN` desativa qualquer conta; `GERENTE` apenas contas
  não `ADMIN`; ninguém desativa a si mesmo;
- ninguém altera o próprio papel nem desativa a si mesmo (403
  `SEM_PERMISSAO`);
- rebaixar ou desativar o último `ADMIN` ativo → **409** `ULTIMO_ADMIN`;
- vincular um usuário a funcionário que já tem vínculo → **409**
  `FUNCIONARIO_JA_VINCULADO` (`Funcionario.userId` é `@unique`).

`senhaHash` é opcional porque o convite pode preceder o primeiro acesso. A
aplicação deve impedir login com `senhaHash` nulo.

### 4.3 Cliente e animal

- `Cliente 1 — N Animal`, FK `Restrict`: um cliente com animais não pode ser
  apagado. Exclusão deve ser lógica (`ativo`/`deletedAt`).
- `AnexoAnimal` usa `Cascade`: anexo não tem existência própria.
- `cpfCnpj` é único **apenas entre clientes não excluídos**, via índice
  parcial único sobre `deletedAt IS NULL`. Não é `@unique` porque o soft
  delete liberaria o documento para um novo cadastro.
- `pesoKg` é `Decimal(6,3)` e `comissao` é `Decimal(5,2)` — **nunca** `Float`.
- `nascimento` é `Date` (data de calendário, sem hora); `admissao` e
  `desligamento` também.
- `AnexoAnimal` guarda metadados; o binário fica no storage, referenciado pela
  `chave` (`@unique`).

### 4.4 Índices e unicidade

- Todo FK recebe índice automaticamente pela relação; **não** repetimos
  `@@index` no lado da FK. Verificado: declarar `@@index` sobre a coluna da FK
  é redundante — o contrato colapsa em um único índice com o mesmo nome.
- `Empresa.cnpj`, `Funcionario.cpf`, `Funcionario.userId`, `AnexoAnimal.chave`,
  `Servico.nome` e `User.email` são `@unique`.
- Índices de busca: `Cliente.nome/telefone/email`, `Animal.nome/especie`,
  `Funcionario.nome/ativo`, `User.papel/ativo`, `Agendamento.inicio/status`,
  `Servico.ativo`.
- `AgendamentoServico` tem `@@unique([agendamentoId, servicoId])`; o índice da
  FK em `servicoId` continua existindo para a busca inversa.

### 4.5 Serviços e agendamentos

- `Servico` tem `nome` único e histórico protegido: serviços antigos são
  desativados (`ativo = false`), nunca apagados, porque os agendamentos os
  referenciam (`onDelete: Restrict`).
- `Agendamento` liga cliente, animal e (opcionalmente) funcionário, e contém
  um ou mais `AgendamentoServico`. A ligação N:N é explícita porque o Prisma 8
  rejeita many-to-many implícito e porque o vínculo carrega dados próprios.
- `AgendamentoServico` guarda `precoAplicado` e `duracaoMinutos` **congelados**
  no momento do agendamento. Reajustar a tabela de preços não reescreve o que
  já foi combinado com o cliente.
- `@@unique([agendamentoId, servicoId])` impede repetir o mesmo serviço no
  mesmo agendamento. Se um dia for preciso atender duas vezes, o caminho é
  acrescentar `quantidade` — não duplicar a linha.
- Cancelar **não** apaga: muda `status` para `CANCELADO`/`NAO_COMPARECEU` e
  registra `canceladoEm`/`motivoCancelamento`.
- `clienteId` no agendamento é redundante em relação a `animal.clienteId` de
  propósito: registra quem é o responsável naquele dia e sobrevive à eventual
  transferência do animal para outro tutor.
- `onDelete: Restrict` em cliente, animal e funcionário: nenhum deles pode ser
  apagado enquanto tiver agenda.
- `funcionarioId` é opcional: a agenda pode ser criada antes de definir o
  profissional.

**Não garantido pelo contrato** (validar na aplicação):

1. **O animal pertence ao cliente do agendamento.** Um vínculo composto
   (`FK [animalId, clienteId]`) foi testado e funciona, mas foi descartado:
   impediria transferir o animal de tutor sem reescrever o histórico.
2. **Conflito de horário do mesmo profissional.** Exigiria uma EXCLUDE
   constraint (`btree_gist`), que o PSL não expressa.
3. **`fim` coerente com a soma das durações** dos itens. O contrato garante
   apenas `fim > inicio`; o encaixe real é decisão da aplicação.
4. **Ao menos um serviço por agendamento.** O contrato não obriga a existência
   de filhos.

### 4.6 Produtos, categorias, fornecedores e estoque (etapa 3)

- **`CategoriaProduto 1—N Produto`**, FK `SetNull`: apagar uma categoria não
  apaga produtos nem reescreve o histórico de itens (o item de venda congela a
  descrição).
- **`Fornecedor`** tem `cnpj String? @unique` — opcional para cadastro rápido e
  único quando informado (o PostgreSQL aceita vários `NULL` numa coluna
  única). Não foi modelado N:N fornecedor↔produto: `Produto.fornecedorId` é o
  fornecedor *principal*, e o histórico real de aquisição vive em `Compra`.
- **`Produto`** guarda `precoCusto`/`precoVenda` (`Decimal(10,2)`) e
  `estoqueMinimo` (`Decimal(12,3)`). `sku` e `codigoBarras` são opcionais e
  únicos. `precoVenda` é a tabela de preços vigente; o preço praticado fica no
  item da venda/compra.
- **O saldo de estoque não é armazenado.** `MovimentacaoEstoque` é a única
  fonte do saldo (regra 6), e `MovimentacaoEstoque.quantidade` é **sempre
  positiva**: o sentido vem do `tipo` (`ENTRADA`, `SAIDA`, `AJUSTE_ENTRADA`,
  `AJUSTE_SAIDA`). Isso evita quantidade negativa ambígua e deixa o saldo como
  um `SUM` simples. `custoUnitario` congela o custo da entrada;
  `usuarioId` (`SetNull`) registra quem lançou.
- **Não garantido pelo contrato** (validar na aplicação): saldo nunca negativo;
  `motivo` obrigatório em `AJUSTE_*`; dois ajustes simultâneos.

### 4.7 Compras e vendas (etapa 4)

- **`Compra` 1—N `ItemCompra`.** A compra nasce `PENDENTE`; o recebimento
  grava `dataRecebimento`, muda o status para `RECEBIDA` e cria uma `ENTRADA`
  por item (regra 7) — nada disso é automático no banco. Cancelar não apaga:
  muda `status` para `CANCELADA` (regra 11). `numero` (documento/NF) é
  opcional e único; `valorTotal` é snapshot de `Σ quantidade × custoUnitario`;
  fornecedor é `Restrict` e `usuarioId` é `SetNull`.
- **`ItemCompra`** guarda `quantidade` e `custoUnitario` congelados, sem
  subtotal (derivado). Filho em `Cascade`; produto em `Restrict`.
- **`Venda` 1—N `ItemVenda`** e, na etapa 5, 1—N `Pagamento`. `clienteId` e
  `funcionarioId` são opcionais (`Restrict`), o que permite venda de consumidor
  final. `subtotal`, `desconto` e `valorTotal` são snapshots mantidos pela
  aplicação; o contrato só garante `desconto <= subtotal` e valores não
  negativos. Cancelar preserva tudo (`status = CANCELADA`,
  `canceladaEm`, `motivoCancelamento`).
- **`ItemVenda` é produto XOR serviço, garantido pelo contrato.** A regra 9
  dizia que a exclusão mútua ficaria na aplicação “porque o contrato não
  expressa”; isso foi **corrigido com `@@check` em SQL cru**:
  `(("produtoId" IS NULL) <> ("servicoId" IS NULL))`. É a única correção de
  regra documentada nesta etapa. O item guarda `descricao` (snapshot do nome),
  `precoUnitario` e `desconto` (≤ preço × quantidade), sem FK obrigatória para
  o preço atual do catálogo (regra 2).
- **Origem da movimentação**: na etapa 4 `MovimentacaoEstoque` ganhou
  `compraId` e `vendaId` opcionais (`SetNull` para sobreviver à exclusão do
  documento), com o CHECK `movimentacao_estoque_origem_unica` impedindo que os
  dois estejam preenchidos. Ambos nulos = ajuste manual.
- **Não garantido pelo contrato**: `valorTotal = subtotal - desconto`; uma
  `ENTRADA` por item no recebimento; `SAIDA` apenas para itens de produto;
  estoque não negativo.

### 4.8 Pagamentos, caixa e financeiro (etapa 5)

- **`Pagamento` 1—N por `Venda`** (regra 4: formas misturadas). Forma,
  status, valor, `dataPagamento` opcional (só quando efetivamente recebido),
  `parcelas` (cartão), `bandeira`, `codigoAutorizacao` opcional e único. Venda
  em `Restrict`.
- **`Estorno` referencia `Pagamento`** (regra 5) com `valor > 0`, `motivo`
  obrigatório e `usuarioId` opcional. O valor estornado é `Σ Estorno.valor`
  calculado na aplicação; `Pagamento.valor` nunca é sobrescrito (regra 11).
- **`Caixa`** registra abertura/fechamento e os valores de abertura (contado
  inicial) e fechamento (contado final). O saldo é derivado das movimentações,
  não armazenado. **Um único caixa `ABERTO` por instalação** é garantido no
  banco pelo índice único parcial `uq_caixa_aberto`
  (`CREATE UNIQUE INDEX ... WHERE "status" = 'ABERTO'`).
- **`MovimentacaoCaixa`** tem valor sempre positivo e sentido pelo tipo
  (`SUPRIMENTO`/`VENDA`/`ESTORNO`/`AJUSTE_ENTRADA` entram;
  `SANGRIA`/`DESPESA`/`AJUSTE_SAIDA` saem), `descricao` obrigatória e
  `pagamentoId`/`despesaId` opcionais (`SetNull`).
- **`Despesa`** tem `categoria`, `valor`, `vencimento` (`Date`, sem hora),
  `pagoEm` opcional e status `PENDENTE`/`PAGA`/`CANCELADA`. Só o pagamento
  efetivo cria `MovimentacaoCaixa` de `DESPESA` (regra 10). Cancelar preserva o
  registro; `fornecedorId` é `SetNull`.
- **Não garantido pelo contrato**: `Σ pagamentos aprovados = valorTotal`;
  estorno ≤ valor pago; saldo do caixa = abertura + entradas − saídas;
  movimentação com exatamente uma origem (pagamento xor despesa xor ajuste).

### 4.9 Configurações e auditoria (etapa 6)

- **Singletons** `ConfiguracaoSistema`, `ConfiguracaoAgendamento` e
  `ConfiguracaoRecibo` repetem a técnica de `Empresa`:
  `id Int @id @default(1)` + `@@check(expression: sql`id = 1`)`. A ausência da
  linha significa “usar os padrões”; a aplicação deve tratá-la assim e rodar o
  seed inicial.
- **`HorarioFuncionamento`** não é singleton: uma linha por dia da semana
  (`diaSemana @unique`), com `Time` de abertura/fechamento e CHECKs de
  coerência (`aberto` exige os dois horários; `fechamento > abertura`).
- **`LogAuditoria`** segue exatamente a regra 12: PK `BigInt`
  `@default(autoincrement())` (bigserial), **insert-only** — não tem
  `+Timestamps`/`updatedAt`, só `criadoEm DateTime @default(now())`. O
  `entidadeId` é `String?` **sem FK**, para o log sobreviver à exclusão do
  alvo; `usuarioId` usa `SetNull` pelo mesmo motivo; `dadosAnteriores`/
  `dadosNovos` são `jsonb`; há índice composto `(entidade, entidadeId)`.
- **Não garantido pelo contrato**: quem/quando grava o log (é
  middleware/serviço da aplicação), e a existência das linhas de configuração.

## 5. Regras de negócio — situação atual

Todas as 12 regras registradas antes da implementação das etapas 3 a 6 estão
fechadas. A tabela abaixo diz **onde** cada uma vive hoje:

| # | Regra | Onde está implementada |
|---|---|---|
| 1 | Valores monetários sempre `Decimal`, nunca `Float` | 24 colunas `numeric` no banco (nenhum `float`); conferido por SQL |
| 2 | Snapshot do item de venda | `ItemVenda.descricao` + `precoUnitario` congelados; FK de produto/serviço opcional |
| 3 | Venda com vários itens e vários pagamentos | `Venda 1—N ItemVenda` (etapa 4) e `Venda 1—N Pagamento` (etapa 5) |
| 4 | Pagamentos mistos | N `Pagamento` por venda, cada um com sua `forma` |
| 5 | Estornos parciais/totais | `Estorno` 1—N por `Pagamento`; soma e limite na aplicação |
| 6 | Movimentação de estoque com origem | `MovimentacaoEstoque.compraId`/`vendaId` + CHECK `movimentacao_estoque_origem_unica`; saldo derivado |
| 7 | Compra só gera estoque quando recebida | `Compra.status`/`dataRecebimento`; a `ENTRADA` é criada no ato de recebimento (aplicação) |
| 8 | Serviço não movimenta estoque | `Servico` não tem relação com estoque; `SAIDA` só para `ItemVenda` de produto (aplicação) |
| 9 | Item de venda é produto XOR serviço | **Garantido no banco** pelo CHECK `item_venda_produto_xor_servico` (correção da previsão anterior) |
| 10 | Despesa pendente não sai do caixa | `Despesa.status`; só o pagamento efetivo cria `MovimentacaoCaixa` |
| 11 | Histórico financeiro imutável | `Restrict`/`SetNull`, cancelamento por status (`canceladaEm`/`motivo...`), estorno como registro novo; nada é apagado |
| 12 | Auditoria | `LogAuditoria` (BigInt, insert-only, `entidadeId` texto sem FK) |

**O que continua sendo responsabilidade da aplicação** (o contrato não expressa
ou não valida): saldo de estoque não negativo; `valorTotal`/`subtotal` derivados
dos itens; `Σ pagamentos = valorTotal`; estorno ≤ pago; saldo e fechamento do
caixa; exatamente uma origem por `MovimentacaoCaixa`; `motivo` em ajustes;
gravação do `LogAuditoria`; seed das configurações singleton.

## 6. Pendências e decisões abertas

| # | Pendência | Impacto |
|---|---|---|
| 1 | Permissões por recurso (além de `papel`) | Ainda não modelado; se necessário, criar `Permissao`/`PapelPermissao` |
| 2 | Seed da `Empresa` e das três tabelas singleton de configuração | Necessário para instalação nova; ausência deve significar “usar padrões” |
| 3 | Soft delete: `ativo` **e** `deletedAt` em `Cliente`/`Animal` | Dois mecanismos podem divergir; definir qual é a fonte da verdade |
| 4 | Unicidade/obrigatoriedade de `Cliente.cpfCnpj` | Índice parcial já cobre não-excluídos; decidir se documento é obrigatório |
| 5 | Preço por porte do animal | `Servico.preco` é fixo; banho de porte grande pode exigir tabela de preços |
| 6 | Pacotes/assinaturas de banho | Não modelado; exigiria tabela própria |
| 7 | Comissão por serviço | `Funcionario.comissao` é global; comissão por serviço pode ser necessária |
| 8 | Numeração sequencial de venda/compra | `numero` é opcional/único e gerado na aplicação; o contrato não tem sequence/contador de documento |
| 9 | Recebimento parcial de compra | Hoje a compra é `RECEBIDA` como um todo; recebimento por item exigiria campo no `ItemCompra` |
| 10 | Baixa/estorno de estoque no cancelamento de venda | Aplicação cria movimentações compensatórias (`AJUSTE_*`); não há automação no banco |
| 11 | Onde o `LogAuditoria` é gravado | Middleware/serviço (o contrato não dispara auditoria); `entidadeId` não tem FK por design |
| 12 | Seed/validação de `HorarioFuncionamento` | Sem linha para um dia, a aplicação decide o default (ex.: fechado) |

## 7. Comandos

```bash
docker compose up -d                                  # sobe o PostgreSQL local
npm run contract:emit                                 # regenera os artefatos
npx prisma contract format                            # formata o contrato (sem mudar o hash)
npx prisma contract print                             # imprime o contrato consolidado
npx prisma migration plan --name <slug>               # planeja a partir do ref `db` (offline)
npx prisma db migrate                                 # aplica no banco e avança o ref `db`
npx prisma db verify                                  # confere schema × contrato
npx prisma migration status                           # estado das migrações
npx prisma migration list                             # nós do grafo de migrações
```

> Cuidado com `migration plan --from @empty`: só é correto para o baseline
> inicial. Sobre um grafo não vazio ele gera um plano de recriação total que o
> banco recusa (`MIGRATION.PATH_UNREACHABLE`). O caminho normal é **sem
> `--from`**, que usa o ref `db`.

Migrações planejadas ficam em `migrations/app/<timestamp>_<nome>/`; snapshots
do contrato em `migrations/snapshots/<hash>/`. Ambos devem ser versionados.

### 7.1 Variável de ambiente

O `.env` é carregado com `override: true` em `prisma.config.ts` e em
`prisma/db.ts`. Motivo: este ambiente exporta um `DATABASE_URL` global de
outro projeto no shell e o `dotenv` **não** sobrescreve variável já definida
por padrão — sem o override, o CLI tentava migrar o banco errado e falhava com
`password authentication failed`. Como o `.env` é local e está no
`.gitignore`, em produção não existe arquivo para sobrepor a variável da
plataforma.

### 7.2 Armadilhas confirmadas na prática

- **Identificadores em `where:`/`expression:` de índices e checks são SQL
  cru.** `sql\`deletedAt IS NULL\`` falha no Postgres (que dobra para
  `deletedat`); escreva `sql\`"deletedAt" IS NULL\``.
- **`updatedAt` não tem default no banco** — é gerado pelo ORM via
  `@onUpdate(now())`/`@onCreate(now())`. Inserções por SQL cru precisam
  informá-lo, senão falham com *not-null violation*.
- **`@default(1)` + `@@check(id = 1)`** faz a segunda inserção de `Empresa`
  falhar; na prática o erro que aparece primeiro é o da PK (`Empresa_pkey`),
  mas o CHECK também está lá como rede de segurança.
- **`@@check` deve caber em uma linha**: quebrar a expressão em várias linhas
  gera `PSL_INVALID_MODEL_MEMBER`.
- **O prefixo do wire name de constraint/index aceita no máximo 54 bytes.** O
  Prisma 8 anexa um hash de 9 bytes ao nome físico (limite de 63 do Postgres),
  então `name:` maior que 54 bytes falha com
  `CONTRACT.WIRE_NAME_PREFIX_TOO_LONG`. Foi o caso de
  `configuracao_agendamento_limite_cancelamento_nao_negativo`, encurtado para
  `configuracao_agendamento_cancelamento_nao_negativo` em `90-configuracoes.prisma`.
- **Índice único parcial** usa `@@index([status], unique: true, where:
  sql`"status" = 'ABERTO'`, name: "...")`. O `where:` é SQL cru e o valor do
  enum é armazenado como texto (`'ABERTO'`), com o identificador entre aspas.

### 7.3 Cadeia de migrações aplicada

Todas as migrações abaixo estão aplicadas no banco local e versionadas em
`migrations/app/`; cada snapshot correspondente está em `migrations/snapshots/`.

| Migração | de → para | Ops | Estado |
|---|---|---|---|
| `20261209T2313_estrutura_inicial` | `∅ → 9ecb5d9c` | 27 | ✓ aplicada |
| `20261209T2340_etapa2_servicos_agendamentos` | `9ecb5d9c → 49426353` | 18 | ✓ aplicada |
| `20261210T0018_etapa3_produtos_estoque` | `49426353 → ee5e01e3` | 23 | ✓ aplicada |
| `20261210T0021_etapa4_compras_vendas` | `ee5e01e3 → 30ac17bc` | 35 | ✓ aplicada |
| `20261210T0023_etapa5_pagamentos_caixa_despesas` | `30ac17bc → cb371abb` | 33 | ✓ aplicada |
| `20261210T0026_etapa6_configuracoes_auditoria` | `cb371abb → aa3bacc1` | 11 | ✓ aplicada |

`storageHash` atual: `aa3bacc13648f28999e5ae55ffa1b225f13ec18edd55a6ca9c606b12eaa3c8ea`
(`profileHash` `acce1918…`, inalterado desde a etapa 1). O ref
`migrations/app/refs/db.json` aponta para o hash atual, e `npx prisma db verify`
confirma schema × contrato.
