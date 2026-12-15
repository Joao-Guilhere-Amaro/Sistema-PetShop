# Contrato de API — Serviços

> **Status:** contrato proposto. Nada foi implementado: não existem rotas, DTOs,
> casos de uso, repositório Prisma nem testes para estes endpoints. Este arquivo
> é a fonte de verdade para a implementação futura.
>
> **Escopo:** os 5 endpoints de Serviços do documento de endpoints (proposta) —
> apenas o **catálogo** (`model Servico`). A agenda (`Agendamento` /
> `AgendamentoServico`) **não** faz parte deste módulo; fica para um módulo
> Agendamentos.
>
> **Entrega:** os 5 endpoints ficam prontos para implementar depois do
> "aprovado". As decisões que ainda dependem de você estão na seção 9.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/40-servicos.prisma` — model `Servico`
>   (linhas 35-49): `id` (`:36`), `nome` único (`:37`), `descricao` opcional
>   (`:38`), `preco` (`:39`), `duracaoMinutos` (`:40`), `ativo` (`:41`),
>   relações `itens`/`itensVenda` (`:42-43`), `+Timestamps` (`:44`), índice
>   `@@index([ativo])` (`:46`) e checagens `preco >= 0` / `duracaoMinutos > 0`
>   (`:47-48`). O projeto usa contrato modular em `prisma/contract/*.prisma`
>   (glob em `prisma.config.ts`); **não existe `prisma/schema.prisma`**.
> - Modelos auxiliares: `AgendamentoServico` (`:107-120`, snapshot de
>   `precoAplicado`/`duracaoMinutos`) e `ItemVenda`
>   (`prisma/contract/70-vendas.prisma`), que preservam o preço praticado.
> - Domain de comportamento: `src/domain/servico/servico.ts` (`:61` classe,
>   `:86` `criar`, `:162` `alterarPreco`, `:179` `desativar`, `:191` `ativar`),
>   `src/domain/servico/errors.ts` (`:3-39`),
>   `src/domain/servico/status-servico.ts` (`:2-5`) e validadores em
>   `src/domain/shared/` (`validacao.ts:10,24-33`, `preco.ts:4,19-33`).
> - Espelho do Prisma já existente: `src/modules/servicos/domain/servico.entity.ts`.
>   O módulo **não** tem `application/`, `infra/` nem `http/` ainda.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento (ativar/desativar, erros,
> limites de validação). Tudo o que o documento pede e o Prisma não tem está
> na seção 7 — inclusive `categoria`, que **não** será criada.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts`) |
| Rotas | substantivo no plural, em português e kebab-case (`/servicos`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-12T13:57:18.000Z`) |
| Decimais | string decimal com ponto e a escala da coluna: `preco` com 2 casas (`"90.00"`) |
| IDs | inteiro positivo (`Servico.id` é `Int`) |

Valores calculados são sempre do backend. `preco` e `duracaoMinutos` são
**entrada** do cadastro, mas qualquer total, desconto ou comissão derivado deles
nunca vem do cliente.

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
    "details": [{ "field": "preco", "message": "Preço inválido." }]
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

### 1.4 Autenticação e autorização

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida ou
  expirada → **401** `NAO_AUTENTICADO` (`Authorization: Bearer <token>`).
- Usuário autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`.
- A matriz de permissões é única e vive em
  `src/modules/auth/domain/permissoes.ts`; cada rota declara a célula
  (recurso, ação) via `autorizar(...)`.
- Papéis autorizados por endpoint:

| Endpoint | Papéis permitidos |
|---|---|
| `GET /api/v1/servicos` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `GET /api/v1/servicos/:id` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `POST /api/v1/servicos` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/servicos/:id` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/servicos/:id/status` | `ADMIN`, `GERENTE` |

- A instalação é **single-tenant**: `Empresa` guarda uma única linha e nenhuma
  tabela possui `empresaId` (`prisma/contract/10-empresa.prisma:19-20`). Não há
  escopo por empresa a validar; `empresaId` enviado pelo cliente é campo
  desconhecido e resulta em 400.
- Não se revela existência de recurso sem permissão: recurso inexistente →
  **404**, nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum fora da lista, `preco` que não é decimal, `duracaoMinutos` não inteiro |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: nome fora de 2..120, descrição fora de 3..500, `preco` negativo ou com mais de 2 casas decimais, `duracaoMinutos <= 0` ou acima de 1440 |

### 1.6 Exclusão lógica

`Servico` **não tem** `deletedAt` (`prisma/contract/40-servicos.prisma:35-49`).
O catálogo não apaga registros:

- Não existe `DELETE /servicos/:id` no documento de endpoints (decisão herdada).
- Desativar (`ativo = false`) preserva o registro porque `AgendamentoServico` e
  `ItemVenda` o referenciam (`onDelete: Restrict`, `:114` e
  `70-vendas.prisma`) e o histórico precisa continuar legível.
- Serviço inativo continua acessível por `GET /servicos/:id` (só não pode ser
  usado em novos agendamentos nem vendas — regra do módulo Agendamentos/Vendas,
  `src/domain/servico/servico.ts:171-177`).
- Serviço inativo **aparece** na listagem por padrão; use `ativo=false` para
  listar só os inativos.

### 1.7 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova, não altera nada existente. Renomear campo, tornar campo
obrigatório, remover campo de resposta ou mudar o significado de um campo exige
nova versão (`/api/v2`) e período de convivência.

### 1.8 Idempotência do status

`PATCH /servicos/:id/status` é **idempotente**: repetir o valor atual responde
**200** com o estado atual e `updatedAt` inalterado, sem 409. A herança de
Clientes vale aqui: a desativação usa só `{ "ativo": boolean }`, **sem
`motivo`**, e não apaga dados.

`ServicoJaAtivoError`/`ServicoJaInativoError`
(`src/domain/servico/errors.ts:23,29`) existem no domain, mas o handler compara o
estado antes de chamar o domain; esses erros não chegam ao wire.

---

## 2. Objeto `Servico` de saída

Todos os campos abaixo existem no model `Servico`
(`prisma/contract/40-servicos.prisma:36-44`) e são espelhados em
`src/modules/servicos/domain/servico.entity.ts`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `>= 1` | `Servico.id` |
| `nome` | string | não | texto livre, sem espaços nas bordas | 2..120 (`src/domain/shared/validacao.ts:10,24-33`) | `Servico.nome` |
| `descricao` | string | não | texto livre, sem espaços nas bordas | 3..500 (`src/domain/servico/servico.ts:202-212` via `validarDescricao`) | `Servico.descricao` |
| `preco` | string | não | decimal com ponto e 2 casas (`"90.00"`); `>= 0` | `0.00..99999999.99` (`Decimal(10,2)`, `src/domain/shared/preco.ts:4`) | `Servico.preco` |
| `duracaoMinutos` | integer | não | inteiro de minutos; `> 0` | `1..1440` (limite proposto; banco só exige `> 0`, `:48`) | `Servico.duracaoMinutos` |
| `ativo` | boolean | não | `true` = ativo; `false` = inativo | — | `Servico.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Servico.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Servico.updatedAt` |

**Não retornados:** as relações `itens` (`AgendamentoServico`) e `itensVenda`
(`ItemVenda`) — cada uma tem rota própria (agenda/vendas) —, além de qualquer
dado de auditoria interno. O `ativo` substitui o `status` do domain (seção 7).

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 12,
    "nome": "Banho e tosa pequeno porte",
    "descricao": "Banho, secagem e tosa higiênica.",
    "preco": "90.00",
    "duracaoMinutos": 120,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Serviço encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/servicos`

Lista serviços do catálogo com busca, filtro por situação e paginação.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `nome` e `descricao`, sem diferenciar maiúsculas/minúsculas | ≤120 (proposto) |
| `ativo` | boolean | não | `true` \| `false` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `preco` \| `duracaoMinutos` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. O parâmetro `categoria` que o documento cita
**não é aceito** porque não existe coluna no Prisma (seção 7) — enviá-lo hoje
resulta em 400.

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 12,
      "nome": "Banho e tosa pequeno porte",
      "descricao": "Banho, secagem e tosa higiênica.",
      "preco": "90.00",
      "duracaoMinutos": 120,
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
| 400 | `VALIDATION_ERROR` | query desconhecida (inclui `categoria`), tipo inválido, `page < 1`, `limit` fora de `1..100`, `ordenarPor`/`ordem` fora do enum |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Esta rota não emite 422: não há regra de negócio além da validação de forma.

---

### 3.2 `GET /api/v1/servicos/:id`

Retorna um serviço do catálogo pelo identificador.

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto `Servico` da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 12,
    "nome": "Banho e tosa pequeno porte",
    "descricao": "Banho, secagem e tosa higiênica.",
    "preco": "90.00",
    "duracaoMinutos": 120,
    "ativo": false,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-13T09:00:00.000Z"
  },
  "message": "Serviço encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `SERVICO_NAO_ENCONTRADO` | `id` inexistente (não há exclusão lógica) |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/servicos`

Cria um serviço no catálogo.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto livre, sem espaços nas bordas; único no catálogo | 2..120 | `Servico.nome` |
| `descricao` | string | **sim** | texto livre, sem espaços nas bordas | 3..500 | `Servico.descricao` |
| `preco` | string | **sim** | decimal como string, ponto decimal, até 2 casas; `>= 0` | `0.00..99999999.99` | `Servico.preco` |
| `duracaoMinutos` | integer | **sim** | inteiro de minutos; `> 0` | `1..1440` | `Servico.duracaoMinutos` |

Regras de entrada:

- `nome`, `descricao`, `preco` e `duracaoMinutos` não aceitam `null` nem string
  vazia (`nome`/`descricao` vazios são 400 por formato; os demais são 400 por
  tipo).
- O serviço nasce sempre **ativo**: `Servico.criar` força `ATIVO`
  (`src/domain/servico/servico.ts:86-101`). `ativo` no body → 400 (campo
  desconhecido); para inativar use `PATCH /:id/status`.
- Campos rejeitados com 400 por não serem criáveis pelo cliente: `id`, `ativo`,
  `createdAt`, `updatedAt` e `empresaId`.
- `preco` é string (nunca número JSON), para não perder centavos: `"90"`,
  `"90.5"` e `"90.50"` são normalizados para `"90.50"`.
- O default `0` do banco **não** é usado como regra de negócio: informar
  `preco` é obrigatório na borda (seção 9, decisão proposta 2).

**Resposta 201** (com header `Location: /api/v1/servicos/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 12,
    "nome": "Banho e tosa pequeno porte",
    "descricao": "Banho, secagem e tosa higiênica.",
    "preco": "90.00",
    "duracaoMinutos": 120,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Serviço criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `id`, `ativo`, `createdAt`, `updatedAt`, `empresaId`), tipo errado, `nome`/`descricao`/`preco`/`duracaoMinutos` ausentes, `preco` que não é decimal, `duracaoMinutos` não inteiro |
| 409 | `SERVICO_NOME_DUPLICADO` | `nome` já existe no catálogo (índice único `:37`), **inclusive entre inativos** |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120, `descricao` fora de 3..500, `preco` negativo, `preco` com mais de 2 casas, `duracaoMinutos <= 0` ou `> 1440` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.4 `PATCH /api/v1/servicos/:id`

Atualiza parcialmente um serviço do catálogo.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST` (seção 3.3), **todos opcionais**, com as
seguintes diferenças:

- Omitir um campo = não alterar.
- Nenhum campo aceita `null`: `nome`, `descricao`, `preco` e `duracaoMinutos`
  são obrigatórios no registro e o wire não tem campo anulável. `null` em
  qualquer um dos quatro → **400** (`VALIDATION_ERROR`, tipo errado).
- `ativo` é rejeitado aqui (use `PATCH /status`); `id`, `createdAt`,
  `updatedAt` e `empresaId` também são rejeitados.
- Corpo vazio (`{}`) → 400.
- Alterar `preco` **não** reescreve valores históricos: `AgendamentoServico`
  guarda `precoAplicado` e `ItemVenda` guarda `precoUnitario` como snapshot
  (`prisma/contract/40-servicos.prisma:96-99,118-119`).

**Resposta 200:** envelope de recurso com o objeto `Servico` da seção 2
(atualizado).

```json
{
  "success": true,
  "data": {
    "id": 12,
    "nome": "Banho e tosa pequeno porte",
    "descricao": "Banho, secagem e tosa higiênica; inclui corte de unhas.",
    "preco": "105.00",
    "duracaoMinutos": 120,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-13T10:15:00.000Z"
  },
  "message": "Serviço atualizado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, `null` em campo não anulável, `preco` que não é decimal, `duracaoMinutos` não inteiro |
| 404 | `SERVICO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `SERVICO_NOME_DUPLICADO` | novo `nome` já pertence a outro serviço, inclusive inativo |
| 422 | `VALIDATION_ERROR` | `nome` fora de 2..120, `descricao` fora de 3..500, `preco` negativo ou com mais de 2 casas, `duracaoMinutos <= 0` ou `> 1440` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `PATCH /api/v1/servicos/:id/status`

Altera a situação do serviço (ativar/inativar). A desativação **não** apaga
dados: preserva o histórico de agendamentos e vendas.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = inativar | — |

`ativo` é o único campo de situação existente no Prisma
(`prisma/contract/40-servicos.prisma:41`). O enum `ATIVO`/`INATIVO` existe
apenas no domain (`src/domain/servico/status-servico.ts:2-5`) e não é aceito no
wire.

A rota é **idempotente**: se `ativo` já tem o valor pedido, responde **200**
com o estado atual (e `updatedAt` inalterado), sem erro.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 12,
    "ativo": false,
    "updatedAt": "2026-12-13T09:00:00.000Z"
  },
  "message": "Serviço inativado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente, não booleano ou campo desconhecido |
| 404 | `SERVICO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não se aceita `motivo`: decisão herdada de Clientes e sem coluna no Prisma
(seção 7). A desativação altera apenas `ativo` e `updatedAt`.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver seção 1.5) | exemplo do documento de endpoints |
| `SERVICO_NAO_ENCONTRADO` | 404 | serviço inexistente | `src/domain/servico/errors.ts:35-39` |
| `SERVICO_NOME_DUPLICADO` | 409 | `nome` já existe no catálogo | índice único `prisma/contract/40-servicos.prisma:37` |
| `SERVICO_INATIVO` | 422 | serviço inativo usado em novo agendamento (reservado; **nenhuma** rota deste módulo o emite) | `src/domain/servico/errors.ts:17-21` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | convenção da API |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no módulo | convenção da API |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL ou nome de host.
- `204` não é usado em Serviços: nenhuma rota do documento devolve corpo vazio.
- `PATCH /servicos/:id/status` é idempotente: repetir o valor atual responde
  200, não 409. `ServicoJaAtivoError`/`ServicoJaInativoError` não viram código
  HTTP.
- `409` só é emitido para `SERVICO_NOME_DUPLICADO`. A checagem de duplicidade
  deve acontecer tanto na aplicação (mensagem amigável) quanto na captura do
  SQLSTATE `23505` no repositório (corrida entre duas requisições).

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /servicos` | `GET /api/v1/servicos` | catálogo | pronto para implementar |
| `GET /servicos/:id` | `GET /api/v1/servicos/:id` | serviço | pronto para implementar |
| `POST /servicos` | `POST /api/v1/servicos` | serviço | pronto para implementar |
| `PATCH /servicos/:id` | `PATCH /api/v1/servicos/:id` | serviço | pronto para implementar |
| `PATCH /servicos/:id/status` | `PATCH /api/v1/servicos/:id/status` | situação do serviço | pronto para implementar |

O documento diz "Busca, categoria e status" na listagem. `busca` e `status`
viraram `busca` e `ativo`; `categoria` não existe no Prisma e fica fora
(seção 7). O mock legado `src/api.js` não é referência para esta versão.

---

## 6. Objeto de saída do status

`PATCH /servicos/:id/status` devolve um recorte do objeto de saída, como em
Clientes/Animais, para deixar explícito que só `ativo` mudou:

| Campo | Tipo | Nulo | Formato | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `Servico.id` |
| `ativo` | boolean | não | `true` \| `false` | `Servico.ativo` |
| `updatedAt` | string | não | ISO 8601 UTC | `Servico.updatedAt` |

---

## 7. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento de
endpoints ou do domain clássico que **não tem coluna** no contrato Prisma. A
coluna "Decisão" registra o que foi decidido; nenhuma coluna nova será criada.

| Item | Onde aparece | Situação no Prisma | Decisão |
|---|---|---|---|
| `categoria` | `GET /servicos` ("Busca, categoria e status") | não existe coluna, enum nem tabela de categoria | **não criar**; filtro não exposto. Enviar `categoria` → 400 (campo desconhecido). Se o produto quiser categoria de verdade, é tarefa nova (coluna ou model) — precisa da sua decisão. |
| `status` (`ATIVO`/`INATIVO`) | `PATCH /servicos/:id/status`; filtro da listagem | só `ativo Boolean` (`:41`) | wire usa `ativo`; `status` permanece vocabulário interno do domain. `PATCH /status` idempotente. |
| `desativadoEm` | `src/domain/servico/servico.ts:37-38,179-189` | sem coluna | não haverá coluna (decisão); campo não exposto nem persistido. |
| `motivoDesativacao` | `src/domain/servico/servico.ts:37-38,179-189`; motivo com ≥3 caracteres (`src/domain/shared/validacao.ts:61-69`) | sem coluna | não haverá coluna nem `motivo` (decisão herdada): desativação só com `{ "ativo": boolean }`. |
| `preco` como número | `src/domain/servico/servico.ts:162` (`alterarPreco(novoPreco: number, ...)`) | `Decimal(10,2)` → string | wire usa string decimal; o adaptador converte e arredonda na escala 2. |
| `id` como string | `validarId` do domain (`src/domain/shared/validacao.ts:17-22`) | `Servico.id` é `Int` | wire usa inteiro; o adaptador converte. |
| `nome` único global | domain não valida unicidade; Prisma tem `@unique` (`:37`) | índice único **sem** filtro de `ativo` | 409 mesmo quando o serviço existente está inativo (decisão: não criar índice parcial). |
| `descricao` obrigatória | `src/domain/servico/servico.ts:202-212` e `src/domain/servico/errors.ts:3-8` (3..500) | `String?` (nula) | wire exige `descricao` no `POST` (decisão proposta 1): o domínio clássico e o documento a pedem. `null` não é aceito. |
| `duracaoMinutos` máximo | nenhum no domain | banco só exige `> 0` (`:48`) | limite de aplicação `1..1440` (proposto; 422 acima disso). |
| `empresaId` | regra "não aceitar `empresaId` do frontend" | não existe em nenhuma tabela; instalação é single-tenant | rejeitar como campo desconhecido (400). Não criar coluna. |
| `DELETE /servicos` | não está no documento | — | não implementar (decisão herdada): só desativar. |
| `204 No Content` | lista de códigos do documento | nenhuma rota de Serviços devolve 204 | documentado como não usado. |
| `itens` / `itensVenda` | relações no `Servico` | existem (`:42-43`) | não retornar aninhados; agenda e vendas têm rotas próprias. |
| snapshot de preço | regra "alterar preço não altera histórico" | `AgendamentoServico.precoAplicado` (`:111`), `ItemVenda.precoUnitario` | já garantido pelo Prisma; teste de integração futuro deve provar que `PATCH /servicos/:id` não reescreve itens. |
| `código`/`SKU` do serviço | não pedido | não existe | fora de escopo. |
| `duracaoMinutos` da agenda | `Agendamento.fim > inicio` (`:91`) | checagem no `Agendamento`, não no `Servico` | fora deste módulo. |

---

## 8. Divergências entre o domain clássico e o Prisma

Resumo para quem for implementar os adaptadores:

| Domain (`src/domain/servico/`) | Prisma (`prisma/contract/40-servicos.prisma`) |
|---|---|
| `id: string` (`validacao.ts:17-22`) | `id: Int` |
| `status` `ATIVO`/`INATIVO` (`status-servico.ts:2-5`) | `ativo boolean` |
| `desativadoEm` (`Date \| null`) | não existe |
| `motivoDesativacao` (`string \| null`) | não existe |
| `preco: Preco` (número em centavos) | `Decimal(10,2)` → string |
| `descricao` obrigatória, 3..500 | `String?` |
| `nome` (2..120 via `validarNome`) | `String @unique` |
| `criadoEm` / `atualizadoEm` | `createdAt` / `updatedAt` |
| só `alterarPreco`, `ativar`, `desativar` (nome, descrição e duração imutáveis) | `PATCH` pede "dados alterados" |

O domain é a camada de regra: `Servico.criar` sempre nasce `ATIVO`
(`src/domain/servico/servico.ts:86-101`) e `alterarPreco` só reescreve o preço
quando ele muda (`:162-169`). **O agregado clássico não tem operação de
renomear/alterar descrição ou duração.** Como no módulo Animais, a entidade do
módulo (`src/modules/servicos/domain/`) recebe as operações de atualização
necessárias ao `PATCH`, sem alterar o agregado clássico — que continua
atendendo `src/domain/services/` e seus testes.

A tradução `ativo` ⇄ `status`, a idempotência de `PATCH /status`, a checagem de
duplicidade e a conversão `string decimal` ⇄ `Preco` ficam na Application.

---

## 9. Decisões, fora de escopo e pendências

**Decisões aprovadas (herdadas do padrão Clientes/Animais):**

1. Sem colunas novas: desativação só com `{ "ativo": boolean }`, sem motivo.
2. `PATCH /status` idempotente: repetir o valor atual → 200, sem 409.
3. Sem `DELETE`: o catálogo não apaga; desativa.
4. Todos os endpoints exigem usuário autenticado; permissões finas ficam no
   módulo de auth (a borda responde 401/403).
5. `empresaId` é campo desconhecido (400) — instalação single-tenant.
6. Zod valida forma (400); o domain valida regra (422).
7. `preco` entra e sai como string decimal; nunca número JSON.
8. Alterar o preço do serviço não altera valores históricos (snapshot em
   `AgendamentoServico`/`ItemVenda`).
9. `categoria` não vira coluna: filtro não exposto, envio → 400.

**Decisões propostas nesta versão — preciso do seu "aprovado":**

1. **`descricao` obrigatória no `POST`** (3..500), apesar de `String?` no
   Prisma. Alternativa: aceitar ausência e gravar `null` (contraria o domain
   clássico).
2. **`preco` e `duracaoMinutos` obrigatórios no `POST`**: o default `0` do
   banco não é usado como regra; preço zero explícito (`"0.00"`) é permitido.
3. **`PATCH /:id` altera `nome`, `descricao`, `preco` e `duracaoMinutos`.**
   Alternativa: restringir a `preco` (o que o agregado clássico oferece hoje).
   Escolho o conjunto completo porque o documento pede "dados alterados" e o
   módulo terá entidade própria — mas isso exige métodos novos na entidade do
   módulo.
4. **Limite `duracaoMinutos <= 1440`** (24h) e **`busca` ≤120** — limites de
   aplicação propostos; o banco não os impõe.
5. **`nome` único mesmo entre inativos** (409). Alternativa: índice parcial
   `WHERE ativo`, que exigiria migration nova — não será feito sem sua
   autorização.
6. **`GET /servicos` aceita `ordenarPor=preco`** além de `nome`,
   `duracaoMinutos` e `createdAt` (padrão herdado de Clientes).

**Fora de escopo desta versão:** implementação de rotas/DTOs/casos de uso/
repositório/testes, migrations, alteração do contrato Prisma, módulo
Agendamentos (inclusive validação de disponibilidade e conflito de horário),
vendas, relatórios e `DELETE`.

**Pendências (não bloqueiam o contrato):**

1. Categoria de serviço: se o produto quiser de fato, é coluna nova
   (`categoria`) ou model próprio; hoje o filtro não existe.
2. Divergência `id` string × `Int`: o módulo novo usará inteiro e porta local;
   `src/domain/ports/` e os serviços clássicos seguem intactos.
3. Serviço inativo em venda/agendamento: a regra `SERVICO_INATIVO` só será
   emitida pelos módulos Agendamentos/Vendas; aqui fica reservada no registro de
   códigos.
4. Confirmação dos limites propostos (120/500/1440) com o produto.

---

## 10. Limitação conhecida — unicidade do nome entre caixas diferentes

O índice `Servico_nome_key` (`prisma/contract/40-servicos.prisma:37`) é um
`UNIQUE` comum: o PostgreSQL o compara **diferenciando maiúsculas de
minúsculas**.

- A aplicação compara o nome com `trim` e sem diferenciar caixa
  (`ServicoRepository.buscarPorNome`), então o caminho normal devolve **409**
  `SERVICO_NOME_DUPLICADO`.
- O repositório também traduz a violação de unicidade do banco (SQLSTATE
  `23505` no índice `Servico_nome_key`) para o mesmo 409, cobrindo a corrida
  entre duas requisições com o **mesmo texto**.
- **Limitação:** duas criações **simultâneas** com o mesmo nome escrito em
  caixas diferentes (`"Banho"` e `"banho"`) podem passar pelas duas checagens e
  gravar as duas linhas: a checagem da aplicação enxerga o banco ainda vazio e
  o índice único não considera os dois valores iguais. Não há 500 nesse caso;
  o efeito é a duplicidade semântica.

**Correção futura (sem migration agora):** índice único funcional sobre
`lower("nome")`, por exemplo
`CREATE UNIQUE INDEX ... ON "Servico" (lower("nome"))`, mantendo a checagem da
aplicação para o 409 amigável. Não implementar até a decisão do produto.

---

## 11. Dívida conhecida — três error handlers quase idênticos

Serviços, Clientes e Animais têm, cada um, um `mapearErro<Modulo>` + middleware
com o mesmo envelope, o mesmo `details[]` e a mesma regra de 500. O handler de
Serviços foi criado assim de propósito, para não alterar os outros módulos
nesta tarefa.

**Dívida registrada:** três error handlers quase idênticos; extrair um
compartilhado no futuro (mapeamento base + extensões por módulo), em commit
separado e com os testes dos três módulos verdes.

Até lá, `src/index.ts` registra cada middleware **só no prefixo do seu módulo**
(`/animais`, `/clientes` e `/servicos`), então um erro de Serviços nunca passa
pelo handler de Clientes/Animais, e vice-versa.
