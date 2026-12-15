# Contrato de API — Usuários

> **Status:** contrato implementado em 2026-12-15 na branch `feat/usuarios`.
> Fonte de verdade das decisões de segurança, dos códigos de erro e das
> lacunas deste módulo. As decisões herdadas (idempotência do `status`, Zod
> para forma/400 e domínio para regra/422, ausência de `DELETE`, ausência de
> migration e papéis do enum `PapelUsuario`) estão aplicadas abaixo.
>
> **Escopo:** os seis endpoints do trecho de endpoints de Usuários — listar,
> buscar, criar, atualizar, alterar situação e alterar papel. Não há endpoint
> de exclusão, de troca de senha nem de vínculo posterior ao cadastro.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/20-usuarios.prisma` — model `User`
>   (linhas 26-47) e relação 1:1 `Funcionario.userId` (linhas 67-68).
> - Domain clássico: `src/domain/usuario/usuario.ts`, `papel.ts`,
>   `status-usuario.ts`, `errors.ts` e validadores em `src/domain/shared/`.
> - Autorização: `src/modules/auth/domain/permissoes.ts` (recurso `usuarios`,
>   linhas 91-100) e `src/modules/auth/domain/politicas.ts` (regras de alvo,
>   linhas 72-176). Nenhuma permissão nova foi criada.
> - Hash: `ScryptHasher` em `src/modules/auth/infra/hasher-scrypt.ts`; senha e
>   hash nunca saem da camada de persistência.
> - Resolvedor Bearer: `src/modules/auth/infra/resolvedor-de-token.ts` lê o
>   banco a cada requisição (linhas 26-27), por isso a desativação vale na hora.
> - Implementação: `src/modules/usuarios/` (application, http, infra) e
>   `docs/openapi.json` gerado por `npm run openapi`.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O que o trecho de endpoints sugere e o Prisma não tem está na seção 6
> (lacunas). Nenhuma coluna, tabela ou migration nova.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` |
| Rotas | substantivo no plural, em português e kebab-case (`/usuarios`) |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas e horas | ISO 8601 com fuso (`2026-12-12T13:57:18.000Z`) |
| IDs | inteiro positivo (`User.id` é `Int`) |
| E-mail | normalizado para minúsculas e sem espaços nas bordas |
| Senha | texto apenas no `POST`; nunca em resposta, log ou query string |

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
    "details": [{ "field": "senha", "message": "A senha deve ter entre 10 e 128 caracteres." }]
  }
}
```

`details` só aparece em erros de validação com campo identificável. Nunca se
retorna stack trace, nome de host, SQL, mensagem de driver, senha ou hash.

### 1.3 Paginação

| Parâmetro | Tipo | Obrigatório | Padrão | Limite | Regra |
|---|---|---|---|---|---|
| `page` | integer | não | `1` | `>= 1` | página 1-indexada |
| `limit` | integer | não | `20` | `1..100` | acima de 100 → 400 |

`totalPages = ceil(total / limit)`; quando `total = 0`, `totalPages = 0`.
A ordenação sempre inclui o `id` como desempate final.

### 1.4 Autenticação e autorização

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida,
  expirada ou de conta inativa → **401** `NAO_AUTENTICADO`.
- Autenticado sem permissão → **403** `SEM_PERMISSAO`.
- A decisão por rota vem da matriz única em
  `src/modules/auth/domain/permissoes.ts` (recurso `usuarios`); a decisão sobre
  **quem é o alvo** vem de `src/modules/auth/domain/politicas.ts`. Controller
  e caso de uso não comparam papel com `if`.

| Endpoint | Ação | Papéis permitidos |
|---|---|---|
| `GET /api/v1/usuarios` | `ler` | `ADMIN`, `GERENTE` |
| `GET /api/v1/usuarios/:id` | `ler` | `ADMIN`, `GERENTE` |
| `POST /api/v1/usuarios` | `criar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/usuarios/:id` | `editar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/usuarios/:id/papel` | `editar` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/usuarios/:id/status` | `desativar` | `ADMIN`, `GERENTE` |

