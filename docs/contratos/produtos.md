# Contrato de API — Produtos e Categorias

> **Status:** contrato aprovado (Fase 1 concluída). Fase 2 em implementação:
> os 10 endpoints de categorias e produtos foram aprovados com as decisões
> D2–D8 na forma proposta; **D1 decidida como opção C** — os dois endpoints de
> fornecedores do produto ficam adiados para tarefa posterior. Este arquivo é a
> fonte de verdade para a implementação.
>
> **Escopo:** os 12 endpoints do documento de endpoints desta tarefa —
> 4 de Categorias (`/categorias-produtos`) e 8 de Produtos (`/produtos`).
> Os dois endpoints de fornecedores do produto (`GET`/`PUT
> /produtos/:id/fornecedores`) estão **adiados** (decisão **D1 = opção C**,
> seção 3.11) pela divergência N:N do Prisma.
>
> **Onde o módulo vive:** `src/modules/produtos/` — submódulos
> `produtos/` (código deste recurso) e `categorias/` (recurso Categorias), no
> padrão de `fornecedores/`, com composition root em
> `src/modules/produtos/index.ts`. Os tipos-espelho já existentes em
> `src/modules/produtos/domain/` e o agregado clássico `src/domain/produto/`
> **não** são alterados. `fornecedores/` segue intacto.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/50-produtos.prisma` — `CategoriaProduto`
>   (`:42-52`), `Produto` (`:85-117`), `MovimentacaoEstoque` (`:119-147`),
>   enums `UnidadeMedida` (`:15-27`) e `TipoMovimentacaoEstoque` (`:29-40`).
>   O projeto usa contrato modular em `prisma/contract/*.prisma` (glob em
>   `prisma.config.ts`); **não existe `prisma/schema.prisma`**. `+Timestamps`
>   vem de `prisma/contract/00-base.prisma:11-14`.
> - Types-espelho derivados do Prisma:
>   `src/modules/produtos/domain/{categoria-produto,produto,movimentacao-estoque}.entity.ts`.
> - Domain de comportamento clássico: `src/domain/produto/produto.ts`
>   (`criar` `:90-105`, `alterarPrecos` `:166-186`, `desativar` `:211-221`,
>   `ativar` `:223-231`), `errors.ts`, `status-produto.ts`,
>   `unidade-medida.ts` (`:4-44`), `quantidade.ts`, e validadores de
>   `src/domain/shared/` (`validacao.ts:10,24-40`, `preco.ts:4-33`).
> - Modelo de dados: `docs/modelo-de-dados.md` §4.6 (`:237-262`) — categoria
>   `1—N` produto, **não modelado N:N fornecedor↔produto**, saldo derivado de
>   `MovimentacaoEstoque`.
> - Categorias **não têm** domain clássico (`src/domain/` não tem categoria):
>   as regras serão criadas na Fase 2 no domain local do módulo.
> - Referências de estilo: `docs/contratos/fornecedores.md` (módulo irmão em
>   `src/modules/produtos/`) e `docs/contratos/servicos.md` (decimais como
>   string, `PATCH /status`, divergências com o domain clássico).
>
> **Regra aplicada:** somente campos existentes no contrato Prisma entram no
> wire. Tudo o que o documento pede e o Prisma não tem está nas seções 6 e 8.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts`) |
| Rotas | substantivo no plural, em português e kebab-case: `/categorias-produtos` e `/produtos` |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-17T13:27:24.000Z`) |
| Decimais | **string decimal com ponto**, na escala da coluna: preços com 2 casas (`"12.50"`), quantidades e `estoqueMinimo` com 3 (`"5.000"`). Nunca número JSON. |
| IDs | inteiro positivo (`Produto.id`, `CategoriaProduto.id`, `MovimentacaoEstoque.id` são `Int`) |
| Nomes | texto livre com `trim`; `nome` 2..120 (`src/domain/shared/validacao.ts:10,24-33`) |

`estoqueAtual` é **calculado pelo backend** — nunca é aceito do cliente. O
cadastro de produto não recebe estoque inicial: o saldo nasce `"0.000"` e só
muda por `MovimentacaoEstoque` (Compras/Vendas/Ajustes), conforme
`prisma/contract/50-produtos.prisma:5-13` e `docs/modelo-de-dados.md:250-259`.
Alterar `precoCusto`/`precoVenda` do catálogo não reescreve os valores
congelados nos itens de compra/venda (`prisma/contract/50-produtos.prisma:87-91`).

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
    "details": [{ "field": "nome", "message": "Nome inválido." }]
  }
}
```

`details` só aparece em erros de validação com campo identificável. Nunca se
retorna stack trace, nome de host, SQL ou mensagem de driver.

### 1.3 Paginação

| Parâmetro | Tipo | Obrigatório | Padrão | Limite | Regra |
|---|---|---|---|---|---|
| `page` | integer | não | `1` | `>= 1` | página 1-indexada |
| `limit` | integer | não | `20` | `1..100` | acima de 100 → 400 |

`totalPages = ceil(total / limit)`; quando `total = 0`, `totalPages = 0`.
A ordenação sempre inclui o `id` como desempate final para que duas páginas
consecutivas não repitam nem pulem registros.

### 1.4 Autenticação e autorização (proposto — decisão D6)

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida ou
  expirada → **401** `NAO_AUTENTICADO`.
- Usuário autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`.
- A matriz de permissões vive em `src/modules/auth/domain/permissoes.ts`; cada
  rota declara a célula (recurso, ação) via `autorizar(...)`.
- Hoje **não existem** os recursos `produtos` nem `categorias-produtos` em
  `RECURSOS` (`src/modules/auth/domain/permissoes.ts:36-46`) nem na
  `MATRIZ_DE_PERMISSOES` (`:79-141`). Células propostas:

| Endpoint | Célula | Papéis propostos |
|---|---|---|
| `GET /api/v1/categorias-produtos` | `categorias-produtos.ler` | todos os 5 papéis |
| `GET /api/v1/categorias-produtos/:id` | `categorias-produtos.ler` | todos os 5 papéis |
| `POST /api/v1/categorias-produtos` | `categorias-produtos.criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/categorias-produtos/:id` | `categorias-produtos.editar` | `ADMIN`, `GERENTE` |
| `GET /api/v1/produtos` | `produtos.ler` | todos os 5 papéis |
| `GET /api/v1/produtos/:id` | `produtos.ler` | todos os 5 papéis |
| `POST /api/v1/produtos` | `produtos.criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/produtos/:id` | `produtos.editar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/produtos/:id/status` | `produtos.editar` | `ADMIN`, `GERENTE` |
| `GET /api/v1/produtos/:id/movimentacoes` | `produtos.ler` | todos os 5 papéis |
| `GET /api/v1/produtos/:id/fornecedores` | `produtos.ler` | todos os 5 papéis |
| `PUT /api/v1/produtos/:id/fornecedores` | `produtos.editar` | `ADMIN`, `GERENTE` |

Base da proposta: catálogo é lido por todos (ex.: balcão/atendente), mas
escrita fica com `ADMIN`/`GERENTE` como em Serviços e Fornecedores. A inclusão
das células em `RECURSOS`/`MATRIZ_DE_PERMISSOES` altera só aditivamente a
matriz e irá em commit separado (`feat(auth): adiciona permissoes de produtos e
categorias`). Confirmar se `ATENDENTE` também pode criar/editar (D6).

- A instalação é **single-tenant**: nenhuma tabela tem `empresaId`; enviá-lo é
  campo desconhecido → 400.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum fora da lista, decimal que não é string decimal, data não parseável, texto acima do limite de aplicação (`descricao`, `sku`, `codigoBarras`), corpo vazio no `PATCH` |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: `nome` fora de 2..120, preço/estoque mínimo negativo, com mais casas decimais que a escala ou acima do máximo da coluna, `de > ate`, referência inexistente/inativa (`categoriaId`, `fornecedorId`) |

O Zod cobre forma e formato (400); as regras de negócio ficam no domain local
do módulo e respondem 422, como em
`src/modules/produtos/fornecedores/domain/fornecedor.validacao.ts:9-15`.

### 1.6 Situação, desativação e exclusão

`CategoriaProduto` e `Produto` **não têm `deletedAt`**
(`prisma/contract/50-produtos.prisma:42-52,85-117`):

- Não existe `DELETE /categorias-produtos/:id` nem `DELETE /produtos/:id` no
  documento de endpoints.
- Produto desativa por `PATCH /produtos/:id/status` (`ativo=false`) e preserva
  o histórico de compras, vendas e movimentações.
- Categoria não tem rota de status própria; a proposta é alterar `ativo` pelo
  `PATCH /categorias-produtos/:id` (D5).
- Registros inativos **aparecem** nas listagens por padrão; o filtro `ativo`
  restringe.
- Não há exclusão lógica: 404 significa apenas `id` inexistente.

### 1.7 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova, não altera nada existente. Renomear campo, tornar campo
obrigatório, remover campo de resposta ou mudar o significado de um campo exige
nova versão (`/api/v2`) e período de convivência.

---

## 2. Objetos de saída

### 2.1 `CategoriaProduto`

Todos os campos existem em `CategoriaProduto`
(`prisma/contract/50-produtos.prisma:42-52`) e estão em
`src/modules/produtos/domain/categoria-produto.entity.ts:11-14`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `CategoriaProduto.id` |
| `nome` | string | não | texto com `trim`; único no banco | 2..120 (proposto) | `CategoriaProduto.nome` |
| `descricao` | string | sim | texto livre com `trim`; vazio → `null` | ≤500 (proposto) | `CategoriaProduto.descricao` |
| `ativo` | boolean | não | `true` = ativa; `false` = inativa | — | `CategoriaProduto.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `+Timestamps` |

**Não retornados:** relação `produtos` (o catálogo tem rota própria).

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Rações",
    "descricao": "Alimentos secos e úmidos.",
    "ativo": true,
    "createdAt": "2026-12-17T13:27:24.000Z",
    "updatedAt": "2026-12-17T13:27:24.000Z"
  },
  "message": "Categoria encontrada."
}
```

### 2.2 `Produto`

Todos os campos escalares existem em `Produto`
(`prisma/contract/50-produtos.prisma:92-110`) e em
`src/modules/produtos/domain/produto.entity.ts:15-31`. `estoqueAtual` é
derivado (seção 2.5).

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Produto.id` |
| `nome` | string | não | texto com `trim` | 2..120 | `Produto.nome` |
| `descricao` | string | sim | texto livre; vazio → `null` | ≤1000 (proposto) | `Produto.descricao` |
| `sku` | string | sim | texto com `trim`; único quando informado | ≤64 (proposto) | `Produto.sku` |
| `codigoBarras` | string | sim | texto com `trim`; único quando informado | ≤64 (proposto) | `Produto.codigoBarras` |
| `unidade` | string | não | enum `UnidadeMedida` (`:15-27`) | — | `Produto.unidade` |
| `precoCusto` | string | não | decimal 2 casas, `>= 0` | `0.00..99999999.99` | `Produto.precoCusto` |
| `precoVenda` | string | não | decimal 2 casas, `>= 0` | `0.00..99999999.99` | `Produto.precoVenda` |
| `estoqueMinimo` | string | não | decimal 3 casas, `>= 0` | `0.000..999999999.999` | `Produto.estoqueMinimo` |
| `estoqueAtual` | string | não | decimal 3 casas; calculado, nunca aceito do cliente | — | derivado de `MovimentacaoEstoque` |
| `ativo` | boolean | não | `true` = ativo; `false` = inativo | — | `Produto.ativo` |
| `categoriaId` | integer | sim | referência a `CategoriaProduto.id` | — | `Produto.categoriaId` |
| `categoria` | object | sim | `{ id, nome, ativo }` ou `null` (resumo) | — | relação `categoria` |
| `fornecedorId` | integer | sim | referência a `Fornecedor.id` | — | `Produto.fornecedorId` |
| `fornecedor` | object | sim | `{ id, razaoSocial, nomeFantasia, ativo }` ou `null` (resumo) | — | relação `fornecedor` |
| `createdAt` | string | não | ISO 8601 UTC | — | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `+Timestamps` |

**Não retornados:** `movimentacoes`, `itensCompra`, `itensVenda` (cada um tem
rota própria ou pertence a outro módulo).

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 8,
    "nome": "Ração Premium 15 kg",
    "descricao": "Ração seca para cães adultos.",
    "sku": "RAC-015",
    "codigoBarras": null,
    "unidade": "PACOTE",
    "precoCusto": "120.00",
    "precoVenda": "179.90",
    "estoqueMinimo": "5.000",
    "estoqueAtual": "12.000",
    "ativo": true,
    "categoriaId": 3,
    "categoria": { "id": 3, "nome": "Rações", "ativo": true },
    "fornecedorId": 12,
    "fornecedor": { "id": 12, "razaoSocial": "Distribuidora Pet Alimentos Ltda", "nomeFantasia": "Pet Alimentos", "ativo": true },
    "createdAt": "2026-12-17T13:27:24.000Z",
    "updatedAt": "2026-12-17T13:27:24.000Z"
  },
  "message": "Produto encontrado."
}
```

### 2.3 `MovimentacaoEstoque`

Todos os campos existem em `MovimentacaoEstoque`
(`prisma/contract/50-produtos.prisma:124-140`).

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `MovimentacaoEstoque.id` |
| `produtoId` | integer | não | inteiro positivo | `produtoId` |
| `tipo` | string | não | `ENTRADA` \| `SAIDA` \| `AJUSTE_ENTRADA` \| `AJUSTE_SAIDA` (`:34-40`) | `tipo` |
| `quantidade` | string | não | decimal 3 casas, **sempre positiva** (`:129,144`) | `quantidade` |
| `custoUnitario` | string | sim | decimal 2 casas, `>= 0` | `custoUnitario` |
| `motivo` | string | sim | texto livre | `motivo` |
| `observacoes` | string | sim | texto livre | `observacoes` |
| `dataHora` | string | não | ISO 8601 UTC | `dataHora` |
| `usuarioId` | integer | sim | inteiro positivo | `usuarioId` |
| `compraId` | integer | sim | inteiro positivo | `compraId` |
| `vendaId` | integer | sim | inteiro positivo | `vendaId` |
| `createdAt` | string | não | ISO 8601 UTC | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | `+Timestamps` |

**Não retornados:** relações `produto`, `usuario`, `compra`, `venda`.

```json
{
  "success": true,
  "data": [
    {
      "id": 41,
      "produtoId": 8,
      "tipo": "ENTRADA",
      "quantidade": "10.000",
      "custoUnitario": "120.00",
      "motivo": null,
      "observacoes": "Recebimento da compra 7.",
      "dataHora": "2026-12-16T18:00:00.000Z",
      "usuarioId": 2,
      "compraId": 7,
      "vendaId": null,
      "createdAt": "2026-12-16T18:00:00.000Z",
      "updatedAt": "2026-12-16T18:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

### 2.4 `FornecedorResumo` (proposto para os endpoints bloqueados)

`{ id, razaoSocial, nomeFantasia, ativo }` — projeção de `Fornecedor`
(`prisma/contract/50-produtos.prisma:59-79`). Forma definitiva condicionada à
decisão D1.

### 2.5 `estoqueAtual` — regra de cálculo

O saldo **não é coluna** (`prisma/contract/50-produtos.prisma:5-13,90-91`).
Como toda `quantidade` é positiva (`:129,144`), o saldo é:

```text
estoqueAtual = Σ quantidade (tipo ENTRADA ou AJUSTE_ENTRADA)
             − Σ quantidade (tipo SAIDA   ou AJUSTE_SAIDA)
```

Produto sem movimentações tem `estoqueAtual = "0.000"`. O valor é calculado
pelo backend em toda leitura (lista, detalhe e filtros) e nunca aceito na
escrita. O contrato não impede saldo negativo em caso de dado inconsistente
(`docs/modelo-de-dados.md:260-262`); o número é apenas reportado como calculado.
O saldo é um retrato do instante da consulta: duas requisições simultâneas
podem observar valores diferentes conforme novas movimentações são gravadas.

---

## 3. Endpoints

### 3.1 `GET /api/v1/categorias-produtos`

Lista categorias com busca, filtro, ordenação e paginação.

**Params:** nenhum.

**Query** (todos opcionais; campo desconhecido → 400):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `nome` e `descricao`, sem diferenciar maiúsculas/minúsculas | ≤120 (proposto) |
| `ativo` | boolean | não | `true` \| `false` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Ordenação com `id` como desempate final. `nome` é `@unique` (`:45`) e `ativo`
tem índice (`:51`).

**Resposta 200:** lista de `CategoriaProduto` (seção 2.1) + `meta`.

```json
{
  "success": true,
  "data": [
    {
      "id": 3,
      "nome": "Rações",
      "descricao": "Alimentos secos e úmidos.",
      "ativo": true,
      "createdAt": "2026-12-17T13:27:24.000Z",
      "updatedAt": "2026-12-17T13:27:24.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, `ordenarPor`/`ordem` fora do enum |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `categorias-produtos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `POST /api/v1/categorias-produtos`

Cria uma categoria. Nasce ativa (`ativo` default `true`, `:47`); `ativo` não é
aceito no corpo.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto com `trim`; único entre todas (inclusive inativas) | 2..120 (proposto) | `CategoriaProduto.nome` |
| `descricao` | string \| null | não | texto livre; vazio/só espaços → `null` | ≤500 (proposto) | `CategoriaProduto.descricao` |

Campos rejeitados com 400: `id`, `ativo`, `createdAt`, `updatedAt`,
`empresaId` e qualquer desconhecido.

**Resposta 201** (header `Location: /api/v1/categorias-produtos/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Rações",
    "descricao": "Alimentos secos e úmidos.",
    "ativo": true,
    "createdAt": "2026-12-17T13:27:24.000Z",
    "updatedAt": "2026-12-17T13:27:24.000Z"
  },
  "message": "Categoria criada com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido, tipo errado, `nome` ausente, `descricao` acima de 500 |
| 409 | `CATEGORIA_NOME_DUPLICADO` | já existe categoria com o mesmo `nome`, inclusive inativa; a mensagem não revela qual |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120 (inclusive vazio/só espaços) |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `categorias-produtos.criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

**Concorrência:** a unicidade é do banco (`CategoriaProduto_nome_key`,
`@unique` em `:45`); o repositório traduz `SQLSTATE 23505` em
`CATEGORIA_NOME_DUPLICADO`. O índice é sensível a caixa (limitação registrada
em Serviços): a aplicação compara sem diferenciar caixa, mas duas criações
simultâneas `"Rações"`/`"rações"` podem gravar as duas linhas sem 500. Corrigir
exige índice funcional `lower("nome")` (migration futura, fora desta tarefa).

---

### 3.3 `GET /api/v1/categorias-produtos/:id`

Retorna uma categoria pelo identificador (inclusive inativa).

**Params:** `id` integer, obrigatório, `>= 1`.

**Resposta 200:** envelope de recurso com o objeto `CategoriaProduto` (seção
2.1).

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `CATEGORIA_NAO_ENCONTRADA` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `categorias-produtos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.4 `PATCH /api/v1/categorias-produtos/:id`

Atualiza parcialmente uma categoria.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (todos opcionais; corpo vazio → 400):

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `nome` | string | não | texto com `trim`; único | 2..120 (proposto) |
| `descricao` | string \| null | não | texto livre; `null`/vazio limpa | ≤500 (proposto) |
| `ativo` | boolean | não | `true` ativa, `false` inativa (proposto — D5) | — |

- Omitir um campo = não alterar. `null` só é aceito em `descricao`.
- `nome` não aceita `null`. `id`, `createdAt`, `updatedAt`, `empresaId` e
  campos desconhecidos → 400.
- Alterar `ativo` é permitido porque a categoria não tem rota de status
  própria. Repetir o valor atual não gera erro.
- Desativar categoria **não** altera nem apaga os produtos que a referenciam:
  `Produto.categoria` continua apontando para ela, e o `SetNull` de `:104` só
  age em exclusão real, que não existe neste contrato.

**Resposta 200:** envelope de recurso com `CategoriaProduto` atualizado.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, `null` em campo não anulável, `descricao` acima de 500 |
| 404 | `CATEGORIA_NAO_ENCONTRADA` | `id` inexistente |
| 409 | `CATEGORIA_NOME_DUPLICADO` | novo `nome` já pertence a outra categoria, inclusive inativa |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120 |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `categorias-produtos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `GET /api/v1/produtos`

Lista produtos com busca, filtros, ordenação e paginação. Cada item é o objeto
`Produto` completo da seção 2.2 (inclusive `estoqueAtual`).

**Params:** nenhum.

**Query** (todos opcionais; campo desconhecido → 400):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `nome`, `descricao`, `sku` e `codigoBarras`, sem diferenciar maiúsculas/minúsculas | ≤120 (proposto) |
| `categoriaId` | integer | não | id de `CategoriaProduto`; filtro exato. Categoria inexistente → lista vazia (não é 404) | `>= 1` |
| `estoque` | string | não | enum proposto: `COM_ESTOQUE` (saldo > 0) \| `SEM_ESTOQUE` (saldo <= 0) \| `ABAIXO_MINIMO` (saldo < `estoqueMinimo`) — D2 | — |
| `ativo` | boolean | não | `true` \| `false`; mapa do "status" do documento (proposto — D3) | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `precoVenda` \| `precoCusto` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Todos os filtros combinam com E (`AND`). O filtro `estoque` usa a mesma fórmula
da seção 2.5; o `total`/`meta` consideram o filtro aplicado. `nome` e `ativo`
têm índice (`:112-113`); filtros por texto e por saldo calculado não têm índice
dedicado.

**Resposta 200:** lista de `Produto` (seção 2.2) + `meta`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page`/`limit` fora da faixa, `categoriaId` não inteiro/`< 1`, `estoque` fora do enum, `ativo` não booleano, `ordenarPor`/`ordem` fora do enum |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.6 `GET /api/v1/produtos/:id`

Retorna um produto pelo identificador ("Produto completo"), inclusive inativo.

**Params:** `id` integer, obrigatório, `>= 1`.

**Resposta 200:** envelope de recurso com o objeto `Produto` da seção 2.2.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `PRODUTO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.7 `POST /api/v1/produtos`

Cria um produto. Nasce ativo (`ativo` default `true`, `:102`) e com saldo
`"0.000"`; `ativo` e `estoqueAtual` não são aceitos no corpo.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto com `trim` | 2..120 | `Produto.nome` |
| `descricao` | string \| null | não | texto livre; vazio → `null` | ≤1000 (proposto) | `Produto.descricao` |
| `sku` | string \| null | não | texto com `trim`; único quando informado | ≤64 (proposto) | `Produto.sku` |
| `codigoBarras` | string \| null | não | texto com `trim`; único quando informado | ≤64 (proposto) | `Produto.codigoBarras` |
| `unidade` | string | **sim** (proposto — D4) | enum `UnidadeMedida`: `UNIDADE`, `CAIXA`, `PACOTE`, `FRASCO`, `QUILOGRAMA`, `GRAMA`, `LITRO`, `MILILITRO`, `OUTRO` (`:15-27`) | — | `Produto.unidade` |
| `precoCusto` | string | **sim** (proposto — D4) | string decimal, 2 casas no máximo, `>= 0` | `0.00..99999999.99` | `Produto.precoCusto` |
| `precoVenda` | string | **sim** (proposto — D4) | string decimal, 2 casas no máximo, `>= 0` | `0.00..99999999.99` | `Produto.precoVenda` |
| `estoqueMinimo` | string | não | string decimal, 3 casas no máximo, `>= 0`; omitido → `"0.000"` | `0.000..999999999.999` | `Produto.estoqueMinimo` |
| `categoriaId` | integer \| null | não | id de categoria **existente e ativa** (proposto); `null` = sem categoria | `>= 1` | `Produto.categoriaId` |
| `fornecedorId` | integer \| null | não | id de fornecedor **existente e ativo** (proposto); `null` = sem fornecedor | `>= 1` | `Produto.fornecedorId` |

Regras de entrada:

- `nome`, `precoCusto`, `precoVenda` e `unidade` não aceitam `null`.
- `descricao`, `sku`, `codigoBarras` com string vazia/só espaços viram `null`.
- Campos rejeitados com 400: `id`, `ativo`, `estoqueAtual`, `createdAt`,
  `updatedAt`, `empresaId`, `estoque` e qualquer desconhecido.
- `categoriaId` inexistente → **422** `CATEGORIA_NAO_ENCONTRADA` com
  `details[{ field: "categoriaId" }]`; categoria inativa → **422**
  `CATEGORIA_INATIVA`. O mesmo código `CATEGORIA_NAO_ENCONTRADA` é 404 quando é
  o alvo da rota (`GET/PATCH /categorias-produtos/:id`), como em
  `CLIENTE_NAO_ENCONTRADO` (404 em Clientes, 422 em Animais).
- `fornecedorId` inexistente → **422** `FORNECEDOR_NAO_ENCONTRADO`; inativo →
  **422** `FORNECEDOR_INATIVO` (código já reservado no contrato de
  Fornecedores).
- `sku`/`codigoBarras` repetidos → **409** (códigos na seção 4); `null` pode
  repetir, como vários `NULL` em coluna única no PostgreSQL.
- `estoqueAtual` nunca é lido do body; o saldo inicial é sempre `"0.000"`.

**Resposta 201** (header `Location: /api/v1/produtos/{id}`): envelope de
recurso com o objeto `Produto` (seção 2.2), `message`: "Produto criado com
sucesso."

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `ativo`, `estoqueAtual`, `empresaId`), tipo errado, obrigatório ausente, `unidade` fora do enum, decimal que não é string decimal, texto acima dos limites |
| 404 | — | não há recurso de rota; referências a categoria/fornecedor são 422 |
| 409 | `PRODUTO_SKU_DUPLICADO` | `sku` informado já usado por outro produto (inclusive inativo) |
| 409 | `PRODUTO_CODIGO_BARRAS_DUPLICADO` | `codigoBarras` informado já usado por outro produto (inclusive inativo) |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120, preço negativo/com mais de 2 casas/acima do máximo, `estoqueMinimo` negativo/com mais de 3 casas/acima do máximo |
| 422 | `CATEGORIA_NAO_ENCONTRADA`, `CATEGORIA_INATIVA` | `categoriaId` inexistente ou inativo (`details: categoriaId`) |
| 422 | `FORNECEDOR_NAO_ENCONTRADO`, `FORNECEDOR_INATIVO` | `fornecedorId` inexistente ou inativo (`details: fornecedorId`) |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

**Concorrência:** unicidade de `sku`/`codigoBarras` vem do banco
(`Produto_sku_key`/`Produto_codigoBarras_key`); `SQLSTATE 23505` é traduzido em
409. Dois `POST` simultâneos com o mesmo valor resultam em um 201 e um 409,
nunca em 500.

---

### 3.8 `PATCH /api/v1/produtos/:id`

Atualiza parcialmente um produto. O corpo aceita os mesmos campos do `POST`
(seção 3.7), **todos opcionais**, com estas diferenças:

- Omitir um campo = não alterar.
- `null` limpa `descricao`, `sku`, `codigoBarras`, `categoriaId` e
  `fornecedorId`.
- `nome`, `precoCusto`, `precoVenda`, `estoqueMinimo` e `unidade` não aceitam
  `null`.
- `ativo` é rejeitado aqui (use `PATCH /:id/status`); `id`, `estoqueAtual`,
  `createdAt`, `updatedAt` e `empresaId` também são rejeitados (400).
- Corpo vazio (`{}`) → 400.
- **`unidade` no `PATCH`:** proposta inicial **não alterar** (decisão D5): ela
  vem só no `POST`. O agregado clássico trata a unidade como imutável
  (`src/domain/produto/produto.ts:67-69`), e trocar a unidade reinterpretaria
  quantidades e mínimos já gravados. Alternativa, se aprovada: aceitar `unidade`
  apenas enquanto o produto não tiver movimentações; qualquer mudança exigiria
  nova decisão/regra.
- Categoria/fornecedor enviados são validados como no `POST` (existentes e
  ativos → senão 422). Alterar `precoCusto`/`precoVenda` não reescreve snapshots
  de compras/vendas.

**Resposta 200:** envelope de recurso com o objeto `Produto` atualizado
(seção 2.2).

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, `null` em campo não anulável, enum/decimal inválido, texto acima dos limites |
| 404 | `PRODUTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `PRODUTO_SKU_DUPLICADO` | novo `sku` já usado por outro produto (inclusive inativo) |
| 409 | `PRODUTO_CODIGO_BARRAS_DUPLICADO` | novo `codigoBarras` já usado por outro produto (inclusive inativo) |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120, preço/estoque mínimo fora da faixa ou da escala |
| 422 | `CATEGORIA_NAO_ENCONTRADA`, `CATEGORIA_INATIVA`, `FORNECEDOR_NAO_ENCONTRADO`, `FORNECEDOR_INATIVO` | referências do body inexistentes/inativas |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.9 `PATCH /api/v1/produtos/:id/status`

Altera a situação do produto (ativar/inativar). Inativar **não** apaga dados:
preserva compras, vendas e movimentações.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores |
|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = inativar |

`ativo` é o único campo de situação existente no Prisma (`:102`). O enum
`ATIVO`/`INATIVO` existe apenas no domain clássico
(`src/domain/produto/status-produto.ts:2-5`) e **não** é aceito no wire.

A rota é **idempotente**: se `ativo` já tem o valor pedido, responde **200**
com o estado atual (e `updatedAt` inalterado), sem erro. `ProdutoJaAtivoError`
e `ProdutoJaInativoError` (`src/domain/produto/errors.ts:21-31`) existem no
domain clássico, mas o caso de uso não executa a transição quando o estado já
coincide.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 8,
    "ativo": false,
    "updatedAt": "2026-12-17T14:20:00.000Z"
  },
  "message": "Produto inativado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano, campo desconhecido |
| 404 | `PRODUTO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não se aceita `motivo`: não há coluna (seção 6). A desativação altera apenas
`ativo` e `updatedAt`. A barreira "produto inativo não pode ser vendido" é do
módulo Vendas; este módulo só expõe o estado. `PRODUTO_INATIVO` fica reservado
para Vendas e não é emitido aqui.

---

### 3.10 `GET /api/v1/produtos/:id/movimentacoes`

Lista o histórico de estoque de um produto, com período, tipo e paginação.
Funciona também para produto inativo.

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (todas opcionais; campo desconhecido → 400):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; filtra `dataHora >=` o valor, inclusivo | — |
| `ate` | string | não | ISO 8601; filtra `dataHora <=` o valor, inclusivo | — |
| `tipo` | string | não | `ENTRADA` \| `SAIDA` \| `AJUSTE_ENTRADA` \| `AJUSTE_SAIDA` (`:34-40`) | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

Ordenação fixa: `dataHora` decrescente, `id` decrescente como desempate.
`dataHora` e `tipo` têm índice (`:142-143`). `de > ate` → 422.

**Resposta 200:** lista de `MovimentacaoEstoque` (seção 2.3) + `meta`; lista
vazia é 200 com `data: []`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/query inválidos, `tipo` fora do enum, `page`/`limit` fora da faixa, data não parseável |
| 422 | `VALIDATION_ERROR` | `de > ate` |
| 404 | `PRODUTO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `produtos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

Somente leitura: este módulo **não** cria movimentações. Entradas/saídas vêm
de Compras/Vendas e ajustes manuais terão fluxo próprio (fora desta tarefa).

---

### 3.11 `GET /api/v1/produtos/:id/fornecedores` — **ADIADO (D1 = opção C)**

Decisão do usuário: **adiar os dois endpoints** para tarefa posterior. Não há
contrato definitivo nem implementação nesta versão.

**Situação no Prisma:** `Produto` tem um único `fornecedorId Int?` →
`Fornecedor` (`prisma/contract/50-produtos.prisma:105-106`), e
`Fornecedor.produtos` é a inversa `Produto[]` (`:76`). **Não existe tabela
N:N** produto↔fornecedor; o modelo de dados confirma que não foi modelado
(`docs/modelo-de-dados.md:244-245`). O agregado clássico tem
`VinculoProdutoFornecedor` (`src/domain/fornecedor/vinculo-produto-fornecedor.ts`),
mas sem persistência correspondente.

**Opções para D1:**

| Opção | O que muda | Consequência |
|---|---|---|
| A — fornecedor principal (sem migration) | usa `Produto.fornecedorId`; `GET` devolve 0 ou 1 item; `PUT` aceita 0 ou 1 id | contrato dos endpoints vira "fornecedor principal", não "lista" |
| B — N:N com migration (precisa de autorização) | nova tabela de associação produto↔fornecedor, com unicidade e FKs, no contrato Prisma | atende o documento; exige migration, alteração do contrato Prisma e definição de atomicidade do `PUT` |
| C — adiar os dois endpoints | como `GET /fornecedores/:id/compras` em Fornecedores | fecha os demais 10 endpoints; estes ficam para tarefa posterior |

Recomendação: **C** se o objetivo for manter esta tarefa sem migration; **B**
somente com autorização explícita para alterar o contrato Prisma/migration.
A opção A altera o significado do documento e não é recomendada sem o seu
aceite. Nada será inventado (tabela, coluna ou rota) antes da decisão.

---

### 3.12 `PUT /api/v1/produtos/:id/fornecedores` — **ADIADO (D1 = opção C)**

Mesmo adiamento da seção 3.11. O documento pede "Lista de fornecedores" e
"Associações atualizadas"; substituir a lista inteira exige a associação N:N
(opção B) ou a redução para fornecedor principal (opção A). O corpo, a
atomicidade e os erros de referência (`FORNECEDOR_NAO_ENCONTRADO` 422,
`FORNECEDOR_INATIVO` 422, ids repetidos) serão detalhados em adendo assim que
D1 for decidida. `PUT` é idempotente por natureza (substitui pela lista
enviada); lista vazia, se aprovada a opção B, remove todas as associações.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver seção 1.5) | convenção da API |
| `CATEGORIA_NAO_ENCONTRADA` | 404 (rota), 422 (referência no body) | categoria inexistente | `CategoriaProduto.id` (`:44`) |
| `CATEGORIA_INATIVA` | 422 | categoria referenciada no body está inativa | `CategoriaProduto.ativo` (`:47`), regra local |
| `CATEGORIA_NOME_DUPLICADO` | 409 | `nome` de categoria já cadastrado, inclusive inativa | `@unique` em `:45` |
| `PRODUTO_NAO_ENCONTRADO` | 404 | produto inexistente | `Produto.id` (`:93`) |
| `PRODUTO_SKU_DUPLICADO` | 409 | `sku` já cadastrado, inclusive entre inativos | `@unique` em `:96` |
| `PRODUTO_CODIGO_BARRAS_DUPLICADO` | 409 | `codigoBarras` já cadastrado, inclusive entre inativos | `@unique` em `:97` |
| `FORNECEDOR_NAO_ENCONTRADO` | 422 (referência no body) | fornecedor informado no body não existe; na rota de Fornecedores o mesmo código é 404 | `Fornecedor.id` (`:60`) |
| `FORNECEDOR_INATIVO` | 422 (referência no body) | fornecedor inativo usado em novo vínculo | reservado em `docs/contratos/fornecedores.md`; `Fornecedor.ativo` (`:75`) |
| `PRODUTO_INATIVO` | 422 (reservado) | produto inativo usado em nova venda — **nenhuma rota desta versão o emite**; a barreira é de Vendas | `src/domain/produto/errors.ts:15-19` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | `src/modules/auth/http/auth.middleware.ts` |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no recurso | `src/modules/auth/http/auth.middleware.ts` |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL, nome de host nem valor enviado.
- `204` não é usado nesta versão: nenhuma rota devolve corpo vazio.
- `PATCH /produtos/:id/status` é idempotente: repetir o valor atual responde
  200, não 409.

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /categorias-produtos` | `GET /api/v1/categorias-produtos` | coleção de categorias | pronto para aprovar |
| `POST /categorias-produtos` | `POST /api/v1/categorias-produtos` | categoria | pronto para aprovar |
| `GET /categorias-produtos/:id` | `GET /api/v1/categorias-produtos/:id` | categoria | pronto para aprovar |
| `PATCH /categorias-produtos/:id` | `PATCH /api/v1/categorias-produtos/:id` | categoria | aprovado (D5) |
| `GET /produtos` | `GET /api/v1/produtos` | coleção de produtos | aprovado (D2, D3, D7) |
| `GET /produtos/:id` | `GET /api/v1/produtos/:id` | produto | aprovado |
| `POST /produtos` | `POST /api/v1/produtos` | produto | aprovado (D4) |
| `PATCH /produtos/:id` | `PATCH /api/v1/produtos/:id` | produto | aprovado (D4, D5, D7) |
| `PATCH /produtos/:id/status` | `PATCH /api/v1/produtos/:id/status` | situação do produto | aprovado (D3) |
| `GET /produtos/:id/movimentacoes` | `GET /api/v1/produtos/:id/movimentacoes` | histórico de estoque | aprovado |
| `GET /produtos/:id/fornecedores` | `GET /api/v1/produtos/:id/fornecedores` | fornecedores do produto | **adiado — D1 (opção C)** |
| `PUT /produtos/:id/fornecedores` | `PUT /api/v1/produtos/:id/fornecedores` | associações produto↔fornecedor | **adiado — D1 (opção C)** |

As rotas foram derivadas apenas do trecho de endpoints colado nesta tarefa;
não foram inferidas de README nem de mock legado. O prefixo `/api/v1` segue
`src/config/api.ts`.

---

## 6. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado como coluna no contrato: cada linha é um pedido do
documento de endpoints ou do domain clássico que **não tem coluna** no contrato
Prisma. A "Decisão" registra o que está proposto; nenhuma coluna nova será
criada sem autorização (sem migration).

| Item | Onde aparece | Situação no Prisma | Decisão / proposta |
|---|---|---|---|
| fornecedores (plural) do produto | `GET`/`PUT /produtos/:id/fornecedores` ("Lista de fornecedores", "Associações atualizadas") | só `Produto.fornecedorId Int?` (N:1); `Fornecedor.produtos Produto[]`; **não há N:N** (`:105-106`, `:76`; `docs/modelo-de-dados.md:244-245`) | **D1 = opção C (aprovada)**: endpoints adiados; não criar tabela/coluna. |
| `status` `ATIVO`/`INATIVO` no wire | filtro "status" da listagem; `PATCH /produtos/:id/status` | só `ativo Boolean` (`:102`) | **D3 (proposta)**: wire usa `ativo` boolean; `status` fica no domain clássico. `PATCH /status` idempotente. Alternativa: mapear `status` para `ativo`. |
| `estoque` como filtro | `GET /produtos` ("estoque") | não é coluna; saldo é `SUM` de `MovimentacaoEstoque` (`:5-13,90-91,119-147`) | **D2 (proposta)**: filtro `estoque=COM_ESTOQUE\|SEM_ESTOQUE\|ABAIXO_MINIMO` calculado pela fórmula da seção 2.5; `estoqueAtual` (string 3 casas) é devolvido no produto. |
| "preço" singular | entrada/saída de Produtos | existem `precoCusto` e `precoVenda` (`:99-100`) | wire usa os dois nomes, com o significado de custo de reposição e preço de tabela (`:87-91`). Não criar campo `preco`. |
| "categoria" textual na entrada | `POST`/`PATCH` de Produtos | relação `categoriaId Int?` → `CategoriaProduto` (`:103-104`) | wire usa `categoriaId` inteiro (ou `null`); não há categoria por nome. Validação de existência/atividade → 422. |
| `estoqueAtual` / quantidade disponível | "Retorno" e listagem | não existe coluna; derivado | calculado pelo backend (seção 2.5); nunca aceito do cliente; `POST` nasce `"0.000"`. |
| `sku`, `codigoBarras` | não citados no resumo de entrada, mas existem no catálogo | `String? @unique` (`:96-97`) | **D4 (proposta)**: aceitar opcionalmente no `POST`/`PATCH` e devolver em `Produto`. Sem eles o "Produto completo" não usa todo o contrato. |
| `estoqueMinimo` | não citado no resumo de entrada, mas é alerta de reposição | `Decimal(12,3)` default 0 (`:101`) | **D4 (proposta)**: aceitar opcional (default `"0.000"`) e devolver; usado por `ABAIXO_MINIMO` (D2). |
| `fornecedorId` (principal) | não citado no resumo de entrada, mas existe | `Int?` (`:105-106`) | **D4 (proposta)**: aceitar opcional no `POST`/`PATCH`; validação existente/ativo → 422. Não confundir com a lista N:N de D1. |
| `desativadoEm` | `src/domain/produto/produto.ts:39,58-59,158-160` | sem coluna | não haverá coluna; campo não exposto nem persistido. |
| `motivoDesativacao` | `src/domain/produto/produto.ts:40,59,162-164,211-221`; motivo opcional em `validacao.ts:61-69` | sem coluna | não haverá coluna nem `motivo` no `PATCH /status`; só `{ "ativo": boolean }`. |
| `unidade` alterável no `PATCH` | "Dados alterados" | `UnidadeMedida` (`:98`) | **D5 (proposta)**: unidade imutável após o `POST` (o clássico a trata como readonly, `src/domain/produto/produto.ts:67-69`). Alternativa: permitir só sem movimentações. |
| `id` como string | `validarId` do domain clássico (`validacao.ts:17-22`) | `id: Int` (`:44,93,125`) | wire usa inteiro; o adaptador converte. |
| `precoCusto`/`precoVenda` como número | domain clássico (`Preco` em centavos) | `Decimal(10,2)` → string | wire usa string decimal; conversão/arredondamento na Application. |
| `empresaId` | regra "não aceitar do frontend" | não existe em nenhuma tabela; instalação single-tenant | rejeitar como campo desconhecido (400). Não criar coluna. |
| `DELETE` | não está no documento | não há `deletedAt` | não implementar; só inativar. |
| criação/ajuste de estoque por este módulo | "Controle de entradas e saídas" do README | `MovimentacaoEstoque` existe, mas as regras de compra/venda/ajuste são de outros módulos | fora de escopo; só `GET /movimentacoes` aqui. Regras de `AJUSTE_*` com `motivo` obrigatório e saldo não negativo (`:10-13`) são dos fluxos que criam movimentações. |
| `204 No Content` | lista de códigos do documento | — | documentado como não usado. |

---

## 7. Divergências entre o domain clássico e o Prisma

| Domain clássico (`src/domain/produto/`) | Prisma (`prisma/contract/50-produtos.prisma:85-117`) |
|---|---|
| `id: string` (`validacao.ts:17-22`) | `id: Int` |
| `status` `ATIVO`/`INATIVO` (`status-produto.ts:2-5`) | `ativo boolean` |
| `desativadoEm` / `motivoDesativacao` | não existem |
| `precoCusto`/`precoVenda` como `Preco` (número em centavos) | `Decimal(10,2)` → string |
| só `nome`, `unidade`, preços, status e timestamps | + `descricao`, `sku`, `codigoBarras`, `estoqueMinimo`, `categoriaId`, `fornecedorId` |
| `Produto.criar` usa `validarNome` (2..120) e `Preco` (`>=0`, 2 casas) (`:90-105`) | nome sem limite no banco; checks de preço/estoque mínimo `>= 0` (`:114-116`) |
| `alterarPrecos` só mexe em preço (`:166-186`); sem operação para renomear/descrever/definir categoria/SKU | `PATCH` pede "dados alterados" |
| `desativar`/`ativar` lançam erro se o estado já coincide (`:211-231`) | `PATCH /status` é idempotente por decisão da API (sem erro) |
| `Quantidade` valida precisão conforme a unidade (`unidade-medida.ts:18-44`, `quantidade.ts:24-49`) | `MovimentacaoEstoque.quantidade Decimal(12,3)`; sem regra de precisão no banco |

O domain clássico é a fonte de comportamento para nome/preços/unidade/status,
mas **não cobre** os campos novos do catálogo nem Categorias. Na Fase 2,
o módulo novo terá validações/entidade locais (sem alterar `src/domain/produto/`,
`src/modules/produtos/domain/` nem `src/modules/produtos/fornecedores/`):
`nome` 2..120, preços/estoque mínimo conforme escala e faixa, categoria e
fornecedor existentes/ativos, e as regras de Categoria (nome 2..120, descrição
opcional ≤500). A conversão `string decimal` ⇄ `Preco`/`Decimal`, a checagem de
duplicidade e a tradução `ativo` ⇄ `status` ficam na Application.

---

## 8. Decisões, fora de escopo e pendências

### 8.1 Decisões herdadas (não precisam de aprovação)

1. Sem migration e sem coluna nova; só campos do contrato Prisma.
2. Sem `DELETE`: Produto inativa por `PATCH /status`; Categoria por `ativo` no
   `PATCH` (D5). Exclusão lógica não existe.
3. Zod valida forma/formato (400); domain local valida regra (422).
4. Decimal entra e sai como string; nunca número JSON.
5. `empresaId` é campo desconhecido (400) — instalação single-tenant.
6. Valores calculados (`estoqueAtual`) são sempre do backend.
7. Unicidade vem do banco; `SQLSTATE 23505` é traduzido em 409 e a mensagem não
   revela qual registro detém o valor.
8. Camadas nos submódulos `src/modules/produtos/produtos/` e
   `src/modules/produtos/categorias/`, com composition root em
   `src/modules/produtos/index.ts`; `fornecedores/` intacto.
9. A matriz de permissões é alterada em commit separado e só de forma aditiva.
10. Testes: casos de uso com repositório em memória; HTTP com 401 sem token e
    403 por papel; integração em banco de teste separado (`TEST_DATABASE_URL`),
    nunca o banco de desenvolvimento.

### 8.2 Decisões aprovadas nesta rodada

| # | Decisão | Proposta | Alternativa |
|---|---|---|---|
| **D1** | Fornecedores do produto (`GET`/`PUT /produtos/:id/fornecedores`) | **aprovada opção C**: adiar os 2 endpoints | — |
| **D2** | Semântica do filtro `estoque` | **aprovada**: `estoque` = `COM_ESTOQUE` \| `SEM_ESTOQUE` \| `ABAIXO_MINIMO`; `estoqueAtual` como string de 3 casas | — |
| **D3** | `status` × `ativo` | **aprovada**: wire usa `ativo` boolean no filtro e no `PATCH /status`, idempotente; retorno `{ id, ativo, updatedAt }` | — |
| **D4** | Campos e obrigatoriedade do `POST /produtos` | **aprovada**: `nome`, `precoCusto`, `precoVenda`, `unidade` obrigatórios; `descricao`, `sku`, `codigoBarras`, `estoqueMinimo`, `categoriaId`, `fornecedorId` opcionais | — |
| **D5** | `unidade` e `ativo` em `PATCH` | **aprovada**: `unidade` só no `POST`; Categoria aceita `ativo` no `PATCH`; Produto aceita `ativo` só no `PATCH /status` | — |
| **D6** | Permissões | **aprovada**: `ler` para os 5 papéis; `criar`/`editar` para `ADMIN` e `GERENTE`, em `produtos` e `categorias-produtos` | — |
| **D7** | Forma do `Produto` na lista e no detalhe | **aprovada**: mesma projeção completa nos dois (escalares + `estoqueAtual` + resumos `categoria`/`fornecedor`) | — |
| **D8** | Limites propostos | **aprovada**: `nome` 2..120; `descricao` produto ≤1000 e categoria ≤500; `sku`/`codigoBarras` ≤64; `busca` ≤120; preços `0.00..99999999.99`; `estoqueMinimo`/`estoqueAtual` `0.000..999999999.999` | — |

### 8.3 Fora de escopo desta versão

- Implementação de rotas, DTOs, casos de uso, repositórios, testes e OpenAPI
  (Fase 2 e passos seguintes; o OpenAPI só depois da aprovação do contrato).
- Migrations e alteração do contrato Prisma (inclusive a opção B de D1).
- Criação/ajuste de movimentações de estoque (Compras/Vendas/ajustes), regra
  de produto inativo em venda, módulo de relatórios.
- Alteração de `src/modules/produtos/fornecedores/`, `src/modules/produtos/domain/`
  e `src/domain/produto/`.

### 8.4 Pendências não bloqueantes

- Confirmar os limites de aplicação (D8) e a estrutura de pastas adotada.
- A limitação de unicidade de `CategoriaProduto.nome`/`sku`/`codigoBarras` por
  caixa (índice sensível a caixa) é conhecida; correção exigiria índices
  funcionais em migration futura.
- `PATCH` de produto alterando `precoCusto`/`precoVenda` não reescreve
  snapshots históricos; teste de integração futuro deve provar isso.
