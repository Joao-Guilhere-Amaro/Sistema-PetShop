# Contrato de API — Funcionários

> **Status:** contrato **aprovado em 2026-12-15** com os ajustes D1–D6 (seção 8).
> Fase 2 em andamento: Passos 1 e 2 entregues (portas, DTOs, casos de uso e
> testes em memória); rotas, Zod, banco e OpenAPI ainda não existem. Este
> arquivo é a fonte de verdade para o restante da Fase 2.
>
> **Escopo:** os endpoints 1 a 5 do trecho de endpoints enviado. O endpoint 6
> (`GET /funcionarios/:id/agendamentos`) fica no contrato como **implementação
> posterior**, porque depende do módulo Agendamentos.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/20-usuarios.prisma` — model `Funcionario`
>   (linhas 56-77) e model `User` (linhas 26-47). O projeto usa contrato modular
>   em `prisma/contract/*.prisma` (glob em `prisma.config.ts`); **não existe
>   `prisma/schema.prisma`**.
> - Tipos gerados: `prisma/contract.d.ts` (`public_Funcionario` em 939-956;
>   codecs em 6313-6374), emitidos por `prisma contract emit`.
> - Modelos auxiliares: `prisma/contract/40-servicos.prisma` (`Agendamento`,
>   `AgendamentoServico`, `StatusAgendamento`), `prisma/contract/70-vendas.prisma`
>   (`Venda`).
> - Domain de comportamento: `src/domain/funcionario/funcionario.ts`,
>   `errors.ts`, `status-funcionario.ts` e validadores em `src/domain/shared/`.
> - Autorização: `src/modules/auth/domain/permissoes.ts` e `politicas.ts`;
>   guard `autorizar(recurso, ação)` em `src/modules/auth/http/auth.middleware.ts:107`.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O que o trecho de endpoints sugere e o Prisma não tem está na seção 6.
> Nenhuma coluna, tabela ou migration nova.
>
> **Decisões D1–D6 aprovadas** (seção 8). Resta uma lacuna de implementação em
> D4: o guard `autorizar(recurso, ação)` decide pela matriz, e a matriz concede
> `funcionarios:ler` a `TOSADOR`/`VETERINARIO`. Detalhe na §1.4 e na pendência 5
> da §8 — bloqueia o Passo 4 (rotas).

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` |
| Rotas | substantivo no plural, em português e kebab-case (`/funcionarios`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas e horas | ISO 8601 com fuso (`2026-12-12T13:57:18.000Z`) |
| Datas de calendário | `YYYY-MM-DD` (`admissao`, `desligamento`) |
| Decimais | string decimal com ponto e a escala da coluna (`"12.50"`), na entrada e na saída |
| IDs | inteiro positivo (`Funcionario.id` é `Int`) |
| CPF e telefone | entrada só com dígitos, sem máscara |

O codec do contrato confirma o formato de cada coluna
(`prisma/contract.d.ts:6313-6374`): `admissao` e `desligamento` são
`pg/date-string@1` (data de calendário), `comissao` é `pg/numeric@1` com
`precision: 5, scale: 2`, e `createdAt`/`updatedAt` são
`pg/timestamptz-date@1` com `precision: 3`.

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
    "details": [{ "field": "comissao", "message": "Comissão inválida." }]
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
- Autenticado sem permissão → **403** `SEM_PERMISSAO`.
- A decisão vem da matriz única em `src/modules/auth/domain/permissoes.ts`
  (recurso `funcionarios`, linhas 91-100); cada rota declara
  `autorizar("funcionarios", ação)`. Controller e caso de uso não comparam papel.
- Papéis por endpoint (**pedido desta tarefa** — ver D4):

| Endpoint | Ação | Papéis permitidos |
|---|---|---|
| `GET /api/v1/funcionarios` | `ler` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `GET /api/v1/funcionarios/:id` | `ler` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /api/v1/funcionarios` | `criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/funcionarios/:id` | `editar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/funcionarios/:id/status` | `desativar` | `ADMIN`, `GERENTE` |
| `GET /api/v1/funcionarios/:id/agendamentos` | `ler` | `ADMIN`, `GERENTE`, `ATENDENTE` |

`TOSADOR` e `VETERINARIO` ficam **sem acesso** nesta versão: a regra "só o
próprio registro" depende do vínculo com `User` e está registrada como pendência
(seção 8).

> **Divergência com a matriz (D4 aprovado).** A matriz implementada
> (`src/modules/auth/domain/permissoes.ts:91-100`) concede `funcionarios:ler` a
> `TOSADOR`/`VETERINARIO` com `somenteOProprio`, e o guard
> `autorizar(recurso, ação)` (`src/modules/auth/http/auth.middleware.ts:107-121`)
> decide **apenas** pela célula da matriz (`pode(...)`). Com o guard atual os
> dois papéis passariam no `GET` e receberiam **200**, não 403. Expressar a
> tabela acima exige alterar `permissoes.ts` (proibido por decisão) ou criar um
> guard novo no módulo de auth (módulo pronto). **Registrado como bloqueio do
> Passo 4**, resolvido só com a sua autorização.

- A instalação é **single-tenant**: `Empresa` guarda uma única linha e nenhuma
  tabela possui `empresaId` (`prisma/contract/10-empresa.prisma:5-9`;
  `grep -rn empresaId prisma/contract/` só encontra o comentário em
  `90-configuracoes.prisma:7`). `empresaId` enviado pelo cliente é campo
  desconhecido → 400.
- Não se revela existência de recurso sem permissão: recurso inexistente → 404,
  nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum (`ordem`, `ordenarPor`) fora da lista, data não parseável, `comissao` com mais de 2 casas ou não numérica |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: CPF inválido (dígito verificador), telefone inválido, nome fora de 2..120, `comissao` fora de 0..100, `desligamento` anterior a `admissao`, intervalo invertido (`admissaoDe > admissaoAte`) |

### 1.6 Sem exclusão lógica

O model `Funcionario` **não tem `deletedAt`** (`prisma/contract/20-usuarios.prisma:56-77`),
diferente de `Cliente`. Portanto:

- Não existe endpoint `DELETE /funcionarios/:id` no trecho de endpoints.
- Não há registro "logicamente excluído" a esconder; toda linha existe.
- Desativar (`ativo = false`) **não** apaga nada e não remove o funcionário das
  listagens: ele continua acessível por `id` e filtrável por `ativo`.
- O histórico (`Agendamento.funcionarioId`, `Venda.funcionarioId`) aponta para o
  funcionário com `onDelete: Restrict` (`prisma/contract/40-servicos.prisma:85`,
  `prisma/contract/70-vendas.prisma:36`), então apagar é bloqueado pelo banco.

### 1.7 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova. Renomear campo, tornar campo obrigatório, remover campo de
resposta ou mudar o significado de um campo exige nova versão (`/api/v2`).

---

## 2. Objeto `Funcionario` de saída

Todos os campos existem no model `Funcionario`
(`prisma/contract/20-usuarios.prisma:56-77`) e nos codecs gerados
(`prisma/contract.d.ts:939-956, 6313-6374`).

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Funcionario.id` (`:57`) |
| `nome` | string | não | texto livre, sem espaços nas bordas | 2..120 (`src/domain/shared/validacao.ts:10,24-33`) | `Funcionario.nome` (`:58`) |
| `cpf` | string | sim | somente dígitos, 11, dígitos verificadores válidos; único | exatamente 11 (`src/domain/shared/cpf.ts:9,17,55`) | `Funcionario.cpf` (`:59`, `@unique`) |
| `cargo` | string | sim | texto livre | ≤60 (proposto; banco não limita) | `Funcionario.cargo` (`:60`) |
| `telefone` | string | sim | somente dígitos: 10 (fixo) ou 11 (celular), DDD 11..99 | 10 ou 11 (`src/domain/shared/telefone.ts:60-68`) | `Funcionario.telefone` (`:61`) |
| `comissao` | string | não | decimal como string, 2 casas, `0.00`..`100.00` | `precision 5, scale 2` (`:63`); CHECK `:75` | `Funcionario.comissao` |
| `admissao` | string | sim | `YYYY-MM-DD` (data de calendário, sem hora) | — | `Funcionario.admissao` (`:64`) |
| `desligamento` | string | sim | `YYYY-MM-DD`; `>= admissao` quando ambas presentes (CHECK `:76`) | — | `Funcionario.desligamento` (`:65`) |
| `ativo` | boolean | não | `true` = em atividade; `false` = desligado/afastado | — | `Funcionario.ativo` (`:66`) |
| `possuiUsuario` | boolean | não | derivado: `userId != null`; **não** expõe `userId` | — | derivado de `Funcionario.userId` (`:67`) |
| `createdAt` | string | não | ISO 8601 UTC | — | mixin `Timestamps` (`prisma/contract/00-base.prisma:11-14`, aplicado em `:71`) |
| `updatedAt` | string | não | ISO 8601 UTC | — | idem |

**Não retornados:** `userId` e a relação `user` (dados de acesso pertencem ao
módulo Usuários; o wire só indica se há vínculo), `agendamentos` e `vendas`
(cada um tem rota própria ou fica em outro módulo), `senhaHash` (nem existe
neste model) e qualquer dado de auditoria.

**Campos sensíveis (decisão aprovada).** `cpf` e `comissao` **não** são
devolvidos ao papel `ATENDENTE`: as duas chaves são **omitidas do JSON** (não
saem como `null`). `ADMIN` e `GERENTE` recebem o objeto completo. O exemplo
abaixo é a visão de `ADMIN`/`GERENTE`.

**Não existe na entidade:** `email`, `salario`, `matricula`, `dataNascimento`,
`motivoDesligamento` — ver seção 6.

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Ana Paula Ribeiro",
    "cpf": "52998224725",
    "cargo": "Banhista",
    "telefone": "82999123401",
    "comissao": "12.50",
    "admissao": "2025-03-10",
    "desligamento": null,
    "ativo": true,
    "possuiUsuario": true,
    "createdAt": "2025-03-10T11:00:00.000Z",
    "updatedAt": "2026-12-12T14:10:02.000Z"
  },
  "message": "Funcionário encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/funcionarios`

Lista funcionários com busca, filtros e paginação.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `nome`, `cpf` (dígitos) e `cargo`, sem diferenciar maiúsculas/minúsculas | ≤120 (proposto) |
| `ativo` | boolean | não | `true` \| `false` | — |
| `cargo` | string | não | texto livre; igualdade sem diferenciar caixa | ≤60 (proposto) |
| `admissaoDe` | string | não | `YYYY-MM-DD`; `admissao >=` valor, inclusivo | — |
| `admissaoAte` | string | não | `YYYY-MM-DD`; `admissao <=` valor, inclusivo | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `admissao` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. Índices existentes cobrem os filtros
principais (`@@index([ativo])`, `@@index([nome])`,
`prisma/contract/20-usuarios.prisma:73-74`).

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 3,
      "nome": "Ana Paula Ribeiro",
      "cpf": "52998224725",
      "cargo": "Banhista",
      "telefone": "82999123401",
      "comissao": "12.50",
      "admissao": "2025-03-10",
      "desligamento": null,
      "ativo": true,
      "possuiUsuario": true,
      "createdAt": "2025-03-10T11:00:00.000Z",
      "updatedAt": "2026-12-12T14:10:02.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, `ordenarPor`/`ordem` fora do enum, data não parseável |
| 422 | `VALIDATION_ERROR` | `admissaoDe > admissaoAte` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `funcionarios:ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `GET /api/v1/funcionarios/:id`

Retorna um funcionário pelo identificador.

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto `Funcionario` da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Ana Paula Ribeiro",
    "cpf": "52998224725",
    "cargo": "Banhista",
    "telefone": "82999123401",
    "comissao": "12.50",
    "admissao": "2025-03-10",
    "desligamento": null,
    "ativo": true,
    "possuiUsuario": true,
    "createdAt": "2025-03-10T11:00:00.000Z",
    "updatedAt": "2026-12-12T14:10:02.000Z"
  },
  "message": "Funcionário encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `FUNCIONARIO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `funcionarios:ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/funcionarios`

Cria um funcionário.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto livre, sem espaços nas bordas | 2..120 | `Funcionario.nome` |
| `cpf` | string \| null | não | somente dígitos, 11, dígitos verificadores válidos; único | 11 | `Funcionario.cpf` |
| `cargo` | string \| null | não | texto livre | ≤60 (proposto) | `Funcionario.cargo` |
| `telefone` | string \| null | não | somente dígitos, 10 ou 11, DDD 11..99 | 10 ou 11 | `Funcionario.telefone` |
| `comissao` | string \| null | não | decimal como string com ponto, até 2 casas; default `"0.00"`; faixa `0`..`100` | `precision 5, scale 2` (`:63`) | `Funcionario.comissao` |
| `admissao` | string \| null | não | `YYYY-MM-DD` | — | `Funcionario.admissao` |

Regras de entrada:

- String vazia ou composta só de espaços em campo opcional é tratada como
  `null` (`src/domain/shared/validacao.ts:35-40`).
- `nome` não aceita `null` nem string vazia.
- `cpf`, `cargo`, `telefone`, `comissao` e `admissao` são **opcionais**, como o
  Prisma (`cpf String?`, `cargo String?`, `telefone String?`, `comissao` com
  default `0`, `admissao Date?`). O domain clássico também os trata como
  opcionais na criação (`src/domain/funcionario/funcionario.ts:100-118`).
- Campos rejeitados com 400 por não serem criáveis pelo cliente: `id`, `ativo`,
  `email`, `desligamento`, `userId`, `createdAt`, `updatedAt` e `empresaId`.
  `ativo` nasce `true` (default do Prisma `:66` e estado inicial do domain
  `src/domain/funcionario/funcionario.ts:112`).
- **`email` não é aceito** (D3): não existe coluna em `Funcionario`; o e-mail
  vive em `User.email` (`prisma/contract/20-usuarios.prisma:28`) e o vínculo
  pertence ao módulo Usuários. Enviar `email` aqui → 400 campo desconhecido.
- `comissao` fora de `0..100` → 422 (`ComissaoInvalidaError`,
  `src/domain/funcionario/funcionario.ts:232-242`; CHECK `:75`). O default
  `"0.00"` só vale quando o campo é **omitido**.
- `comissao` não textual (número JSON), sem ponto válido, com sinal ou com mais
  de 2 casas → 400 (forma); `comissao: null` também → 400.

**Resposta 201** (com header `Location: /api/v1/funcionarios/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Ana Paula Ribeiro",
    "cpf": "52998224725",
    "cargo": "Banhista",
    "telefone": "82999123401",
    "comissao": "12.50",
    "admissao": "2025-03-10",
    "desligamento": null,
    "ativo": true,
    "possuiUsuario": false,
    "createdAt": "2025-03-10T11:00:00.000Z",
    "updatedAt": "2025-03-10T11:00:00.000Z"
  },
  "message": "Funcionário criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `ativo`, `email`, `desligamento`, `userId`, `empresaId`), tipo errado, `nome` ausente |
| 409 | `FUNCIONARIO_CPF_DUPLICADO` | `cpf` já cadastrado em **qualquer** funcionário, ativo ou desligado (índice único `Funcionario.cpf`, `:59`) — ver D1 |
| 422 | `VALIDATION_ERROR` | CPF inválido, telefone inválido, nome fora de 2..120, `comissao` fora de 0..100 |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `funcionarios:criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

> **Unicidade de CPF (proposta D1).** `Funcionario.cpf` é `@unique` global
> (`:59`), não índice parcial como o do `Cliente` (`30-clientes.prisma:65`).
> Logo o banco já proíbe reaproveitar o CPF de um funcionário desligado. O
> contrato segue o banco: **409 `FUNCIONARIO_CPF_DUPLICADO` também entre
> desligados**. Permitir reuso exigiria trocar a restrição por índice parcial
> (`WHERE cpf IS NOT NULL AND ativo`), o que é migration — fora desta versão.

---

### 3.4 `PATCH /api/v1/funcionarios/:id`

Atualiza parcialmente um funcionário.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST` (seção 3.3) — `nome`, `cpf`, `cargo`,
`telefone`, `comissao`, `admissao` — **todos opcionais**, mais `desligamento`
(`YYYY-MM-DD` \| `null`, **exclusivo desta rota**), com:

- Omitir um campo = não alterar.
- `null` limpa um campo opcional (`cpf`, `cargo`, `telefone`, `admissao`).
- `nome` não aceita `null`.
- `comissao: null` é **rejeitado com 400**: a coluna é `NOT NULL` com default `0`
  (`:63`); para zerar, envie `0`.
- **Imutáveis por esta rota (400):** `id`, `ativo` (use `PATCH /status`),
  `userId`, `createdAt`, `updatedAt`, `empresaId`, `email`.
- Corpo vazio (`{}`) → 400.
- **Único caminho para `desligamento` (D2 aprovado):** aceita `YYYY-MM-DD` ou
  `null`; data anterior à `admissao` que ficará vigente → 422; gravar
  `desligamento` não nulo em funcionário `ativo = true` → 422 (invariante
  "`desligamento` preenchido ⇒ `ativo = false`").
- `PATCH /status` nunca toca `desligamento`: para reativar, limpe-o aqui antes.

**Resposta 200:** envelope de recurso com o objeto `Funcionario` da seção 2
(atualizado).

```json
{
  "success": true,
  "data": {
    "id": 3,
    "nome": "Ana Paula Ribeiro",
    "cpf": "52998224725",
    "cargo": "Tosadora",
    "telefone": "82999123401",
    "comissao": "15.00",
    "admissao": "2025-03-10",
    "desligamento": null,
    "ativo": true,
    "possuiUsuario": true,
    "createdAt": "2025-03-10T11:00:00.000Z",
    "updatedAt": "2026-12-12T14:10:02.000Z"
  },
  "message": "Funcionário atualizado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, `comissao: null` |
| 404 | `FUNCIONARIO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `FUNCIONARIO_CPF_DUPLICADO` | novo `cpf` já pertence a outro funcionário |
| 422 | `VALIDATION_ERROR` | CPF, telefone, nome, `comissao` ou período inválidos; `desligamento` em funcionário ativo |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `funcionarios:editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `PATCH /api/v1/funcionarios/:id/status`

Altera a situação do funcionário (ativar/desligar). Não apaga dados: preserva o
histórico de agendamentos e vendas (`onDelete: Restrict`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = desligar | — |

`ativo` é o único campo de situação existente no Prisma (`:66`). O enum
`ATIVO`/`DESLIGADO` existe apenas no domain
(`src/domain/funcionario/status-funcionario.ts:2-5`) e **não** é aceito no wire.

A rota é **idempotente** (decisão herdada): se `ativo` já tem o valor pedido,
responde **200** com o estado atual e `updatedAt` inalterado, sem erro.
`FuncionarioJaDesligadoError` (`src/domain/funcionario/errors.ts:21-25`) existe
no domain mas não chega ao wire.

**Efeito sobre `desligamento` (D2 aprovado).** A rota altera **somente**
`ativo` e `updatedAt`; ela **nunca** grava nem limpa `desligamento`. A data de
desligamento só muda por `PATCH /:id`.

- `{ "ativo": true }` em funcionário com `desligamento` preenchido → **422**
  `VALIDATION_ERROR` com `details: [{ "field": "desligamento", ... }]`: limpe a
  data em `PATCH /:id` antes de reativar. O erro preserva a invariante
  "`desligamento` preenchido ⇒ `ativo = false`".
- `{ "ativo": false }` **não** preenche `desligamento` (fica como estava).
- Repetir o valor atual não toca `updatedAt` (idempotência).

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 3,
    "ativo": false,
    "updatedAt": "2026-12-12T14:20:00.000Z"
  },
  "message": "Funcionário desligado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano |
| 404 | `FUNCIONARIO_NAO_ENCONTRADO` | `id` inexistente |
| 422 | `VALIDATION_ERROR` | ativar funcionário com `desligamento` preenchido |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `funcionarios:desativar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não se aceita `motivo`: não existe coluna (`motivoDesligamento` é só do domain,
`src/domain/funcionario/funcionario.ts:46,190-192`). Ver seção 6.

> **Funcionário desligado em novos atendimentos (decisão herdada):** este módulo
> apenas **expõe** o estado (`ativo: false`). A barreira "não atribuir desligado
> a novo atendimento" fica no módulo Agendamentos
> (`FuncionarioDesligadoError` / `garantirAptoParaAtendimento`,
> `src/domain/funcionario/funcionario.ts:223-229`); nenhuma rota de Funcionários
> a executa.

> **Invariante `ativo` × `desligamento`.** `desligamento` não nulo exige
> `ativo = false`. Por isso a reativação só funciona depois de
> `PATCH /:id { "desligamento": null }`. Os dois erros de invariante usam
> `422 VALIDATION_ERROR` com `details` do campo, sem código novo.
>
> **Ordem obrigatória das chamadas (consequência de D2):**
> desligar = `PATCH /:id/status { "ativo": false }` **depois**
> `PATCH /:id { "desligamento": "AAAA-MM-DD" }`; reativar =
> `PATCH /:id { "desligamento": null }` **depois**
> `PATCH /:id/status { "ativo": true }`. Gravar a data com o funcionário ainda
> ativo devolve 422.

---

### 3.6 `GET /api/v1/funcionarios/:id/agendamentos` — implementação posterior

> **Implementação posterior:** contrato fechado; execução adiada até o módulo
> Agendamentos existir.

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; `Agendamento.inicio >=` valor, inclusivo | — |
| `ate` | string | não | ISO 8601; `Agendamento.inicio <=` valor, inclusivo | — |
| `status` | string | não | `AGENDADO` \| `CONFIRMADO` \| `EM_ANDAMENTO` \| `CONCLUIDO` \| `CANCELADO` \| `NAO_COMPARECEU` (`40-servicos.prisma:15-23`) | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `inicio` \| `createdAt`; default `inicio` | — |
| `ordem` | string | não | `asc` \| `desc`; default `desc` | — |

**Resposta 200:** lista de `Agendamento` com `funcionarioId = :id`
(`prisma/contract/40-servicos.prisma:72-92` e `:107-120`):

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `Agendamento.id` |
| `clienteId` | integer | não | inteiro positivo | `Agendamento.clienteId` |
| `animalId` | integer | não | inteiro positivo | `Agendamento.animalId` |
| `funcionarioId` | integer | sim | inteiro positivo | `Agendamento.funcionarioId` |
| `inicio` | string | não | ISO 8601 | `Agendamento.inicio` |
| `fim` | string | não | ISO 8601, `> inicio` (CHECK `:91`) | `Agendamento.fim` |
| `status` | string | não | enum de `StatusAgendamento` | `Agendamento.status` |
| `observacoes` | string | sim | texto livre | `Agendamento.observacoes` |
| `canceladoEm` | string | sim | ISO 8601 | `Agendamento.canceladoEm` |
| `motivoCancelamento` | string | sim | texto livre | `Agendamento.motivoCancelamento` |
| `itens[].servicoId` | integer | não | inteiro positivo | `AgendamentoServico.servicoId` |
| `itens[].precoAplicado` | string | não | decimal como string, 2 casas | `AgendamentoServico.precoAplicado` |
| `itens[].duracaoMinutos` | integer | não | `> 0` | `AgendamentoServico.duracaoMinutos` |
| `createdAt` | string | não | ISO 8601 | mixin `Timestamps` |
| `updatedAt` | string | não | ISO 8601 | mixin `Timestamps` |

**Erros:** 400 (`id`/query/`status` inválidos), 422 (`de > ate`),
404 `FUNCIONARIO_NAO_ENCONTRADO`, 401, 403, 500.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem. Clientes ramificam pelo `code`, nunca pela
`message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (seção 1.5) | exemplo do documento de endpoints |
| `FUNCIONARIO_NAO_ENCONTRADO` | 404 | `id` inexistente | `src/domain/funcionario/errors.ts:39-43` |
| `FUNCIONARIO_CPF_DUPLICADO` | 409 | `cpf` já cadastrado, inclusive em desligado | índice único `prisma/contract/20-usuarios.prisma:59`; SQLSTATE `23505` traduzido na infra |
| `FUNCIONARIO_DESLIGADO` | 422 | reservado; **nenhuma rota deste módulo o emite** (a barreira é de Agendamentos) | `src/domain/funcionario/errors.ts:15-19` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | `src/modules/auth/http/auth.middleware.ts:32` |
| `SEM_PERMISSAO` | 403 | autenticado sem a célula `funcionarios:*` | `src/modules/auth/http/auth.middleware.ts:45` |
| `ERRO_INTERNO` | 500 | falha inesperada; sem detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.details` é `[{ "field": string, "message": string }]`, presente apenas
  quando há campo identificável (400/422).
- Nenhum 5xx revela stack, SQL ou nome de host.
- `204` não é usado: nenhuma rota do módulo devolve corpo vazio.
- `PATCH /funcionarios/:id/status` é idempotente: repetir o valor atual responde
  200, não 409.
- `FUNCIONARIO_CPF_DUPLICADO` responde sempre `"Já existe um funcionário com
  este CPF."` — não revela nome, `id` nem se o registro é ativo ou desligado
  (D1 aprovado).
- A invariante `ativo` × `desligamento` não tem código próprio: sai como
  `422 VALIDATION_ERROR` com `details: [{ "field": "desligamento" }]`.
- **Privacidade:** CPF, telefone e e-mail nunca vão para log. A implementação
  deve mascarar esses campos no log de requisição (`cpf: "***"`), e a mensagem
  de erro de CPF duplicado não ecoa o CPF recebido.

---

## 5. Rastreabilidade das rotas

| Trecho de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /funcionarios` | `GET /api/v1/funcionarios` | coleção de funcionários | pronto para implementar |
| `GET /funcionarios/:id` | `GET /api/v1/funcionarios/:id` | funcionário | pronto para implementar |
| `POST /funcionarios` | `POST /api/v1/funcionarios` | funcionário | pronto para implementar (sem `email`) |
| `PATCH /funcionarios/:id` | `PATCH /api/v1/funcionarios/:id` | funcionário | pronto para implementar |
| `PATCH /funcionarios/:id/status` | `PATCH /api/v1/funcionarios/:id/status` | situação do funcionário | pronto para implementar |
| `GET /funcionarios/:id/agendamentos` | `GET /api/v1/funcionarios/:id/agendamentos` | agenda do funcionário | implementação posterior |

Não há módulo `src/modules/funcionarios/` nem contrato anterior para este
recurso; o único código existente é o domain clássico (`src/domain/funcionario/`)
e a porta antiga `src/domain/ports/funcionario-repository.ts` (3 métodos,
`id: string`), que **não** será reaproveitada.

---

## 6. Sugerido pelo trecho de endpoints (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento ou do
domain clássico que **não tem coluna** no contrato Prisma.

| Item | Onde aparece | Situação no Prisma | Decisão proposta |
|---|---|---|---|
| `email` | `POST /funcionarios` ("Nome, CPF, telefone, email e dados profissionais") | não existe em `Funcionario`; só em `User.email` (`20-usuarios.prisma:28`), e o vínculo funcionário↔usuário pertence ao módulo Usuários | rejeitar com 400 como campo desconhecido; criar/vincular usuário é do módulo Usuários. Saída também não expõe e-mail. **D3 aprovado** |
| `status` `ATIVO`/`DESLIGADO` | domain (`status-funcionario.ts:2-5`) e `PATCH /:id/status` | não há coluna `status`; há `ativo Boolean` (`:66`) | wire usa `{ "ativo": boolean }`; enum fica interno no domain |
| `motivoDesligamento` | domain (`funcionario.ts:46,190-192,219`) | sem coluna | não haverá coluna (decisão herdada: desativação sem motivo) |
| `desligadoEm` explícito no body | domain `desligar(data, motivo)` | só `desligamento Date?` (`:65`); data é gravada pelo backend | cliente não envia `desligamento` no `POST` (só no `PATCH /:id`, em `YYYY-MM-DD`) |
| "dados profissionais" genéricos | `POST /funcionarios` | só existem `cargo`, `comissao`, `admissao`, `desligamento` | `salário`, `matrícula`, `jornada`, `CTPS`, `PIS` etc. **não existem**: fora desta versão |
| `empresaId` | regra "não aceitar `empresaId` do frontend" | não existe em nenhuma tabela; instalação single-tenant (`10-empresa.prisma:5-9`) | rejeitar como campo desconhecido (400); não criar coluna |
| vínculo com usuário no body | `POST`/`PATCH` "dados profissionais" | `userId Int? @unique` existe (`:67`), mas o vínculo é do módulo Usuários (`src/modules/auth/domain/politicas.ts:173-177`) | wire só expõe `possuiUsuario` (derivado); body rejeita `userId` |
| `id` como string | domain `validarId` (`src/domain/shared/validacao.ts:17-22`) | `Funcionario.id` é `Int` (`:57`) | wire usa inteiro; o adaptador converte |
| CPF único só entre ativos | intenção de reuso de CPF de desligado | `@unique` global, sem índice parcial (`:59`) | 409 também entre desligados; reuso exigiria migration. **D1 aprovado** |
| `DELETE /funcionarios/:id` | lista de códigos inclui 204 | sem `deletedAt`; `onDelete: Restrict` em Agendamento/Venda | fora de escopo: sem exclusão |
| `204 No Content` | lista de códigos do documento | nenhuma rota do módulo devolve corpo vazio | documentado como não usado |
| `salario`/histórico de cargos | "dados profissionais" | sem coluna e sem tabela | fora desta versão |

---

## 7. Divergências entre o domain clássico e o Prisma

Resumo para quem for implementar os adaptadores:

| Domain (`src/domain/funcionario/`) | Prisma (`prisma/contract/20-usuarios.prisma:56-77`) |
|---|---|
| `id: string` (`validacao.ts:17-22`) | `id Int` |
| `status` `ATIVO`/`DESLIGADO` (`status-funcionario.ts:2-5`) | `ativo boolean` |
| `motivoDesligamento: string \| null` (`funcionario.ts:46,82`) | não existe |
| `desligamento: Date \| null` | `desligamento` codec `pg/date-string@1` (string `YYYY-MM-DD`) |
| `comissao: number` | `Decimal(5,2)` exposto como string (`prisma/contract.d.ts:6327-6334`) |
| `usuarioId: string \| null` | `userId Int? @unique` |
| `criadoEm` / `atualizadoEm` | `createdAt` / `updatedAt` |
| `cpf`, `nome`, `telefone` já normalizados (objetos de valor) | colunas `String` cruas |
| `criar` sempre nasce `ATIVO` (`funcionario.ts:112`) | `ativo` default `true` (`:66`) |
| `desligar` recusa data < admissão (`:210-215`) | CHECK `desligamento >= admissao` (`:76`) reforça no banco |
| `vincularUsuario` único caminho do vínculo (`:194-201`) | `userId @unique` (`:67`) + `onDelete: SetNull` (`:68`) |

O domain é a camada de regra: ele não conhece `possuiUsuario`, `createdAt` nem
`updatedAt`. A tradução `ativo` ⇄ `status`, a idempotência de `PATCH /status` e a
derivação de `possuiUsuario` ficam na Application.

---

## 8. Decisões, fora de escopo e pendências

### Decisões aprovadas (2026-12-15)

1. **Autorização (D4):** `ADMIN`/`GERENTE` em tudo; `ATENDENTE` só nos `GET`;
   `TOSADOR`/`VETERINARIO` → 403. Não alterar `permissoes.ts` nem módulos
   prontos; a divergência com a matriz fica registrada como pendência.
2. **CPF duplicado (D1):** 409 `FUNCIONARIO_CPF_DUPLICADO`, inclusive entre
   desligados, sem revelar de quem é o CPF.
3. **`desligamento` (D2):** `PATCH /status` altera só `ativo` e nunca toca
   `desligamento`; `desligamento` muda apenas por `PATCH /:id` (`YYYY-MM-DD` ou
   `null`, não anterior à admissão). `ativo = true` com `desligamento`
   preenchido → 422.
4. **`email` (D3):** 400 como campo desconhecido no `POST` e no `PATCH`.
5. **`comissao` (D5):** string decimal na entrada e na saída, `0..100`, até 2
   casas.
6. **Limites (D6):** `cargo` ≤60, `busca` ≤120.
7. **Campos sensíveis (extra):** `ATENDENTE` **não** recebe `cpf` nem `comissao`
   (chaves omitidas do JSON); `ADMIN`/`GERENTE` recebem o objeto completo.
8. **Privacidade:** CPF, telefone e e-mail nunca em log; mascarar no log de
   requisição.
9. `PATCH /funcionarios/:id/status` idempotente: repetir o valor atual → 200.
10. Desativação sem motivo e sem coluna nova; sem `DELETE`; sem migration.
11. Zod valida forma (400); domain valida regra (422).
12. `PATCH /:id` rejeita com 400 `id`, `ativo`, `userId`, `createdAt`,
    `updatedAt`, `empresaId` e `email`.
13. Endpoints 1–5 implementáveis; endpoint 6 (agendamentos) posterior.
14. Só campos do Prisma para "dados profissionais".
15. Funcionário desligado: este módulo só expõe o estado; a barreira de
    atribuição fica em Agendamentos.
16. Autorização declarada por endpoint via `autorizar("funcionarios", ação)` —
    sujeita ao bloqueio abaixo.
17. **Projeção:** a decisão 7 é aplicada por uma opção explícita
    `incluirDadosSensiveis` nos casos de uso de leitura (Passo 2); o controller
    (Passo 4) a deriva do papel autenticado. O DTO nunca expõe `userId`.

### Bloqueio do Passo 4 — D4 (precisa da sua autorização)

O guard existente não expressa a tabela da §1.4 sem alterar código de módulo
pronto:

- `autorizar(recurso, ação)` (`src/modules/auth/http/auth.middleware.ts:107-121`)
  decide por `pode(papel, recurso, acao)`, que lê **só** a matriz.
- A célula `funcionarios.ler` (`src/modules/auth/domain/permissoes.ts:91-100`)
  lista `TOSADOR` e `VETERINARIO` com `somenteOProprio`.
- Logo, `GET /api/v1/funcionarios` com o guard atual devolveria **200** para os
  dois papéis, não o **403** aprovado.

Opções (nenhuma aplicada):

1. Remover `TOSADOR`/`VETERINARIO` de `funcionarios.ler` — altera
   `permissoes.ts` e provavelmente `src/modules/auth/domain/__tests__/permissoes.spec.ts`;
2. Criar um guard novo no módulo de auth (ex.: `autorizarPapeis([...])`) — código
   novo em módulo pronto;
3. Manter a matriz e aceitar que os dois papéis leiam o próprio registro —
   muda o contrato e a decisão 1.

Enquanto não houver decisão, os Passos 3 e 4 não devem começar pela camada HTTP.

### Fora de escopo desta versão

Passos 3 a 7 da Fase 2 (repositório Prisma, Zod/controller/rotas, mapeamento de
erros, composition root, OpenAPI), migrations, alteração do contrato Prisma,
módulo Agendamentos, vínculo com Usuários, exclusão, relatórios e auditoria de
alterações.

### Pendências (não bloqueiam o contrato)

1. **"Só o próprio registro"** para `TOSADOR`/`VETERINARIO` depende de
   `Funcionario.userId` ⇄ `Principal.usuarioId`; hoje a matriz tem a regra
   (`politicas.ts:138-164`), mas o contrato desta versão não a usa (ver bloqueio
   D4).
2. **Convergência de portas:** a porta antiga
   `src/domain/ports/funcionario-repository.ts` (`id: string`,
   `buscarPorId`/`buscarPorUsuarioId`/`salvar`) atende
   `CriarAgendamentoService`, `IniciarAtendimentoService` e
   `VincularUsuarioAoFuncionarioService`. O módulo novo tem **porta local** em
   `src/modules/funcionarios/application/ports/funcionario-repository.ts`
   (`id: number`, com listagem e atualização); nada do módulo novo importa a
   porta antiga. Convergência fica para tarefa futura.
3. **Vínculo com Usuários:** quando esse módulo expor o vínculo, `possuiUsuario`
   pode virar `usuarioId` — hoje não vaza identificador de usuário.
4. **Máscara de CPF:** `cpf` sai completo para `ADMIN`/`GERENTE` e é omitido para
   `ATENDENTE`. Não há máscara parcial (`***.982.247-**`); se o produto quiser
   mascarar até para `ADMIN`, é mudança de contrato.