Regras de alvo, aplicadas pelas políticas (não pela matriz):

- `ADMIN` cria/edita qualquer papel, inclusive `ADMIN`.
- `GERENTE` cria/edita apenas `ATENDENTE`, `TOSADOR` e `VETERINARIO` e **nunca
  toca conta `ADMIN`** — nem para editar dados, nem para mudar papel, nem para
  desativar.
- Ninguém altera o próprio papel nem desativa a si mesmo → **403**
  `SEM_PERMISSAO` (`AutoAlteracaoNaoPermitidaError`). Reativar a si mesmo é
  permitido (não reduz o acesso de ninguém).
- A instalação nunca fica sem `ADMIN` ativo → **409** `ULTIMO_ADMIN`.
- Recurso inexistente → **404**, nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, enum (`papel`, `ordenarPor`, `ordem`) fora da lista, `senha` fora de 10..128 (Zod, antes do hash) |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: e-mail sem formato válido, nome fora de 2..120, `funcionarioId` inexistente. `senha` fora de 10..128 só chega aqui em chamada direta ao caso de uso; na API a borda responde 400 antes do hash |

O `POST` exige `papel`; papel fora do enum é 400 (Zod). A aplicação revalida o
papel antes da política e, em chamada direta, responde 422 — o wire sempre vê
400 nesse caso.

### 1.6 Sem exclusão

- Não existe endpoint `DELETE /usuarios/:id`.
- `User` **não tem `deletedAt`**: desativar é `ativo = false`, sem apagar a
  linha. A conta desativada continua acessível por `id` e filtrável na
  listagem; o que deixa de funcionar é a autenticação.
- O vínculo com `Funcionario` é `SetNull` quando o usuário é apagado, mas
  nenhuma rota deste módulo apaga usuário.

### 1.7 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova. Renomear campo, tornar campo obrigatório, remover campo de
resposta ou mudar o significado de um campo exige nova versão (`/api/v2`).

---

## 2. Objeto `Usuario` de saída

Todos os campos existem no model `User` ou são derivados dele
(`prisma/contract/20-usuarios.prisma:26-47`).

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | `User.id` (`:27`) |
| `nome` | string | não | 2..120; derivado de `name` com fallback para `username`/`email` em contas antigas | `User.name` (`:30`) |
| `email` | string | não | minúsculas, sem espaços; único | `User.email` (`:28`, `@unique`) |
| `papel` | string | não | `ADMIN` \| `GERENTE` \| `ATENDENTE` \| `TOSADOR` \| `VETERINARIO` | `User.papel` (`:34`) |
| `ativo` | boolean | não | `true` = pode autenticar; `false` = desativado | `User.ativo` (`:35`) |
| `possuiFuncionario` | boolean | não | derivado: existe `Funcionario.userId = User.id`; **não** expõe `userId` | derivado de `Funcionario.userId` (`:67`) |
| `createdAt` | string | não | ISO 8601 UTC | mixin `Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | mixin `Timestamps` |

**Não retornados:** `senhaHash` (nem existe em nenhuma resposta), `username`
(coluna existe, mas não é aceita nem devolvida nesta versão), `ultimoLogin`,
`funcionarioId`/`userId`, relações (`funcionario`, `caixas`, `compras`,
`estornos`, `movimentacoesEstoque`, `logsAuditoria`) e qualquer dado interno.
O wire só indica se há vínculo (`possuiFuncionario`), seguindo a mesma decisão
do módulo Funcionários (`possuiUsuario`).

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 7,
    "nome": "Ana Paula Ribeiro",
    "email": "ana@petmanager.local",
    "papel": "ATENDENTE",
    "ativo": true,
    "possuiFuncionario": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T14:10:02.000Z"
  },
  "message": "Usuário encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/usuarios`

