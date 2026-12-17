# Contrato de API — Agendamentos

> **Status:** contrato aprovado (Fase 1). Fase 2 em andamento: passos 1 e 2
> concluídos (porta, DTOs, casos de uso e testes em memória). Ainda não existem
> Prisma, migration, rotas, OpenAPI nem composição da aplicação. Este arquivo
> é a fonte de verdade para a implementação.
>
> **Escopo:** os 13 endpoints do documento de endpoints colado nesta tarefa:
> 10 de agendamentos e 3 de bloqueios de agenda. **Os bloqueios dependem de
> model/tabela `BloqueioAgenda`**, cuja criação foi aprovada em D1 (a migration
> entra na fase de Prisma); o contrato deles está nas seções 3.11–3.13 e 6.
>
> **Onde o módulo vive:** `src/modules/agendamentos/` (novo módulo; ainda não
> existe). O módulo **não** altera o agregado clássico
> `src/domain/agendamento/` nem a porta antiga
> `src/domain/ports/agendamento-repository.ts`; a porta nova é local e usa
> `id: Int`. Reaproveita os tipos derivados do Prisma já existentes em
> `src/modules/servicos/domain/agendamento.entity.ts` e
> `src/modules/servicos/domain/agendamento-servico.entity.ts`.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/40-servicos.prisma` — enum
>   `StatusAgendamento` (`:15-23`), model `Servico` (`:35-49`), model
>   `Agendamento` (`:72-92`) e model `AgendamentoServico` (`:107-120`). O
>   projeto usa contrato modular em `prisma/contract/*.prisma` (glob em
>   `prisma.config.ts`); **não existe `prisma/schema.prisma`**.
> - Referências usadas pelo agendamento: `Cliente` e `Animal`
>   (`prisma/contract/30-clientes.prisma:39-97`), `Funcionario`
>   (`prisma/contract/20-usuarios.prisma:56-77`).
> - Configuração da agenda: `HorarioFuncionamento` e
>   `ConfiguracaoAgendamento` (`prisma/contract/90-configuracoes.prisma:50-83`),
>   `ConfiguracaoSistema.fusoHorario` (`:31-44`).
> - Domain de comportamento: `src/domain/agendamento/agendamento.ts`,
>   `src/domain/agendamento/item-agendamento.ts`,
>   `src/domain/agendamento/status-agendamento.ts`,
>   `src/domain/agendamento/errors.ts` e
>   `src/domain/services/criar-agendamento.service.ts`.
> - Regras da agenda na configuração:
>   `docs/contratos/empresa-configuracoes.md` (seção 6.4: dia sem linha =
>   fechado) e `docs/modelo-de-dados.md` (ausência do singleton deve significar
>   usar os padrões).
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain clássico informa o comportamento já modelado (criação,
> snapshots, transições e erros). O que o documento de endpoints pede e o
> Prisma não tem está listado na seção 6.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts`) |
| Rotas | substantivo no plural, em português e kebab-case |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas e horários | ISO 8601 com fuso (`2026-12-18T13:00:00.000Z`) |
| Data de calendário | `YYYY-MM-DD` (ex.: `data` da disponibilidade) |
| Decimais | string decimal com ponto e a escala da coluna (ex.: `"90.00"`) |
| IDs | inteiro positivo (`Agendamento.id` é `Int`) |
| Duração | inteiro positivo em minutos (`AgendamentoServico.duracaoMinutos`) |
| Fuso da agenda | `ConfiguracaoSistema.fusoHorario` (padrão `America/Maceio`) |
| Status | enum `StatusAgendamento` do Prisma; não é aceito no `POST`/`PATCH` |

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
    "details": [{ "field": "servicoIds", "message": "Informe pelo menos um serviço." }]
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
  expirada → **401** `NAO_AUTENTICADO`
  (`src/modules/auth/http/auth.middleware.ts:32-43`).
- Usuário autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`
  (`src/modules/auth/http/auth.middleware.ts:45-56`).
- Cada rota declara a célula (recurso, ação) via `autorizar(...)`; não há `if`
  de papel no controller.
- O recurso `agendamentos` **ainda não existe** em `RECURSOS`
  (`src/modules/auth/domain/permissoes.ts:36-44`) nem na
  `MATRIZ_DE_PERMISSOES` (`:77-125`). Proposta de célula (a aprovar):

| Rota | Célula proposta | Papéis propostos |
|---|---|---|
| `GET /agendamentos` | `agendamentos.ler` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `GET /agendamentos/:id` | `agendamentos.ler` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `GET /agendamentos/disponibilidade` | `agendamentos.ler` | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `POST /agendamentos` | `agendamentos.criar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `PATCH /agendamentos/:id` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /agendamentos/:id/confirmacoes` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /agendamentos/:id/cancelamentos` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /agendamentos/:id/inicio` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /agendamentos/:id/conclusao` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `POST /agendamentos/:id/nao-comparecimento` | `agendamentos.editar` | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `GET /bloqueios-agenda` | `agendamentos.ler` (proposto) | `ADMIN`, `GERENTE`, `ATENDENTE`, `TOSADOR`, `VETERINARIO` |
| `POST /bloqueios-agenda` | `agendamentos.criar` (proposto) | `ADMIN`, `GERENTE`, `ATENDENTE` |
| `DELETE /bloqueios-agenda/:id` | `agendamentos.editar` (proposto) | `ADMIN`, `GERENTE`, `ATENDENTE` |

- A matriz é alterada em **commit separado** da implementação, de forma
  aditiva: nenhuma célula existente muda e o tipo `Recurso` deriva de
  `RECURSOS` (`src/modules/auth/domain/permissoes.ts:125`).
- A instalação é **single-tenant**: nenhuma tabela possui `empresaId`
  (`prisma/contract/10-empresa.prisma:4-10`). `empresaId` enviado pelo cliente
  é campo desconhecido → 400.
- Não se revela existência de recurso sem permissão: recurso inexistente → 404,
  nunca 403.
- Papéis e permissões para bloqueios podem ter célula própria se o produto
  quiser restringir mais; a proposta acima reaproveita `agendamentos`.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | requisição malformada: JSON inválido, tipo errado, campo desconhecido, obrigatório ausente, `id`/query malformado, `page`/`limit` fora da faixa, status/`diaSemana` fora do enum, data não parseável, `data` que não é `YYYY-MM-DD`, máscara proibida em campo que só aceita inteiro/ISO, texto acima do limite de aplicação |
| 422 | `VALIDATION_ERROR` | requisição bem-formada e semanticamente inválida: `de > ate`, ausência de serviço, serviço duplicado, duração incompatível com `fim - inicio`, intervalo inválido, motivo curto, referências inexistentes/inativas, animal de outro cliente, valor semântico inválido |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | transição/ação incompatível com o status atual |
| 409 | `AGENDAMENTO_CONFLITO_HORARIO` | funcionário já ocupado no intervalo solicitado |

O Zod cobre só forma e formato (400). Regras de negócio ficam no domain e
respondem 422, como em `src/modules/clientes/domain/cliente.validacao.ts:21-31`.
Os códigos estáveis desta versão estão na seção 4.

### 1.6 Ciclo de vida e ações de status

O `Agendamento` nasce `AGENDADO` (default do Prisma,
`prisma/contract/40-servicos.prisma:79`) e só muda por rotas de ação
específicas. `PATCH /agendamentos/:id` **não** aceita `status`, `canceladoEm`
nem `motivoCancelamento`.

| Ação | De | Para |
|---|---|---|
| `POST /:id/confirmacoes` | `AGENDADO` | `CONFIRMADO` |
| `POST /:id/inicio` | `CONFIRMADO` | `EM_ANDAMENTO` |
| `POST /:id/conclusao` | `EM_ANDAMENTO` | `CONCLUIDO` |
| `POST /:id/cancelamentos` | `AGENDADO`, `CONFIRMADO`, `EM_ANDAMENTO` | `CANCELADO` |
| `POST /:id/nao-comparecimento` | `AGENDADO`, `CONFIRMADO` | `NAO_COMPARECEU` |

Estados finais (`CONCLUIDO`, `CANCELADO`, `NAO_COMPARECEU`) não transicionam.
Qualquer ação fora da tabela → **409** `AGENDAMENTO_STATUS_INVALIDO`
(proposta; ver D4). Repetir a ação no mesmo status também é transição inválida
(409), não idempotente, salvo decisão contrária.

Não existe `DELETE /agendamentos/:id`: cancelar não apaga o registro e muda o
`status` para `CANCELADO`, preservando o histórico
(`prisma/contract/40-servicos.prisma:13-14,65-67`).

`cancelamentos` exige `motivo` (mínimo 3 caracteres no domain,
`src/domain/shared/validacao.ts:54-59`), grava `canceladoEm` com o relógio do
servidor e `motivoCancelamento`. As demais ações não têm coluna própria de
observação; a proposta de usar `observacoes` para elas está na seção 6.

### 1.7 Conflito de horário e concorrência

- O banco **não** garante conflito de horário; o próprio contrato Prisma
  registra que exigiria uma EXCLUDE constraint
  (`prisma/contract/40-servicos.prisma:69-71`).
- Proposta de regra: quando `funcionarioId` é informado, dois agendamentos do
  mesmo funcionário não podem se sobrepor. Intervalo tratado como
  `[inicio, fim)`; sobreposição quando `novo.inicio < existente.fim` e
  `novo.fim > existente.inicio`.
- Estados que ocupam a agenda: `AGENDADO`, `CONFIRMADO`, `EM_ANDAMENTO` e
  `CONCLUIDO` (histórico também não pode ser sobreposto). Não ocupam:
  `CANCELADO` e `NAO_COMPARECEU`.
- `funcionarioId` nulo: não há conflito de funcionário (não há profissional
  atribuído).
- `PATCH` verifica conflito ignorando o próprio agendamento.
- **Concorrência:** dois `POST`/`PATCH` simultâneos não podem gravar horários
  sobrepostos. Como não há constraint no banco, a Fase 2 precisa de uma
  estratégia transacional (ex.: transação com bloqueio por funcionário/data e
  nova conferência antes do commit) ou de uma migration com EXCLUDE. A
  estratégia precisa da sua decisão (D5). Não basta consultar antes de gravar.

### 1.8 Configuração usada pela disponibilidade

- `HorarioFuncionamento`: um período por dia (`diaSemana @unique`); dia sem
  linha significa **fechado** (`docs/contratos/empresa-configuracoes.md:484,796`).
  `abertura`/`fechamento` são `Time` e viram instantes no fuso
  `ConfiguracaoSistema.fusoHorario`.
- `ConfiguracaoAgendamento`: parâmetros da agenda
  (`prisma/contract/90-configuracoes.prisma:63-83`). Se o singleton não
  existir, valem os defaults do Prisma (ausência do singleton significa usar
  padrões, `docs/modelo-de-dados.md:366`).
- `ConfiguracaoSistema.fusoHorario`: `String` livre no banco; o valor IANA
  válido é garantido pela API de configurações (`:34`).
- Bloqueios de agenda não têm model no Prisma (seção 6); enquanto isso a
  disponibilidade não consegue excluir bloqueios.
- Regras propostas de geração de horários e o uso de `permiteEncaixe`,
  `confirmacaoAutomatica` e `limiteCancelamentoHoras` estão em D6/D8.

### 1.9 Versionamento

`/api/v1` é a versão da superfície. Este contrato é **aditivo**: cria uma
superfície nova, não altera nada existente. Renomear campo, tornar campo
obrigatório, remover campo de resposta ou mudar o significado de um campo exige
nova versão (`/api/v2`) e período de convivência.

---

## 2. Objeto `Agendamento` de saída

Todos os campos escalares abaixo existem no model `Agendamento`
(`prisma/contract/40-servicos.prisma:72-92`) e nos tipos derivados em
`src/modules/servicos/domain/agendamento.entity.ts`.

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `Agendamento.id` |
| `clienteId` | integer | não | inteiro positivo | — | `Agendamento.clienteId` |
| `animalId` | integer | não | inteiro positivo | — | `Agendamento.animalId` |
| `funcionarioId` | integer | sim | inteiro positivo | — | `Agendamento.funcionarioId` |
| `inicio` | string | não | ISO 8601 UTC | — | `Agendamento.inicio` |
| `fim` | string | não | ISO 8601 UTC; derivado de `inicio` + soma das durações | — | `Agendamento.fim` |
| `status` | string | não | `AGENDADO` \| `CONFIRMADO` \| `EM_ANDAMENTO` \| `CONCLUIDO` \| `CANCELADO` \| `NAO_COMPARECEU` | — | `Agendamento.status` |
| `observacoes` | string | sim | texto livre | ≤1000 (proposto; banco não limita) | `Agendamento.observacoes` |
| `canceladoEm` | string | sim | ISO 8601 UTC | — | `Agendamento.canceladoEm` |
| `motivoCancelamento` | string | sim | texto livre | 3..500 (proposto) | `Agendamento.motivoCancelamento` |
| `createdAt` | string | não | ISO 8601 UTC | — | `Agendamento.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `Agendamento.updatedAt` |
| `itens` | array | não | lista de `AgendamentoServico` ordenada por `id` crescente | — | relação `Agendamento.itens` |

Campos de cada item (`prisma/contract/40-servicos.prisma:107-120`):

| Campo | Tipo | Nulo | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `id` | integer | não | inteiro positivo | — | `AgendamentoServico.id` |
| `servicoId` | integer | não | inteiro positivo | — | `AgendamentoServico.servicoId` |
| `precoAplicado` | string | não | decimal como string, 2 casas | 10 dígitos, 2 casas | `AgendamentoServico.precoAplicado` |
| `duracaoMinutos` | integer | não | inteiro positivo | — | `AgendamentoServico.duracaoMinutos` |
| `createdAt` | string | não | ISO 8601 UTC | — | `AgendamentoServico.createdAt` |
| `updatedAt` | string | não | ISO 8601 UTC | — | `AgendamentoServico.updatedAt` |

**Não retornados:** `agendamentoId` dentro dos itens (redundante com o pai),
relações expandidas `cliente`, `animal` e `funcionario` (cada uma tem rota
própria), e qualquer dado de auditoria. `clienteId`, `animalId` e
`funcionarioId` continuam no wire como inteiros.

Exemplo:

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "AGENDADO",
    "observacoes": null,
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:00:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento encontrado."
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/agendamentos`

Lista agendamentos com filtros de período, funcionário e status.

**Params:** nenhum.

**Query** (todos opcionais):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `de` | string | não | ISO 8601; `inicio >= de` | — |
| `ate` | string | não | ISO 8601; `inicio <= ate` | — |
| `funcionarioId` | integer | não | inteiro positivo | `>= 1` |
| `status` | string | não | enum `StatusAgendamento` | — |
| `page` | integer | não | default `1` | `>= 1` |
| `limit` | integer | não | default `20` | `1..100` |
| `ordenarPor` | string | não | `inicio` \| `createdAt`; default `inicio` | — |
| `ordem` | string | não | `asc` \| `desc`; default `asc` | — |

Campo de query desconhecido → 400. A ordenação usa `id` como desempate final.
O intervalo usa `Agendamento.inicio`; `de` e `ate` são inclusivos.

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "id": 15,
      "clienteId": 42,
      "animalId": 7,
      "funcionarioId": 3,
      "inicio": "2026-12-18T13:00:00.000Z",
      "fim": "2026-12-18T14:00:00.000Z",
      "status": "AGENDADO",
      "observacoes": null,
      "canceladoEm": null,
      "motivoCancelamento": null,
      "createdAt": "2026-12-17T12:00:00.000Z",
      "updatedAt": "2026-12-17T12:00:00.000Z",
      "itens": [
        {
          "id": 21,
          "servicoId": 2,
          "precoAplicado": "90.00",
          "duracaoMinutos": 60,
          "createdAt": "2026-12-17T12:00:00.000Z",
          "updatedAt": "2026-12-17T12:00:00.000Z"
        }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, tipo inválido, `page < 1`, `limit` fora de `1..100`, `status` fora do enum, data não parseável |
| 422 | `VALIDATION_ERROR` | `de > ate` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `GET /api/v1/agendamentos/:id`

Retorna um agendamento completo (escalares + itens congelados).

**Params:**

| Parâmetro | Tipo | Obrigatório | Formato | Limite |
|---|---|---|---|---|
| `id` | integer | sim | inteiro positivo | `>= 1` |

**Resposta 200:** envelope de recurso com o objeto da seção 2.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "AGENDADO",
    "observacoes": null,
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:00:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento encontrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` não inteiro ou `< 1` |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `POST /api/v1/agendamentos`

Cria um agendamento. O cliente envia referências, início e serviços; o servidor
deriva `fim`, `status` inicial e os snapshots de preço/duração.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `clienteId` | integer | **sim** | inteiro positivo de cliente existente/ativo | `>= 1` | `Agendamento.clienteId` |
| `animalId` | integer | **sim** | inteiro positivo de animal existente/ativo do cliente | `>= 1` | `Agendamento.animalId` |
| `funcionarioId` | integer \| null | não | inteiro positivo de funcionário existente/apto | `>= 1` | `Agendamento.funcionarioId` |
| `inicio` | string | **sim** | ISO 8601 com fuso | — | `Agendamento.inicio` |
| `servicoIds` | integer[] | **sim** | lista ordenada de IDs de serviços existentes/ativos; sem repetição | mínimo 1 | relação `Agendamento.itens` |
| `observacoes` | string \| null | não | texto livre; vazio vira `null` | ≤1000 (proposto) | `Agendamento.observacoes` |

Campos rejeitados com 400 por não serem aceitos do cliente: `id`, `fim`,
`status`, `canceladoEm`, `motivoCancelamento`, `precoAplicado`,
`duracaoMinutos`, `createdAt`, `updatedAt` e `empresaId`.

Regras:

- `clienteId` inexistente ou excluído logicamente → 422
  `CLIENTE_NAO_ENCONTRADO` com `details[{field: "clienteId"}]`; cliente
  inativo → 422 `CLIENTE_INATIVO`. A regra clássica é
  `src/domain/services/criar-agendamento.service.ts:59-63` e
  `src/domain/cliente/cliente.ts:164`.
- `animalId` inexistente → 422 `ANIMAL_NAO_ENCONTRADO`; animal inativo → 422
  `ANIMAL_INATIVO`; animal de outro cliente → 422 `VALIDATION_ERROR` com
  `details[{field: "animalId"}]` (`src/domain/services/criar-agendamento.service.ts:65-69`,
  `src/domain/animal/animal.ts:227-231`).
- `funcionarioId`, quando informado, precisa existir e estar ativo/apto ao
  atendimento; não encontrado → 422 `FUNCIONARIO_NAO_ENCONTRADO`; desligado →
  422 `FUNCIONARIO_DESLIGADO` (`src/domain/services/criar-agendamento.service.ts:72-81`,
  `src/domain/funcionario/funcionario.ts:227-231`).
- Cada `servicoIds` precisa existir e estar ativo; não encontrado → 422
  `SERVICO_NAO_ENCONTRADO`; inativo → 422 `SERVICO_INATIVO`; lista vazia,
  servico repetido ou item inválido → 422 `VALIDATION_ERROR` com `servicoIds`
  (`src/domain/services/criar-agendamento.service.ts:49-56,83-94`).
- `precoAplicado` e `duracaoMinutos` de cada item são **snapshots** do serviço
  no momento da criação (`Servico.preco` e `Servico.duracaoMinutos`), nunca
  aceitos do cliente (`prisma/contract/40-servicos.prisma:96-114`).
- O servidor calcula `fim = inicio + Σ duracoes`; o domínio exige
  `fim > inicio` e a duração compatível com a soma dos itens
  (`src/domain/agendamento/agendamento.ts:109-128`). A constraint do banco só
  verifica `fim > inicio` (`:91`).
- O status inicial é `AGENDADO`, salvo decisão sobre
  `ConfiguracaoAgendamento.confirmacaoAutomatica` (D8).
- Conflito com outro agendamento do mesmo `funcionarioId` no intervalo →
  409 `AGENDAMENTO_CONFLITO_HORARIO` (regra da seção 1.7; concorrência em D5).

**Resposta 201** (com header `Location: /api/v1/agendamentos/{id}`):

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "AGENDADO",
    "observacoes": null,
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:00:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento criado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, campo desconhecido (inclui `fim`/`status`/`precoAplicado`/`duracaoMinutos`), tipo errado, `clienteId`/`animalId`/`inicio`/`servicoIds` ausentes, data inválida |
| 409 | `AGENDAMENTO_CONFLITO_HORARIO` | funcionário já tem agendamento ocupando o intervalo |
| 422 | `VALIDATION_ERROR` | `servicoIds` vazio/repetido, duração incompatível, intervalo inválido, animal de outro cliente ou referência semântica inválida |
| 422 | `CLIENTE_NAO_ENCONTRADO`, `CLIENTE_INATIVO` | cliente referenciado no body |
| 422 | `ANIMAL_NAO_ENCONTRADO`, `ANIMAL_INATIVO` | animal referenciado no body |
| 422 | `FUNCIONARIO_NAO_ENCONTRADO`, `FUNCIONARIO_DESLIGADO` | funcionário referenciado no body |
| 422 | `SERVICO_NAO_ENCONTRADO`, `SERVICO_INATIVO` | serviço referenciado no body |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.criar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.4 `PATCH /api/v1/agendamentos/:id`

Atualiza parcialmente um agendamento em estado editável. Proposta: aceitar
somente enquanto o status for `AGENDADO` ou `CONFIRMADO` (D3); em
`EM_ANDAMENTO`/finais → 409 `AGENDAMENTO_STATUS_INVALIDO`.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** os mesmos campos do `POST` (seção 3.3), **todos opcionais**, com:

- Omitir = não alterar.
- `null` limpa `funcionarioId` ou `observacoes`; `clienteId`, `animalId`,
  `inicio` e `servicoIds` não aceitam `null`.
- `status`, `canceladoEm`, `motivoCancelamento`, `id`, `fim`, `createdAt`,
  `updatedAt`, `empresaId`, `precoAplicado` e `duracaoMinutos` são rejeitados
  (400); para status use as rotas de ação (seção 1.6).
- Corpo vazio (`{}`) → 400.
- Quando `servicoIds` ou `inicio` mudam, o servidor recalcula `fim` e, se
  `servicoIds` muda, substitui os itens por novos snapshots dos preços/durações
  atuais; o cliente nunca envia `fim` nem preços.
- As regras de cliente/animal/funcionário/serviço ativo, relação animal ↔
  cliente, duração e conflito de horário são as mesmas do `POST`; no conflito,
  o próprio agendamento é ignorado na comparação.

**Resposta 200:** envelope de recurso com o objeto da seção 2 atualizado.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "AGENDADO",
    "observacoes": "Cliente prefere contato por WhatsApp.",
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:10:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento atualizado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, campo imutável/desconhecido, tipo errado |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_CONFLITO_HORARIO` | novo intervalo/funcionário conflita com outro agendamento |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não permite edição |
| 422 | `VALIDATION_ERROR` | referências semânticas, serviços, duração, intervalo ou animal de outro cliente inválidos |
| 422 | códigos de referência da seção 4 | cliente/animal/funcionário/serviço referenciado inválido/inativo |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.5 `POST /api/v1/agendamentos/:id/confirmacoes`

Confirma um agendamento `AGENDADO`, mudando o status para `CONFIRMADO`.
A confirmação é a própria rota; não há campo booleano `confirmado` (D2).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (opcional; `{}` é aceito):

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `observacoes` | string \| null | não | texto livre; vazio vira `null`; se enviado, substitui o texto atual | ≤1000 (proposto) | `Agendamento.observacoes` (proposta D2) |

**Resposta 200:** objeto da seção 2 com `status: "CONFIRMADO"` e `updatedAt`
atualizado.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "CONFIRMADO",
    "observacoes": "Cliente confirmou por WhatsApp.",
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:10:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento confirmado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/body inválido ou campo desconhecido |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não é `AGENDADO` |
| 422 | `VALIDATION_ERROR` | `observacoes` acima do limite |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.6 `POST /api/v1/agendamentos/:id/cancelamentos`

Cancela um agendamento, registrando o motivo e o instante do servidor.

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:**

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `motivo` | string | **sim** | texto livre, sem espaços nas bordas; mínimo 3 no domain | 3..500 (proposto) | `Agendamento.motivoCancelamento` |

**Resposta 200:** objeto da seção 2 com `status: "CANCELADO"`,
`canceladoEm` e `motivoCancelamento` preenchidos.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "CANCELADO",
    "observacoes": null,
    "canceladoEm": "2026-12-17T12:20:00.000Z",
    "motivoCancelamento": "Cliente desmarcou.",
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:20:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Agendamento cancelado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/body inválido, campo desconhecido, `motivo` ausente ou não string |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não permite cancelar (`CONCLUIDO`, `CANCELADO`, `NAO_COMPARECEU`) |
| 422 | `VALIDATION_ERROR` | `motivo` com menos de 3 ou acima de 500 caracteres |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

`limiteCancelamentoHoras` de `ConfiguracaoAgendamento` não é aplicado nesta
proposta; ver D8.

---

### 3.7 `POST /api/v1/agendamentos/:id/inicio`

Registra o início do atendimento (`CONFIRMADO` → `EM_ANDAMENTO`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body:** nenhum (ou `{}`). A especificação fala em "identificação do início
do atendimento"; o Prisma não tem `iniciadoEm` nem `iniciadoPor` e o
`funcionarioId` já existe no agendamento (D2). Campo desconhecido → 400.

**Resposta 200:** objeto da seção 2 com `status: "EM_ANDAMENTO"` e `updatedAt`
atualizado.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "EM_ANDAMENTO",
    "observacoes": null,
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-18T13:02:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Atendimento iniciado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` inválido ou campo/corpo desconhecido |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não é `CONFIRMADO` |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.8 `POST /api/v1/agendamentos/:id/conclusao`

Conclui o atendimento (`EM_ANDAMENTO` → `CONCLUIDO`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (opcional; `{}` é aceito):

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `observacoes` | string \| null | não | texto livre; vazio vira `null`; se enviado, substitui o texto atual | ≤1000 (proposto) | `Agendamento.observacoes` (proposta D2) |

**Resposta 200:** objeto da seção 2 com `status: "CONCLUIDO"` e `updatedAt`
atualizado.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "CONCLUIDO",
    "observacoes": "Banho concluído sem intercorrências.",
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-18T14:05:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Atendimento concluído com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/body inválido ou campo desconhecido |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não é `EM_ANDAMENTO` |
| 422 | `VALIDATION_ERROR` | `observacoes` acima do limite |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.9 `POST /api/v1/agendamentos/:id/nao-comparecimento`

Marca o não comparecimento (`AGENDADO` ou `CONFIRMADO` →
`NAO_COMPARECEU`).

**Params:** `id` integer, obrigatório, `>= 1`.

**Body** (opcional; `{}` é aceito):

| Campo | Tipo | Obrigatório | Formato / valores | Limite | Coluna Prisma |
|---|---|---|---|---|---|
| `observacoes` | string \| null | não | texto livre; vazio vira `null`; se enviado, substitui o texto atual | ≤1000 (proposto) | `Agendamento.observacoes` (proposta D2) |

**Resposta 200:** objeto da seção 2 com `status: "NAO_COMPARECEU"` e
`updatedAt` atualizado.

```json
{
  "success": true,
  "data": {
    "id": 15,
    "clienteId": 42,
    "animalId": 7,
    "funcionarioId": 3,
    "inicio": "2026-12-18T13:00:00.000Z",
    "fim": "2026-12-18T14:00:00.000Z",
    "status": "NAO_COMPARECEU",
    "observacoes": "Cliente não apareceu.",
    "canceladoEm": null,
    "motivoCancelamento": null,
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-18T14:15:00.000Z",
    "itens": [
      {
        "id": 21,
        "servicoId": 2,
        "precoAplicado": "90.00",
        "duracaoMinutos": 60,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
      }
    ]
  },
  "message": "Não comparecimento registrado com sucesso."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id`/body inválido ou campo desconhecido |
| 404 | `AGENDAMENTO_NAO_ENCONTRADO` | `id` inexistente |
| 409 | `AGENDAMENTO_STATUS_INVALIDO` | status atual não é `AGENDADO` nem `CONFIRMADO` |
| 422 | `VALIDATION_ERROR` | `observacoes` acima do limite |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.editar` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.10 `GET /api/v1/agendamentos/disponibilidade`

Lista possíveis horários de início para uma data. **A rota deve ser registrada
antes de `GET /agendamentos/:id`**, para que `disponibilidade` não seja lida
como `:id`.

**Query** (proposta; ver D6):

| Parâmetro | Tipo | Obrigatório | Formato / valores | Limite |
|---|---|---|---|---|
| `data` | string | **sim** | data de calendário `YYYY-MM-DD` no fuso da agenda | 10 |
| `duracaoMinutos` | integer | não | > 0; quando omitido e `servicoId` presente, usa a duração do serviço; quando ambos omitidos, usa `ConfiguracaoAgendamento.duracaoPadraoMinutos` | 1..1440 |
| `funcionarioId` | integer | não | funcionário existente/ativo; quando omitido, a proposta considera disponível se houver ao menos um funcionário ativo livre (D6) | `>= 1` |
| `servicoId` | integer | não | serviço existente/ativo; usado para validar e obter a duração quando `duracaoMinutos` não é informada | `>= 1` |

Regras propostas:

- Dia sem linha em `HorarioFuncionamento` ou com `aberto = false` → lista vazia.
- Horários de abertura/fechamento são interpretados no
  `ConfiguracaoSistema.fusoHorario`; os instantes são devolvidos em ISO 8601
  UTC.
- A grade parte de `abertura` e avança por
  `ConfiguracaoAgendamento.duracaoPadraoMinutos`; cada candidato precisa caber
  até `fechamento` e não pode conflitar com agendamento que ocupe a agenda
  (seção 1.7), respeitando `intervaloEntreAgendamentosMinutos` se essa regra
  for aprovada.
- Horários anteriores a `agora + antecedenciaMinimaMinutos` e datas além de
  `agora + diasAntecedenciaMaxima` não são retornados.
- `servicoId` inexistente/inativo → 422 `SERVICO_NAO_ENCONTRADO` /
  `SERVICO_INATIVO`; `funcionarioId` inexistente/desligado → 422
  `FUNCIONARIO_NAO_ENCONTRADO` / `FUNCIONARIO_DESLIGADO`.
- Bloqueios de agenda não entram enquanto não houver model (seção 6).

**Resposta 200:**

```json
{
  "success": true,
  "data": [
    {
      "inicio": "2026-12-18T13:00:00.000Z",
      "fim": "2026-12-18T14:00:00.000Z"
    },
    {
      "inicio": "2026-12-18T14:00:00.000Z",
      "fim": "2026-12-18T15:00:00.000Z"
    }
  ]
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida, `data` ausente/fora de `YYYY-MM-DD`, `duracaoMinutos`/`funcionarioId`/`servicoId` inválidos |
| 422 | `VALIDATION_ERROR` | data fora da janela permitida (se essa regra for aprovada) |
| 422 | `SERVICO_NAO_ENCONTRADO`, `SERVICO_INATIVO` | serviço referenciado inválido/inativo |
| 422 | `FUNCIONARIO_NAO_ENCONTRADO`, `FUNCIONARIO_DESLIGADO` | funcionário referenciado inválido/desligado |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | papel fora de `agendamentos.ler` |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.11–3.13 Bloqueios de agenda — **bloqueados por lacuna no Prisma**

> **Não implementar antes da decisão D1.** Não existe model nem tabela
> `BloqueioAgenda` em `prisma/contract/*.prisma` (busca nos arquivos de
> contrato não encontra `bloqueio`; os models existentes estão listados em
> `prisma/contract/`). O contrato abaixo é a proposta para o caso de o model
> ser criado por migration; os campos não existem hoje no Prisma e, por isso,
> estão na seção 6.

Objeto proposto de `BloqueioAgenda`:

| Campo | Tipo | Obrigatório | Formato / valores | Coluna proposta |
|---|---|---|---|---|
| `id` | integer | não | inteiro positivo gerado pelo banco | `id Int @id @default(autoincrement())` |
| `funcionarioId` | integer | sim | funcionário existente/ativo | `funcionarioId Int` |
| `inicio` | string | sim | ISO 8601 UTC | `inicio DateTime` |
| `fim` | string | sim | ISO 8601 UTC, posterior a `inicio` | `fim DateTime` |
| `motivo` | string | sim | texto livre | `motivo String` |
| `createdAt` | string | não | ISO 8601 UTC | `+Timestamps` |
| `updatedAt` | string | não | ISO 8601 UTC | `+Timestamps` |

#### 3.11 `GET /api/v1/bloqueios-agenda`

Query proposta: `de` (ISO 8601, `inicio >= de`), `ate` (ISO 8601,
`inicio <= ate`), `funcionarioId` (inteiro positivo), `page` (`>= 1`, default
1), `limit` (`1..100`, default 20). Ordenação por `inicio asc` e `id` como
desempate. Resposta 200 com `success`, `data: BloqueioAgenda[]` e `meta` de
paginação. Erros: 400 `VALIDATION_ERROR` (query inválida), 422
`VALIDATION_ERROR` (`de > ate`), 401, 403, 500.

#### 3.12 `POST /api/v1/bloqueios-agenda`

Body proposto:

| Campo | Tipo | Obrigatório | Formato / valores |
|---|---|---|---|
| `funcionarioId` | integer | **sim** | funcionário existente/ativo |
| `inicio` | string | **sim** | ISO 8601 UTC |
| `fim` | string | **sim** | ISO 8601 UTC, posterior a `inicio` |
| `motivo` | string | **sim** | texto livre, mínimo 3 (proposto) |

Resposta 201 com `Location: /api/v1/bloqueios-agenda/{id}` e objeto proposto;
erros 400 (forma), 422 (funcionário inexistente/desligado, intervalo inválido,
motivo curto, sobreposição com agendamento se decidido), 401, 403, 500.

#### 3.13 `DELETE /api/v1/bloqueios-agenda/:id`

Remove o bloqueio (proposta de exclusão física, pois o model não tem
`deletedAt`). Resposta 200:

```json
{
  "success": true,
  "data": { "id": 4 },
  "message": "Bloqueio excluído com sucesso."
}
```

Erros: 400 (`id` inválido), 404 `BLOQUEIO_NAO_ENCONTRADO` (proposto), 401,
403, 500.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem (registro aditivo). Clientes devem ramificar
pelo `code`, nunca pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver seção 1.5) | exemplo do documento de endpoints |
| `AGENDAMENTO_NAO_ENCONTRADO` | 404 | agendamento inexistente | `src/domain/agendamento/errors.ts:77-81` |
| `AGENDAMENTO_CONFLITO_HORARIO` | 409 | funcionário já ocupado no intervalo (proposto) | aplicação; banco não garante (`prisma/contract/40-servicos.prisma:69-71`) |
| `AGENDAMENTO_STATUS_INVALIDO` | 409 | ação incompatível com o status atual (proposto; ver D4) | `src/domain/agendamento/status-agendamento.ts:30-49` |
| `CLIENTE_NAO_ENCONTRADO` | 422 | cliente referenciado no body não existe; `details: clienteId` (em Clientes/Animais o mesmo código é 404 quando é o recurso da rota) | `src/domain/cliente/errors.ts:21-25` |
| `CLIENTE_INATIVO` | 422 | cliente referenciado existe, mas está inativo | `src/domain/cliente/errors.ts:3-7` |
| `ANIMAL_NAO_ENCONTRADO` | 422 | animal referenciado no body não existe | `src/domain/animal/errors.ts:45-49` |
| `ANIMAL_INATIVO` | 422 | animal referenciado existe, mas está inativo | `src/domain/animal/errors.ts:9-13` |
| `FUNCIONARIO_NAO_ENCONTRADO` | 422 | funcionário referenciado no body não existe | `src/domain/funcionario/errors.ts:39-43` |
| `FUNCIONARIO_DESLIGADO` | 422 | funcionário referenciado não está apto/está desligado | `src/domain/funcionario/errors.ts:15-19` |
| `SERVICO_NAO_ENCONTRADO` | 422 | serviço referenciado no body não existe | `src/domain/servico/errors.ts:35-39` |
| `SERVICO_INATIVO` | 422 | serviço referenciado existe, mas está inativo | `src/domain/servico/errors.ts:17-21` |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | `src/modules/auth/http/auth.middleware.ts:32-43` |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no recurso | `src/modules/auth/http/auth.middleware.ts:45-56` |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |
| `BLOQUEIO_NAO_ENCONTRADO` | 404 | bloqueio inexistente (reservado; depende de D1) | model proposto `BloqueioAgenda` (seção 6) |
| `BLOQUEIO_CONFLITO_HORARIO` | 409 | sobreposição de bloqueio (reservado; depende de D1) | model proposto `BloqueioAgenda` (seção 6) |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.code` é um dos códigos acima.
- `error.details` é uma lista de `{ "field": string, "message": string }`,
  presente apenas quando há campo identificável (400/422).
- Nenhum código 5xx revela stack, SQL, nome de host nem valor enviado.
- `204` não é usado em Agendamentos: cancelar/alterar status devolve 200 com
  corpo; a exclusão de bloqueio (se aprovada) devolve 200 com `data.id`.
- `PATCH /agendamentos/:id` não altera status; ações repetidas no mesmo estado
  seguem a decisão D4 (proposta: 409, não idempotente).

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /agendamentos` | `GET /api/v1/agendamentos` | lista de agendamentos | pronto para implementar |
| `GET /agendamentos/:id` | `GET /api/v1/agendamentos/:id` | agendamento | pronto para implementar |
| `POST /agendamentos` | `POST /api/v1/agendamentos` | agendamento | pronto para implementar |
| `PATCH /agendamentos/:id` | `PATCH /api/v1/agendamentos/:id` | agendamento | pronto para implementar (D3) |
| `POST /agendamentos/:id/confirmacoes` | `POST /api/v1/agendamentos/:id/confirmacoes` | confirmação | pronto (D2/D4) |
| `POST /agendamentos/:id/cancelamentos` | `POST /api/v1/agendamentos/:id/cancelamentos` | cancelamento | pronto (D4) |
| `POST /agendamentos/:id/inicio` | `POST /api/v1/agendamentos/:id/inicio` | início | pronto (D2/D4) |
| `POST /agendamentos/:id/conclusao` | `POST /api/v1/agendamentos/:id/conclusao` | conclusão | pronto (D2/D4) |
| `POST /agendamentos/:id/nao-comparecimento` | `POST /api/v1/agendamentos/:id/nao-comparecimento` | não comparecimento | pronto (D2/D4) |
| `GET /agendamentos/disponibilidade` | `GET /api/v1/agendamentos/disponibilidade` | disponibilidade | pronto (D6) |
| `GET /bloqueios-agenda` | `GET /api/v1/bloqueios-agenda` | bloqueios | **bloqueado: sem model `BloqueioAgenda`** |
| `POST /bloqueios-agenda` | `POST /api/v1/bloqueios-agenda` | bloqueio | **bloqueado: sem model `BloqueioAgenda`** |
| `DELETE /bloqueios-agenda/:id` | `DELETE /api/v1/bloqueios-agenda/:id` | bloqueio | **bloqueado: sem model `BloqueioAgenda`** |

As rotas foram derivadas do trecho de endpoints colado nesta tarefa; não foram
inferidas de README nem de mock legado.

---

## 6. Sugerido pelo documento (ou pelo domain) e ausente no Prisma

Nada abaixo foi inventado no contrato: cada linha é um pedido do documento de
endpoints ou do domain clássico que **não tem coluna** no contrato Prisma.
`BloqueioAgenda` e os campos de estado/ação são lacunas reais de modelagem;
enquanto não houver decisão, as rotas ou comportamentos correspondentes não
podem ser implementados sem inventar schema.

| Item | Onde aparece | Situação no Prisma | Decisão proposta | Precisa da sua decisão |
|---|---|---|---|---|
| Model/tabela `BloqueioAgenda` | `GET/POST /bloqueios-agenda`, `DELETE /bloqueios-agenda/:id`; exclusão de bloqueios na disponibilidade | **não existe** model nem tabela; nenhum arquivo de `prisma/contract/*.prisma` define bloqueio de agenda | criar model/tabela com `id`, `funcionarioId`, `inicio`, `fim`, `motivo`, `+Timestamps` e relação com `Funcionario` (migration), **ou** retirar as rotas de bloqueio desta frente | **sim (D1)** |
| `observacao` própria de confirmação/conclusão/não comparecimento | `POST /:id/confirmacoes` ("observação opcional"), `POST /:id/conclusao` ("informações da conclusão"), `POST /:id/nao-comparecimento` ("observação opcional") | só existe `Agendamento.observacoes` genérica (`prisma/contract/40-servicos.prisma:80`); não há coluna por ação nem histórico | usar `observacoes` como texto único (substitui o valor quando enviado), sem histórico por ação; **ou** criar colunas/tabela de histórico em migration | **sim (D2)** |
| `iniciadoEm` / `iniciadoPor` (identificação do início) | `POST /:id/inicio` ("identificação do início do atendimento") | não existe `iniciadoEm`/`iniciadoPor`; só `inicio` (agendado), `funcionarioId` e `updatedAt` | nesta versão a ação só muda `status` para `EM_ANDAMENTO` e `updatedAt`; usar `funcionarioId` já existente para identificar o profissional; corpo vazio (`{}`) | **sim (D2)** |
| `confirmadoEm` / `concluidoEm` / `naoCompareceuEm` | ações de status | não existem; só `canceladoEm` (`:81`) e timestamps genéricos | não criar colunas nesta versão; usar `updatedAt`/`status`; se precisar de histórico, migration futura | **sim (D2)** |
| `empresaId` | regra "não aceitar `empresaId` do frontend" | não existe em nenhuma tabela; instalação single-tenant (`prisma/contract/10-empresa.prisma:4-10`) | rejeitar como campo desconhecido (400); não criar coluna | não (regra herdada) |
| `fim` derivado | `POST`/`PATCH` "data e horário" | `Agendamento.fim` existe (`:78`), mas não é calculado pelo banco além de `fim > inicio` (`:91`) | servidor calcula `fim = inicio + Σ durações`; rejeitar `fim` enviado pelo cliente (400) | não (regra do domain) |
| `precoAplicado`/`duracaoMinutos` dos itens | `POST`/`PATCH` "serviços" | existem em `AgendamentoServico` (`:111-112`), mas são snapshot | servidor copia `Servico.preco` e `Servico.duracaoMinutos`; cliente não envia valores | não (regra do domain/Prisma) |
| Bloqueios na disponibilidade | `GET /agendamentos/disponibilidade` ("horários disponíveis") | não há model de bloqueio para consultar | depois de D1, descontar bloqueios do funcionário/intervalo; sem D1, disponibilidade ignora bloqueios e isso fica documentado como limitação | **sim (D1/D6)** |
| `permiteEncaixe` | `ConfiguracaoAgendamento` (`:70`) | coluna existe, mas `Agendamento` não tem regra de encaixe | decidir se permite sobreposição/encaixe na criação/conflito ou se é ignorado nesta versão | **sim (D8)** |
| `confirmacaoAutomatica` | `ConfiguracaoAgendamento` (`:71`) | coluna existe; default do `Agendamento.status` é `AGENDADO` (`:79`) | decidir se `POST /agendamentos` nasce `CONFIRMADO` quando a configuração for `true` | **sim (D8)** |
| `limiteCancelamentoHoras` | `ConfiguracaoAgendamento` (`:69`) | coluna existe; domain `cancelar` não recebe a configuração | decidir se cancelamento fora do limite é bloqueado (409/422) nesta versão ou se a configuração não é aplicada | **sim (D8)** |
| Concorrência de horário | `POST`/`PATCH` com `funcionarioId` | sem EXCLUDE/unique no banco (`40-servicos.prisma:69-71`) | transação com lock por funcionário/data + reconferência, ou migration com EXCLUDE; testar dois pedidos simultâneos | **sim (D5)** |

---

## 7. Divergências entre o domain clássico e o Prisma

| Domain clássico (`src/domain/agendamento/`) | Prisma (`prisma/contract/40-servicos.prisma`) |
|---|---|
| `id: string` (`agendamento.ts:21-25`, `reconstituicao` `:31-42`) | `id: Int` (`:73`) |
| `criadoEm` / `atualizadoEm` (`:39-42`) | `createdAt` / `updatedAt` (`:87`) |
| `precoAplicado` como `Preco` numérico (`item-agendamento.ts:9-14`) | `AgendamentoServico.precoAplicado` `Decimal` como string (`:111`) |
| `ItemAgendamento` como classe/value object (`item-agendamento.ts`) | `AgendamentoServico` é model relacional com `id`, `agendamentoId` e timestamps |
| `Agendamento` exige `fim > inicio`, duração igual à soma dos itens e ao menos um serviço (`agendamento.ts:109-128`) | `CHECK` do banco só exige `fim > inicio` (`:91`); as demais regras são da aplicação |
| `Agendamento` valida transições e tem métodos `confirmar`, `iniciar`, `concluir`, `cancelar`, `marcarNaoCompareceu` (`:221-265`) | `status` é coluna enum; as transições são da aplicação |
| `CriarAgendamentoService` valida referências/ativo/animal do cliente/serviços e congela preço/duração (`criar-agendamento.service.ts:41-119`) | FKs só garantem existência; `Cliente`/`Animal` têm `ativo`/`deletedAt`, `Servico` tem `ativo`, `Funcionario` tem `ativo` e `desligamento` |
| Não verifica disponibilidade/conflito nem bloqueios (`agendamento.ts:74-76`; `criar-agendamento.service.ts:37-38`) | Sem model de bloqueio; sem constraint de sobreposição (`:69-71`) |
| Status `AGENDADO` inicial (`agendamento.ts:100`) | default `AGENDADO` (`:79`) |

O módulo novo não altera o agregado nem a porta clássica; usa tipos derivados do
Prisma (reaproveitando `src/modules/servicos/domain/agendamento.entity.ts` e
`agendamento-servico.entity.ts`) e uma porta local com `id: number`. As regras
de transição, duração, snapshot e referências existentes serão aproveitadas
como comportamento; conflito, disponibilidade, bloqueios e edição parcial
precisam ser definidos/criados na Fase 2 depois das decisões abaixo.

---

## 8. Decisões, fora de escopo e pendências

**Decisões aprovadas (D1–D9):**

- **D1 — BloqueioAgenda:** criar model/tabela `BloqueioAgenda` (com migration)
  e implementar `GET/POST/DELETE /bloqueios-agenda` + exclusão na
  disponibilidade.
- **D2 — observações e identificação das ações:** gravar a observação
  opcional em `Agendamento.observacoes` (texto único, sem histórico por ação);
  `POST /:id/inicio` aceita corpo vazio (`{}`), usando `funcionarioId` já
  existente; não criar `confirmadoEm`/`concluidoEm`/`naoCompareceuEm`.
- **D3 — PATCH:** campos editáveis (`clienteId`, `animalId`, `funcionarioId`,
  `inicio`, `servicoIds`, `observacoes`), apenas em status
  `AGENDADO`/`CONFIRMADO`; alterar `servicoIds` substitui itens e regrava
  snapshots com os preços/durações atuais.
- **D4 — status:** `409` + `AGENDAMENTO_STATUS_INVALIDO` para transição/ação
  fora do fluxo e para repetir a mesma ação (não idempotente).
- **D5 — conflito/concorrência:** sobreposição apenas para o mesmo
  funcionário, intervalo `[inicio, fim)`, com os status ocupantes definidos na
  seção 1.7; estratégia transacional com bloqueio por funcionário/data e
  reconferência antes do commit.
- **D6 — disponibilidade:** parâmetros `data`, `duracaoMinutos`,
  `funcionarioId`, `servicoId`; resposta como lista de `{inicio, fim}`; grade
  baseada na configuração; `funcionarioId` omitido considera pelo menos um
  funcionário ativo livre; dia sem linha = fechado.
- **D7 — permissões:** `agendamentos.ler` para todos os papéis;
  `criar`/`editar` para ADMIN/GERENTE/ATENDENTE; bloqueios usando as mesmas
  células.
- **D8 — configurações:** status inicial `AGENDADO`; conflito sem encaixe;
  cancelamento sem bloqueio por hora (`confirmacaoAutomatica`,
  `permiteEncaixe` e `limiteCancelamentoHoras` sem efeito nesta versão).
- **D9 — limites:** `observacoes` ≤1000 e `motivoCancelamento` 3..500
  (colunas `text` sem limite no banco; limites de aplicação).

**Decisões já tomadas/herdadas:**

1. Sem `DELETE /agendamentos`: cancelar muda status, preserva histórico.
2. Campos do wire só do Prisma; `id` é inteiro; `precoAplicado` é string
   decimal.
3. `fim` e snapshots são calculados pelo servidor; nunca aceitos do cliente.
4. Get/listagem, paginação, 400 vs 422 e envelopes seguem o molde de Clientes.
5. Instalação single-tenant; `empresaId` é rejeitado (400).
6. Módulo em `src/modules/agendamentos/`; domínio clássico e portas antigas
   intactos.
7. Alteração da matriz de permissões em commit separado e aditiva.
8. Testes 401/403 e de concorrência, OpenAPI regenerado com `npm run openapi`
   (Fase 2, step 7).

**Fora de escopo:** implementação de rotas/DTOs/validação/testes (Fase 2),
migration de bloqueio/colunas, alterações em Clientes/Animais/Serviços/
Funcionários, seed de configurações e relatórios.
