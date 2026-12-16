# Contrato de API — Fornecedores

> **Status:** contrato aprovado e implementado (Fase 2 completa, passos 1–7):
> porta, DTOs, casos de uso, repositório Prisma, Zod/controller/rotas,
> mapeamento de erros, composition root e OpenAPI. O endpoint 6
> (`GET /fornecedores/:id/compras`) segue como **implementação posterior**,
> dependente do módulo Compras.
>
> **Escopo:** os endpoints 1 a 5 do módulo Fornecedores (listar, buscar, criar,
> atualizar, alterar situação). O endpoint `GET /fornecedores/:id/compras` fica
> como **implementação posterior** (depende do módulo Compras). A associação
> produto ↔ fornecedor pertence ao módulo Produtos e está fora daqui.
>
> **Onde o módulo vive:** `src/modules/produtos/fornecedores/` (decisão do
> usuário nesta tarefa). O módulo **não** altera `src/modules/produtos/domain/`
> (tipos derivados do Prisma) nem o agregado clássico
> `src/domain/fornecedor/` — ambos seguem intactos.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/50-produtos.prisma` — model `Fornecedor`
>   (linhas 54-83). O projeto usa contrato modular em `prisma/contract/*.prisma`
>   (glob em `prisma.config.ts`); **não existe `prisma/schema.prisma`**.
> - Modelos auxiliares: `prisma/contract/60-compras.prisma` (`Compra`,
>   `StatusCompra`, linhas 15-43).
> - Domain de comportamento: `src/domain/fornecedor/fornecedor.ts`,
>   `src/domain/fornecedor/errors.ts`,
>   `src/domain/fornecedor/status-fornecedor.ts` e validadores de
>   `src/domain/shared/` (`cnpj.ts`, `cpf.ts`, `email.ts`, `telefone.ts`,
>   `validacao.ts`).
> - Tipos já derivados do Prisma: `src/modules/produtos/domain/fornecedor.entity.ts`
>   (`FornecedorData`, `FornecedorProps`).
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento (criar ativo, desativar sem
> apagar, erros, limites de validação). Tudo o que o documento de endpoints
> sugere e o Prisma não tem está listado na seção 6.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts`) |
| Rotas | substantivo no plural, em português e kebab-case (`/fornecedores`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-15T13:57:18.000Z`) |
| Decimais | não há campo decimal neste módulo |
| IDs | inteiro positivo (`Fornecedor.id` é `Int`) |
| Documento | wire `documento`: entrada só com dígitos, sem máscara (11 = CPF, 14 = CNPJ); a coluna se chama `cnpj` (ver seção 6); saída só com dígitos |
| Telefone | entrada só com dígitos, sem máscara (10 fixo / 11 celular); saída só com dígitos |
| CEP | entrada só com dígitos (8); saída formatada `00000-000` (coluna é `varchar(9)`) |
| UF | 2 letras maiúsculas (`AL`, `SP`) |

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
    "details": [{ "field": "documento", "message": "Documento inválido." }]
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
  expirada → **401** `NAO_AUTENTICADO` (`src/modules/auth/http/auth.middleware.ts:32-43`).
- Usuário autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`
  (`src/modules/auth/http/auth.middleware.ts:45-56`).
- Cada rota declara a célula (recurso, ação) via `autorizar(...)`
  (`src/modules/auth/http/auth.middleware.ts:107-122`); não há `if` de papel no
  controller.
- O recurso `fornecedores` **ainda não existe** em `RECURSOS`
  (`src/modules/auth/domain/permissoes.ts:36-44`) nem na
  `MATRIZ_DE_PERMISSOES` (`:77-125`). A célula aprovada nesta tarefa:

| Endpoint | Célula | Papéis (aprovados) |
|---|---|---|
| `GET /api/v1/fornecedores` | `fornecedores.ler` | `ADMIN`, `GERENTE` |
| `GET /api/v1/fornecedores/:id` | `fornecedores.ler` | `ADMIN`, `GERENTE` |
| `POST /api/v1/fornecedores` | `fornecedores.criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/fornecedores/:id` | `fornecedores.editar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/fornecedores/:id/status` | `fornecedores.editar` | `ADMIN`, `GERENTE` |

- Os demais papéis (`ATENDENTE`, `TOSADOR`, `VETERINARIO`) recebem **403** em
  todas as cinco rotas. `PATCH /status` usa `editar` (mesma decisão de Clientes,
  `src/modules/clientes/http/cliente.routes.ts:26-35`), não `desativar`.
- A alteração da matriz é **aditiva** e vai em **commit separado**
  (`feat(auth): adiciona permissoes de fornecedores`). Nenhuma célula existente
  muda. O tipo `Recurso` deriva de `RECURSOS`, então a nova célula é exigida pelo
  `satisfies Record<Recurso, …>` (`src/modules/auth/domain/permissoes.ts:125`).
- A instalação é **single-tenant**: `Empresa` guarda uma única linha e nenhuma
  tabela possui `empresaId` (`prisma/contract/10-empresa.prisma:4-10`). Não há
  escopo por empresa a validar; `empresaId` enviado pelo cliente é campo
  desconhecido e resulta em 400.
- Não se revela existência de recurso sem permissão: recurso inexistente → 404,
  nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum fora da lista, data não parseável, texto acima do limite de aplicação, documento/telefone/CEP com máscara |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: documento sem dígito verificador válido, e-mail inválido, telefone/DDD inválido, `razaoSocial` fora de 2..120, UF diferente de 2 letras, CEP diferente de 8 dígitos, `criadoDe > criadoAte` |

O Zod (`http/fornecedor.schemas.ts`) cobre só forma e formato (400). As regras de
negócio ficam em `domain/fornecedor.validacao.ts` e respondem 422 — mesmo padrão
de `src/modules/clientes/domain/cliente.validacao.ts:21-31`.

### 1.6 Situação, desativação e exclusão

`Fornecedor` **não tem `deletedAt`** (`prisma/contract/50-produtos.prisma:59-83`):

- Não existe endpoint `DELETE /fornecedores/:id` no documento de endpoints.
- Desativar (`ativo = false`) **não** apaga nem esconde o registro: o histórico de
  compras e despesas é preservado (comentário do contrato em
  `prisma/contract/50-produtos.prisma:56-58`).
- Registros inativos **aparecem** na listagem por padrão; `ativo=false` filtra.
- Não há exclusão lógica, então 404 significa apenas `id` inexistente.
- A barreira "fornecedor inativo não participa de nova compra" é do módulo
  Compras (`garantirAtivo`, `src/domain/fornecedor/fornecedor.ts:172-178`). Este
  módulo só expõe o estado.

### 1.7 Dados pessoais e logs

Documento (CNPJ/CPF), telefone e e-mail **nunca** vão para log:

- nada do módulo registra corpo de requisição, query ou resposta;
- mensagens de erro são textos fixos do contrato, sem interpolar valores do
  cliente (precedente em `src/modules/clientes/http/cliente-error-handler.ts:68-100`);
- 500 responde `ERRO_INTERNO` sem detalhe técnico nem dado de entrada.

### 1.8 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova, não altera nada existente. Renomear campo, tornar campo
obrigatório, remover campo de resposta ou mudar o significado de um campo exige
nova versão (`/api/v2`) e período de convivência.

---

## 2. Objeto `Fornecedor` de saída

Todos os campos abaixo existem no model `Fornecedor`
(`prisma/contract/50-produtos.prisma:59-83`) e são derivados em
`src/modules/produtos/domain/fornecedor.entity.ts`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Fornecedor.id` |
| `razaoSocial` | string | não | texto livre, sem espaços nas bordas | 2..120 (`src/domain/shared/validacao.ts:10,24-33`) | `Fornecedor.razaoSocial` |
| `nomeFantasia` | string | sim | texto livre | ≤120 (aprovado; banco não limita) | `Fornecedor.nomeFantasia` |
| `documento` | string | sim | somente dígitos: 11 (CPF) ou 14 (CNPJ), com dígitos verificadores válidos no domain | 11 ou 14 dígitos | `Fornecedor.cnpj` (coluna mantém o nome `cnpj`; ver seção 6) |
| `inscricaoEstadual` | string | sim | texto livre; trim e vazio → `null`; sem regra semântica | ≤20 (aprovado) | `Fornecedor.inscricaoEstadual` |
| `email` | string | sim | minúsculo, `local@dominio.tld` | ≤254 no total, ≤64 na parte local (`src/domain/shared/email.ts:3-5,49-55`) | `Fornecedor.email` |
| `telefone` | string | sim | somente dígitos: 10 (fixo) ou 11 (celular), DDD 11..99 | 10 ou 11 dígitos (`src/domain/shared/telefone.ts:60-68`) | `Fornecedor.telefone` |
| `logradouro` | string | sim | texto livre | ≤255 (aprovado; banco não limita) | `Fornecedor.logradouro` |
| `numero` | string | sim | texto livre; aceita `"s/n"` (é `String` no Prisma) | ≤20 (aprovado) | `Fornecedor.numero` |
| `complemento` | string | sim | texto livre | ≤120 (aprovado) | `Fornecedor.complemento` |
| `bairro` | string | sim | texto livre | ≤120 (aprovado) | `Fornecedor.bairro` |
| `cidade` | string | sim | texto livre | ≤120 (aprovado) | `Fornecedor.cidade` |
| `uf` | string | sim | 2 letras maiúsculas (`AL`, `SP`) | exatamente 2 (`length: 2` no contrato, `:72`) | `Fornecedor.uf` |
| `cep` | string | sim | `00000-000` | exatamente 9 (`length: 9` no contrato, `:73`) | `Fornecedor.cep` |
| `observacoes` | string | sim | texto livre | ≤1000 (aprovado) | `Fornecedor.observacoes` |
| `ativo` | boolean | não | `true` = ativo; `false` = inativo | — | `Fornecedor.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Fornecedor.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Fornecedor.updatedAt` |

**Não retornados:** relações `produtos`, `compras` e `despesas` (cada uma tem
rota própria: Compras e Despesas são módulos posteriores; o vínculo
produto ↔ fornecedor é do módulo Produtos). Nenhum dado de auditoria.

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 12,
    "razaoSocial": "Distribuidora Pet Alimentos Ltda",
    "nomeFantasia": "Pet Alimentos",
    "documento": "11222333000181",
    "inscricaoEstadual": "123456789",
    "email": "comercial@petalimentos.com.br",
    "telefone": "82999123401",
    "logradouro": "Rodovia BR-104",
    "numero": "2500",
    "complemento": "Galpão 3",
    "bairro": "Tabuleiro do Martins",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57081-000",
    "observacoes": "Entrega às terças.",
    "ativo": true,
    "createdAt": "2026-12-15T13:57:18.000Z",
    "updatedAt": "2026-12-15T13:57:18.000Z"
  },
  "message": "Fornecedor encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/fornecedores`

Lista fornecedores com busca, filtros e paginação.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `razaoSocial`, `nomeFantasia`, `email`, `telefone` e o documento (coluna `cnpj`, só dígitos), sem diferenciar maiúsculas/minúsculas | ≤120 (aprovado) |
| `ativo` | boolean | não | `true` \| `false` | — |
| `uf` | string | não | 2 letras; comparado em maiúsculas | 2 |
| `cidade` | string | não | texto livre, comparação exata sem diferenciar caixa | ≤120 (aprovado) |
| `criadoDe` | string | não | ISO 8601; `createdAt >=` valor | — |
| `criadoAte` | string | não | ISO 8601; `createdAt <=` valor | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `razaoSocial` \| `createdAt`; default `razaoSocial` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. A ordenação usa `id` como desempate final.
`razaoSocial` e `ativo` têm índice (`prisma/contract/50-produtos.prisma:81-82`).

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 12,
      "razaoSocial": "Distribuidora Pet Alimentos Ltda",
      "nomeFantasia": "Pet Alimentos",
      "documento": "11222333000181",
      "inscricaoEstadual": "123456789",
      "email": "comercial@petalimentos.com.br",
      "telefone": "82999123401",
      "logradouro": "Rodovia BR-104",
      "numero": "2500",
      "complemento": "Galpão 3",
      "bairro": "Tabuleiro do Martins",
      "cidade": "Maceió",
      "uf": "AL",
      "cep": "57081-000",
      "observacoes": "Entrega às terças.",
      "ativo": true,
      "createdAt": "2026-12-15T13:57:18.000Z",
      "updatedAt": "2026-12-15T13:57:18.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, `ordenarPor`/`ordem` fora do enum, data não parseável |
| 422 | `VALIDATION_ERROR` | `criadoDe > criadoAte` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `fornecedores.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `GET /api/v1/fornecedores/:id`

Retorna um fornecedor pelo identificador.

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto `Fornecedor` da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 12,
    "razaoSocial": "Distribuidora Pet Alimentos Ltda",
    "nomeFantasia": "Pet Alimentos",
    "documento": "11222333000181",
    "inscricaoEstadual": "123456789",
    "email": "comercial@petalimentos.com.br",
    "telefone": "82999123401",
    "logradouro": "Rodovia BR-104",
    "numero": "2500",
    "complemento": "Galpão 3",
    "bairro": "Tabuleiro do Martins",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57081-000",
    "observacoes": "Entrega às terças.",
    "ativo": true,
    "createdAt": "2026-12-15T13:57:18.000Z",
    "updatedAt": "2026-12-15T13:57:18.000Z"
  },
  "message": "Fornecedor encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `FORNECEDOR_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `fornecedores.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/fornecedores`

Cria um fornecedor. Nasce **ativo** (`ativo` é default no Prisma,
`prisma/contract/50-produtos.prisma:75`) e não aceita `ativo` no corpo.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `razaoSocial` | string | **sim** | texto livre, sem espaços nas bordas | 2..120 | `Fornecedor.razaoSocial` |
| `nomeFantasia` | string \| null | não | texto livre | ≤120 (aprovado) | `Fornecedor.nomeFantasia` |
| `documento` | string \| null | não | somente dígitos (11 CPF ou 14 CNPJ), sem máscara, com dígitos verificadores válidos; único entre todos os fornecedores, inclusive inativos | 11 ou 14 | `Fornecedor.cnpj` |
| `inscricaoEstadual` | string \| null | não | texto livre | ≤20 (aprovado) | `Fornecedor.inscricaoEstadual` |
| `email` | string \| null | não | `local@dominio.tld`, normalizado para minúsculo | ≤254 (local ≤64) | `Fornecedor.email` |
| `telefone` | string \| null | não | somente dígitos, 10 (fixo) ou 11 (celular), DDD 11..99 | 10 ou 11 | `Fornecedor.telefone` |
| `logradouro` | string \| null | não | texto livre | ≤255 (aprovado) | `Fornecedor.logradouro` |
| `numero` | string \| null | não | texto livre; aceita `"s/n"` | ≤20 (aprovado) | `Fornecedor.numero` |
| `complemento` | string \| null | não | texto livre | ≤120 (aprovado) | `Fornecedor.complemento` |
| `bairro` | string \| null | não | texto livre | ≤120 (aprovado) | `Fornecedor.bairro` |
| `cidade` | string \| null | não | texto livre | ≤120 (aprovado) | `Fornecedor.cidade` |
| `uf` | string \| null | não | 2 letras maiúsculas | 2 | `Fornecedor.uf` |
| `cep` | string \| null | não | somente dígitos (8), sem máscara; normalizado para `00000-000` | 8 | `Fornecedor.cep` |
| `observacoes` | string \| null | não | texto livre | ≤1000 (aprovado) | `Fornecedor.observacoes` |

Regras de entrada:

- String vazia ou composta só de espaços em campo opcional é tratada como
  `null` (`src/domain/shared/validacao.ts:35-40`).
- `razaoSocial` não aceita `null` nem string vazia.
- Campos rejeitados com 400 por não serem criáveis pelo cliente: `id`, `ativo`,
  `createdAt`, `updatedAt` e `empresaId`.
- `documento` é **opcional** (decisão aprovada): segue o Prisma, que aceita nulo
  para não bloquear o cadastro rápido no balcão
  (`prisma/contract/50-produtos.prisma:56-58,63`). O agregado clássico exige CNPJ
  (`src/domain/fornecedor/fornecedor.ts:25`) e aceita **só** 14 dígitos; o módulo
  novo valida CPF (11) **ou** CNPJ (14) em `domain/fornecedor.validacao.ts`,
  deixando o agregado clássico intacto (decisão D1).
- Documento ausente pode repetir: o PostgreSQL aceita vários `NULL` na mesma
  coluna única.

**Resposta 201** (com header `Location: /api/v1/fornecedores/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 12,
    "razaoSocial": "Distribuidora Pet Alimentos Ltda",
    "nomeFantasia": "Pet Alimentos",
    "documento": "11222333000181",
    "inscricaoEstadual": "123456789",
    "email": "comercial@petalimentos.com.br",
    "telefone": "82999123401",
    "logradouro": "Rodovia BR-104",
    "numero": "2500",
    "complemento": "Galpão 3",
    "bairro": "Tabuleiro do Martins",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57081-000",
    "observacoes": "Entrega às terças.",
    "ativo": true,
    "createdAt": "2026-12-15T13:57:18.000Z",
    "updatedAt": "2026-12-15T13:57:18.000Z"
  },
  "message": "Fornecedor criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `id`, `ativo`, `createdAt`, `updatedAt`, `empresaId`), tipo errado, `razaoSocial` ausente, máscara em documento/telefone/CEP, texto acima do limite |
| 409 | `DOCUMENTO_DUPLICADO` | `documento` informado já pertence a outro fornecedor — inclusive inativo; a mensagem **não** revela qual fornecedor possui o documento (D2) |
| 422 | `VALIDATION_ERROR` | documento sem dígito verificador válido, e-mail inválido, telefone inválido, `razaoSocial` fora de 2..120, `uf` diferente de 2 letras, `cep` diferente de 8 dígitos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `fornecedores.criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

**Concorrência:** dois `POST` simultâneos com o mesmo documento devem resultar
em um **201** e um **409**, nunca em 500: a unicidade vem do banco — constraint
`Fornecedor_cnpj_key UNIQUE (cnpj)` observada em `pet_shop_test` — e o repositório
traduz `SQLSTATE 23505` no erro de domínio de duplicidade. Teste de integração
exigido neste contrato.

---

### 3.4 `PATCH /api/v1/fornecedores/:id`

Atualiza parcialmente um fornecedor.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST` (seção 3.3), **todos opcionais**, com as
seguintes diferenças:

- Omitir um campo = não alterar.
- `null` limpa um campo opcional (documento, e-mail, telefone, endereço,
  `inscricaoEstadual`, `observacoes`).
- `razaoSocial` não aceita `null`.
- `ativo` é rejeitado aqui (use `PATCH /status`); `id`, `createdAt`, `updatedAt`
  e `empresaId` também são rejeitados (400).
- Corpo vazio (`{}`) → 400.

**Resposta 200:** envelope de recurso com o objeto `Fornecedor` da seção 2
(atualizado).

```json
{
  "success": true,
  "data": {
    "id": 12,
    "razaoSocial": "Distribuidora Pet Alimentos Ltda",
    "nomeFantasia": "Pet Alimentos Brasil",
    "documento": "11222333000181",
    "inscricaoEstadual": "123456789",
    "email": "comercial@petalimentos.com.br",
    "telefone": "82999123401",
    "logradouro": "Rodovia BR-104",
    "numero": "2500",
    "complemento": "Galpão 3",
    "bairro": "Tabuleiro do Martins",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57081-000",
    "observacoes": "Entrega às terças.",
    "ativo": true,
    "createdAt": "2026-12-15T13:57:18.000Z",
    "updatedAt": "2026-12-15T14:10:02.000Z"
  },
  "message": "Fornecedor atualizado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado, máscara em documento/telefone/CEP |
| 404 | `FORNECEDOR_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `DOCUMENTO_DUPLICADO` | novo `documento` já pertence a outro fornecedor — inclusive inativo; a mensagem não revela qual (D2) |
| 422 | `VALIDATION_ERROR` | documento, e-mail, telefone, `razaoSocial`, `uf` ou `cep` inválidos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `fornecedores.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `PATCH /api/v1/fornecedores/:id/status`

Altera a situação do fornecedor (ativar/inativar). A desativação **não** apaga
dados: preserva o histórico de compras e despesas
(`src/domain/fornecedor/fornecedor.ts:59-62`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = inativar | — |

`ativo` é o único campo de situação existente no Prisma
(`prisma/contract/50-produtos.prisma:75`). O enum `ATIVO`/`INATIVO` existe apenas
no domain (`src/domain/fornecedor/status-fornecedor.ts:2-5`) e não é aceito no
wire.

A rota é **idempotente**: se `ativo` já tem o valor pedido, responde **200** com
o estado atual (e `updatedAt` inalterado), sem erro. O handler compara o estado
antes de chamar o domain; `FornecedorJaAtivoError`/`FornecedorJaInativoError`
(`src/domain/fornecedor/errors.ts:9-19`) não chegam ao wire.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 12,
    "ativo": false,
    "updatedAt": "2026-12-15T14:20:00.000Z"
  },
  "message": "Fornecedor inativado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano, campo desconhecido |
| 404 | `FORNECEDOR_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `fornecedores.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não se aceita `motivo`: decisão de **não criar coluna** (seção 6). A desativação
altera apenas `ativo` e `updatedAt`.

---

### 3.6 `GET /api/v1/fornecedores/:id/compras` — implementação posterior

> **Implementação posterior:** contrato fechado; execução adiada para o módulo
> Compras. O model `Compra` já referencia `Fornecedor`
> (`prisma/contract/60-compras.prisma:22-43`), então não falta coluna.

Lista as compras do fornecedor, com período e situação.

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; filtra `Compra.dataCompra` com `>=`, inclusivo | — |
| `ate` | string | não | ISO 8601; filtra `Compra.dataCompra` com `<=`, inclusivo | — |
| `status` | string | não | `PENDENTE` \| `RECEBIDA` \| `CANCELADA` (`prisma/contract/60-compras.prisma:15-20`) | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

Ordenação: `dataCompra` decrescente, `id` como desempate.

**Resposta 200:** campos escalares de `Compra` — `id`, `numero`, `dataCompra`,
`dataRecebimento`, `status`, `valorTotal` (decimal como string), `observacoes`,
`createdAt`, `updatedAt` — mais `meta` de paginação. `itens` não entra nesta
versão (rota própria de Compras).

**Erros:** 400 (`id`/query inválidos, `status` fora do enum), 422 (`de > ate`),
404 `FORNECEDOR_NAO_ENCONTRADO`, 401, 403, 500.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver seção 1.5) | exemplo do documento de endpoints |
| `FORNECEDOR_NAO_ENCONTRADO` | 404 | fornecedor inexistente | `src/domain/fornecedor/errors.ts:21-25` |
| `DOCUMENTO_DUPLICADO` | 409 | documento já cadastrado, inclusive entre inativos (D2); a mensagem é genérica e não revela qual fornecedor detém o documento | constraint `Fornecedor_cnpj_key UNIQUE (cnpj)` (`prisma/contract/50-produtos.prisma:63`) |
| `FORNECEDOR_INATIVO` | 422 | fornecedor inativo usado em nova operação — **reservado; nenhuma rota desta versão o emite** (a barreira é de Compras) | `src/domain/fornecedor/errors.ts:3-7` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | `src/modules/auth/http/auth.middleware.ts:32-43` |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no recurso | `src/modules/auth/http/auth.middleware.ts:45-56` |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL, nome de host nem valor enviado.
- `204` não é usado em Fornecedores: nenhuma rota do documento devolve corpo
  vazio.
- `PATCH /fornecedores/:id/status` é idempotente: repetir o valor atual responde
  200, não 409. `FornecedorJaAtivoError`/`FornecedorJaInativoError` existem no
  domain, mas o handler não executa a transição quando o estado já coincide;
  esses erros não viram código HTTP.

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /fornecedores` | `GET /api/v1/fornecedores` | coleção de fornecedores | pronto para implementar |
| `GET /fornecedores/:id` | `GET /api/v1/fornecedores/:id` | fornecedor | pronto para implementar |
| `POST /fornecedores` | `POST /api/v1/fornecedores` | fornecedor | pronto para implementar |
| `PATCH /fornecedores/:id` | `PATCH /api/v1/fornecedores/:id` | fornecedor | pronto para implementar |
| `PATCH /fornecedores/:id/status` | `PATCH /api/v1/fornecedores/:id/status` | situação do fornecedor | pronto para implementar |
| `GET /fornecedores/:id/compras` | `GET /api/v1/fornecedores/:id/compras` | compras do fornecedor | implementação posterior |

As rotas foram derivadas apenas do trecho de endpoints colado nesta tarefa; não
foram inferidas de README nem de mock legado.

---

## 6. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento de
endpoints ou do domain clássico que **não tem coluna** no contrato Prisma. A
coluna "Decisão" registra o que foi decidido; nenhuma coluna nova será criada
(sem migration).

| Item | Onde aparece | Situação no Prisma | Decisão |
|---|---|---|---|
| `empresaId` | regra "não aceitar `empresaId` do frontend" | não existe em nenhuma tabela; instalação é single-tenant (`prisma/contract/10-empresa.prisma:4-10`) | rejeitar como campo desconhecido (400). Não criar coluna. |
| `status` (`ATIVO`/`INATIVO`) | `PATCH /fornecedores/:id/status` | não há coluna `status` em `Fornecedor`; só `ativo Boolean` (`:75`) | wire usa `ativo`; `status` permanece vocabulário interno do domain. `PATCH /status` é idempotente. |
| `desativadoEm` | `src/domain/fornecedor/fornecedor.ts:41,55,164-166,187` | sem coluna | não haverá coluna (decisão): campo não exposto nem persistido. |
| `motivoDesativacao` | `src/domain/fornecedor/fornecedor.ts:42,56,168-170,180-190` | sem coluna | não haverá coluna nem `motivo` (decisão): a desativação usa só `{ "ativo": boolean }`. |
| `documento` no wire × coluna `cnpj` | `POST`/`PATCH`/respostas de Fornecedores ("CNPJ/CPF") | a coluna se chama `cnpj String?` (única), embora passe a guardar CPF (11) ou CNPJ (14) | **aprovado:** wire usa `documento`; o mapper/projeção traduz para `cnpj`. Renomear a coluna fica para uma migration futura (fora desta tarefa). Validação CPF/CNPJ no domain local do módulo (D1). |
| "compras do fornecedor" | `GET /fornecedores/:id/compras` | `Compra.fornecedorId` existe (`prisma/contract/60-compras.prisma:26`) | implementação posterior (módulo Compras). |
| vínculo produto ↔ fornecedor | domain `VinculoProdutoFornecedor` (`src/domain/fornecedor/vinculo-produto-fornecedor.ts`) | `Produto.fornecedorId` existe (`prisma/contract/50-produtos.prisma:105`) | fora de escopo: pertence ao módulo Produtos. |
| fornecedor como credor de despesas | documento, etapa 5 | `Despesa.fornecedorId` existe (`prisma/contract/88-despesas.prisma:40`) | fora de escopo: módulo Despesas. |
| `id` como string | `validarId` do domain (`src/domain/shared/validacao.ts:17-22`) | `Fornecedor.id` é `Int` | wire usa inteiro; o adaptador converte. |
| `204 No Content` | lista de códigos do documento | nenhuma rota de Fornecedores devolve 204 | documentado como não usado. |

---

## 7. Divergências entre o domain clássico e o Prisma

Resumo para quem for implementar os adaptadores:

| Domain (`src/domain/fornecedor/`) | Prisma (`prisma/contract/50-produtos.prisma:59-83`) |
|---|---|
| `cnpj` (`Cnpj`, obrigatório; só 14 dígitos) | `cnpj` (`String?`, único; o wire `documento` aceita 11 ou 14) |
| `status` `ATIVO`/`INATIVO` (`status-fornecedor.ts:2-5`) | `ativo boolean` |
| `desativadoEm` (`Date \| null`) | não existe |
| `motivoDesativacao` (`string \| null`) | não existe |
| `id: string` (`validacao.ts:17-22`) | `id: Int` |
| `criadoEm` / `atualizadoEm` | `createdAt` / `updatedAt` |
| só `razaoSocial`, `nomeFantasia`, `cnpj`, `email`, `telefone` | + `inscricaoEstadual`, endereço, `observacoes`, `ativo` |
| `email`/`nome`/`telefone` já normalizados | colunas `String` cruas, sem normalização no banco |

**CPF ou CNPJ (D1):** o agregado clássico permanece **CNPJ-only** —
`src/domain/fornecedor/fornecedor.ts:97` usa `Cnpj.criar`, que exige 14 dígitos
(`src/domain/shared/cnpj.ts:53-54`). O módulo novo valida 11 (CPF) ou 14 (CNPJ)
em `fornecedores/domain/fornecedor.validacao.ts`, no mesmo padrão de
`src/modules/clientes/domain/cliente.validacao.ts:21-31`, sem tocar em
`src/domain/fornecedor/` nem em `src/domain/shared/`.

O domain é a camada de regra: ele cria sempre `ATIVO`
(`src/domain/fornecedor/fornecedor.ts:100`) e não conhece `ativo`/`deletedAt`. A
tradução `ativo` ⇄ `status`, a idempotência de `PATCH /status` e o cadastro dos
campos que o agregado clássico não tem ficam na Application. `desativadoEm` e
`motivoDesativacao` não serão persistidos.

**Agregado clássico intacto:** o módulo novo não importa
`src/domain/ports/fornecedor-repository.ts` (porta com `id: string`, consumida por
`src/domain/services/criar-compra.service.ts:6` e
`src/domain/services/vincular-produto-ao-fornecedor.service.ts:5`). A porta do
módulo novo é local e usa inteiro (seção 8, decisão 8).

---

## 8. Decisões, fora de escopo e pendências

**Decisões aprovadas nesta rodada (D1–D5):**

- **D1 — documento:** aceitar CPF (11) e CNPJ (14) com dígito verificador no
  domain (422 se inválido); wire usa `documento`, o mapper traduz para a coluna
  `cnpj`; renomear a coluna fica para migration futura. A validação CPF/CNPJ
  vive no domain **local** do módulo (`fornecedores/domain/fornecedor.validacao.ts`),
  porque o agregado clássico aceita só CNPJ (`src/domain/fornecedor/fornecedor.ts:97`,
  `src/domain/shared/cnpj.ts:53-54`) e **não é alterado**.
- **D2 — 409:** `DOCUMENTO_DUPLICADO`, inclusive entre inativos; a mensagem não
  revela qual fornecedor detém o documento.
- **D3 — autorização:** `ATENDENTE`, `TOSADOR` e `VETERINARIO` recebem 403;
  apenas `ADMIN` e `GERENTE` acessam.
- **D4 — limites:** aprovados (120/20/255/20/120/120/120/1000), respeitando as
  colunas do Prisma quando menores. Verificado: `uf` é `char(2)` e `cep` é
  `varchar(9)` — ambos já cobertos pelos limites do contrato; os demais são
  `text` sem limite, então valem os limites de aplicação.
- **D5 — `inscricaoEstadual`:** sem regra semântica; trim, tamanho máximo (400) e
  vazio vira `null`.

**Decisões tomadas na Fase 1 (não precisam de aprovação):**

1. Camadas do módulo em `src/modules/produtos/fornecedores/`; reutiliza os tipos
   `FornecedorData`/`FornecedorProps` de
   `src/modules/produtos/domain/fornecedor.entity.ts` e adiciona
   `fornecedores/domain/fornecedor.validacao.ts`. O agregado clássico e os tipos
   gerados não mudam.
2. Sem `DELETE` e sem exclusão lógica: desativação preserva o histórico.
3. `PATCH /status` com `{ "ativo": boolean }`, idempotente, sem `motivo`.
4. `documento` opcional no wire, como o Prisma (cadastro rápido no balcão).
5. Unicidade é a do banco: 409 `DOCUMENTO_DUPLICADO` inclusive entre inativos;
   `SQLSTATE 23505` traduzido no repositório; teste de concorrência (um 201, um
   409, nunca 500).
6. Autorização: célula `fornecedores` (`ler`, `criar`, `editar`) para `ADMIN` e
   `GERENTE`; demais papéis 403. Alteração da matriz em commit separado, sem
   tocar nas células existentes.
7. Sem migration e sem coluna nova nesta tarefa.
8. Porta local do módulo com `id: number`; a porta antiga
   (`src/domain/ports/fornecedor-repository.ts`) segue atendendo Compras e
   Produtos.
9. Documento, telefone e e-mail fora dos logs (seção 1.7).
10. Testes: use cases com repositório em memória; HTTP com 401 sem token e 403
    por papel (precedente: `src/modules/funcionarios/http/__tests__/funcionario.http.spec.ts:17-27`);
    integração em `TEST_DATABASE_URL` com o caso de concorrência acima.
11. OpenAPI: rotas registradas a partir dos schemas Zod e `docs/openapi.json`
    regenerado (`npm run openapi`), com exemplos de 400/404/409/422.

**Pendências:** nenhuma bloqueante. Renomear a coluna `cnpj` para `documento`
exige migration futura e está fora desta tarefa.

**Fora de escopo desta versão:** implementação de rotas/DTOs/validação/testes
(fase 2), `GET /:id/compras`, vínculo produto ↔ fornecedor, despesas por
fornecedor, endpoint de exclusão, migrations e alteração do contrato Prisma.