Lista usuários com busca, filtros e paginação.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `busca` | string | não | texto livre; casa `name`, `email` e `username`, sem diferenciar maiúsculas/minúsculas | ≤120 |
| `papel` | string | não | membro de `PapelUsuario` | — |
| `ativo` | boolean | não | `true` \| `false` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `nome` \| `email` \| `createdAt`; default `nome` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. `nome` ordena pela coluna `User.name`.

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 7,
      "nome": "Ana Paula Ribeiro",
      "email": "ana@petmanager.local",
      "papel": "ATENDENTE",
      "ativo": true,
      "possuiFuncionario": true,
      "createdAt": "2026-12-12T13:57:18.000Z",
      "updatedAt": "2026-12-12T14:10:02.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, enum fora da lista |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `usuarios:ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `GET /api/v1/usuarios/:id`

Retorna um usuário pelo identificador.

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto da seção 2.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `USUARIO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel sem `usuarios:ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/usuarios`

Cria uma conta. **Único endpoint que aceita senha.**

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `nome` | string | **sim** | texto livre, sem espaços nas bordas | 2..120 | `User.name` |
| `email` | string | **sim** | formato de e-mail; normalizado para minúsculas; único | ≤254 | `User.email` |
| `senha` | string | **sim** | 10..128 caracteres; **não** sofre `trim`; validada no Zod antes do hash; vira hash scrypt | 10..128 | `User.senhaHash` (derivado) |
| `papel` | string | **sim** | membro de `PapelUsuario`; obedecer à política do ator | enum | `User.papel` |
| `funcionarioId` | integer \| null | não | funcionário existente e ainda não vinculado; vínculo 1:1 | `>= 1` | `Funcionario.userId` |

Regras de entrada:

- `ativo` nasce `true`; `id`, `username`, `senhaHash`, `ultimoLogin`,
  `createdAt`, `updatedAt` e `empresaId` são rejeitados com 400.
- Senha fora de 10..128 → **400** com `details: [{ "field": "senha" }]`, validada no Zod **antes** do hash. O domínio revalida a mesma faixa como defesa para chamadas diretas (422).
  O domínio define a força mínima; a borda só limita o tamanho técnico (1024).
- E-mail inválido → **422** `details.field = "email"`; já cadastrado (mesmo em
  caixa diferente) → **409** `EMAIL_JA_CADASTRADO`, mensagem fixa
  `"Já existe um usuário com este e-mail."`, sem revelar nome, `id`, papel ou
  situação da conta existente.
- `papel` de `ADMIN` por `GERENTE`, ou `GERENTE`/`ADMIN` por `GERENTE` → 403.
- `funcionarioId` inexistente → **422** `details.field = "funcionarioId"`.
- `funcionarioId` já vinculado (inclusive se outro request venceu a corrida) →
  **409** `FUNCIONARIO_JA_VINCULADO`. O índice único
  `Funcionario_userId_key` é a garantia final.
- A conta e o vínculo são gravados na **mesma transação**: se o vínculo falhar,
  a conta não fica criada.

**Resposta 201** (header `Location: /api/v1/usuarios/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 7,
    "nome": "Ana Paula Ribeiro",
    "email": "ana@petmanager.local",
    "papel": "ATENDENTE",
    "ativo": true,
    "possuiFuncionario": true,
    "createdAt": "2026-12-12T13:57:18.000Z",
    "updatedAt": "2026-12-12T13:57:18.000Z"
  },
  "message": "Usuário criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `ativo`, `senhaHash`, `username`, `empresaId`), tipo errado, obrigatório ausente, `papel` fora do enum, `senha` fora de 10..128 |
| 403 | `SEM_PERMISSAO` | ator sem `usuarios:criar` ou papel do novo usuário não atribuível |
| 409 | `EMAIL_JA_CADASTRADO` | e-mail já pertence a outra conta |
| 409 | `FUNCIONARIO_JA_VINCULADO` | funcionário já possui usuário |
| 422 | `VALIDATION_ERROR` | e-mail, nome ou `funcionarioId` inválidos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.4 `PATCH /api/v1/usuarios/:id`

