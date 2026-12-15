# Contrato de API — Clientes

> **Status:** contrato proposto. Nada foi implementado: não existem rotas, DTOs,
> validações de borda nem testes para estes endpoints. Este arquivo é a fonte de
> verdade para a implementação futura.
>
> **Escopo:** os 7 endpoints do módulo Clientes do documento de endpoints
> (proposta) e as respostas que eles consomem do contrato Prisma.
>
> **Entrega:** endpoints 1–5 prontos para implementar; o endpoint 6
> (`GET /clientes/:id/animais`) é implementado pelo módulo Animais; o endpoint
> 7 (histórico) segue como **implementação posterior**.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/30-clientes.prisma` — models `Cliente`
>   (linhas 39-66), `Animal` (linhas 74-97) e `AnexoAnimal` (linhas 106-116).
>   O projeto usa contrato modular em `prisma/contract/*.prisma` (glob em
>   `prisma.config.ts`); **não existe `prisma/schema.prisma`**.
> - Modelos auxiliares: `prisma/contract/40-servicos.prisma` (`Agendamento`,
>   `AgendamentoServico`), `prisma/contract/70-vendas.prisma` (`Venda`,
>   `ItemVenda`), `prisma/contract/60-compras.prisma` (`Compra`) e
>   `prisma/contract/10-empresa.prisma` (`Empresa`).
> - Domain de comportamento: `src/domain/cliente/cliente.ts`,
>   `src/domain/cliente/errors.ts`, `src/domain/cliente/status-cliente.ts` e
>   validadores em `src/domain/shared/`.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento (ativar/desativar, erros,
> limites de validação). Tudo o que o documento de endpoints sugere e o Prisma
> não tem está listado na seção 6.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` |
| Rotas | substantivo no plural, em português e kebab-case (`/clientes`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-12T13:57:18.000Z`) |
| Datas de calendário | `YYYY-MM-DD` (ex.: `nascimento`) |
| Decimais | string decimal com ponto e a escala da coluna (ex.: `"31.500"`) |
| IDs | inteiro positivo (`Cliente.id` é `Int`) |
| Documentos e contato | entrada só com dígitos, sem máscara: `telefone` (10/11), `cpfCnpj` (11/14), `cep` (8); saída de `cep` formatada `00000-000` |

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
    "details": [{ "field": "telefone", "message": "Telefone inválido." }]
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
  (recurso, ação) via `autorizar(...)` — não há `if` de papel no controller.
- Papéis autorizados por endpoint:

| Endpoint | Papéis permitidos |
|---|---|
| `GET /api/v1/clientes` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `GET /api/v1/clientes/:id` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `POST /api/v1/clientes` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `PATCH /api/v1/clientes/:id` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `PATCH /api/v1/clientes/:id/status` | `ADMIN`, `GERENTE`, `ATENDENTE` |

- A instalação é **single-tenant**: `Empresa` guarda uma única linha e nenhuma
  tabela possui `empresaId` (`prisma/contract/10-empresa.prisma:4-10`). Não há
  escopo por empresa a validar; `empresaId` enviado pelo cliente é campo
  desconhecido e resulta em 400.
- Não se revela existência de recurso sem permissão: recurso inexistente ou
  logicamente excluído → **404**, nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum fora da lista, data não parseável |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: CPF/CNPJ inválido, e-mail inválido, telefone inválido, nome fora de 2..120, intervalo invertido (`de > ate`) |

### 1.6 Exclusão lógica

`Cliente.deletedAt` (`prisma/contract/30-clientes.prisma:56`) é controle interno:

- `deletedAt` **nunca** aparece em resposta.
- Registro com `deletedAt != null` é tratado como inexistente: **404** em
  qualquer rota por `id`, e ausente de todas as listagens.
- Não existe endpoint `DELETE /clientes/:id` no documento de endpoints. A
  desativação (`ativo = false`) **não** preenche `deletedAt`.

### 1.7 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova, não altera nada existente. Renomear campo, tornar campo
obrigatório, remover campo de resposta ou mudar o significado de um campo exige
nova versão (`/api/v2`) e período de convivência.

---

## 2. Objeto `Cliente` de saída

Todos os campos abaixo existem no model `Cliente`
(`prisma/contract/30-clientes.prisma:40-60`) e são derivados em
`src/modules/clientes/domain/cliente.entity.ts:13-33`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Cliente.id` |
| `nome` | string | não | texto livre, sem espaços nas bordas | 2..120 caracteres (limite do domain, `src/domain/shared/validacao.ts:10,24-33`) | `Cliente.nome` |
| `cpfCnpj` | string | sim | somente dígitos, sem máscara: 11 (CPF) ou 14 (CNPJ) | 11 ou 14 dígitos | `Cliente.cpfCnpj` |
| `email` | string | sim | minúsculo, `local@dominio.tld` | ≤254 no total, ≤64 na parte local (`src/domain/shared/email.ts:3-5,49-55`) | `Cliente.email` |
| `telefone` | string | não | somente dígitos: 10 (fixo) ou 11 (celular), DDD 11..99 | 10 ou 11 dígitos (`src/domain/shared/telefone.ts:60-68`) | `Cliente.telefone` |
| `whatsapp` | boolean | não | `true` = telefone aceita WhatsApp | — | `Cliente.whatsapp` |
| `logradouro` | string | sim | texto livre | ≤255 (proposto; banco não limita) | `Cliente.logradouro` |
| `numero` | string | sim | texto livre; aceita `"s/n"` (é `String` no Prisma) | ≤20 (proposto; banco não limita) | `Cliente.numero` |
| `complemento` | string | sim | texto livre | ≤120 (proposto; banco não limita) | `Cliente.complemento` |
| `bairro` | string | sim | texto livre | ≤120 (proposto; banco não limita) | `Cliente.bairro` |
| `cidade` | string | sim | texto livre | ≤120 (proposto; banco não limita) | `Cliente.cidade` |
| `uf` | string | sim | 2 letras maiúsculas (`AL`, `SP`) | exatamente 2 (`length: 2` no contrato) | `Cliente.uf` |
| `cep` | string | sim | `00000-000` | exatamente 9 (`length: 9` no contrato) | `Cliente.cep` |
| `observacoes` | string | sim | texto livre | ≤1000 (proposto; banco não limita) | `Cliente.observacoes` |
| `ativo` | boolean | não | `true` = ativo; `false` = inativo | — | `Cliente.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Cliente.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Cliente.updatedAt` |

**Não retornados:** `deletedAt` (interno), relações `animais`, `agendamentos` e
`vendas` (cada uma tem rota própria ou histórico), e qualquer dado de auditoria.

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 42,
    "nome": "Marina Souza",
    "cpfCnpj": "52998224725",
    "email": "marina@email.com",
    "telefone": "82999123401",
    "whatsapp": true,
    "logradouro": "Rua das Acácias",
    "numero": "120",
    "complemento": null,
    "bairro": "Centro",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57020-000",
    "observacoes": null,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Cliente encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/clientes`

Lista clientes com busca, filtros e paginação.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `nome`, `email`, `telefone` e `cpfCnpj` (dígitos normalizados), sem diferenciar maiúsculas/minúsculas | ≤120 (proposto) |
| `ativo` | boolean | não | `true` \| `false` | — |
| `uf` | string | não | 2 letras maiúsculas | 2 |
| `cidade` | string | não | texto livre, comparação exata sem diferenciar caixa | ≤120 (proposto) |
| `criadoDe` | string | não | ISO 8601; `createdAt >=` valor | — |
| `criadoAte` | string | não | ISO 8601; `createdAt <=` valor | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. Registros com `deletedAt != null` nunca
aparecem.

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 42,
      "nome": "Marina Souza",
      "cpfCnpj": "52998224725",
      "email": "marina@email.com",
      "telefone": "82999123401",
      "whatsapp": true,
      "logradouro": "Rua das Acácias",
      "numero": "120",
      "complemento": null,
      "bairro": "Centro",
      "cidade": "Maceió",
      "uf": "AL",
      "cep": "57020-000",
      "observacoes": null,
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
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, `ordenarPor`/`ordem` fora do enum, data não parseável |
| 422 | `VALIDATION_ERROR` | `criadoDe > criadoAte` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `GET /api/v1/clientes/:id`

Retorna um cliente pelo identificador.

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto `Cliente` da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 42,
    "nome": "Marina Souza",
    "cpfCnpj": "52998224725",
    "email": "marina@email.com",
    "telefone": "82999123401",
    "whatsapp": true,
    "logradouro": "Rua das Acácias",
    "numero": "120",
    "complemento": null,
    "bairro": "Centro",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57020-000",
    "observacoes": null,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Cliente encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `CLIENTE_NAO_ENCONTRADO` | `id` inexistente ou cliente com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/clientes`

Cria um cliente (tutor).

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto livre, sem espaços nas bordas | 2..120 | `Cliente.nome` |
| `telefone` | string | **sim** | somente dígitos, 10 (fixo) ou 11 (celular), DDD 11..99 | 10 ou 11 | `Cliente.telefone` |
| `cpfCnpj` | string \| null | não | somente dígitos, 11 (CPF) ou 14 (CNPJ), com dígitos verificadores válidos; único entre clientes não excluídos | 11 ou 14 | `Cliente.cpfCnpj` |
| `email` | string \| null | não | `local@dominio.tld`, normalizado para minúsculo | ≤254 (local ≤64) | `Cliente.email` |
| `whatsapp` | boolean | não | default `false` | — | `Cliente.whatsapp` |
| `logradouro` | string \| null | não | texto livre | ≤255 (proposto) | `Cliente.logradouro` |
| `numero` | string \| null | não | texto livre; aceita `"s/n"` | ≤20 (proposto) | `Cliente.numero` |
| `complemento` | string \| null | não | texto livre | ≤120 (proposto) | `Cliente.complemento` |
| `bairro` | string \| null | não | texto livre | ≤120 (proposto) | `Cliente.bairro` |
| `cidade` | string \| null | não | texto livre | ≤120 (proposto) | `Cliente.cidade` |
| `uf` | string \| null | não | 2 letras maiúsculas | 2 | `Cliente.uf` |
| `cep` | string \| null | não | somente dígitos (8), sem máscara; normalizado para `00000-000` | 8 | `Cliente.cep` |
| `observacoes` | string \| null | não | texto livre | ≤1000 (proposto) | `Cliente.observacoes` |

Regras de entrada:

- String vazia ou composta só de espaços em campo opcional é tratada como
  `null` (`src/domain/shared/validacao.ts:35-40`).
- `nome` e `telefone` não aceitam `null` nem string vazia.
- Campos rejeitados com 400 por não serem criáveis pelo cliente: `id`, `ativo`,
  `deletedAt`, `createdAt`, `updatedAt` e `empresaId`.
- `cpfCnpj` é **opcional** (decisão aprovada): segue o Prisma, que aceita nulo
  para não bloquear o cadastro rápido no balcão
  (`prisma/contract/30-clientes.prisma:31-34`). O domain clássico exige CPF
  (`src/domain/cliente/cliente.ts:23,90`); a Application **não** impõe essa
  obrigatoriedade na borda HTTP.

**Resposta 201** (com header `Location: /api/v1/clientes/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 42,
    "nome": "Marina Souza",
    "cpfCnpj": "52998224725",
    "email": "marina@email.com",
    "telefone": "82999123401",
    "whatsapp": true,
    "logradouro": "Rua das Acácias",
    "numero": "120",
    "complemento": null,
    "bairro": "Centro",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57020-000",
    "observacoes": null,
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Cliente criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `id`, `ativo`, `deletedAt`, `createdAt`, `updatedAt`, `empresaId`), tipo errado, `nome`/`telefone` ausentes |
| 409 | `CPF_CNPJ_DUPLICADO` | `cpfCnpj` informado já pertence a outro cliente não excluído (índice parcial `uq_cliente_cpfcnpj_ativo`, `prisma/contract/30-clientes.prisma:65`) |
| 422 | `VALIDATION_ERROR` | CPF/CNPJ inválido, e-mail inválido, telefone inválido, nome fora de 2..120, `uf` diferente de 2, `cep` diferente de 8 |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.4 `PATCH /api/v1/clientes/:id`

Atualiza parcialmente um cliente.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST` (seção 3.3), **todos opcionais**, com as
seguintes diferenças:

- Omitir um campo = não alterar.
- `null` limpa um campo opcional (`cpfCnpj`, `email`, endereço, `observacoes`).
- `nome` e `telefone` não aceitam `null`.
- `ativo` é rejeitado aqui (use `PATCH /status`); `id`, `deletedAt`,
  `createdAt`, `updatedAt` e `empresaId` também são rejeitados.
- Corpo vazio (`{}`) → 400.

**Resposta 200:** envelope de recurso com o objeto `Cliente` da seção 2
(atualizado).

```json
{
  "success": true,
  "data": {
    "id": 42,
    "nome": "Marina Souza",
    "cpfCnpj": "52998224725",
    "email": "marina.souza@email.com",
    "telefone": "82999123401",
    "whatsapp": true,
    "logradouro": "Rua das Acácias",
    "numero": "120",
    "complemento": null,
    "bairro": "Centro",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57020-000",
    "observacoes": "Prefere contato por WhatsApp.",
    "ativo": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T14:10:02.000Z"
  },
  "message": "Cliente atualizado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado |
| 404 | `CLIENTE_NAO_ENCONTRADO` | `id` inexistente ou cliente com `deletedAt != null` |
| 409 | `CPF_CNPJ_DUPLICADO` | novo `cpfCnpj` já pertence a outro cliente não excluído |
| 422 | `VALIDATION_ERROR` | CPF/CNPJ, e-mail, telefone, nome, `uf` ou `cep` inválidos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `PATCH /api/v1/clientes/:id/status`

Altera a situação do cliente (ativar/inativar). A desativação **não** apaga
dados: preserva o histórico (`src/domain/cliente/cliente.ts:55-58`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = inativar | — |

`ativo` é o único campo de situação existente no Prisma
(`prisma/contract/30-clientes.prisma:55`). O enum `ATIVO`/`INATIVO` existe
apenas no domain (`src/domain/cliente/status-cliente.ts:2-5`) e não é aceito no
wire.

A rota é **idempotente**: se `ativo` já tem o valor pedido, responde **200**
com o estado atual (e `updatedAt` inalterado), sem erro. O handler compara o
estado antes de chamar o domain; `ClienteJaAtivoError`/`ClienteJaInativoError`
não chegam ao wire.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 42,
    "ativo": false,
    "updatedAt": "2026-12-12T14:20:00.000Z"
  },
  "message": "Cliente inativado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano |
| 404 | `CLIENTE_NAO_ENCONTRADO` | `id` inexistente ou cliente com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

Não se aceita `motivo`: decisão de **não criar coluna** (seção 6). A
desativação altera apenas `ativo` e `updatedAt`.

---

### 3.6 `GET /api/v1/clientes/:id/animais` — implementado no módulo Animais

> **Implementado no módulo Animais:** a rota é servida por
> `GET /api/v1/clientes/:id/animais` em `src/modules/animais/`; 404 se o
> cliente não existir.

Lista os animais do cliente.

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ativo` | boolean | não | filtra `Animal.ativo` | — |
| `especie` | string | não | `CACHORRO` \| `GATO` \| `AVE` \| `ROEDOR` \| `REPTIL` \| `OUTRO` | — |
| `ordenarPor` | string | não | `nome` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

**Resposta 200:** lista dos campos escalares de `Animal`
(`prisma/contract/30-clientes.prisma:74-97`), sem `deletedAt` e sem relações
(`anexos` fora do escopo).

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Animal.id` |
| `nome` | string | não | texto livre | — | `Animal.nome` |
| `especie` | string | não | `CACHORRO` \| `GATO` \| `AVE` \| `ROEDOR` \| `REPTIL` \| `OUTRO` | — | `Animal.especie` |
| `raca` | string | sim | texto livre | — | `Animal.raca` |
| `sexo` | string | sim | `MACHO` \| `FEMEA` | — | `Animal.sexo` |
| `nascimento` | string | sim | `YYYY-MM-DD` (data de calendário, sem hora) | — | `Animal.nascimento` |
| `pesoKg` | string | sim | decimal como string, 3 casas | até 6 dígitos totais | `Animal.pesoKg` |
| `castrado` | boolean | não | — | — | `Animal.castrado` |
| `pelagem` | string | sim | texto livre | — | `Animal.pelagem` |
| `observacoes` | string | sim | texto livre | — | `Animal.observacoes` |
| `alerta` | string | sim | texto livre (ex.: `"agressivo"`) | — | `Animal.alerta` |
| `clienteId` | integer | não | inteiro positivo | — | `Animal.clienteId` |
| `ativo` | boolean | não | — | — | `Animal.ativo` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Animal.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Animal.updatedAt` |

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
| 400 | `VALIDATION_ERROR` | `id`/query inválidos, `especie` fora do enum |
| 404 | `CLIENTE_NAO_ENCONTRADO` | cliente inexistente ou com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.7 `GET /api/v1/clientes/:id/historico` — implementação posterior

> **Implementação posterior:** contrato fechado; execução adiada.

Retorna o histórico do cliente: agendamentos (atendimentos) e vendas (compras
do cliente).

**Params:** `id` integer, obrigatório, `>= 1`.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `tipo` | string | não | `agendamento` \| `venda` \| `todos`; default `todos` | — |
| `de` | string | não | ISO 8601; filtra `Agendamento.inicio` / `Venda.dataVenda` com `>=`, inclusivo | — |
| `ate` | string | não | ISO 8601; filtra `Agendamento.inicio` / `Venda.dataVenda` com `<=`, inclusivo | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |

Ordenação: data do evento (`inicio`/`dataVenda`) decrescente, `id` como
desempate.

**Resposta 200:** união discriminada por `tipo`. `tipo` é um discriminador
derivado (não é coluna do banco).

Item de agendamento (`prisma/contract/40-servicos.prisma:72-92` e `:107-120`):

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `tipo` | string | não | sempre `"agendamento"` | derivado |
| `id` | integer | não | inteiro positivo | `Agendamento.id` |
| `inicio` | string | não | ISO 8601 | `Agendamento.inicio` |
| `fim` | string | não | ISO 8601 | `Agendamento.fim` |
| `status` | string | não | `AGENDADO` \| `CONFIRMADO` \| `EM_ANDAMENTO` \| `CONCLUIDO` \| `CANCELADO` \| `NAO_COMPARECEU` | `Agendamento.status` |
| `observacoes` | string | sim | texto livre | `Agendamento.observacoes` |
| `canceladoEm` | string | sim | ISO 8601 | `Agendamento.canceladoEm` |
| `motivoCancelamento` | string | sim | texto livre | `Agendamento.motivoCancelamento` |
| `animalId` | integer | não | inteiro positivo | `Agendamento.animalId` |
| `funcionarioId` | integer | sim | inteiro positivo | `Agendamento.funcionarioId` |
| `createdAt` | string | não | ISO 8601 | `Agendamento.createdAt` |
| `updatedAt` | string | não | ISO 8601 | `Agendamento.updatedAt` |
| `itens` | array | não | lista de `AgendamentoServico` | relação `Agendamento.itens` |
| `itens[].id` | integer | não | inteiro positivo | `AgendamentoServico.id` |
| `itens[].servicoId` | integer | não | inteiro positivo | `AgendamentoServico.servicoId` |
| `itens[].precoAplicado` | string | não | decimal como string, 2 casas | `AgendamentoServico.precoAplicado` |
| `itens[].duracaoMinutos` | integer | não | `> 0` | `AgendamentoServico.duracaoMinutos` |
| `itens[].createdAt` | string | não | ISO 8601 | `AgendamentoServico.createdAt` |
| `itens[].updatedAt` | string | não | ISO 8601 | `AgendamentoServico.updatedAt` |

Item de venda (`prisma/contract/70-vendas.prisma:28-54` e `:62-81`):

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `tipo` | string | não | sempre `"venda"` | derivado |
| `id` | integer | não | inteiro positivo | `Venda.id` |
| `numero` | string | sim | documento da venda | `Venda.numero` |
| `dataVenda` | string | não | ISO 8601 | `Venda.dataVenda` |
| `status` | string | não | `ABERTA` \| `CONCLUIDA` \| `CANCELADA` | `Venda.status` |
| `subtotal` | string | não | decimal como string, 2 casas | `Venda.subtotal` |
| `desconto` | string | não | decimal como string, 2 casas | `Venda.desconto` |
| `valorTotal` | string | não | decimal como string, 2 casas | `Venda.valorTotal` |
| `observacoes` | string | sim | texto livre | `Venda.observacoes` |
| `canceladaEm` | string | sim | ISO 8601 | `Venda.canceladaEm` |
| `motivoCancelamento` | string | sim | texto livre | `Venda.motivoCancelamento` |
| `funcionarioId` | integer | sim | inteiro positivo | `Venda.funcionarioId` |
| `createdAt` | string | não | ISO 8601 | `Venda.createdAt` |
| `updatedAt` | string | não | ISO 8601 | `Venda.updatedAt` |
| `itens` | array | não | lista de `ItemVenda` | relação `Venda.itens` |
| `itens[].id` | integer | não | inteiro positivo | `ItemVenda.id` |
| `itens[].descricao` | string | não | snapshot do nome | `ItemVenda.descricao` |
| `itens[].quantidade` | string | não | decimal como string, 3 casas, `> 0` | `ItemVenda.quantidade` |
| `itens[].precoUnitario` | string | não | decimal como string, 2 casas | `ItemVenda.precoUnitario` |
| `itens[].desconto` | string | não | decimal como string, 2 casas | `ItemVenda.desconto` |
| `itens[].produtoId` | integer | sim | inteiro positivo (XOR com `servicoId`) | `ItemVenda.produtoId` |
| `itens[].servicoId` | integer | sim | inteiro positivo (XOR com `produtoId`) | `ItemVenda.servicoId` |
| `itens[].createdAt` | string | não | ISO 8601 | `ItemVenda.createdAt` |
| `itens[].updatedAt` | string | não | ISO 8601 | `ItemVenda.updatedAt` |

```json
{
  "success": true,
  "data": [
    {
      "tipo": "agendamento",
      "id": 101,
      "inicio": "2026-12-10T13:00:00.000Z",
      "fim": "2026-12-10T14:00:00.000Z",
      "status": "CONCLUIDO",
      "observacoes": null,
      "canceladoEm": null,
      "motivoCancelamento": null,
      "animalId": 7,
      "funcionarioId": 3,
      "createdAt": "2026-12-09T18:00:00.000Z",
      "updatedAt": "2026-12-10T14:00:00.000Z",
      "itens": [
        {
          "id": 201,
          "servicoId": 2,
          "precoAplicado": "90.00",
          "duracaoMinutos": 120,
          "createdAt": "2026-12-09T18:00:00.000Z",
          "updatedAt": "2026-12-09T18:00:00.000Z"
        }
      ]
    },
    {
      "tipo": "venda",
      "id": 305,
      "numero": "V-2026-0305",
      "dataVenda": "2026-12-08T17:30:00.000Z",
      "status": "CONCLUIDA",
      "subtotal": "189.90",
      "desconto": "0.00",
      "valorTotal": "189.90",
      "observacoes": null,
      "canceladaEm": null,
      "motivoCancelamento": null,
      "funcionarioId": 3,
      "createdAt": "2026-12-08T17:30:00.000Z",
      "updatedAt": "2026-12-08T17:30:00.000Z",
      "itens": [
        {
          "id": 401,
          "descricao": "Ração premium 15 kg",
          "quantidade": "1.000",
          "precoUnitario": "189.90",
          "desconto": "0.00",
          "produtoId": 12,
          "servicoId": null,
          "createdAt": "2026-12-08T17:30:00.000Z",
          "updatedAt": "2026-12-08T17:30:00.000Z"
        }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `tipo` fora do enum, `id`/query inválidos, data não parseável |
| 422 | `VALIDATION_ERROR` | `de > ate` |
| 404 | `CLIENTE_NAO_ENCONTRADO` | cliente inexistente ou com `deletedAt != null` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

O documento chama este endpoint de "histórico de atendimentos e **compras**".
Não existe relação entre `Cliente` e o model `Compra` (que é de fornecedor,
`prisma/contract/60-compras.prisma:23-43`). Decisão aprovada: **compras do
cliente = vendas** (`Venda.clienteId`, `prisma/contract/70-vendas.prisma:33-34`).

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver seção 1.5) | exemplo do documento de endpoints |
| `CLIENTE_NAO_ENCONTRADO` | 404 | cliente inexistente ou logicamente excluído | `src/domain/cliente/errors.ts:21-25` |
| `CPF_CNPJ_DUPLICADO` | 409 | `cpfCnpj` já cadastrado entre não excluídos | índice parcial `prisma/contract/30-clientes.prisma:65` |
| `CLIENTE_INATIVO` | 422 | operação de negócio iniciada por cliente inativo (reservado; nenhuma rota desta versão o emite) | `src/domain/cliente/errors.ts:3-7` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | convenção da API |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no módulo | convenção da API |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL ou nome de host.
- `204` não é usado em Clientes: nenhuma rota do documento devolve corpo vazio.
- `PATCH /clientes/:id/status` é idempotente: repetir o valor atual responde
  200, não 409. `ClienteJaAtivoError`/`ClienteJaInativoError` existem no domain,
  mas o handler não executa a transição quando o estado já coincide; esses erros
  não viram código HTTP.

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /clientes` | `GET /api/v1/clientes` | coleção de tutores | pronto para implementar |
| `GET /clientes/:id` | `GET /api/v1/clientes/:id` | tutor | pronto para implementar |
| `POST /clientes` | `POST /api/v1/clientes` | tutor | pronto para implementar |
| `PATCH /clientes/:id` | `PATCH /api/v1/clientes/:id` | tutor | pronto para implementar |
| `PATCH /clientes/:id/status` | `PATCH /api/v1/clientes/:id/status` | situação do tutor | pronto para implementar |
| `GET /clientes/:id/animais` | `GET /api/v1/clientes/:id/animais` | animais do tutor | implementado no módulo Animais |
| `GET /clientes/:id/historico` | `GET /api/v1/clientes/:id/historico` | agendamentos + vendas do tutor | implementação posterior |

O mock legado `src/api.js:25-28` usa `cpf` e `PUT`/`DELETE` sem contrato; não é
referência para esta versão.

---

## 6. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento de
endpoints ou do domain clássico que **não tem coluna** no contrato Prisma. A
coluna "Decisão" registra o que foi aprovado; nenhuma coluna nova será criada.

| Item | Onde aparece | Situação no Prisma | Decisão |
|---|---|---|---|
| `empresaId` | regra "não aceitar `empresaId` do frontend" | não existe em nenhuma tabela; instalação é single-tenant (`prisma/contract/10-empresa.prisma:4-10`) | rejeitar como campo desconhecido (400). Não criar coluna. |
| `status` (`ATIVO`/`INATIVO`) | `PATCH /clientes/:id/status` | não há coluna `status` em `Cliente`; só `ativo Boolean` (`:55`) | wire usa `ativo`; `status` permanece vocabulário interno do domain. `PATCH /status` é idempotente. |
| `desativadoEm` | `src/domain/cliente/cliente.ts:38,152-154,176-177` | sem coluna | não haverá coluna (decisão): campo não exposto nem persistido. |
| `motivoDesativacao` | `src/domain/cliente/cliente.ts:39,156-158,174-178`; motivo com ≥3 caracteres (`src/domain/shared/validacao.ts:54-67`) | sem coluna | não haverá coluna nem `motivo` (decisão): a desativação usa só `{ "ativo": boolean }`. |
| "compras" no histórico | `GET /clientes/:id/historico` | `Cliente` não tem relação com `Compra`; `Compra` é de fornecedor (`prisma/contract/60-compras.prisma:23-43`) | = vendas do cliente (decisão aprovada). |
| "tipo de histórico" | `GET /clientes/:id/historico` | não há coluna de tipo; os dois tipos vêm de relações distintas | derivado de `agendamentos`/`vendas` (discriminador `tipo`). |
| campo `cpf` | `POST /clientes` ("CPF") | a coluna é `cpfCnpj`, que aceita CPF (11) ou CNPJ (14) (`:42`) | wire usa `cpfCnpj`. |
| CPF obrigatório | `src/domain/cliente/cliente.ts:23,90` exige CPF | `cpfCnpj` é nullable (`:31-34,42`) | wire marca `cpfCnpj` como opcional, como o Prisma (decisão aprovada). |
| `PUT`/`DELETE /clientes` | mock `src/api.js:25-28` | não fazem parte do documento de endpoints | fora do escopo. |
| `204 No Content` | lista de códigos do documento | nenhuma rota de Clientes devolve 204 | documentado como não usado. |
| `id` como string | `validarId` do domain (`src/domain/shared/validacao.ts:17-22`) | `Cliente.id` é `Int` | wire usa inteiro; o adaptador converte. |
| `anexos` do animal | endpoint "animais do cliente" (implícito) | existe `AnexoAnimal` (`prisma/contract/30-clientes.prisma:106-116`), mas não é solicitado | fora desta versão; se necessário, rota própria ou `include` futuro. |

---

## 7. Divergências entre o domain clássico e o Prisma

Resumo para quem for implementar os adaptadores:

| Domain (`src/domain/cliente/`) | Prisma (`prisma/contract/30-clientes.prisma`) |
|---|---|
| `cpf` (`Cpf`, obrigatório) | `cpfCnpj` (`String?`, CPF ou CNPJ, único parcial) |
| `status` `ATIVO`/`INATIVO` (`status-cliente.ts:2-5`) | `ativo boolean` |
| `desativadoEm` (`Date \| null`) | não existe |
| `motivoDesativacao` (`string \| null`) | não existe |
| `id: string` (`validacao.ts:17-22`) | `id: Int` |
| `criadoEm` / `atualizadoEm` | `createdAt` / `updatedAt` |
| `email`, `nome`, `telefone` já normalizados | colunas `String` cruas, sem normalização no banco |

O domain é a camada de regra: ele cria sempre `ATIVO`
(`src/domain/cliente/cliente.ts:93`) e não conhece `deletedAt`. A tradução
`ativo` ⇄ `status`, a idempotência de `PATCH /status` e a exclusão lógica ficam
na Application. `desativadoEm`/`motivoDesativacao` não serão persistidos.

---

## 8. Decisões, fora de escopo e pendências

**Decisões aprovadas:**

1. Sem colunas novas: desativação só com `{ "ativo": boolean }`, sem motivo.
2. `cpfCnpj` opcional, como no Prisma.
3. `PATCH /status` idempotente: repetir o valor atual → 200, sem 409.
4. "Compras" no histórico = vendas do cliente.
5. Todos os endpoints exigem usuário autenticado; permissões finas ficam no
   módulo de auth (a borda responde 401/403).
6. Telefone e CEP aceitos só com dígitos na entrada; a saída do `cep` volta formatada (`00000-000`).
7. Endpoints 6 e 7 ficam no contrato como **implementação posterior**.

**Fora de escopo desta versão:** implementação de rotas, DTOs, validação de
borda, testes, migrations, alteração do contrato Prisma, endpoint de exclusão,
upload/anexos de animal e relatórios.

**Pendências (não bloqueiam o contrato):**

1. Exclusão definitiva: `deletedAt` existe no Prisma, mas o documento não tem
   `DELETE`. Haverá exclusão lógica exposta?
2. Anexos do animal: `GET /clientes/:id/animais` deve incluir `anexos`? Fora
   desta versão.
3. Limites de aplicação propostos (255/20/120/1000) para campos `text` sem
   limite no banco: confirmar com o produto.
4. **Divergência `id` string × `Int`:** o agregado clássico
   (`src/domain/cliente`) usa `id: string`, enquanto `Cliente.id` no Prisma é
   `Int`. O módulo novo usa inteiro e uma porta local
   (`src/modules/clientes/application/ports/cliente-repository.ts`); nada do
   módulo novo importa a porta antiga
   (`src/domain/ports/cliente-repository.ts`), que segue intacta e atendendo
   `TransferirResponsavelAnimalService`. A convergência das duas portas fica
   para uma tarefa futura.
