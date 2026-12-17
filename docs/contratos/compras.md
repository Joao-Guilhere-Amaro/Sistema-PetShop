# Contrato de API — Compras

> **Status:** implementado (Fase 2). As decisões D1–D8 foram aprovadas e o
> módulo foi implementado em `src/modules/compras/`, com a migration
> `20261217T1749_compras_parcial_idempotencia`. Onde as seções da Fase 1 e a
> implementação divergirem, vale a seção 9 (decisões finais aplicadas).
>
> **Escopo:** os 7 endpoints do trecho colado nesta tarefa (listar, buscar,
> criar, atualizar, receber, cancelar e histórico de recebimentos).
>
> **Onde o módulo vive:** `src/modules/compras/`. Hoje existem apenas os tipos
> de entidade derivados do Prisma em `src/modules/compras/domain/`
> (`compra.entity.ts`, `item-compra.entity.ts`, `enums.ts`); as camadas
> `application/`, `infra/` e `http/` serão criadas na Fase 2.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/60-compras.prisma` — model `Compra`
>   (linhas 23-43), `ItemCompra` (linhas 49-61) e enum `StatusCompra`
>   (linhas 15-20). O projeto usa contrato modular em `prisma/contract/*.prisma`
>   (glob em `prisma.config.ts`); **não existe `prisma/schema.prisma`**.
> - Modelos auxiliares: `prisma/contract/50-produtos.prisma` (`Fornecedor`,
>   linhas 59-83; `Produto`, linhas 92-117; `MovimentacaoEstoque`, linhas
>   124-147) e `prisma/contract/20-usuarios.prisma` (`User`, linhas 26-43).
> - Domain de comportamento: `src/domain/compra/compra.ts`,
>   `src/domain/compra/item-compra.ts`, `src/domain/compra/errors.ts`,
>   `src/domain/compra/status-compra.ts`,
>   `src/domain/services/criar-compra.service.ts` e
>   `src/domain/estoque/` / `src/domain/services/registrar-movimentacao-estoque.service.ts`.
> - Regras de negócio: `docs/casos-de-usos.md:81-93`,
>   `docs/modelo-de-dados.md:259-287` e `:372-373`.
> - Rota relacionada já contratada em outro módulo:
>   `docs/contratos/fornecedores.md:570-600`
>   (`GET /fornecedores/:id/compras`, implementação posterior; fora deste
>   arquivo).
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento (total derivado, transições
> de status, erros). Tudo o que o trecho de endpoints ou o domain pedem e o
> Prisma não tem está listado na seção 6, com a decisão proposta e a marca
> **precisa da sua decisão**.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts`) |
| Rotas | substantivo no plural, em português e kebab-case (`/compras`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-17T14:30:00.000Z`) |
| Decimais na entrada | string decimal com ponto (`"10.000"`, `"25.50"`), respeitando a escala da coluna; número JSON não é aceito |
| Decimais na saída | string decimal com ponto e a escala da coluna (`"10.000"`, `"25.50"`) |
| IDs | inteiro positivo (`Compra.id`, `ItemCompra.id`, `Fornecedor.id`, `Produto.id` são `Int`) |
| Ordenação padrão | `dataCompra` decrescente, `id` decrescente como desempate |

### 1.2 Envelopes

Sucesso de um recurso:

```json
{
  "success": true,
  "data": { },
  "message": "Texto legível para o operador."
}
```

Sucesso de listagem (sem `message` por padrão):

```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

Erro (qualquer status 4xx/5xx):

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Um ou mais campos são inválidos.",
    "details": [{ "field": "itens", "message": "A compra deve possuir pelo menos um item." }]
  }
}
```

`details` só aparece em erros com campo identificável. Nunca se retorna stack
trace, nome de host, SQL ou mensagem de driver.

### 1.3 Paginação

| Parâmetro | Tipo | Obrigatório | Padrão | Limite | Regra |
|---|---|---|---|---|---|
| `page` | integer | não | `1` | `>= 1` | página 1-indexada |
| `limit` | integer | não | `20` | `1..100` | acima de 100 → 400 |

`totalPages = ceil(total / limit)`; quando `total = 0`, `totalPages = 0`.
A ordenação sempre inclui o `id` como desempate final.

### 1.4 Autenticação e autorização

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida ou
  expirada → **401** `NAO_AUTENTICADO` (`Authorization: Bearer <token>`).
- Usuário autenticado sem permissão → **403** `SEM_PERMISSAO`.
- O recurso `compras` **ainda não existe** em `RECURSOS` nem na
  `MATRIZ_DE_PERMISSOES` (`src/modules/auth/domain/permissoes.ts:36-44`). Na
  Fase 2 ele será adicionado, com as células abaixo (proposta a confirmar em
  D7):

| Endpoint | Célula | Papéis |
|---|---|---|
| `GET /api/v1/compras` | `compras.ler` | `ADMIN`, `GERENTE` |
| `GET /api/v1/compras/:id` | `compras.ler` | `ADMIN`, `GERENTE` |
| `GET /api/v1/compras/:id/recebimentos` | `compras.ler-historico` | `ADMIN`, `GERENTE` |
| `POST /api/v1/compras` | `compras.criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/compras/:id` | `compras.editar` | `ADMIN`, `GERENTE` |
| `POST /api/v1/compras/:id/recebimentos` | `compras.receber` | `ADMIN`, `GERENTE` |
| `POST /api/v1/compras/:id/cancelamentos` | `compras.cancelar` | `ADMIN`, `GERENTE` |

- A escolha de `ADMIN`/`GERENTE` segue o contrato de Fornecedores
  (`docs/contratos/fornecedores.md:115-127`, decisão D3): custos de compra são
  dados sensíveis. Se `ATENDENTE` também puder ler, isso precisa de decisão
  explícita (D7).
- Não se revela existência de recurso sem permissão: recurso inexistente → 404,
  nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido, tipo errado, obrigatório ausente, `id`/query malformado, enum fora da lista, decimal que não é string decimal, escala acima da coluna, `page`/`limit` fora da faixa, data não parseável, corpo vazio no `PATCH` |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: sem itens, quantidade ≤ 0, quantidade com precisão incompatível com a unidade do produto, custo negativo, custo/quantidade acima do limite da coluna, desconto maior que o subtotal, motivo inválido, intervalo invertido (`de > ate`), item de compra inexistente na compra |
| 422 | códigos de referência | fornecedor inexistente/inativo no corpo, produto inexistente no corpo, quantidade recebida acima do saldo do item |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra alvo da rota inexistente |
| 409 | `COMPRA_NUMERO_DUPLICADO` | `numero` informado já usado por outra compra |
| 409 | `COMPRA_STATUS_CONFLITO` | operação incompatível com o status atual ou com recebimentos já registrados |

### 1.6 Ciclo de vida e cancelamento

`Compra` não possui `deletedAt`; não existe endpoint de exclusão. O cancelamento
é lógico e preserva o histórico:

```text
PENDENTE ── recebimento completo ──> RECEBIDA
PENDENTE ── cancelamento ─────────> CANCELADA
RECEBIDA e CANCELADA são estados terminais.
```

Regras do domain clássico (`src/domain/compra/compra.ts:216-249`,
`src/domain/compra/status-compra.ts:12-31`):

- compra cancelada não pode ser recebida;
- compra recebida não pode ser cancelada;
- compra já recebida não pode ser recebida de novo;
- `dataRecebimento` não pode ser anterior a `dataCompra`
  (também há `@@check` no Prisma, `60-compras.prisma:42`);
- cancelar não apaga itens nem altera `valorTotal`;
- receber/cancelar apenas mudam status, datas e auditoria.

### 1.7 Recebimento não é pagamento

Recebimento é uma operação de **estoque**, não de **financeiro**:

- Nenhuma rota deste contrato cria `Pagamento`, `Despesa`, movimento de caixa
  ou baixa financeira.
- Não existe relação entre `Compra` e `Pagamento`/`Despesa` no Prisma.
- O recebimento gera `MovimentacaoEstoque` do tipo `ENTRADA`
  (`prisma/contract/50-produtos.prisma:119-147`), uma por item recebido, com
  `compraId`, `produtoId`, `quantidade`, `custoUnitario` do item e `usuarioId`
  do usuário autenticado.
- Pagamento de compra, contas a pagar e financeiro ficam fora de escopo.

### 1.8 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**. Renomear campo,
tornar campo obrigatório, remover campo de resposta ou mudar o significado de
um campo exige nova versão (`/api/v2`) e período de convivência.

---

## 2. Objetos de saída

### 2.1 `CompraResumo` (lista e base do detalhe)

Todos os campos existem no model `Compra` (`prisma/contract/60-compras.prisma:23-43`).

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `Compra.id` |
| `numero` | string | sim | documento/NF do fornecedor; `trim`; único quando informado | `Compra.numero` |
| `fornecedorId` | integer | não | inteiro positivo | `Compra.fornecedorId` |
| `dataCompra` | string | não | ISO 8601 UTC | `Compra.dataCompra` |
| `dataRecebimento` | string | sim | ISO 8601 UTC; nulo enquanto não recebida integralmente | `Compra.dataRecebimento` |
| `status` | string | não | `PENDENTE` \| `RECEBIDA` \| `CANCELADA` | `Compra.status` |
| `valorTotal` | string | não | decimal como string, 2 casas, `>= 0`; snapshot calculado pelo servidor | `Compra.valorTotal` |
| `desconto` | string | não | decimal como string, 2 casas, `>= 0`; snapshot | `Compra.discountAmount` (D1) |
| `acrescimo` | string | não | decimal como string, 2 casas, `>= 0`; snapshot | `Compra.additionAmount` (D1) |
| `observacoes` | string | sim | texto livre | `Compra.observacoes` |
| `usuarioId` | integer | sim | inteiro positivo; usuário que criou a compra | `Compra.usuarioId` |
| `motivoCancelamento` | string | sim | texto livre; preenchido no cancelamento | `Compra.cancellationReason` (D3) |
| `canceladaEm` | string | sim | ISO 8601 UTC | `Compra.cancelledAt` (D3) |
| `canceladoPorId` | integer | sim | usuário autenticado que cancelou | `Compra.cancelledById` (D3) |
| `createdAt` | string | não | ISO 8601 UTC | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | `+Timestamps` |

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 7,
    "numero": "NF-1234",
    "fornecedorId": 3,
    "dataCompra": "2026-12-10T13:00:00.000Z",
    "dataRecebimento": null,
    "status": "PENDENTE",
    "valorTotal": "250.00",
    "observacoes": "Reposição semanal.",
    "usuarioId": 2,
    "createdAt": "2026-12-10T13:00:00.000Z",
    "updatedAt": "2026-12-10T13:00:00.000Z"
  },
  "message": "Compra encontrada."
}
```

**Não retornados:** relações `movimentacoes` (o histórico de recebimentos tem
rota própria) e `usuario` (só o `usuarioId`).

### 2.2 `CompraCompleta` (detalhe e respostas de criação/atualização)

`CompraResumo` + `fornecedor` resumido + `itens`:

`fornecedor` (projeção de `Compra.fornecedor`, `Fornecedor` em
`prisma/contract/50-produtos.prisma:59-83`):

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `Fornecedor.id` |
| `razaoSocial` | string | não | texto livre | `Fornecedor.razaoSocial` |
| `nomeFantasia` | string | sim | texto livre | `Fornecedor.nomeFantasia` |
| `cnpj` | string | sim | somente dígitos | `Fornecedor.cnpj` |
| `ativo` | boolean | não | situação cadastral atual | `Fornecedor.ativo` |

`itens[]` (projeção de `ItemCompra`, `prisma/contract/60-compras.prisma:49-61`):

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `ItemCompra.id` |
| `produtoId` | integer | não | inteiro positivo | `ItemCompra.produtoId` |
| `produto` | object | não | `{ id, nome, unidade }` do produto atual | relação `ItemCompra.produto` (`Produto.id`, `nome`, `unidade`) |
| `quantidade` | string | não | decimal como string, 3 casas, `> 0`; precisão efetiva segue a unidade do produto | `ItemCompra.quantidade` |
| `custoUnitario` | string | não | decimal como string, 2 casas, `>= 0` | `ItemCompra.custoUnitario` |
| `unidade` | string | não | unidade congelada no momento da compra | `ItemCompra.unidade` (D8) |
| `quantidadeRecebida` | string | não | acumulado recebido, decimal 3 casas | `ItemCompra.quantidadeRecebida` (D2) |
| `subtotal` | string | não | decimal como string, 2 casas; **derivado** do backend (`quantidade × custoUnitario`, arredondado a centavos) | derivado (não há coluna; comentário em `:47-48`) |
| `createdAt` | string | não | ISO 8601 UTC | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | `+Timestamps` |

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 7,
    "numero": "NF-1234",
    "fornecedorId": 3,
    "fornecedor": {
      "id": 3,
      "razaoSocial": "Distribuidora Pet Ltda",
      "nomeFantasia": "Pet Distribuidora",
      "cnpj": "11222333000181",
      "ativo": true
    },
    "dataCompra": "2026-12-10T13:00:00.000Z",
    "dataRecebimento": null,
    "status": "PENDENTE",
    "valorTotal": "250.00",
    "observacoes": "Reposição semanal.",
    "usuarioId": 2,
    "createdAt": "2026-12-10T13:00:00.000Z",
    "updatedAt": "2026-12-10T13:00:00.000Z",
    "itens": [
      {
        "id": 11,
        "produtoId": 8,
        "produto": { "id": 8, "nome": "Ração premium 15 kg", "unidade": "QUILOGRAMA" },
        "quantidade": "10.000",
        "custoUnitario": "25.00",
        "subtotal": "250.00",
        "createdAt": "2026-12-10T13:00:00.000Z",
        "updatedAt": "2026-12-10T13:00:00.000Z"
      }
    ]
  },
  "message": "Compra encontrada."
}
```

### 2.3 `RecebimentoCompra` (modelos `PurchaseReceipt` / `PurchaseReceiptItem`)

A decisão D2 foi aprovada. Os modelos Prisma são `PurchaseReceipt` e
`PurchaseReceiptItem`; os itens também ligam a `ItemCompra` e a movimentação
de estoque (`MovimentacaoEstoque.recebimentoId`/`itemRecebimentoId`).

| Campo | Tipo | Nulo | Formato / valores | Origem proposta |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `RecebimentoCompra.id` |
| `compraId` | integer | não | inteiro positivo | `RecebimentoCompra.compraId` |
| `dataRecebimento` | string | não | ISO 8601 UTC | `RecebimentoCompra.dataRecebimento` |
| `usuarioId` | integer | sim | inteiro positivo do usuário autenticado | `RecebimentoCompra.usuarioId` |
| `itens` | array | não | lista de itens recebidos | relação `RecebimentoCompra.itens` |
| `itens[].id` | integer | não | inteiro positivo | `ItemRecebimentoCompra.id` |
| `itens[].itemCompraId` | integer | não | item da compra recebido | `ItemRecebimentoCompra.itemCompraId` |
| `itens[].produtoId` | integer | não | inteiro positivo | derivado de `ItemCompra.produtoId` |
| `itens[].quantidade` | string | não | decimal como string, 3 casas, `> 0` | `ItemRecebimentoCompra.quantidade` |
| `itens[].custoUnitario` | string | não | decimal como string, 2 casas, `>= 0` | derivado de `ItemCompra.custoUnitario` |
| `createdAt` | string | não | ISO 8601 UTC | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | `+Timestamps` |

---

## 3. Endpoints

### 3.1 `GET /api/v1/compras`

Lista compras com filtros de período, fornecedor e status, com paginação.

**Params:** nenhum.

**Query** (todos opcionais; campo desconhecido → 400):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; `dataCompra >=` valor, inclusivo | — |
| `ate` | string | não | ISO 8601; `dataCompra <=` valor, inclusivo | — |
| `fornecedorId` | integer | não | inteiro positivo; filtra `Compra.fornecedorId` | `>= 1` |
| `status` | string | não | `PENDENTE` \| `RECEBIDA` \| `CANCELADA` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

Ordenação fixa nesta versão: `dataCompra DESC, id DESC`. `fornecedorId`
inexistente filtra para lista vazia (não é 404): o filtro não cria relação
obrigatória.

**Resposta 200:** envelope de listagem com `CompraResumo[]` e `meta`.

```json
{
  "success": true,
  "data": [
    {
      "id": 7,
      "numero": "NF-1234",
      "fornecedorId": 3,
      "dataCompra": "2026-12-10T13:00:00.000Z",
      "dataRecebimento": null,
      "status": "PENDENTE",
      "valorTotal": "250.00",
      "observacoes": "Reposição semanal.",
      "usuarioId": 2,
      "createdAt": "2026-12-10T13:00:00.000Z",
      "updatedAt": "2026-12-10T13:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, `de`/`ate` não parseáveis, `fornecedorId` não inteiro ou `< 1`, `status` fora do enum, `page < 1`, `limit` fora de `1..100` |
| 422 | `VALIDATION_ERROR` | `de > ate` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

### 3.2 `GET /api/v1/compras/:id`

Retorna a compra completa (dados escalares, fornecedor resumido e itens).

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com `CompraCompleta` (seção 2.2).

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

### 3.3 `POST /api/v1/compras`

Cria uma compra pendente. A compra **não** movimenta estoque na criação
(`prisma/contract/60-compras.prisma:5-7`).

**Body** (`.strict()`; campos desconhecidos → 400):

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `fornecedorId` | integer | **sim** | id de fornecedor existente e **ativo** | `>= 1` | `Compra.fornecedorId` |
| `numero` | string \| null | não | documento/NF; `trim`; `""` → `null`; único quando informado | ≤60 (proposto) | `Compra.numero` |
| `itens` | array | **sim** | pelo menos 1 item (regra de domínio → 422) | — | relação `Compra.itens` |
| `itens[].produtoId` | integer | **sim** | id de produto existente | `>= 1` | `ItemCompra.produtoId` |
| `itens[].quantidade` | string | **sim** | string decimal, até 3 casas, `> 0`; unidade discreta exige inteiro | até 12 dígitos (`Decimal(12,3)`) | `ItemCompra.quantidade` |
| `itens[].custoUnitario` | string | **sim** | string decimal, até 2 casas, `>= 0` | até 10 dígitos (`Decimal(10,2)`) | `ItemCompra.custoUnitario` |
| `observacoes` | string \| null | não | texto livre; `""` → `null` | ≤1000 (proposto) | `Compra.observacoes` |
| `desconto` | string | não | **bloqueado por D1**; se aprovado, decimal 2 casas, `>= 0`, default `"0.00"`, `<= subtotal` | `Decimal(12,2)` proposto | sem coluna hoje |
| `acrescimo` | string | não | **bloqueado por D1**; se aprovado, decimal 2 casas, `>= 0`, default `"0.00"` | `Decimal(12,2)` proposto | sem coluna hoje |

Campos rejeitados com 400 por não serem criáveis pelo cliente: `id`, `status`,
`dataCompra`, `dataRecebimento`, `valorTotal`, `subtotal`, `usuarioId`,
`createdAt`, `updatedAt`, `empresaId` e qualquer desconhecido.

Regras de entrada e cálculo:

- `dataCompra` é definida pelo servidor no momento da criação (clock da
  aplicação; `Compra.dataCompra @default(now())`).
- `usuarioId` é o usuário autenticado, nunca vem do body; `status` nasce
  `PENDENTE`.
- O servidor calcula `subtotal` de cada item
  (`quantidade × custoUnitario`, arredondado a centavos) e `valorTotal`
  (`Σ subtotais − desconto + acréscimo`, quando D1 for aprovado; sem D1,
  `Σ subtotais`). Total/subtotal enviados pelo cliente são rejeitados.
- `fornecedorId` inexistente → 422 `FORNECEDOR_NAO_ENCONTRADO` (com
  `details: [{ field: "fornecedorId" }]`); inativo → 422
  `FORNECEDOR_INATIVO` (código já reservado no contrato de Fornecedores,
  `docs/contratos/fornecedores.md:612`).
- `itens[].produtoId` inexistente → 422 `PRODUTO_NAO_ENCONTRADO` com
  `details` do índice do item. Produto inativo: o serviço de domínio
  `CriarCompraService` hoje **não** bloqueia
  (`src/domain/services/criar-compra.service.ts:56-66`); ver D8.
- `itens` vazio → 422 `VALIDATION_ERROR` (`CompraSemItensError`); quantidade
  inválida/negativa ou precisão incompatível com a unidade → 422
  `VALIDATION_ERROR`; custo negativo/fora de escala → 422 `VALIDATION_ERROR`.
- `numero` repetido → 409 `COMPRA_NUMERO_DUPLICADO`. A unicidade é a do banco
  (`Compra.numero @unique`, `60-compras.prisma:25`), inclusive entre compras
  canceladas.

**Resposta 201** (header `Location: /api/v1/compras/{id}`): envelope de recurso
com `CompraCompleta` (seção 2.2), `message`: "Compra criada com sucesso."

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido/imutável, tipo errado, obrigatório ausente, decimal fora do formato/escala, enum inválido, limite de texto excedido |
| 409 | `COMPRA_NUMERO_DUPLICADO` | `numero` informado já usado por outra compra |
| 422 | `VALIDATION_ERROR` | sem itens, quantidade ≤ 0 ou precisão incompatível, custo negativo/fora de escala, limite de valor excedido, desconto > subtotal (se D1 aprovado) |
| 422 | `FORNECEDOR_NAO_ENCONTRADO`, `FORNECEDOR_INATIVO` | `fornecedorId` do body inexistente ou inativo |
| 422 | `PRODUTO_NAO_ENCONTRADO` | `produtoId` do body inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

**Atomicidade e concorrência:** a inserção de `Compra` e de todos os
`ItemCompra`, com `valorTotal` calculado, deve ser uma única transação. Corrida
no `numero` é resolvida pela constraint única (`SQLSTATE 23505` → 409). Ver
seção 8 para a decisão de fronteira transacional.

### 3.4 `PATCH /api/v1/compras/:id`

Atualiza parcialmente uma compra. **A lista de campos editáveis está pendente
(D4)**; abaixo está a proposta desta contratação.

**Params:** `id` integer, obrigatório, `>= 1`.

**Proposta de body:** todos os campos opcionais; omitir = não alterar; corpo
vazio (`{}`) → 400.

| Campo | Tipo | Obrigatório | Regra proposta |
|---|---|---|---|
| `numero` | string \| null | não | `null` limpa; `trim`; se informado, único (409) |
| `fornecedorId` | integer | não | id existente e ativo (422 se não) |
| `observacoes` | string \| null | não | `null` limpa; ≤1000 |
| `itens` | array | não | substitui **todos** os itens; mesma validação do `POST`; recalcula `valorTotal` |
| `desconto` / `acrescimo` | string | não | **somente se D1 aprovado**; recalculam `valorTotal` |

Campos rejeitados com 400: `id`, `status`, `dataCompra`, `dataRecebimento`,
`valorTotal`, `subtotal`, `usuarioId`, `createdAt`, `updatedAt`, `empresaId` e
qualquer desconhecido. `null` em `itens`/`fornecedorId` é inválido.

Regras:

- Só compra `PENDENTE` pode ser editada. `RECEBIDA`, `CANCELADA` ou compra com
  qualquer recebimento registrado → **409** `COMPRA_STATUS_CONFLITO`.
- `fornecedorId` e `itens` só podem ser trocados enquanto não houver
  recebimento (proposta; depende de D2).
- `valorTotal` nunca vem do body; é recalculado pelo servidor.
- Referências inexistentes/inativas → 422 como no `POST`.

**Resposta 200:** envelope de recurso com `CompraCompleta` atualizada,
`message`: "Compra atualizada com sucesso."

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, decimal inválido, limite excedido |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra inexistente |
| 409 | `COMPRA_NUMERO_DUPLICADO` | novo `numero` já usado por outra compra |
| 409 | `COMPRA_STATUS_CONFLITO` | compra recebida/cancelada ou com recebimentos registrados |
| 422 | `VALIDATION_ERROR`, `FORNECEDOR_NAO_ENCONTRADO`, `FORNECEDOR_INATIVO`, `PRODUTO_NAO_ENCONTRADO` | validação de domínio e referências |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

### 3.5 `POST /api/v1/compras/:id/recebimentos`

Registra o recebimento (total ou parcial — **depende de D2/D5**) e gera as
entradas de estoque. **Não cria pagamento nem lançamento financeiro.**

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (proposto; `.strict()`):

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `itens` | array | **sim** | pelo menos 1 item recebido | — |
| `itens[].itemCompraId` | integer | **sim** | item pertencente a esta compra | `>= 1` |
| `itens[].quantidade` | string | **sim** | string decimal, até 3 casas, `> 0`; soma recebida não excede o pedido | `Decimal(12,3)` |

**Header proposto (D5):** `Idempotency-Key` obrigatório para tornar o
recebimento seguro contra retry; a chave precisa ser persistida de forma única
(seção 6). Sem D5, repetir a mesma requisição pode duplicar entrada de
estoque.

Regras propostas:

- `dataRecebimento` é definida pelo servidor no momento do recebimento;
  `usuarioId` vem do usuário autenticado (nunca do body).
- Só compra `PENDENTE` pode receber. `RECEBIDA`/`CANCELADA` → 409
  `COMPRA_STATUS_CONFLITO`.
- Cada item recebido gera uma `MovimentacaoEstoque` de `ENTRADA` com:
  `produtoId` do item, `quantidade` recebida, `custoUnitario` do item,
  `compraId` da compra, `usuarioId` do usuário autenticado
  (`docs/plano-etapas-3-6.md:465-466`; `50-produtos.prisma:124-147`).
- A quantidade recebida acumulada por item não pode passar da quantidade
  comprada (`ItemCompra.quantidade`). Excesso → **422**
  `QUANTIDADE_RECEBIDA_EXCEDE_ITEM` (proposto).
- Com todos os itens recebidos integralmente: `Compra.status = RECEBIDA` e
  `Compra.dataRecebimento = data do recebimento que completou`. Com recebimento
  parcial: status permanece `PENDENTE` e `dataRecebimento` permanece `null`
  (proposta; alternativa: novo status `PARCIAL` — D2).
- `itemCompraId` que não pertence à compra → 422
  `ITEM_COMPRA_NAO_ENCONTRADO` (proposto).

**Resposta 201** (proposta): envelope de recurso com `RecebimentoCompra`
(seção 2.3) e `message`: "Recebimento registrado com sucesso." O corpo
depende da aprovação de D2.

**Erros (propostos):**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido, tipo errado, obrigatório ausente, decimal inválido, `itens` vazio |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra inexistente |
| 409 | `COMPRA_STATUS_CONFLITO` | compra cancelada/recebida, ou concorrência que mudou o status |
| 409 | `IDEMPOTENCIA_CONFLITO` | mesma `Idempotency-Key` com corpo diferente (se D5 aprovado) |
| 422 | `VALIDATION_ERROR`, `ITEM_COMPRA_NAO_ENCONTRADO`, `QUANTIDADE_RECEBIDA_EXCEDE_ITEM` | item inválido, quantidade excedente, item fora da compra |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

**Atomicidade e concorrência:** toda a operação (validação de saldo restante,
gravação do recebimento e dos itens, criação das `MovimentacaoEstoque`,
atualização de `Compra.status`/`dataRecebimento`) deve ocorrer em uma única
transação, com bloqueio da linha da compra para impedir dois recebimentos
simultâneos ultrapassarem o pedido. Ver seção 8.

### 3.6 `POST /api/v1/compras/:id/cancelamentos`

Cancela logicamente a compra (preserva itens e histórico). **O motivo não tem
coluna no Prisma; depende de D3.**

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (`.strict()`):

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `motivo` | string | **sim** | texto livre; `trim`; mínimo 3 caracteres (regra de domínio → 422) | ≤500 (proposto) |

Regras propostas:

- Só compra `PENDENTE` e **sem nenhum recebimento registrado** pode ser
  cancelada; `RECEBIDA` ou `CANCELADA` → 409 `COMPRA_STATUS_CONFLITO`.
- Se houver recebimento parcial, o cancelamento exigiria estorno de estoque e
  fica fora desta versão: 409 `COMPRA_STATUS_CONFLITO` (proposta).
- `dataCancelamento`/`canceladaEm` e `motivo` precisam ser persistidos (D3);
  o status muda para `CANCELADA` e `updatedAt` é atualizado.
- Nenhuma `MovimentacaoEstoque` é criada ou apagada no cancelamento (não há
  entrada de estoque antes do recebimento).
- Cancelar duas vezes: 409 `COMPRA_STATUS_CONFLITO` (proposta; alternativa:
  idempotente 200 — ver D5).

**Resposta 200** (proposta): envelope de recurso com a compra cancelada
(`CompraResumo`, com `status: "CANCELADA"` e os campos de cancelamento se D3
os aprovar), `message`: "Compra cancelada com sucesso."

**Erros (propostos):**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido, `motivo` ausente ou não string, acima do limite |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra inexistente |
| 409 | `COMPRA_STATUS_CONFLITO` | compra já recebida, já cancelada ou com recebimento parcial |
| 422 | `VALIDATION_ERROR` | `motivo` com menos de 3 caracteres |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

### 3.7 `GET /api/v1/compras/:id/recebimentos`

Lista o histórico de recebimentos da compra. **Depende de D2** (não existe
tabela de recebimento no Prisma).

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (opcionais; campo desconhecido → 400):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

Ordenação: `dataRecebimento DESC, id DESC`.

**Resposta 200:** envelope de listagem com `RecebimentoCompra[]` (seção 2.3) e
`meta`. Compra existente sem recebimentos → `data: []`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/query inválidos |
| 404 | `COMPRA_NAO_ENCONTRADO` | compra inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `compras.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver 1.5) | convenção da API |
| `COMPRA_NAO_ENCONTRADO` | 404 | compra inexistente | `src/domain/compra/errors.ts:63` |
| `COMPRA_NUMERO_DUPLICADO` | 409 | `numero` já usado, inclusive por compra cancelada | `@unique` em `prisma/contract/60-compras.prisma:25` |
| `COMPRA_STATUS_CONFLITO` | 409 | operação inválida para o status/recebimentos atuais | erros `CompraCanceladaNaoPodeSerRecebidaError`, `CompraJaRecebidaError`, `CompraRecebidaNaoPodeSerCanceladaError`, `CompraJaCanceladaError` (`src/domain/compra/errors.ts:27-49`) |
| `FORNECEDOR_NAO_ENCONTRADO` | 422 (referência no body); 404 na rota de Fornecedores | fornecedor informado não existe | `src/domain/fornecedor/errors.ts:21-25`; convenção de Produtos |
| `FORNECEDOR_INATIVO` | 422 | fornecedor inativo usado em nova compra | `docs/contratos/fornecedores.md:612`; `CriarCompraService` chama `garantirAtivo` |
| `PRODUTO_NAO_ENCONTRADO` | 422 (referência no body); 404 na rota de Produtos | produto informado não existe | `src/domain/produto/errors.ts`; convenção de Produtos |
| `ITEM_COMPRA_NAO_ENCONTRADO` | 422 | `itemCompraId` não pertence à compra (proposto para D2) | `ItemCompra.compraId` (`60-compras.prisma:51`) |
| `QUANTIDADE_RECEBIDA_EXCEDE_ITEM` | 422 | recebimento ultrapassa a quantidade comprada (proposto para D2) | `ItemCompra.quantidade` (`60-compras.prisma:55`) |
| `IDEMPOTENCIA_CONFLITO` | 409 | mesma `Idempotency-Key` com payload diferente (proposto para D5) | persistência de chave ainda inexistente |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | `src/modules/auth/http/auth.middleware.ts:32-43` |
| `SEM_PERMISSAO` | 403 | papel fora da célula do recurso | `src/modules/auth/http/auth.middleware.ts:45-56` |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL, nome de host nem valor enviado.
- `204` não é usado neste módulo: nenhuma rota devolve corpo vazio.

---

## 5. Rastreabilidade das rotas

| Trecho colado | Contrato | Recurso | Situação nesta fase |
|---|---|---|---|
| `GET /compras` | `GET /api/v1/compras` | coleção de compras | pronto para implementar com o Prisma atual |
| `GET /compras/:id` | `GET /api/v1/compras/:id` | compra completa | pronto para implementar com o Prisma atual |
| `POST /compras` | `POST /api/v1/compras` | compra | pronto **sem** `desconto`/`acrescimo`; bloqueado por D1 se os campos entrarem no wire |
| `PATCH /compras/:id` | `PATCH /api/v1/compras/:id` | compra | bloqueado por D4 (campos editáveis) |
| `POST /compras/:id/recebimentos` | `POST /api/v1/compras/:id/recebimentos` | recebimento | bloqueado por D2 e D5 |
| `POST /compras/:id/cancelamentos` | `POST /api/v1/compras/:id/cancelamentos` | cancelamento | bloqueado por D3 |
| `GET /compras/:id/recebimentos` | `GET /api/v1/compras/:id/recebimentos` | histórico de recebimentos | bloqueado por D2 |

As rotas foram derivadas apenas do trecho de endpoints colado nesta tarefa; não
foram inferidas de README nem do mock legado `src/api.js`.

---

## 6. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato. A coluna "Decisão proposta" é uma
proposta submetida à sua aprovação; **nenhuma coluna/tabela será criada sem
autorização explícita**.

| Item | Onde aparece | Situação no Prisma | Decisão proposta | Precisa da sua decisão |
|---|---|---|---|---|
| `desconto` e `acrescimo` | trecho `POST /compras` ("descontos"); domain `Compra` (`src/domain/compra/compra.ts:30-31,74-76,114-133`); regra de casos de uso (`docs/casos-de-usos.md:89-92`) | `Compra` tem só `valorTotal` (`60-compras.prisma:31`); não há colunas de desconto/acréscimo | **D1:** adicionar `desconto`/`acrescimo Decimal(12,2) @default(0)` a `Compra` (com checks `>=0`) e persistir; o servidor recalcula `valorTotal`. Alternativa: não aceitar os campos no wire e manter só `Σ itens` (perde o pedido "descontos") | **Sim — D1** |
| Tabelas de recebimento e histórico | `POST/GET /compras/:id/recebimentos` ("Itens e quantidades recebidas", "Histórico de recebimentos") | não existe `RecebimentoCompra`/`ItemRecebimentoCompra`; `ItemCompra` não tem `quantidadeRecebida`; `MovimentacaoEstoque` só tem `compraId` (`50-produtos.prisma:136-137`) | **D2:** criar `RecebimentoCompra` (id, compraId, dataRecebimento, usuarioId?, createdAt/updatedAt) e `ItemRecebimentoCompra` (id, recebimentoId, itemCompraId, quantidade) ou, no mínimo, `ItemCompra.quantidadeRecebida` se não houver recebimento parcial. Alternativa: recebimento único e integral (sem histórico detalhado) — não atende à letra do trecho | **Sim — D2** |
| Status de recebimento parcial | `POST /compras/:id/recebimentos` (itens e quantidades, logo parcial) | `StatusCompra` só tem `PENDENTE`, `RECEBIDA`, `CANCELADA` (`60-compras.prisma:15-20`); domain só conhece recebimento integral (`compra.receber`) | **D2:** manter `PENDENTE` enquanto faltar item, marcar `RECEBIDA` quando todos os itens estiverem completos e `dataRecebimento` só na conclusão. Alternativa: acrescentar `PARCIAL` ao enum (exige migration e ajuste de transições) | **Sim — D2** |
| `motivoCancelamento` e data do cancelamento | `POST /compras/:id/cancelamentos` ("Motivo"); `Cancelar` não persiste motivo no domain (`compra.cancelar(data)`) | `Compra` não tem `motivoCancelamento` nem `canceladaEm`; `Venda` tem os dois (`docs/modelo-de-dados.md` §4.7) | **D3:** adicionar `motivoCancelamento String?` e `canceladaEm DateTime?` a `Compra` (espelhando `Venda`), ou tabela de eventos de cancelamento se quiser histórico múltiplo (só há uma transição possível). Alternativa: não persistir motivo = não atender ao campo `Motivo` | **Sim — D3** |
| Vínculo do recebimento às movimentações de estoque | `POST /compras/:id/recebimentos` gera `ENTRADA` por item; `GET .../recebimentos` precisa do histórico | `MovimentacaoEstoque` tem `compraId` (`:136-137`), não tem `recebimentoId` | **D2:** adicionar `recebimentoId Int?` + relação em `MovimentacaoEstoque` para ligar cada entrada ao recebimento; alternativa: manter só `compraId` e agrupar por `dataHora` (frágil com dois recebimentos no mesmo instante) | **Sim — D2** |
| Chave de idempotência | `POST /compras/:id/recebimentos` (e eventualmente `POST /compras`, `POST .../cancelamentos`) | não existe tabela/coluna de idempotência | **D5:** `Idempotency-Key` header obrigatório nos POST críticos, persistido em coluna única da tabela de recebimento/compra (ou tabela `IdempotencyKey`), com retorno da resposta original em repetição e 409 se o payload divergir. Alternativa: não usar chave e aceitar risco de retry duplicar estoque/compra | **Sim — D5** |
| Unidade do item congelada | domain `ItemCompra` guarda `Quantidade` com unidade (`src/domain/compra/item-compra.ts:19-24`); `ItemCompra` Prisma só tem `produtoId` e `quantidade` | não há coluna `unidade` em `ItemCompra`; a unidade vem do `Produto` atual | **D8:** manter a unidade do produto atual para validação/exibição (sem coluna nova), documentando que mudança de unidade do produto reinterpreta históricos. Alternativa: adicionar `unidade` snapshot em `ItemCompra` | **Sim — D8** |
| `numero` sequencial | `docs/modelo-de-dados.md:372` (pendência #8); trecho chama de documento/NF | `numero String? @unique`; não há sequence/contador | não gerar número automático nesta versão; `numero` é opcional e vem do cliente (NF/documento). Se o cliente não informar, fica `null` | não bloqueia (registrado) |
| `valorTotal`/`subtotal` derivados | `valorTotal` é snapshot (`60-compras.prisma:11-12`); `ItemCompra` não tem subtotal (`:47-48`); domain calcula (`compra.ts:118-133`; `item-compra.ts:67-69`) | `valorTotal` existe; subtotal não; desconto/acréscimo não existem | servidor calcula na escrita e persiste `valorTotal`; leitura devolve `valorTotal` armazenado e `subtotal` derivado dos campos congelados do item. Nunca aceitar total/subtotal do cliente. Se D1 aprovar, fórmula `Σ subtotais − desconto + acréscimo` | confirmar na aprovação de D1 |
| Produto inativo em nova compra | domain `CriarCompraService` só chama `garantirAtivo` do fornecedor (`src/domain/services/criar-compra.service.ts:53`); não há regra em `docs/casos-de-usos.md` | `Produto.ativo` existe (`50-produtos.prisma:102`), sem constraint de compra | **D8:** manter comportamento atual (produto inativo ainda pode ser comprado, se existir) ou bloquear com 422 `PRODUTO_INATIVO`; precisa de decisão | **Sim — D8** |
| `unidade`/`id` string do domain | domain usa `validarId` string e `Quantidade` com unidade; Prisma usa `Int` e `Decimal` | divergência de tipo (seção 7) | adaptadores da Fase 2 convertem `Int` ⇄ `string` e `Decimal` ⇄ string decimal; domain clássico e porta antiga ficam intactos | não bloqueia (será registrado na Fase 2) |

---

## 7. Divergências entre o domain clássico e o Prisma

Resumo para quem for implementar os adaptadores:

| Domain (`src/domain/compra/` e serviços) | Prisma (`prisma/contract/60-compras.prisma` / `50-produtos.prisma`) |
|---|---|
| `Compra.id`, `fornecedorId`, `produtoId`, `usuarioId` são `string` (`validarId` em `src/domain/compra/compra.ts:104-110` e `item-compra.ts:39-42`) | `Compra.id`/`ItemCompra.id`/`fornecedorId`/`produtoId`/`usuarioId` são `Int` (`60-compras.prisma:24,26,33,50,51,53`) |
| `Compra` tem `subtotal`, `desconto`, `acrescimo` (`compra.ts:58-64,74-76`) | só `valorTotal` (`:31`), sem colunas de subtotal/desconto/acréscimo |
| `Compra` tem `atualizadoEm` e não modela `createdAt` (`compra.ts:55-56`) | `+Timestamps` traz `createdAt`/`updatedAt` (`00-base.prisma`) |
| `Compra.receber(data)` recebe **uma vez** e muda status para `RECEBIDA` (`compra.ts:216-234`) | `dataRecebimento` nullable e status; não há entidade de recebimento parcial (`:29-30`) |
| `Compra.cancelar(data)` só muda status e `atualizadoEm`; não recebe motivo (`compra.ts:236-249`) | não há coluna de motivo/data de cancelamento em `Compra` |
| `Compra.status` transita `PENDENTE → RECEBIDA` ou `PENDENTE → CANCELADA` (`status-compra.ts:12-31`) | enum `StatusCompra` só tem os 3 estados (`:15-20`), sem `PARCIAL` |
| `ItemCompra` é imutável, tem `Quantidade` (com unidade) e `Preco`; subtotal derivado (`item-compra.ts:19-24,67-69`) | `quantidade Decimal(12,3)`, `custoUnitario Decimal(10,2)`, sem coluna de unidade e sem subtotal (`:49-61`) |
| `Compra.criar` valida fornecedor não vazio, itens ≥ 1, desconto ≤ subtotal e calcula total com `Preco` em centavos (`compra.ts:110-137`) | checks só de `valorTotal >= 0` e `dataRecebimento >= dataCompra` (`:41-42`); demais regras são de aplicação |
| `CriarCompraService` busca fornecedor ativo e produtos e delega a criação (`src/domain/services/criar-compra.service.ts:37-85`) | `Compra.fornecedorId` é `Restrict`; `Produto` é `Restrict`; `usuarioId` é `SetNull` (`:27,54,34`) |
| `Compra.numero` é `textoOpcional` (trim) (`compra.ts:128`) | `numero String? @unique` (`:25`); não há validação de tamanho no banco |
| erros de domínio específicos (`CompraCanceladaNaoPodeSerRecebidaError`, `CompraJaRecebidaError`, etc., `errors.ts:27-63`) | não há constraint de transição de status no banco; o mapeamento HTTP fica na aplicação |

**Decisão de arquitetura proposta para a Fase 2 (sem alterar o classic):** o
novo módulo usará porta local
(`src/modules/compras/application/ports/compra-repository.ts`) com IDs inteiros e
DTOs próprios; o agregado clássico `src/domain/compra/` continua sendo a fonte
das regras de criação/recebimento/cancelamento já existentes. Regras que ele
não tem (recebimento parcial, motivo de cancelamento, edição) serão definidas
no domínio local do módulo, sem tocar `src/domain/ports/compra-repository.ts`
nem `src/domain/services/criar-compra.service.ts`. O shape fica registrado na
seção 8 e nas decisões D2/D3/D4.

---

## 8. Decisões, fora de escopo e perguntas explícitas (fim da Fase 1)

### 8.1 Decisões que precisam da sua aprovação

| ID | Decisão | Proposta |
|---|---|---|
| **D1** | `desconto`/`acrescimo` | criar colunas em `Compra` e aceitar no POST/PATCH os campos `desconto`/`acrescimo` (string decimal 2 casas, default `"0.00"`), com `desconto <= subtotal` validado no domínio → 422; `valorTotal = Σ subtotais − desconto + acréscimo`. Sem aprovação, os campos não entram no wire (400) e o total é só `Σ subtotais`. |
| **D2** | Recebimento parcial e histórico | criar `RecebimentoCompra` + `ItemRecebimentoCompra`; adicionar `MovimentacaoEstoque.recebimentoId` opcional; `status` permanece `PENDENTE` até todos os itens completos (sem `PARCIAL`). Alternativa: recebimento único e integral (sem tabelas novas, mas sem o histórico detalhado pedido em `GET /compras/:id/recebimentos`). |
| **D3** | Motivo do cancelamento | adicionar `motivoCancelamento String?` e `canceladaEm DateTime?` em `Compra` (espelho de `Venda`), expõe no `CompraResumo`/detalhe; alternativa: tabela de eventos de cancelamento. Sem aprovação, não há como persistir o campo `Motivo`. |
| **D4** | Campos editáveis no `PATCH` | permitir `numero`, `fornecedorId`, `observacoes`, `itens` (substituição integral) e `desconto`/`acrescimo` (se D1) **somente com compra PENDENTE e sem recebimentos**; demais campos → 400/409. Alternativa: permitir apenas `numero`/`observacoes` (mais restrito) ou também `dataCompra`. |
| **D5** | Idempotência | `Idempotency-Key` obrigatório em `POST /compras/:id/recebimentos` (chave persistida única; repetição com mesma chave devolve a resposta original, payload diferente → 409 `IDEMPOTENCIA_CONFLITO`); em `POST /compras` aceitar `Idempotency-Key` opcional (ou confiar só na unicidade de `numero`); em `POST .../cancelamentos`, repetir → 409 `COMPRA_STATUS_CONFLITO` (não idempotente). Alternativa: sem chaves, aceitando retry duplicando efeito. |
| **D6** | Transação e concorrência | ver 8.2; proposta de lock pessimista (`SELECT ... FOR UPDATE` na linha da `Compra`) e conflito → 409 `COMPRA_STATUS_CONFLITO`; excesso de recebimento → 422 `QUANTIDADE_RECEBIDA_EXCEDE_ITEM`. |
| **D7** | Permissões | recurso `compras` com `ler`/`criar`/`editar` apenas para `ADMIN`/`GERENTE` (como Fornecedores). Se `ATENDENTE` (ou outro papel) precisar de leitura/escrita, definir. |
| **D8** | Unidade do item e produto inativo | manter unidade do produto atual (sem coluna) e manter o comportamento atual do domain (produto inativo ainda pode ser comprado). Alternativa: snapshot de `unidade` em `ItemCompra` e/ou bloquear produto inativo com 422 `PRODUTO_INATIVO`. |

### 8.2 Fronteira da transação e o que precisa ser atômico (pergunta obrigatória)

Proposta: **um caso de uso de aplicação por operação de escrita**, com uma
única transação de banco (via repositório/unit-of-work com transação) cobrindo
tudo o que a operação grava:

1. `POST /compras`: validar fornecedor ativo, produtos e itens; inserir
   `Compra` + todos os `ItemCompra` + `valorTotal` calculado; tudo ou nada.
2. `POST /compras/:id/recebimentos`: bloquear a linha da `Compra`, reler itens e
   quantidades já recebidas, validar status/saldo; inserir o recebimento e seus
   itens; criar todas as `MovimentacaoEstoque` de `ENTRADA`; atualizar
   `ItemCompra`/`Compra.status`/`dataRecebimento`/`updatedAt`; tudo na mesma
   transação.
3. `POST /compras/:id/cancelamentos`: bloquear a linha da `Compra`, validar
   status e ausência de recebimentos; gravar status `CANCELADA`, motivo/data e
   `updatedAt`; tudo na mesma transação, sem movimentar estoque.
4. `PATCH /compras/:id`: bloquear a linha e trocar cabeçalho/itens e recalcular
   `valorTotal` na mesma transação.

**Pergunta:** a fronteira fica nesses casos de uso (proposta) ou você quer um
serviço de aplicação/`UnitOfWork` separado coordenando repositórios? Além de
`Compra`/`ItemCompra`/`MovimentacaoEstoque`, há mais alguma escrita que precisa
ser atômica com essas (ex.: auditoria, caixa, financeiro)?

### 8.3 Concorrência (pergunta obrigatória)

Proposta:

- `POST /compras/:id/recebimentos`, `PATCH /compras/:id` e
  `POST /compras/:id/cancelamentos` bloqueiam a linha da `Compra`
  ([`SELECT ... FOR UPDATE`]) na transação; a releitura dentro do lock impede
  dois recebimentos simultâneos excederem a quantidade comprada e impede
  cancelar/editar enquanto outro recebimento está em curso.
- Corrida de `numero` em `POST /compras`/`PATCH`: constraint única do banco;
  `SQLSTATE 23505` → 409 `COMPRA_NUMERO_DUPLICADO` (um sucesso, um 409, nunca
  500).
- Em conflito de recebimento/cancelamento/edição concorrente, propor **409**
  `COMPRA_STATUS_CONFLITO`; para quantidade que excede o saldo do item, propor
  **422** `QUANTIDADE_RECEBIDA_EXCEDE_ITEM`. Confirmar se os status/códigos
  estão corretos.

**Pergunta:** prefere lock pessimista (`SELECT FOR UPDATE`), lock otimista com
coluna `version` em `Compra` (nova coluna) ou constraint de unicidade/check?
Qual resposta em conflito para cada operação?

### 8.4 Idempotência (pergunta obrigatória)

Proposta:

- Crítico: `POST /compras/:id/recebimentos` — a repetição de uma requisição por
  timeout/retry não pode gerar segunda entrada de estoque. Propor
  `Idempotency-Key` obrigatório, com chave persistida e escopo por compra
  (mesma chave no mesmo endpoint devolve a resposta original; payload diferente
  → 409 `IDEMPOTENCIA_CONFLITO`).
- `POST /compras`: sem chave, a única proteção natural é `numero` único quando
  informado; sem `numero`, retry cria outra compra. Propor `Idempotency-Key`
  opcional ou obrigatório — escolha.
- `POST /compras/:id/cancelamentos`: proposta não idempotente (segunda chamada →
  409); alternativa: tratar cancelamento repetido com o mesmo motivo como 200
  com o estado atual.

**Pergunta:** aceita `Idempotency-Key` via header (e a tabela/coluna nova da
seção 6)? Qual o escopo da chave (por compra, por usuário, global) e o tempo de
retenção? `POST /compras` também deve exigir a chave?

### 8.5 Colunas/tabelas ausentes e plano (pergunta obrigatória)

O Prisma atual **não tem**: `desconto`/`acrescimo` em `Compra`, tabelas de
recebimento/histórico, `quantidadeRecebida`, `motivoCancelamento`/`canceladaEm`,
`MovimentacaoEstoque.recebimentoId`, chave de idempotência e `PARCIAL` no enum
(se a opção parcial com status próprio for escolhida). A proposta é criar uma
migration única do módulo Compras com as colunas/tabelas aprovadas em D1/D2/D3/D5,
sem alterar colunas existentes; nenhuma migration será aplicada sem sua
autorização. Precisa da sua decisão sobre o conjunto (D1/D2/D3/D5) e sobre rodar
a migration (e em qual banco/etapa).

### 8.6 Como o saldo/total é derivado e conferido (pergunta obrigatória)

- Item: `subtotal = quantidade × custoUnitario`, arredondado a centavos pelo
  domain (`Preco.multiplicarPor`, `src/domain/shared/preco.ts:84-96`); não há
  coluna de subtotal em `ItemCompra`.
- Compra: `valorTotal = Σ subtotais − desconto + acréscimo` (sem D1, apenas
  `Σ subtotais`), calculado no servidor e persistido em `Compra.valorTotal`
  (snapshot; `60-compras.prisma:11-12`). O cliente nunca envia `valorTotal` nem
  `subtotal`; se enviar, é campo desconhecido → 400.
- Na leitura, o servidor devolve `valorTotal` armazenado e calcula o
  `subtotal` de cada item a partir dos campos congelados do item; não usa
  valores do cliente.
- Estoque: a entrada é criada somente no recebimento, com a quantidade
  efetivamente recebida e o `custoUnitario` congelado do item; o saldo do
  produto continua derivado de `MovimentacaoEstoque`
  (`docs/modelo-de-dados.md:261-287`).

**Pergunta:** confirma que `valorTotal` é snapshot persistido e que a leitura
não deve recalcular/sobrescrever? Deve haver verificação de divergência
(log/alerta) entre `valorTotal` armazenado e a soma dos itens? O
arredondamento por item (soma dos subtotais arredondados) é o desejado ou você
prefere arredondar só o total?

### 8.7 Fora de escopo desta versão

- Pagamento de compra, contas a pagar, despesas, caixa e financeiro (receber ≠
  pagar; nenhuma rota cria lançamento financeiro).
- `DELETE /compras/:id` e exclusão lógica (não há `deletedAt`; cancelamento é
  status).
- `GET /fornecedores/:id/compras` (já contratado como implementação posterior
  em `docs/contratos/fornecedores.md:570-600`; pode ser ligado ao módulo
  Compras depois).
- Alteração do domínio clássico `src/domain/compra/`, da porta antiga
  `src/domain/ports/compra-repository.ts` e dos módulos prontos.
- Devolução de compra, estorno de recebimento e cancelamento com recebimento
  parcial (exigiriam movimentações compensatórias e regras próprias).
- Geração automática de número sequencial de compra/documento.
- Nota fiscal, anexos, relatórios e integração com fornecedor.

### 8.8 Pendências que não bloqueiam o contrato

1. Autorização fina (`compras`) será adicionada na Fase 2, após D7.
2. A entidade stub `src/modules/compras/domain/*` derivada do Prisma não contém
   comportamento; a Fase 2 decidirá se os casos de uso usam o classic via
   adaptação ou um domínio local no módulo, sem alterar o classic.
3. Mensagens exatas de erro e limites propostos (60/1000/500) serão refinados na
   aprovação.

**PARE.** Aguardo a aprovação do contrato e as respostas de D1–D8 (em especial
transação, concorrência, idempotência, colunas/tabelas ausentes e cálculo do
total) antes de qualquer código e antes de criar migrations.

---

## 9. Fase 2 — decisões finais aplicadas

As decisões D1–D8 foram aprovadas e a implementação seguiu este resumo:

| ID | Decisão aplicada |
|---|---|
| **D1** | `Compra.discountAmount` e `Compra.additionAmount` (`Decimal(12,2)`, default `0`, CHECK `>= 0`). Wire em português: `desconto`/`acrescimo`. Total e subtotais calculados exclusivamente pelo servidor; `valorTotal` é snapshot persistido. |
| **D2** | Modelos `PurchaseReceipt` e `PurchaseReceiptItem`; `ItemCompra.quantidadeRecebida` (com CHECK `0 <= quantidadeRecebida <= quantidade`) e `unidade` congelada. Movimentações ligadas por `MovimentacaoEstoque.recebimentoId` e `itemRecebimentoId` (único). Recebimento parcial mantém `PENDENTE`; o último completa e vira `RECEBIDA`. |
| **D3** | `Compra.cancellationReason`, `Compra.cancelledAt`, `Compra.cancelledById` (FK `User`, `SetNull`). Motivo obrigatório no domínio (mínimo 3 caracteres, máximo 500). Compra cancelada não recebe. |
| **D4** | `PATCH /compras/:id` aceita `fornecedorId`, `itens`, `desconto`, `acrescimo` e `observacoes`. Status, `valorTotal`, `numero`, `quantidadeRecebida`, `usuarioId` e dados de cancelamento são rejeitados com 400. Só PENDENTE é editável; após o primeiro recebimento itens e valores financeiros retornam 409. |
| **D5** | `Idempotency-Key` aceito (opcional) em `POST /compras`, `POST /compras/:id/recebimentos` e `POST /compras/:id/cancelamentos`, persistido em `ChaveIdempotencia` (`chave @unique`, operação, escopo, hash, status e resposta JSON). Mesma chave + mesmo payload devolve a resposta anterior; payload diferente → 409 `IDEMPOTENCIA_CONFLITO`. Recebimento sem chave continua protegido por lock, CHECK e unicidade das movimentações. |
| **D6** | Escritas de receber/editar/cancelar rodam em `db.transaction`, com `FOR UPDATE` na linha da `Compra`; o planejamento de domínio roda depois do lock. Recebimento grava compra/recebimento/itens/movimentações/status atomicamente; teste de rollback cobre falha no meio. Concorrência de recebimento coberta na integração. |
| **D7** | Recurso `compras` na matriz de `src/modules/auth/domain/permissoes.ts`: `ler`, `criar`, `editar`, `cancelar`, `receber`, `ler-historico`, todas para `ADMIN`/`GERENTE`. Mapeamento: `purchase:read` → `compras.ler`, `purchase:create` → `compras.criar`, `purchase:update` → `compras.editar`, `purchase:cancel` → `compras.cancelar`, `purchase:receive` → `compras.receber`, `purchase:history:read` → `compras.ler-historico`. |
| **D8** | Unidade copiada do produto para `ItemCompra.unidade` no create/edit e usada na precisão do recebimento; mudança futura do produto não altera o item. Produto inativo é bloqueado no create/edit (422 `PRODUTO_INATIVO`), mas compra existente pode ser recebida mesmo se o produto for inativado depois. |

**Endpoints implementados:** `GET /api/v1/compras`, `GET /api/v1/compras/:id`,
`POST /api/v1/compras`, `PATCH /api/v1/compras/:id`,
`POST /api/v1/compras/:id/recebimentos`,
`POST /api/v1/compras/:id/cancelamentos`,
`GET /api/v1/compras/:id/recebimentos`.

**Módulo:** `src/modules/compras/` (`application/`, `domain/`, `infra/`,
`http/`, `index.ts`), com testes em memória, HTTP e integração PostgreSQL.
**Migration:** `migrations/app/20261217T1749_compras_parcial_idempotencia`.
**OpenAPI:** `docs/openapi.json` regenerado.

**Limitação registrada:** a coluna nova `ItemCompra.unidade` tem default
`UNIDADE`; os bancos locais de desenvolvimento e teste não tinham linhas em
`Compra`/`ItemCompra` no momento da migration. Para bases com histórico antigo,
o backfill recomendado é copiar `Produto.unidade` para os itens existentes
antes de usar o novo módulo.