Atualiza parcialmente os dados cadastrais.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `nome` | string | não | texto livre, sem espaços nas bordas | 2..120 |
| `email` | string | não | formato de e-mail; normalizado para minúsculas; único | ≤254 |

Regras:

- Omitir um campo = não alterar; corpo vazio (`{}`) → 400.
- **Imutáveis por esta rota (400):** `papel` (use `/papel`), `ativo` (use
  `/status`), `senha` (fluxo futuro de troca de senha), `funcionarioId`
  (vínculo só na criação nesta versão), `id`, `username`, `senhaHash`,
  `createdAt`, `updatedAt`, `empresaId`.
- `ADMIN` edita qualquer conta; `GERENTE` edita apenas contas que não são
  `ADMIN`; `ATENDENTE`/`TOSADOR`/`VETERINARIO` recebem 403 na rota.
- E-mail duplicado → 409 `EMAIL_JA_CADASTRADO`; e-mail inválido → 422;
  nome inválido → 422.

**Resposta 200:** objeto atualizado da seção 2, com
`"message": "Usuário atualizado com sucesso."`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo desconhecido/imutável, tipo errado |
| 403 | `SEM_PERMISSAO` | ator sem `usuarios:editar` ou alvo `ADMIN` para `GERENTE` |
| 404 | `USUARIO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `EMAIL_JA_CADASTRADO` | novo e-mail já pertence a outra conta |
| 422 | `VALIDATION_ERROR` | nome ou e-mail inválidos |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `PATCH /api/v1/usuarios/:id/status`

Altera a situação da conta. Não apaga dados.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores |
|---|---|---|---|
| `ativo` | boolean | **sim** | `true` = ativar, `false` = desativar |

Regras:

- **Idempotente** (decisão herdada): repetir o estado atual responde **200** com
  o estado atual e `updatedAt` inalterado, sem erro.
- Desativar a si mesmo → **403** `SEM_PERMISSAO`.
- `GERENTE` não desativa conta `ADMIN` → 403.
- Desativar o último `ADMIN` ativo → **409** `ULTIMO_ADMIN`.
- Reativar não tem a restrição de autoalteração; `GERENTE` continua sem poder
  reativar conta `ADMIN`.
- **Desativação imediata:** o resolvedor Bearer relê o banco a cada requisição
  (`resolvedor-de-token.ts:26-27`), então o token da conta desativada passa a
  receber **401** `NAO_AUTENTICADO` na requisição seguinte, mesmo dentro da
  validade do token. Há teste de integração desse comportamento.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "id": 7,
    "ativo": false,
    "updatedAt": "2026-12-12T14:20:00.000Z"
  },
  "message": "Usuário desativado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `ativo` ausente ou não booleano |
| 403 | `SEM_PERMISSAO` | autoalteração, alvo `ADMIN` para `GERENTE` ou ator sem `usuarios:desativar` |
| 404 | `USUARIO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `ULTIMO_ADMIN` | desativação deixaria a instalação sem `ADMIN` ativo |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.6 `PATCH /api/v1/usuarios/:id/papel`

Altera o papel da conta.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores |
|---|---|---|---|
| `papel` | string | **sim** | `ADMIN` \| `GERENTE` \| `ATENDENTE` \| `TOSADOR` \| `VETERINARIO` |

Regras:

- `ADMIN` atribui qualquer papel; `GERENTE` atribui somente `ATENDENTE`,
  `TOSADOR` e `VETERINARIO` → 403 nos demais casos.
