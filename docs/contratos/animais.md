# Contrato de API — Animais

> **Status:** contrato proposto. Nada foi implementado: não existem rotas, DTOs,
> validações de borda nem testes para estes endpoints. Este arquivo é a fonte de
> verdade para a implementação futura.
>
> **Escopo:** os 10 endpoints do módulo Animais: 9 do documento de endpoints
> (proposta) + `GET /clientes/:id/animais` (decisão 7).
>
> **Entrega:** 6 endpoints prontos para implementar — listar, buscar, criar,
> atualizar, status e animais do cliente. Histórico e anexos (4 endpoints) ficam
> como **implementação posterior**; `POST /animais/:id/historico` foi removido
> (decisão 4).
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/30-clientes.prisma` — model `Animal`
>   (linhas 74-97) e `AnexoAnimal` (linhas 106-116). O projeto usa contrato
>   modular em `prisma/contract/*.prisma`; **não existe `prisma/schema.prisma`**.
> - Histórico: `prisma/contract/40-servicos.prisma` — `Agendamento` e
>   `AgendamentoServico`.
> - Domain de comportamento: `src/domain/animal/animal.ts`,
>   `identificacao-animal.ts`, `historico-responsavel.ts`,
>   `status-animal.ts` e `src/domain/animal/errors.ts`.
> - Espelho do Prisma no módulo: `src/modules/clientes/domain/animal.entity.ts`.
> - Molde do documento: `docs/contratos/clientes.md`.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento (ativar/desativar,
> transferência, erros, limites de validação). Tudo o que o documento sugere e o
> Prisma não tem está listado na seção 6.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` |
| Rotas | substantivo no plural, em português e kebab-case (`/animais`) |
| Corpo | JSON `application/json; charset=utf-8` (exceto upload de anexo) |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-12T13:57:18.000Z`) |
| Datas de calendário | `YYYY-MM-DD` (ex.: `nascimento`) |
| Decimais | string decimal com ponto e a escala da coluna (ex.: `"31.500"`) |
| IDs | inteiro positivo (`Animal.id` é `Int`) |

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
    "details": [{ "field": "nome", "message": "O nome deve ter entre 2 e 120 caracteres." }]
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
A ordenação sempre inclui o `id` como desempate final.

### 1.4 Autenticação e autorização

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida ou
  expirada → **401** `NAO_AUTENTICADO` (`Authorization: Bearer <token>`).
- Autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`.
- A matriz de permissões é única e vive em
  `src/modules/auth/domain/permissoes.ts`; cada rota declara a célula
  (recurso, ação) via `autorizar(...)`.
- Papéis autorizados por endpoint:

| Endpoint | Papéis permitidos |
|---|---|
| `GET /api/v1/animais` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `GET /api/v1/animais/:id` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `POST /api/v1/animais` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `PATCH /api/v1/animais/:id` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `PATCH /api/v1/animais/:id/status` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `GET /api/v1/clientes/:id/animais` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |

- A instalação é **single-tenant**: nenhuma tabela possui `empresaId`
  (`prisma/contract/10-empresa.prisma:4-10`). `empresaId` enviado pelo cliente é
  campo desconhecido → 400.
- Recurso inexistente ou logicamente excluído → **404**, nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum fora da lista, data não parseável, `pesoKg` não decimal |
| 422 | `VALIDATION_ERROR` | bem-formado e semanticamente inválido: nome fora de 2..120, espécie/sexo inválidos, nascimento no futuro ou anterior a 1900, `pesoKg <= 0` ou acima da precisão |
| 422 | `CLIENTE_NAO_ENCONTRADO` | cliente informado no body não existe (`details: clienteId`) |
| 422 | `CLIENTE_INATIVO` | cliente informado existe, mas está inativo |

### 1.6 Exclusão lógica

`Animal.deletedAt` (`prisma/contract/30-clientes.prisma:92`) é controle interno:

- `deletedAt` **nunca** aparece em resposta.
- Registro com `deletedAt != null` é tratado como inexistente: **404** em
  qualquer rota por `id`, e ausente de todas as listagens.
- Não existe `DELETE /animais/:id` no documento. A desativação (`ativo = false`)
  **não** preenche `deletedAt`.
- O único `DELETE` é de anexo (implementação posterior).

### 1.7 Versionamento

`/api/v1` é a versão da superfície. O contrato é **aditivo**.

### 1.8 Idempotência do status

`PATCH /animais/:id/status` é **idempotente**: repetir o valor atual responde
200 com `updatedAt` inalterado, sem 409. A herança de Clientes vale aqui:
desativação só com `{ "ativo": boolean }`, sem `motivo`, e sem apagar dados.

---

## 2. Objeto `Animal` de saída

Todos os campos existem no model `Animal`
(`prisma/contract/30-clientes.prisma:74-97`) e são espelhados em
`src/modules/clientes/domain/animal.entity.ts`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Animal.id` |
| `nome` | string | não | texto livre, sem espaços nas bordas | 2..120 (domain, `validarNome`) | `Animal.nome` |
| `especie` | string | não | `CACHORRO` \| `GATO` \| `AVE` \| `ROEDOR` \| `REPTIL` \| `OUTRO` | — | `Animal.especie` |
| `raca` | string | sim | texto livre | ≤120 (proposto; banco não limita) | `Animal.raca` |
| `sexo` | string | sim | `MACHO` \| `FEMEA` | — | `Animal.sexo` |
| `nascimento` | string | sim | `YYYY-MM-DD`; não pode ser futuro nem anterior a 1900 | — | `Animal.nascimento` |
| `pesoKg` | string | sim | decimal com ponto e 3 casas; `> 0` | ≤ `999.999` (`Decimal(6,3)`) | `Animal.pesoKg` |
| `castrado` | boolean | não | — | — | `Animal.castrado` |
| `pelagem` | string | sim | texto livre | ≤120 (proposto) | `Animal.pelagem` |
| `observacoes` | string | sim | texto livre | ≤1000 (proposto) | `Animal.observacoes` |
| `alerta` | string | sim | texto livre (ex.: `"agressivo"`) | ≤500 (proposto) | `Animal.alerta` |
| `clienteId` | integer | não | inteiro positivo | `>= 1` | `Animal.clienteId` |
| `ativo` | boolean | não | `true` = ativo; `false` = inativo | — | `Animal.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Animal.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Animal.updatedAt` |

**Não retornados:** `deletedAt` (interno), relações `cliente`, `anexos` e
`agendamentos` (cada uma tem rota própria ou fica no histórico), e qualquer dado
de auditoria. O vínculo com o tutor aparece só como `clienteId`.

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 7,
    "nome": "Thor",
    "especie": "CACHORRO",
    "raca": "Golden Retriever",
    "sexo": "MACHO",
    "nascimento": "2022-03-15",
    "pesoKg": "31.500",
    "castrado": true,
    "pelagem": "Dourada",
    "observacoes": "Sensível a secador.",
    "alerta": null,
    "clienteId": 42,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Animal encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/animais`

Lista animais com busca, filtro por cliente e paginação.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | casa `nome`, `raca` e `pelagem`, sem diferenciar maiúsculas | ≤120 (proposto) |
| `clienteId` | integer | não | `>= 1` | — |
| `especie` | string | não | enum de 6 espécies | — |
| `sexo` | string | não | `MACHO` \| `FEMEA` | — |
| `ativo` | boolean | não | `true` \| `false` | — |
| `castrado` | boolean | não | `true` \| `false` (proposto) | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo desconhecido → 400. Registros com `deletedAt != null` nunca aparecem.

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 7,
      "nome": "Thor",
      "especie": "CACHORRO",
      "raca": "Golden Retriever",
      "sexo": "MACHO",
      "nascimento": "2022-03-15",
      "pesoKg": "31.500",
      "castrado": true,
      "pelagem": "Dourada",
      "observacoes": "Sensível a secador.",
      "alerta": null,
      "clienteId": 42,
      "ativo": true,
      "createdAt": "2026-12-12T13:57:18.000Z",
      "updatedAt": "2026-12-12T13:57:18.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, paginação fora da faixa, enum fora da lista |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não há 404 nem 409 nesta rota: filtro por `clienteId` inexistente devolve lista
vazia.

---

### 3.2 `GET /api/v1/animais/:id`

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope com o objeto `Animal` da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 7,
    "nome": "Thor",
    "especie": "CACHORRO",
    "raca": "Golden Retriever",
    "sexo": "MACHO",
    "nascimento": "2022-03-15",
    "pesoKg": "31.500",
    "castrado": true,
    "pelagem": "Dourada",
    "observacoes": "Sensível a secador.",
    "alerta": null,
    "clienteId": 42,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Animal encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `ANIMAL_NAO_ENCONTRADO` | `id` inexistente ou animal com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/animais`

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto livre | 2..120 | `Animal.nome` |
| `especie` | string | **sim** | enum de 6 espécies | — | `Animal.especie` |
| `clienteId` | integer | **sim** | inteiro positivo; cliente deve existir | `>= 1` | `Animal.clienteId` |
| `raca` | string \| null | não | texto livre | ≤120 (proposto) | `Animal.raca` |
| `sexo` | string \| null | não | `MACHO` \| `FEMEA` | — | `Animal.sexo` |
| `nascimento` | string \| null | não | `YYYY-MM-DD`; não futuro, `>= 1900` | — | `Animal.nascimento` |
| `pesoKg` | string \| null | não | decimal com ponto, 3 casas, `> 0` | ≤ `999.999` | `Animal.pesoKg` |
| `castrado` | boolean | não | default `false` | — | `Animal.castrado` |
| `pelagem` | string \| null | não | texto livre | ≤120 (proposto) | `Animal.pelagem` |
| `observacoes` | string \| null | não | texto livre | ≤1000 (proposto) | `Animal.observacoes` |
| `alerta` | string \| null | não | texto livre | ≤500 (proposto) | `Animal.alerta` |

Regras de entrada:

- String vazia ou só espaços em campo opcional é tratada como `null`.
- `nome`, `especie` e `clienteId` não aceitam `null`.
- Rejeitados com 400: `id`, `ativo`, `deletedAt`, `createdAt`, `updatedAt`,
  `empresaId`.
- `clienteId` inexistente → 422 `CLIENTE_NAO_ENCONTRADO` com `details[{field:
  "clienteId"}]`; cliente inativo → 422 `CLIENTE_INATIVO` (decisão 1).

**Resposta 201** (com `Location: /api/v1/animais/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 7,
    "nome": "Thor",
    "especie": "CACHORRO",
    "raca": "Golden Retriever",
    "sexo": "MACHO",
    "nascimento": "2022-03-15",
    "pesoKg": "31.500",
    "castrado": true,
    "pelagem": "Dourada",
    "observacoes": null,
    "alerta": null,
    "clienteId": 42,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Animal criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido, tipo errado, ausência de `nome`/`especie`/`clienteId` |
| 422 | `VALIDATION_ERROR` | nome fora de 2..120, espécie/sexo inválidos, nascimento futuro ou anterior a 1900, `pesoKg <= 0`/precisão |
| 422 | `CLIENTE_NAO_ENCONTRADO` | cliente inexistente (`details: [{ field: "clienteId" }]`) |
| 422 | `CLIENTE_INATIVO` | cliente existe, mas está inativo |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não há **409** neste módulo: `Animal` não tem índice único além da PK (decisão 11).

---

### 3.4 `PATCH /api/v1/animais/:id`

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST`, **todos opcionais**, com as diferenças:

- Omitir = não alterar; `null` limpa o opcional.
- `nome` e `especie` não aceitam `null`; `castrado` é boolean.
- `clienteId` **não** entra aqui: enviá-lo resulta em 400 (campo desconhecido).
  A transferência de responsável ganha a rota futura
  `POST /animais/:id/transferencias` (decisão 2), ainda não implementada.
- `ativo` não entra aqui: use `PATCH /status`.
- Corpo vazio (`{}`) → 400.

**Resposta 200:** envelope com o `Animal` atualizado (mesma forma da seção 2).

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado |
| 404 | `ANIMAL_NAO_ENCONTRADO` | `id` inexistente ou com `deletedAt != null` |
| 422 | `VALIDATION_ERROR` | nome, espécie, sexo, nascimento ou peso inválidos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

A atualização fica na entidade do módulo
(`src/modules/animais/domain/animal.entity.ts`); o agregado clássico
(`src/domain/animal/animal.ts`) não é alterado (decisão 3).

---

### 3.5 `PATCH /api/v1/animais/:id/status`

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = inativar | — |

`ativo` é o único campo de situação no Prisma (`Animal.ativo`). O enum
`ATIVO`/`INATIVO` do domain não é aceito no wire.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 7,
    "ativo": false,
    "updatedAt": "2026-12-12T14:20:00.000Z"
  },
  "message": "Animal inativado com sucesso."
}
```

Idempotente: repetir o valor atual responde 200 com o mesmo `updatedAt`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano |
| 404 | `ANIMAL_NAO_ENCONTRADO` | `id` inexistente ou com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não há 409 nem `motivo` (decisão herdada de Clientes).

---

### 3.6 `GET /api/v1/clientes/:id/animais`

Lista os animais de um cliente reutilizando o caso de uso de listagem. 404 se o
cliente não existir.

**Params:** `id` integer, obrigatório, `>= 1` (cliente).

**Query:** as mesmas de `GET /animais` (seção 3.1), exceto `clienteId`, que é
fixado pelo path.

**Resposta 200:** lista paginada dos animais do cliente, no mesmo formato da
seção 3.1, com `meta`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/query inválidos |
| 404 | `CLIENTE_NAO_ENCONTRADO` | cliente inexistente ou com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

> **Delegação:** o contrato de Clientes (`docs/contratos/clientes.md`, 3.6)
> aponta para esta rota; a implementação fica no módulo Animais.

---

### 3.7 `GET /api/v1/animais/:id/historico` — implementação posterior

> **Implementação posterior:** o read model depende de `Agendamento`
> (atendimentos). `Venda` não possui `animalId` no Prisma, então incluir vendas
> exigiria um vínculo novo; não há tabela de histórico genérico.

**Params:** `id` integer, `>= 1`.

**Query** (opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; filtra `Agendamento.inicio >=` | — |
| `ate` | string | não | ISO 8601; filtra `Agendamento.inicio <=` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

**Resposta 200:** lista de atendimentos do animal, ordenada por `inicio`
decrescente:

```json
{
  "success": true,
  "data": [
    {
      "id": 101,
      "inicio": "2026-12-10T13:00:00.000Z",
      "fim": "2026-12-10T14:00:00.000Z",
      "status": "CONCLUIDO",
      "observacoes": null,
      "canceladoEm": null,
      "motivoCancelamento": null,
      "funcionarioId": 3,
      "createdAt": "2026-12-09T18:00:00.000Z",
      "updatedAt": "2026-12-10T14:00:00.000Z",
      "itens": [
        {
          "id": 201,
          "servicoId": 2,
          "precoAplicado": "90.00",
          "duracaoMinutos": 120
        }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:** 400 (query), 404 `ANIMAL_NAO_ENCONTRADO`, 401/403/500.

---

### 3.8 `GET /api/v1/animais/:id/anexos` — implementação posterior

> **Implementação posterior:** `AnexoAnimal` existe no Prisma, mas o download
> depende de storage/URL ainda não definidos. A `chave` é interna e não sai na
> resposta.

**Params:** `id` integer, `>= 1`.

**Resposta 200:** lista dos anexos do animal, campos de `AnexoAnimal`:

```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "animalId": 7,
      "nome": "carteira-vacinacao.pdf",
      "mimeType": "application/pdf",
      "tamanhoBytes": 245760,
      "descricao": "Carteira 2026",
      "createdAt": "2026-12-12T13:57:18.000Z",
      "updatedAt": "2026-12-12T13:57:18.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:** 400, 404 `ANIMAL_NAO_ENCONTRADO`, 401/403/500.

---

### 3.9 `POST /api/v1/animais/:id/anexos` — implementação posterior

> **Implementação posterior:** upload depende de storage (bucket, tamanho
> máximo, MIME permitido, URL de download). O binário não fica no banco;
> `AnexoAnimal.chave` aponta para o objeto no storage.

**Body:** `multipart/form-data` com `arquivo` (obrigatório), `nome` (opcional) e
`descricao` (opcional, ≤500).

**Resposta 201:** anexo criado, no mesmo formato do item de 3.8 (sem `chave`).

**Erros previstos:** 400, 404 `ANIMAL_NAO_ENCONTRADO`, 422 (MIME/tamanho),
401/403/500. Limites ainda não definidos (decisão 6).

---

### 3.10 `DELETE /api/v1/animais/:id/anexos/:anexoId` — implementação posterior

> **Implementação posterior:** remove a linha de `AnexoAnimal` e o objeto no
> storage. O código de sucesso (200 com mensagem ou 204 sem corpo) é decisão 7.

**Params:** `id` integer `>= 1`; `anexoId` integer `>= 1`.

**Resposta:** 204 No Content (proposta) ou 200 com envelope de sucesso.

**Erros previstos:** 400, 404 (`ANIMAL_NAO_ENCONTRADO` /
`ANEXO_NAO_ENCONTRADO`), 401/403/500.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem. Clientes devem ramificar pelo `code`, nunca
pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver 1.5) | exemplo do documento de endpoints |
| `ANIMAL_NAO_ENCONTRADO` | 404 | animal inexistente ou logicamente excluído | `src/domain/animal/errors.ts` |
| `ANIMAL_INATIVO` | 422 | operação de negócio iniciada por animal inativo (reservado; nenhuma rota desta versão o emite) | `src/domain/animal/errors.ts` |
| `CLIENTE_NAO_ENCONTRADO` | 422 | cliente referenciado no body não existe (`details: clienteId`); em Clientes o mesmo código é 404 (recurso da rota) | `src/domain/cliente/errors.ts` |
| `CLIENTE_INATIVO` | 422 | cliente informado existe, mas está inativo | `src/domain/cliente/errors.ts` (código já usado em Clientes) |
| `ANEXO_NAO_ENCONTRADO` | 404 | anexo inexistente (reservado; só na rota posterior 3.10) | `AnexoAnimal` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | convenção da API |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no módulo | convenção da API |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL ou nome de host.
- **Não há 409 neste módulo**: `Animal` não tem índice único além da PK.
- `ANIMAL_JA_ATIVO`/`ANIMAL_JA_INATIVO` existem no domain, mas o status
  idempotente não os expõe.
- `204` só aparece no `DELETE` de anexo (implementação posterior).

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /animais` | `GET /api/v1/animais` | coleção de animais | pronto para implementar |
| `GET /animais/:id` | `GET /api/v1/animais/:id` | animal | pronto para implementar |
| `POST /animais` | `POST /api/v1/animais` | animal | pronto para implementar |
| `PATCH /animais/:id` | `PATCH /api/v1/animais/:id` | animal | pronto para implementar |
| `PATCH /animais/:id/status` | `PATCH /api/v1/animais/:id/status` | situação do animal | pronto para implementar |
| `GET /clientes/:id/animais` (decisão 7) | `GET /api/v1/clientes/:id/animais` | animais do cliente | pronto para implementar (módulo Animais) |
| `GET /animais/:id/historico` | idem | atendimentos do animal | implementação posterior |
| `GET /animais/:id/anexos` | idem | anexos do animal | implementação posterior |
| `POST /animais/:id/anexos` | idem | upload de anexo | implementação posterior |
| `DELETE /animais/:id/anexos/:anexoId` | idem | exclusão de anexo | implementação posterior |

`POST /animais/:id/historico` foi removido do escopo (decisão 4). A transferência
de responsável existe no domain, mas não no documento; a rota futura é
`POST /api/v1/animais/:id/transferencias` (decisão 2) e não será implementada
agora.

---

## 6. Sugerido pelo documento/domain e ausente no Prisma

| Item | Onde aparece | Situação no Prisma | Decisão |
|---|---|---|---|
| `status` (`ATIVO`/`INATIVO`) | domain; status | só `ativo Boolean` (`:91`) | wire usa `ativo`; status fica no domain |
| `desativadoEm` | `src/domain/animal/animal.ts` | sem coluna | não haverá coluna; não expor |
| `motivoDesativacao` | `src/domain/animal/animal.ts` | sem coluna | não aceitar `motivo` (herdado de Clientes) |
| `historicoResponsaveis` | `src/domain/animal/historico-responsavel.ts` | sem tabela | transferência futura (`POST /animais/:id/transferencias`); sem tabela agora |
| vendas no histórico | `GET /animais/:id/historico` | `Venda` não tem `animalId` | histórico posterior só com `Agendamento`; vendas exigiriam vínculo novo |
| `AnexoAnimal` storage | `POST/GET/DELETE` anexos | model existe; binário/URL não | definir bucket, limites, MIME e URL depois |
| `pesoKg` numérico | `src/domain/animal/animal.ts` (`number`) | `Decimal(6,3)` → string | wire string decimal; adaptador converte |
| `id` string | `src/domain/animal/animal.ts` | `Int` | wire inteiro; adaptador converte |
| `pelagem`/`observacoes`/`alerta` | `Animal` clássico | existem no Prisma | expor os três; não estão em `IdentificacaoAnimal` |
| `empresaId` | regra "não aceitar" | não existe (single-tenant) | rejeitar como campo desconhecido |
| `DELETE /animais/:id` | não está no documento | — | não implementar; só desativar |
| `204` | lista de códigos | só no DELETE de anexo (posterior) | usar apenas ali |
| `409` | lista de códigos | sem unique em `Animal` | não emitir 409 neste módulo |
| `cliente` aninhado | resposta | relação existe | retornar só `clienteId` |
| `chave` do anexo | `AnexoAnimal` | existe, mas é interna | não expor; URL futura |

---

## 7. Divergências entre o domain clássico e o Prisma

| Domain (`src/domain/animal/`) | Prisma (`prisma/contract/30-clientes.prisma`) |
|---|---|
| `id: string` | `id: Int` |
| `status` `ATIVO`/`INATIVO` | `ativo boolean` |
| `desativadoEm` | não existe |
| `motivoDesativacao` | não existe |
| `historicoResponsaveis` | não existe (sem tabela) |
| `pesoKg: number` | `Decimal(6,3)` → string |
| `IdentificacaoAnimal` (nome, espécie, raça, sexo, nascimento) | campos soltos no `Animal` |
| agregado clássico sem update | a entidade do módulo implementa `atualizar` (sem tocar no clássico) |
| `transferirResponsavel` com motivo/histórico | sem tabela; rota futura |
| `criadoEm`/`atualizadoEm` | `createdAt`/`updatedAt` |

O domain é a camada de regra. A tradução `ativo` ⇄ `status`, a idempotência do
status e a exclusão lógica ficam na Application.

---

## 8. Decisões aprovadas

1. **`POST /animais`:** exige cliente existente e ativo. Inexistente → 422
   `CLIENTE_NAO_ENCONTRADO` com `details: [{ field: "clienteId" }]`; inativo →
   422 `CLIENTE_INATIVO`.
2. **Transferência de responsável:** só no contrato, como implementação
   posterior; sem tabela agora. Rota futura:
   `POST /api/v1/animais/:id/transferencias`. `clienteId` no
   `PATCH /animais/:id` é rejeitado com 400 (campo desconhecido).
3. **`PATCH /animais/:id`:** altera `nome`, `especie`, `raca`, `sexo`,
   `nascimento`, `pesoKg`, `castrado`, `pelagem`, `observacoes` e `alerta`.
   Não altera `clienteId` nem `ativo`. A atualização fica na entidade do módulo,
   sem alterar o agregado clássico.
4. **Histórico:** `POST /animais/:id/historico` foi removido. `GET` fica como
   implementação posterior, derivado de `Agendamento` (vendas não têm vínculo
   com `Animal` no Prisma). Sem model `HistoricoAnimal`.
5. **Anexos:** implementação posterior; `DELETE` responde 204. Storage, limites,
   MIME e URL ficam para depois.
6. **Filtros e formato:** confirmados `busca`, `clienteId`, `especie`, `sexo`,
   `ativo` e `castrado`; `pesoKg` string decimal; sem 409.
7. **`GET /clientes/:id/animais`:** implementado no módulo Animais, reutilizando
   o caso de uso de listagem; 404 se o cliente não existir. O contrato de
   Clientes aponta para esta rota.

## 9. Fora de escopo desta versão

- Implementação de histórico (`GET`) e de anexos (`GET`, `POST`, `DELETE`).
- Upload/storage de anexo, limites e URL de download.
- Rota de transferência (`POST /animais/:id/transferencias`) e tabela de
  histórico de transferência.
- `DELETE /animais/:id` (não existe no documento).
- Alteração de schema Prisma, migrations e relatórios.