- `GERENTE` nunca altera o papel de uma conta `ADMIN` → 403.
- Ninguém altera o próprio papel → 403 `SEM_PERMISSAO`.
- Rebaixar o último `ADMIN` ativo → **409** `ULTIMO_ADMIN`.
- Repetir o papel atual é **no-op** (200 com `updatedAt` inalterado).
- A contagem de `ADMIN`s ativos e a escrita do papel ocorrem na **mesma
  transação**, com `FOR UPDATE` nas linhas de `ADMIN` ativo e ordem fixa de
  aquisição de lock. Duas requisições simultâneas de rebaixamento não podem
  deixar a instalação sem `ADMIN`: uma recebe 200 e a outra 409.

**Resposta 200:** objeto atualizado da seção 2, com
`"message": "Papel do usuário atualizado com sucesso."`.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `papel` ausente, tipo errado ou fora do enum |
| 403 | `SEM_PERMISSAO` | autoalteração, alvo `ADMIN` para `GERENTE` ou papel não atribuível |
| 404 | `USUARIO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `ULTIMO_ADMIN` | rebaixamento deixaria a instalação sem `ADMIN` ativo |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

## 4. Segurança e privacidade

### 4.1 Senha

- **Só entra no `POST /usuarios`.** `PATCH /:id` rejeita `senha` como campo
  desconhecido (400). Troca de senha e recuperação são fluxos futuros.
- **Força mínima:** 10 caracteres (`SENHA_MINIMA`, `usuario.validacao.ts:9`);
  máximo 128 (`SENHA_MAXIMA`, `:12`). Não há `trim`: espaços fazem parte da
  senha. Fora da faixa → **400** no Zod, antes do hash; o domínio revalida a
  faixa e responde 422 apenas em chamada direta ao caso de uso.
- **Hash:** `ScryptHasher` existente (`scrypt$N$r$p$sal$digest`), sal aleatório
  por senha e comparação em tempo constante no login.
- **Nunca em resposta, log ou erro.** O DTO de saída não tem campo de senha nem
  de hash; a mensagem de senha fraca não ecoa o valor recebido. Os testes
  verificam que a resposta e o JSON não contêm a senha nem o prefixo do hash.

### 4.2 Papéis e alvos

- A matriz em `permissoes.ts` é a única fonte de "quem chega à operação"; as
  políticas de objeto em `politicas.ts` decidem sobre o alvo.
- `ADMIN`: cria/edita qualquer papel, inclusive `ADMIN`.
- `GERENTE`: cria/edita apenas `ATENDENTE`, `TOSADOR` e `VETERINARIO`; não
  edita, não muda papel e não desativa conta `ADMIN`.
- `ATENDENTE`, `TOSADOR` e `VETERINARIO`: 403 em toda a superfície de Usuários
  (a matriz não lhes concede `usuarios:*`).
- Nenhum `if` de papel no controller: as rotas declaram
  `autorizar("usuarios", ação)` e os casos de uso chamam as políticas.

### 4.3 Último ADMIN ativo

- **Desativar** (`validarDesativacaoDeUsuario`) e **rebaixar**
  (`validarAlteracaoDePapel`) recusam a operação quando a contagem de `ADMIN`s
  ativos é `<= 1`, com **409** `ULTIMO_ADMIN`.
- A contagem e a escrita acontecem **na mesma transação** da porta
  (`PrismaUsuarioRepository.alterarPapel` / `alterarStatus`): as linhas de
  `ADMIN` ativo são lidas com `FOR UPDATE` e ordenadas por `id` antes da
  contagem; só então a política roda e a linha alvo é atualizada.
- **Corrida coberta por teste de integração:** duas requisições HTTP
  simultâneas, cada uma desativando o outro `ADMIN` de um par, passam pelo
  `autenticar` antes de qualquer escrita (barreira de teste), e o banco
  serializa as transações. Resultado determinístico: uma 200, a outra 409
  `ULTIMO_ADMIN`; sobra exatamente um `ADMIN` ativo.
- O 409 também é alcançável por chamadas diretas/serviço quando o ator não é
  uma conta do banco; na API autenticada, o caminho normal é a corrida entre
  dois `ADMIN`s, porque o ator é sempre um `ADMIN` ativo e o alvo do
  rebaixamento/desativação não pode ser ele mesmo.

### 4.4 Autoalteração

- `PATCH /:id/papel` e `PATCH /:id/status { ativo: false }` comparam
  `Principal.usuarioId` com o `id` do alvo e respondem **403**
  `SEM_PERMISSAO` (`AutoAlteracaoNaoPermitidaError`).
- Editar o próprio nome/e-mail é permitido (não altera privilégio).
- Reativar a si mesmo é permitido; a restrição é apenas desativar.

### 4.5 Vínculo funcionário ↔ usuário

- `Funcionario.userId` é `Int? @unique`
  (`prisma/contract/20-usuarios.prisma:67`): no máximo um usuário por
  funcionário e no máximo um funcionário por usuário.
- O vínculo é feito **somente no `POST /usuarios`**, na mesma transação da
  conta. Funcionário inexistente → 422 `details.funcionarioId`; funcionário já
  vinculado → **409** `FUNCIONARIO_JA_VINCULADO` (código estável já usado pelo
  módulo de autenticação).
- A violação do índice único também é traduzida para o mesmo 409, cobrindo a
  corrida entre duas criações.
- O wire não expõe `funcionarioId`/`userId`; apenas `possuiFuncionario`.
- **Trocar/remover vínculo depois do cadastro não existe nesta versão.** A
  proposta é um endpoint dedicado de vínculo, **só ADMIN**, com a mesma regra
  1:1 e teste de corrida; está registrado como pendência na seção 8, não
  implementado aqui.

### 4.6 E-mail

- Normalizado para minúsculas e sem espaços nas bordas antes de qualquer
  checagem; a unicidade do banco (`User_email_key`) é global.
- Duplicado → **409** `EMAIL_JA_CADASTRADO` com mensagem fixa, sem revelar
  nome, `id`, papel ou situação da conta existente.
- Formato inválido → 422 (a forma "string" já passou pelo Zod).

### 4.7 Desativação imediata

- `criarResolvedorDeToken` consulta `User` por `id` e exige `ativo = true` em
  **toda** requisição (`src/modules/auth/infra/resolvedor-de-token.ts:26-27`).
- Portanto, desativar uma conta invalida o token já emitido na requisição
  seguinte, sem esperar a expiração. O teste de integração faz `GET` com o
  token antes (200), desativa por outro `ADMIN` e repete o `GET` (401
  `NAO_AUTENTICADO`).

### 4.8 Dados internos

- Nunca retornar `senhaHash`, `username`, `ultimoLogin`, tokens, relações ou
  mensagens de banco.
- Mensagens de erro não ecoam o valor recebido de senha/e-mail.
- O `POST` devolve `Location`; não há 204.

---

## 5. Erros comuns e registro de códigos

Códigos são estáveis e só crescem. Clientes ramificam pelo `code`, nunca pela
`message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (seção 1.5) | schemas Zod + `DomainError` |
| `USUARIO_NAO_ENCONTRADO` | 404 | `id` inexistente | `src/modules/usuarios/domain/errors.ts` |
| `EMAIL_JA_CADASTRADO` | 409 | e-mail já pertence a outra conta | índice `User_email_key`; SQLSTATE `23505` |
| `FUNCIONARIO_JA_VINCULADO` | 409 | funcionário já possui usuário | índice `Funcionario_userId_key`; `src/modules/auth/domain/errors.ts` |
| `ULTIMO_ADMIN` | 409 | operação deixaria a instalação sem `ADMIN` ativo | `UltimoAdminError`; políticas de usuário |
| `SEM_PERMISSAO` | 403 | ator sem a célula `usuarios:*`, alvo `ADMIN` para `GERENTE` ou autoalteração | `auth.middleware` + `politicas.ts` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida, expirada ou conta inativa | `auth.middleware` / resolvedor |
| `ERRO_INTERNO` | 500 | falha inesperada; sem detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.details` é `[{ "field": string, "message": string }]`, presente apenas
  quando há campo identificável (400/422).
- Nenhum 5xx revela stack, SQL ou nome de host.
- `PATCH /status` é idempotente: repetir o valor atual responde 200, não 409.
- A mensagem de `EMAIL_JA_CADASTRADO` é sempre
  `"Já existe um usuário com este e-mail."`.
- A mensagem de `ULTIMO_ADMIN` varia apenas entre rebaixar/desativar, sem
  revelar dados de outras contas.

---

## 6. Lacunas — sugerido pelo trecho de endpoints e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento ou
do domain clássico que **não tem coluna/rota** nesta versão.

| Item | Onde aparece | Situação no Prisma | Decisão |
|---|---|---|---|
| `username` | model `User` tem a coluna (`20-usuarios.prisma:29`), mas o trecho pede só "Nome" | coluna anulável, sem uso no produto | não é aceito nem devolvido; fica para quando houver login por username |
| troca de senha (`change-password`) | pedido explicitamente futuro no enunciado | só `senhaHash` | fora desta versão; `PATCH /:id` rejeita `senha` |
| recuperação/reset de senha | fluxo comum de usuários | sem tabela de token/reset | fora desta versão |
| vincular/desvincular/trocar funcionário depois do cadastro | `funcionario` opcional no `POST` | vínculo 1:1 existe (`Funcionario.userId`) | só na criação nesta versão; endpoint dedicado `PUT /usuarios/:id/vinculo` (só ADMIN) é pendência da §8 |
| `DELETE /usuarios/:id` | lista de códigos inclui exclusão | sem `deletedAt`; desativar é `ativo` | fora de escopo: sem exclusão |
| `ultimoLogin` | coluna existe (`:36`); login não a atualiza hoje | `DateTime?` | não exposta; atualização fica para o módulo de autenticação |
| auditoria de alterações de usuário | `LogAuditoria` existe | tabela separada, sem escrita neste módulo | fora desta versão |
| motivo/data de desativação | domain clássico (`desativadoEm`, `motivoDesativacao`) | sem colunas | não haverá coluna; decisão herdada de desativação sem motivo |
| `empresaId` | regra de não aceitar do frontend | instalação single-tenant, sem coluna | rejeitar como desconhecido (400) |
| 204 No Content | lista de códigos | nenhuma rota devolve corpo vazio | documentado como não usado |
| histórico de papéis | produto pode pedir trilha | sem tabela | fora desta versão; só o valor atual |
| id textual | domain clássico usa `string` | `User.id` é `Int` | wire usa inteiro |
| enum `ATIVO`/`INATIVO` | domain clássico | coluna `ativo Boolean` | wire usa `{ "ativo": boolean }` |

---

## 7. Divergências entre o domain clássico e o Prisma

| Domain (`src/domain/usuario/`) | Prisma (`prisma/contract/20-usuarios.prisma:26-47`) |
|---|---|
| `id: string` | `id Int` |
| `nome` | `name` (anulável) |
| `email: Email` | `email String @unique` |
| `status` `ATIVO`/`INATIVO` | `ativo Boolean` |
| `criadoEm` / `atualizadoEm` | `createdAt` / `updatedAt` |
| `desativadoEm` / `motivoDesativacao` | não existem |
| `papel` validado por lista local | enum `PapelUsuario` + CHECK no banco |
| autorização por ator fora do domínio | políticas em `src/modules/auth/domain/politicas.ts` |

O domain é a camada de regra; a tradução `nome ⇄ name`, `ativo ⇄ status`, a
projeção `possuiFuncionario` e a idempotência de `status`/`papel` ficam na
Application. A porta antiga `src/domain/ports/usuario-repository.ts` (id
textual, sem listagem) **não** é usada pelo módulo novo; a porta local é
`src/modules/usuarios/application/ports/usuario-repository.ts`.

---

## 8. Decisões e pendências

### Decisões aplicadas

1. **Senha:** só no `POST`; 10..128 caracteres, validada no Zod antes do
   hash; hash `ScryptHasher`; nunca em resposta/log; `PATCH` rejeita `senha`
   (400).
2. **Papéis:** matriz existente de `usuarios` reaproveitada; nenhuma permissão
   nova. `ADMIN` tudo; `GERENTE` só operacionais e nunca conta `ADMIN`.
3. **Último ADMIN:** 409 `ULTIMO_ADMIN` nos dois caminhos (desativar e
   rebaixar), com contagem + escrita na mesma transação e `FOR UPDATE`.
4. **Autoalteração:** não muda o próprio papel nem desativa a si mesmo (403);
   reativar a si mesmo é permitido; editar o próprio nome/e-mail é permitido.
5. **Vínculo:** `funcionarioId` opcional no `POST`; vínculo repetido → 409
   `FUNCIONARIO_JA_VINCULADO`; funcionário inexistente → 422; conta e vínculo
   na mesma transação.
6. **E-mail:** normalizado em minúsculas; único; 409 com mensagem mínima.
7. **Validação:** Zod valida forma (400); domínio/aplicação valida regra (422).
8. **Idempotência:** `PATCH /status` repete 200 sem regravar `updatedAt`;
   `PATCH /papel` repetido é no-op.
9. **Sem `DELETE` e sem migration:** lacunas vão para a seção 6.
10. **Desativação imediata:** garantida pelo resolvedor que lê o banco por
    requisição; coberta por teste de integração.
11. **Privacidade:** resposta só com `id`, `nome`, `email`, `papel`, `ativo`,
    `possuiFuncionario` e timestamps.
12. **OpenAPI:** rotas registradas em `usuario.openapi.ts` e `docs/openapi.json`
    regenerado por `npm run openapi`.

### Pendências (não bloqueiam esta versão)

1. **`ler-proprio` de Funcionários:** o vínculo `Funcionario.userId` agora
   existe e é gravado pelo `POST /usuarios`, mas **não** foi ligado à célula
   `funcionarios.ler-proprio` nesta tarefa. A rota de leitura do próprio
   cadastro por `TOSADOR`/`VETERINARIO` continua pendente e exige uma rota em
   Funcionários que compare `UserId` com o principal.
2. **Troca de senha:** criar `POST /usuarios/:id/senha` (ou equivalente) com
   validação da senha atual, força mínima e invalidação de tokens; hoje não há
   como trocar a senha pela API.
3. **Endpoint dedicado de vínculo:** proposta `PUT /api/v1/usuarios/:id/vinculo`
   com corpo `{ funcionarioId }`, **só ADMIN** (célula nova `usuarios.vincular`
   na matriz, em commit separado), regra 1:1, **409** `FUNCIONARIO_JA_VINCULADO`,
   transação com bloqueio da linha do funcionário e **teste de corrida** entre
   dois vínculos concorrentes. Até lá o vínculo só existe no `POST` e o
   `PATCH /:id` rejeita `funcionarioId`.
4. **`username`:** definir se será aceito no cadastro/login ou removido do
   contrato Prisma.
5. **Auditoria:** registrar criação, alteração de papel e desativação em
   `LogAuditoria`.
6. **Convergência de portas:** a porta antiga `src/domain/ports/usuario-repository.ts`
   (`id: string`) atende serviços clássicos; o módulo novo usa porta local com
   `id: number` e listagem. Unificar fica para tarefa futura.
7. **`ultimoLogin`:** atualizar no login e, se o produto quiser, expor na
   listagem (dado pessoal: exige decisão de privacidade).
8. **Recuperação de senha:** fluxo assíncrono com token de uso único; fora do
   escopo atual.
