# Contrato de API — Empresa e configurações

> **Status:** Fase 2 implementada: casos de uso, repositório Prisma, rotas,
> mapeamento de erros, composition root, testes, OpenAPI e **seed** em
> `src/modules/empresa-configuracoes/`, `src/seed/`, `prisma/seed.ts` e
> `docs/openapi.json`. O seed ainda não foi executado no banco de
> desenvolvimento; até lá os singletons respondem 404. Este arquivo continua
> sendo a fonte de verdade do contrato.
>
> **Escopo:** os 10 endpoints do módulo — empresa (2), configurações gerais (2),
> horários de funcionamento (2), configuração de agendamento (2) e configuração
> de recibo (2). A instalação é **single-tenant**: não há `POST`, listagem de
> empresas nem status; `GET`/`PATCH` operam sobre o registro único.
>
> **Entrega:** contrato aprovado e decisões registradas na seção 8. Fase 2
> concluída (passos 1–7 + seed). Falta apenas executar o seed no banco de
> desenvolvimento, o que exige `EMPRESA_*` no `.env` e não foi feito nesta
> rodada.
>
> **Fontes de verdade**
>
> - Contrato Prisma: `prisma/contract/10-empresa.prisma:19-37` — model
>   `Empresa` (id fixo em 1, `:20`; `razaoSocial` `:21`; `cnpj` único `:23`;
>   endereço `:27-33`; `+Timestamps` `:34`; CHECK de instalação única `:36`).
> - Contrato Prisma: `prisma/contract/90-configuracoes.prisma:31-98` — models
>   `ConfiguracaoSistema` (`:31-44`), `HorarioFuncionamento` (`:50-60`),
>   `ConfiguracaoAgendamento` (`:63-83`) e `ConfiguracaoRecibo` (`:86-98`);
>   enums `TemaSistema` (`:11-16`) e `DiaSemana` (`:19-28`).
> - **As quatro tabelas de configuração existem** no contrato Prisma. Portanto
>   não há lacuna de tabela para configurações, agendamento nem recibo; as
>   lacunas reais estão na seção 6 (múltiplos períodos por dia, logo e seed).
> - Domain do módulo: `src/modules/empresa/domain/empresa.entity.ts:44-93`
>   (normalização de CNPJ/CEP/UF e validações), e as entidades espelho em
>   `src/modules/configuracoes/domain/` (`configuracao-sistema.entity.ts`,
>   `configuracao-agendamento.entity.ts`, `configuracao-recibo.entity.ts`,
>   `horario-funcionamento.entity.ts:25-119`).
> - Regra de produto: `docs/casos-de-usos.md:5-9` ("Períodos de funcionamento
>   de um mesmo dia não devem se sobrepor").
> - Decisões de modelagem: `docs/modelo-de-dados.md:120-139` (empresa única),
>   `:300-317` (configurações), `:350` (seed pendente) e `:360` (default de dia
>   sem linha).
> - Molde do documento: `docs/contratos/clientes.md`.
>
> **Regra aplicada:** somente campos que existem no contrato Prisma entram no
> wire. O domain informa o comportamento (normalização, limites, erros). Tudo o
> que o documento pede e o Prisma não representa está na seção 6, sem criar
> coluna, tabela ou migration. `prisma/schema.prisma` não existe; o contrato é
> modular via glob em `prisma.config.ts:17-19`.

---

## 1. Convenções gerais

### 1.1 Base e formato

| Item | Regra |
|---|---|
| Prefixo | `/api/v1` (`src/config/api.ts:10-11`) |
| Rotas | substantivos em português e kebab-case; `empresa` no singular por ser singleton |
| Corpo | JSON `application/json; charset=utf-8` |
| Campos | `camelCase` |
| Datas | ISO 8601 com fuso (`2026-12-14T18:30:00.000Z`) |
| Horários | `HH:mm` (24h, sem segundos) no wire; `Time` no banco |
| IDs | **não trafegam**: o `id` fixo `1` (empresa/configurações) e o `id` técnico do horário são internos |
| Decimais | não há campos decimais neste módulo |

O `id` existe no banco para satisfazer a PK, mas é constante e não é dado de
negócio: expô-lo permitiria o cliente "escolher" o registro. Nenhuma rota
aceita `id`, `createdAt`, `updatedAt` ou `empresaId` no corpo.

### 1.2 Envelopes

Sucesso de um recurso:

```json
{
  "success": true,
  "data": { },
  "message": "Texto legível para o operador."
}
```

Sucesso de coleção (horários):

```json
{
  "success": true,
  "data": []
}
```

Erro (qualquer status 4xx/5xx):

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Um ou mais campos são inválidos.",
    "details": [{ "field": "cnpj", "message": "CNPJ inválido." }]
  }
}
```

`details` só aparece em erros de validação com campo identificável. Nunca se
retorna stack trace, nome de host, SQL ou mensagem de driver. Mensagens de erro
não repetem o valor enviado (ver 1.8).

### 1.3 Sem paginação

- `GET /empresa`, `GET /configuracoes`, `GET /configuracoes/agendamento` e
  `GET /configuracoes/recibo` devolvem um objeto único.
- `GET /horarios-funcionamento` devolve no máximo 7 itens; não há `meta` nem
  `page`/`limit`. Enviar `page`, `limit` ou qualquer query desconhecida → 400.
- A ordem canônica da semana é `SEGUNDA, TERCA, QUARTA, QUINTA, SEXTA, SABADO,
  DOMINGO` (ordem do enum `DiaSemana`, `90-configuracoes.prisma:19-28`), não a
  ordem ISO. A resposta é sempre ordenada assim, independentemente da ordem do
  corpo do `PUT`.

### 1.4 Autenticação e autorização

- Todas as rotas exigem usuário autenticado: credencial ausente, inválida ou
  expirada → **401** `NAO_AUTENTICADO` (`Authorization: Bearer <token>`).
- Autenticado sem permissão para a operação → **403** `SEM_PERMISSAO`.
- A matriz de permissões é única e vive em
  `src/modules/auth/domain/permissoes.ts`; cada rota declara a célula
  (recurso, ação) via `autorizar(...)`.
- Papéis autorizados por endpoint (leitura só ADMIN/GERENTE; escrita só ADMIN):

| Endpoint | Papéis permitidos |
|---|---|
| `GET /api/v1/empresa` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/empresa` | `ADMIN` |
| `GET /api/v1/configuracoes` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/configuracoes` | `ADMIN` |
| `GET /api/v1/horarios-funcionamento` | `ADMIN`, `GERENTE` |
| `PUT /api/v1/horarios-funcionamento` | `ADMIN` |
| `GET /api/v1/configuracoes/agendamento` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/configuracoes/agendamento` | `ADMIN` |
| `GET /api/v1/configuracoes/recibo` | `ADMIN`, `GERENTE` |
| `PATCH /api/v1/configuracoes/recibo` | `ADMIN` |

- A instalação é **single-tenant**: nenhuma tabela tem `empresaId`
  (`10-empresa.prisma:4-10`). `empresaId` no corpo ou na query é campo
  desconhecido → **400**; não há escopo de tenant a validar.
- Registro único inexistente é estado de instalação, não de permissão: a
  resposta é **404** (seção 8, decisão 1), nunca 403.

### 1.5 400 vs 422

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON malformado, tipo errado, campo desconhecido, obrigatório ausente, corpo vazio, `null` em campo não anulável, `tema` fora do enum, `moeda` fora do formato `AAA`, máscara em `cnpj`/`telefone`/`cep`, query desconhecida, `diaSemana` de filtro fora do enum |
| 422 | `VALIDATION_ERROR` | bem-formado e semanticamente inválido: `razaoSocial` fora de 2..150, CNPJ inválido, e-mail/telefone/UF/CEP inválidos, textos acima do limite, `fusoHorario` que não é IANA, faixas numéricas das configurações, e todas as regras de horário (formato `HH:mm`, dia inválido **no corpo**, fim ≤ início, dia duplicado) |

As regras de horário vão para 422 no **corpo**, como pedido na proposta do
módulo, mesmo que o padrão de Clientes/Animais/Serviços trate enum inválido como
400. A divergência é consciente e está na seção 8 (decisão 7); `diaSemana` de
**query** continua 400 por ser filtro de borda.

### 1.6 Métodos e códigos

| Item | Regra |
|---|---|
| `POST` | não existe: não há criação de empresa, configuração nem horário |
| `DELETE` | não existe em nenhuma rota do módulo |
| `PATCH` | parcial; omissão não altera; `null` limpa campo opcional |
| `PUT` | só em `/horarios-funcionamento`; substitui a lista inteira |
| Sucesso | apenas **200**; não há 201 nem 204 |
| `409` | **não é usado**: o CNPJ é único, mas só existe uma linha de `Empresa`, então não há conflito possível |
| Status | não há `PATCH /status`: empresa e configurações não têm `ativo`/`status` |

### 1.7 Idempotência e concorrência

- `PATCH` é idempotente no **estado final**: repetir o mesmo corpo produz o
  mesmo resultado e não gera 409. O `updatedAt` pode avançar a cada `PATCH`
  aceito; o contrato não promete congelá-lo.
- `PUT /horarios-funcionamento` é idempotente: repetir a mesma lista devolve
  200 com o mesmo estado final. `PUT` com lista vazia também é idempotente.
- Não há `If-Match`/`ETag` nesta versão: a última escrita vence (last-write-wins).
- O `PUT` é **atômico** (seção 3.6). Dois `PUT` simultâneos não podem produzir
  uma lista misturada; isso exige transação com isolamento `SERIALIZABLE` ou um
  lock explícito. Se o conflito não for resolvido, a resposta é 500
  `ERRO_INTERNO`, nunca 200 com estado parcial.

### 1.8 Privacidade, logs e dados da empresa

Dados cadastrais da empresa (CNPJ, inscrição estadual, e-mail, telefone e
endereço) são dados pessoais/empresariais e **não devem aparecer em logs**.

| Item | Regra |
|---|---|
| Logs de requisição | não registrar corpo de requisição nem de resposta das rotas deste módulo |
| Campos redigidos | `cnpj`, `inscricaoEstadual`, `email`, `telefone`, `logradouro`, `numero`, `complemento`, `bairro`, `cep` (endereço inteiro) |
| Parâmetros SQL | não logar valores das colunas acima, mesmo em erro de banco |
| Mensagens de erro | não ecoar o valor recebido (`"CNPJ inválido."`, nunca `"CNPJ 11.222... inválido"`) |
| Auditoria | `LogAuditoria` não recebe `dadosAnteriores`/`dadosNovos` com a empresa; registrar só entidade, id (`"1"`), ação e **nomes dos campos alterados** |
| Seed | falhas não imprimem o CNPJ nem os dados de contato; a mensagem indica a variável ausente/inválida |
| Permitido no log | método, rota, status, duração, `requestId`, `usuarioId` |

O projeto ainda não tem logger estruturado (`src/index.ts` não registra
requisições); a regra vale para o middleware/erro/repositório do módulo e para
qualquer logger que venha a ser plugado. Os valores continuam sendo devolvidos
ao operador autenticado no `GET`/`PATCH`, porque são necessários para editar o
cadastro; a restrição é sobre log, não sobre a resposta.

### 1.9 Versionamento

`/api/v1` é a versão da superfície. O contrato é **aditivo**: campos novos podem
ser acrescentados; remoção ou mudança de tipo/formato de campo existente exige
nova versão. O `PUT` de horários é a única operação de substituição total.

---

## 2. Objetos de saída

### 2.1 Empresa

Todos os campos existem em `Empresa` (`10-empresa.prisma:19-37`).

| Campo | Tipo | Nulo | Formato / valores | Limite |
|---|---|---|---|---|
| `razaoSocial` | string | não | texto livre, sem espaços nas bordas | 2..150 (proposto) |
| `nomeFantasia` | string | sim | texto livre | ≤150 (proposto) |
| `cnpj` | string | não | **somente 14 dígitos**, sem máscara | 14 |
| `inscricaoEstadual` | string | sim | texto livre | ≤30 (proposto) |
| `email` | string | sim | e-mail válido, sem espaços nas bordas | ≤254 (proposto) |
| `telefone` | string | sim | somente dígitos: 10 (fixo) ou 11 (celular), DDD 11..99 | 10..11 (proposto) |
| `logradouro` | string | sim | texto livre | ≤150 (proposto) |
| `numero` | string | sim | texto (aceita `"s/n"`, `"123A"`) | ≤20 (proposto) |
| `complemento` | string | sim | texto livre | ≤100 (proposto) |
| `bairro` | string | sim | texto livre | ≤100 (proposto) |
| `cidade` | string | sim | texto livre | ≤100 (proposto) |
| `uf` | string | sim | 2 letras maiúsculas | 2 |
| `cep` | string | sim | `00000-000` (a entrada aceita só 8 dígitos, sem máscara) | 8 (9 na saída) |
| `updatedAt` | string | não | ISO 8601 UTC | — |

**Não retornados:** `id` (fixo 1), `createdAt`, `empresaId` (não existe),
relações e qualquer dado de auditoria.

```json
{
  "success": true,
  "data": {
    "razaoSocial": "PetManager Serviços Ltda",
    "nomeFantasia": "PetManager",
    "cnpj": "11222333000181",
    "inscricaoEstadual": null,
    "email": "contato@petmanager.com",
    "telefone": "82999990000",
    "logradouro": "Rua das Flores",
    "numero": "123",
    "complemento": null,
    "bairro": "Centro",
    "cidade": "Maceió",
    "uf": "AL",
    "cep": "57020-000",
    "updatedAt": "2026-12-14T18:30:00.000Z"
  },
  "message": "Empresa encontrada."
}
```

### 2.2 Configuração do sistema

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `nomeSistema` | string | não | texto livre | `ConfiguracaoSistema.nomeSistema` |
| `fusoHorario` | string | não | fuso IANA válido (ex.: `America/Maceio`) | `.fusoHorario` |
| `moeda` | string | não | 3 letras maiúsculas (formato ISO 4217) | `.moeda` |
| `tema` | string | não | `CLARO` \| `ESCURO` \| `SISTEMA` | `.tema` |
| `permiteVendaSemEstoque` | boolean | não | — | `.permiteVendaSemEstoque` |
| `alertaEstoqueBaixo` | boolean | não | — | `.alertaEstoqueBaixo` |
| `diasAlertaVencimento` | integer | não | `>= 0` | `.diasAlertaVencimento` |
| `updatedAt` | string | não | ISO 8601 UTC | `.updatedAt` |

### 2.3 Configuração de agendamento

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `duracaoPadraoMinutos` | integer | não | `> 0` | `ConfiguracaoAgendamento.duracaoPadraoMinutos` |
| `intervaloEntreAgendamentosMinutos` | integer | não | `>= 0` | `.intervaloEntreAgendamentosMinutos` |
| `antecedenciaMinimaMinutos` | integer | não | `>= 0` | `.antecedenciaMinimaMinutos` |
| `diasAntecedenciaMaxima` | integer | não | `>= 0` | `.diasAntecedenciaMaxima` |
| `limiteCancelamentoHoras` | integer | não | `>= 0` | `.limiteCancelamentoHoras` |
| `permiteEncaixe` | boolean | não | — | `.permiteEncaixe` |
| `confirmacaoAutomatica` | boolean | não | — | `.confirmacaoAutomatica` |
| `updatedAt` | string | não | ISO 8601 UTC | `.updatedAt` |

### 2.4 Configuração de recibo

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `cabecalho` | string | sim | texto livre | `ConfiguracaoRecibo.cabecalho` |
| `rodape` | string | sim | texto livre | `.rodape` |
| `exibirLogo` | boolean | não | — | `.exibirLogo` |
| `exibirCnpj` | boolean | não | — | `.exibirCnpj` |
| `exibirEndereco` | boolean | não | — | `.exibirEndereco` |
| `exibirTelefone` | boolean | não | — | `.exibirTelefone` |
| `observacoesPadrao` | string | sim | texto livre | `.observacoesPadrao` |
| `updatedAt` | string | não | ISO 8601 UTC | `.updatedAt` |

`exibirLogo` só decide se a logo aparece no recibo; **não há upload nem URL de
logo** no Prisma hoje (seção 6.2).

### 2.5 Horário de funcionamento

| Campo | Tipo | Nulo | Formato / valores | Coluna Prisma |
|---|---|---|---|---|
| `diaSemana` | string | não | `SEGUNDA`..`DOMINGO` | `HorarioFuncionamento.diaSemana` |
| `aberto` | boolean | não | `true` = aberto; `false` = fechado | `.aberto` |
| `abertura` | string | sim | `HH:mm`; obrigatório quando `aberto = true` | `.abertura` |
| `fechamento` | string | sim | `HH:mm`; obrigatório e posterior a `abertura` quando `aberto = true` | `.fechamento` |

`id`, `createdAt` e `updatedAt` do horário **não** são expostos: o recurso é
identificado pelo dia da semana (`@unique`, `90-configuracoes.prisma:52`).

```json
{
  "success": true,
  "data": [
    { "diaSemana": "SEGUNDA", "aberto": true, "abertura": "08:00", "fechamento": "18:00" },
    { "diaSemana": "DOMINGO", "aberto": false, "abertura": null, "fechamento": null }
  ]
}
```

---

## 3. Endpoints

### 3.1 `GET /api/v1/empresa`

Retorna o registro único da empresa.

**Params/query:** nenhum. Query desconhecida → 400.

**Resposta 200:** envelope com o objeto `Empresa` da seção 2.1.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | query desconhecida |
| 404 | `EMPRESA_NAO_CONFIGURADA` | instalação sem a linha `Empresa` (seed não executado) |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.2 `PATCH /api/v1/empresa`

Atualiza parcialmente o registro único da empresa.

**Body** (todos os campos opcionais; ao menos um é obrigatório):

| Campo | Tipo | Formato / limite | Normalização | Coluna Prisma |
|---|---|---|---|---|
| `razaoSocial` | string | 2..150 | `trim` | `Empresa.razaoSocial` |
| `nomeFantasia` | string \| null | ≤150; `""` vira `null` | `trim` | `.nomeFantasia` |
| `cnpj` | string | **somente 14 dígitos** (sem máscara) | — | `.cnpj` |
| `inscricaoEstadual` | string \| null | ≤30; `""` vira `null` | `trim` | `.inscricaoEstadual` |
| `email` | string \| null | e-mail válido; ≤254; `""` vira `null` | `trim` | `.email` |
| `telefone` | string \| null | 10..11 dígitos; `""` vira `null` | `trim` | `.telefone` |
| `logradouro` | string \| null | ≤150; `""` vira `null` | `trim` | `.logradouro` |
| `numero` | string \| null | ≤20; `""` vira `null` | `trim` | `.numero` |
| `complemento` | string \| null | ≤100; `""` vira `null` | `trim` | `.complemento` |
| `bairro` | string \| null | ≤100; `""` vira `null` | `trim` | `.bairro` |
| `cidade` | string \| null | ≤100; `""` vira `null` | `trim` | `.cidade` |
| `uf` | string \| null | exatamente 2 letras | `trim` + maiúsculas | `.uf` |
| `cep` | string \| null | **somente 8 dígitos** (sem máscara); `""` vira `null` | saída formatada `00000-000` | `.cep` |

Regras de entrada:

- `razaoSocial` e `cnpj` **não aceitam `null`**; os demais aceitam `null` para
  limpar o valor.
- `razaoSocial` e `cnpj` ausentes significam "não alterar", não apagar.
- `cnpj` é editável (correção de cadastro). Não há 409: só existe uma linha.
- `id`, `createdAt`, `updatedAt`, `empresaId` e qualquer campo desconhecido no
  corpo → **400** (campo desconhecido). `empresaId` nunca é aceito.
- Corpo vazio (`{}`) → **400**.
- `cnpj` com dígito verificador inválido, `uf` fora de 2 letras, `cep` fora de 8
  dígitos, e-mail inválido e telefone fora de 10..11 dígitos ou com DDD fora de
  11..99 → **422**.
- Entrada **só com dígitos**, como em Clientes: `cnpj` com máscara, `telefone`
  com máscara ou `cep` com máscara → **400** (formato). O `cep` sai formatado
  como `00000-000`; o `cnpj` sai só com os 14 dígitos.
- Não há alteração de `id`: o adaptador sempre usa `id = 1`.

**Resposta 200:** envelope com o objeto `Empresa` atualizado (seção 2.1),
`updatedAt` novo.

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, tipo errado, campo desconhecido/imutável, `null` em obrigatório, máscara em `cnpj`/`telefone`/`cep` |
| 404 | `EMPRESA_NAO_CONFIGURADA` | instalação sem a linha `Empresa` |
| 422 | `VALIDATION_ERROR` | razão social fora de 2..150, CNPJ inválido, e-mail/telefone/UF/CEP inválidos, texto acima do limite |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada |

---

### 3.3 `GET /api/v1/configuracoes`

Retorna a configuração geral (singleton `ConfiguracaoSistema`).

**Params/query:** nenhum. Query desconhecida → 400.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "nomeSistema": "PetManager",
    "fusoHorario": "America/Maceio",
    "moeda": "BRL",
    "tema": "SISTEMA",
    "permiteVendaSemEstoque": false,
    "alertaEstoqueBaixo": true,
    "diasAlertaVencimento": 30,
    "updatedAt": "2026-12-14T18:30:00.000Z"
  },
  "message": "Configurações encontradas."
}
```

**Erros:** 400 (query desconhecida), 404 `CONFIGURACAO_NAO_ENCONTRADA`,
401/403/500.

---

### 3.4 `PATCH /api/v1/configuracoes`

Atualiza parcialmente a configuração geral. **Não** altera agendamento nem
recibo: cada um tem rota própria; enviar `agendamento`, `recibo` ou campos
deles aqui → 400 (campo desconhecido).

**Body** (todos opcionais; ao menos um):

| Campo | Tipo | Formato / limite | Normalização | Coluna Prisma |
|---|---|---|---|---|
| `nomeSistema` | string | 1..80 | `trim` | `ConfiguracaoSistema.nomeSistema` |
| `fusoHorario` | string | fuso IANA válido; ≤50 | `trim` | `.fusoHorario` |
| `moeda` | string | 3 letras | maiúsculas | `.moeda` |
| `tema` | string | `CLARO` \| `ESCURO` \| `SISTEMA` | — | `.tema` |
| `permiteVendaSemEstoque` | boolean | — | — | `.permiteVendaSemEstoque` |
| `alertaEstoqueBaixo` | boolean | — | — | `.alertaEstoqueBaixo` |
| `diasAlertaVencimento` | integer | 0..365 (proposto) | — | `.diasAlertaVencimento` |

Regras:

- `{}` → 400; `null` em qualquer campo → 400 (nenhum é anulável).
- `moeda` fora de 3 letras → 400 (formato); a lista completa de códigos ISO
  4217 não é conferida nesta versão; `tema` fora do enum → 400.
- `fusoHorario` que não é um fuso IANA reconhecido → 422.
- `nomeSistema` vazio ou > 80 → 422; `diasAlertaVencimento` fora de 0..365 →
  422.
- `diasAlertaVencimento` é o único numérico com teto proposto; o banco só exige
  `>= 0` (`90-configuracoes.prisma:43`).

**Resposta 200:** objeto da seção 2.2 atualizado.

**Erros:** 400, 404 `CONFIGURACAO_NAO_ENCONTRADA`, 422, 401/403/500.

---

### 3.5 `GET /api/v1/horarios-funcionamento`

Lista os dias configurados.

**Query** (opcional):

| Parâmetro | Tipo | Formato / valores | Regra |
|---|---|---|---|
| `diaSemana` | string | enum `DiaSemana` | fora do enum → 400 |
| `aberto` | boolean | `true` \| `false` | fora do boolean → 400 |

**Resposta 200:** `data` com os dias **cadastrados**, na ordem canônica da
semana. Dia sem linha **não** é sintetizado na resposta: a ausência significa
"não cadastrado" e o consumidor trata como fechado (seção 8, decisão 4). Pode
ser `[]` em instalação nova.

```json
{
  "success": true,
  "data": [
    { "diaSemana": "SEGUNDA", "aberto": true, "abertura": "08:00", "fechamento": "18:00" },
    { "diaSemana": "TERCA", "aberto": true, "abertura": "08:00", "fechamento": "18:00" },
    { "diaSemana": "DOMINGO", "aberto": false, "abertura": null, "fechamento": null }
  ]
}
```

**Erros:** 400 (query desconhecida ou enum/boolean inválido), 401/403/500.
**Não há 404** nesta rota: lista vazia é resposta válida.

---

### 3.6 `PUT /api/v1/horarios-funcionamento`

Substitui a lista inteira de horários. É a única operação destrutiva do módulo,
mas **não existe `DELETE /horarios-funcionamento`**: a substituição remove
internamente as linhas que não vieram no corpo.

**Body:**

```json
{
  "horarios": [
    { "diaSemana": "SEGUNDA", "aberto": true, "abertura": "08:00", "fechamento": "18:00" },
    { "diaSemana": "SABADO", "aberto": false, "abertura": null, "fechamento": null }
  ]
}
```

| Campo | Tipo | Obrigatório | Formato / limite |
|---|---|---|---|
| `horarios` | array | **sim** | 0..7 itens |
| `horarios[].diaSemana` | string | **sim** | enum `DiaSemana` |
| `horarios[].aberto` | boolean | **sim** | — |
| `horarios[].abertura` | string \| null | condicional | `HH:mm`; obrigatório se `aberto = true`; `null`/omitido se `false` |
| `horarios[].fechamento` | string \| null | condicional | `HH:mm`, estritamente posterior a `abertura`; mesma condição |

Regras de entrada (todas no domain, **422**, exceto tipo/estrutura):

- `diaSemana` deve pertencer ao enum. Dia inválido no corpo → 422
  (`details: [{ field: "horarios[i].diaSemana" }]`).
- `aberto = true` exige `abertura` e `fechamento`; ausência ou `null` → 422.
- `aberto = false` exige `abertura`/`fechamento` nulos ou omitidos; mandar
  horário em dia fechado → 422.
- Formato estrito `HH:mm` (24h, dois dígitos): `7:30`, `24:00` e `08:00:00` →
  422. O banco aceita `Time`; a resposta sempre devolve `HH:mm`.
- `fechamento` igual ou anterior a `abertura` → 422. **Não há período que
  atravessa a meia-noite** (`22:00`→`02:00` é inválido).
- O mesmo `diaSemana` não pode aparecer duas vezes no array → 422. Como o
  schema atual guarda **um período por dia** (`diaSemana @unique`, `:52`), a
  regra "períodos do mesmo dia sem sobreposição" se manifesta hoje como
  duplicidade de dia; ver seção 6.1.
- Estrutura inválida (`horarios` ausente, não-array, item não-objeto, tipos
  errados, campos desconhecidos) → 400. Corpo vazio → 400.
- A ordem do array é irrelevante; a resposta sai na ordem canônica.
- **Lista vazia (`"horarios": []`): 200** com `data: []`, após remover todas as
  linhas. É o estado "nenhum dia cadastrado", equivalente a todos fechados para
  o consumidor. Não é 204 nem 422 (seção 8, decisão 2).
- **Atomicidade:** a substituição inteira ocorre em **uma transação**
  (remoção dos dias ausentes + gravação dos enviados). Falha em qualquer item
  desfaz tudo e responde 500; nunca há lista parcial. A concorrência é
  resolvida com transação `SERIALIZABLE` ou lock explícito (seção 1.7).

**Resposta 200:** a lista resultante, na ordem canônica, com a mesma forma da
seção 2.5.

```json
{
  "success": true,
  "data": [
    { "diaSemana": "SEGUNDA", "aberto": true, "abertura": "08:00", "fechamento": "18:00" },
    { "diaSemana": "SABADO", "aberto": false, "abertura": null, "fechamento": null }
  ],
  "message": "Horários de funcionamento atualizados."
}
```

Lista vazia:

```json
{
  "success": true,
  "data": [],
  "message": "Horários de funcionamento removidos; nenhum dia cadastrado."
}
```

**Erros:**

| HTTP | Código | Condição |
|---|---|---|
| 400 | `VALIDATION_ERROR` | JSON inválido, corpo vazio, `horarios` ausente/não-array, tipo errado, campo desconhecido |
| 422 | `VALIDATION_ERROR` | dia inválido, formato `HH:mm` inválido, fim ≤ início, aberto sem horários, fechado com horários, dia duplicado |
| 401 | `NAO_AUTENTICADO` | sem credencial válida |
| 403 | `SEM_PERMISSAO` | sem permissão no módulo |
| 500 | `ERRO_INTERNO` | falha inesperada/transação não concluída |

**Não há 404** nesta rota.

---

### 3.7 `GET /api/v1/configuracoes/agendamento`

**Params/query:** nenhum. Query desconhecida → 400.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "duracaoPadraoMinutos": 30,
    "intervaloEntreAgendamentosMinutos": 0,
    "antecedenciaMinimaMinutos": 0,
    "diasAntecedenciaMaxima": 90,
    "limiteCancelamentoHoras": 24,
    "permiteEncaixe": true,
    "confirmacaoAutomatica": false,
    "updatedAt": "2026-12-14T18:30:00.000Z"
  },
  "message": "Configuração de agendamento encontrada."
}
```

**Erros:** 400, 404 `CONFIGURACAO_NAO_ENCONTRADA`, 401/403/500.

---

### 3.8 `PATCH /api/v1/configuracoes/agendamento`

**Body** (todos opcionais; ao menos um):

| Campo | Tipo | Faixa proposta |
|---|---|---|
| `duracaoPadraoMinutos` | integer | 1..1440 |
| `intervaloEntreAgendamentosMinutos` | integer | 0..1440 |
| `antecedenciaMinimaMinutos` | integer | 0..10080 |
| `diasAntecedenciaMaxima` | integer | 0..365 |
| `limiteCancelamentoHoras` | integer | 0..720 |
| `permiteEncaixe` | boolean | — |
| `confirmacaoAutomatica` | boolean | — |

Regras:

- `{}` → 400; `null` em qualquer campo → 400.
- Tipo diferente de inteiro → 400; fora da faixa → 422.
- O banco exige `duracaoPadraoMinutos > 0` e os demais `>= 0`
  (`90-configuracoes.prisma:75-82`); os tetos são regra de aplicação (propostos,
  decisão 9).
- Não há regra cruzada entre os campos nesta versão.

**Resposta 200:** objeto da seção 2.3 atualizado.
**Erros:** 400, 404 `CONFIGURACAO_NAO_ENCONTRADA`, 422, 401/403/500.

---

### 3.9 `GET /api/v1/configuracoes/recibo`

**Params/query:** nenhum. Query desconhecida → 400.

**Resposta 200:**

```json
{
  "success": true,
  "data": {
    "cabecalho": "PetManager — Banho e Tosa",
    "rodape": "Obrigado pela preferência!",
    "exibirLogo": true,
    "exibirCnpj": true,
    "exibirEndereco": true,
    "exibirTelefone": true,
    "observacoesPadrao": null,
    "updatedAt": "2026-12-14T18:30:00.000Z"
  },
  "message": "Configuração de recibo encontrada."
}
```

**Erros:** 400, 404 `CONFIGURACAO_NAO_ENCONTRADA`, 401/403/500.

---

### 3.10 `PATCH /api/v1/configuracoes/recibo`

**Body** (todos opcionais; ao menos um):

| Campo | Tipo | Formato / limite |
|---|---|---|
| `cabecalho` | string \| null | ≤500; `""` vira `null` |
| `rodape` | string \| null | ≤500; `""` vira `null` |
| `exibirLogo` | boolean | — |
| `exibirCnpj` | boolean | — |
| `exibirEndereco` | boolean | — |
| `exibirTelefone` | boolean | — |
| `observacoesPadrao` | string \| null | ≤1000; `""` vira `null` |

Regras: `{}` → 400; `null` em boolean → 400; texto acima do limite → 422.

**Resposta 200:** objeto da seção 2.4 atualizado.
**Erros:** 400, 404 `CONFIGURACAO_NAO_ENCONTRADA`, 422, 401/403/500.

---

## 4. Erros comuns e registro de códigos

Códigos são estáveis e só crescem. Clientes devem ramificar pelo `code`, nunca
pela `message`.

| Código | HTTP | Significado | Origem / evidência |
|---|---|---|---|
| `VALIDATION_ERROR` | 400, 422 | entrada inválida (ver 1.5) | padrão do documento de endpoints |
| `EMPRESA_NAO_CONFIGURADA` | 404 | instalação sem a linha única de `Empresa` (seed não executado) | `10-empresa.prisma:36` + seção 8, decisão 1 |
| `CONFIGURACAO_NAO_ENCONTRADA` | 404 | instalação sem a linha do singleton pedido | `90-configuracoes.prisma:31-98` + seção 8, decisão 1 |
| `NAO_AUTENTICADO` | 401 | credencial ausente, inválida ou expirada | convenção da API |
| `SEM_PERMISSAO` | 403 | autenticado sem permissão no módulo | convenção da API |
| `ERRO_INTERNO` | 500 | falha inesperada; não expor detalhe técnico | convenção da API |

Regras do envelope de erro:

- `success` é sempre `false`.
- `error.details` existe apenas em 400/422, com `{ field, message }`; o `field`
  de horários usa caminho (`horarios[0].abertura`).
- Nenhum 5xx revela stack, SQL, host ou valores de colunas.
- **Não há 409**: não há criação por nome/CNPJ duplicado possível (uma linha).
- **Não há 204**: toda operação de sucesso devolve corpo.
- **Não há 201**: não há `POST`.
- Não há código específico por regra de horário; todas usam
  `VALIDATION_ERROR` 422 com `details`. Códigos por regra podem ser adicionados
  depois sem quebrar clientes (registro aditivo).

---

## 5. Rastreabilidade das rotas

| Documento de endpoints | Contrato | Recurso | Situação |
|---|---|---|---|
| `GET /empresa` | `GET /api/v1/empresa` | empresa (singleton) | pronto após o seed |
| `PATCH /empresa` | `PATCH /api/v1/empresa` | empresa (singleton) | pronto após o seed |
| `GET /configuracoes` | `GET /api/v1/configuracoes` | configuração do sistema | pronto após o seed |
| `PATCH /configuracoes` | `PATCH /api/v1/configuracoes` | configuração do sistema | pronto após o seed |
| `GET /horarios-funcionamento` | `GET /api/v1/horarios-funcionamento` | dias de funcionamento | pronto |
| `PUT /horarios-funcionamento` | `PUT /api/v1/horarios-funcionamento` | dias de funcionamento | pronto, com **um período por dia** (seção 6.1) |
| `GET /configuracoes/agendamento` | `GET /api/v1/configuracoes/agendamento` | configuração de agendamento | pronto após o seed |
| `PATCH /configuracoes/agendamento` | `PATCH /api/v1/configuracoes/agendamento` | configuração de agendamento | pronto após o seed |
| `GET /configuracoes/recibo` | `GET /api/v1/configuracoes/recibo` | configuração de recibo | pronto após o seed |
| `PATCH /configuracoes/recibo` | `PATCH /api/v1/configuracoes/recibo` | configuração de recibo | pronto após o seed |
| — (pré-requisito) | seed de `Empresa` + 3 singletons | instalação nova | **implementado** em `prisma/seed.ts` (`npm run seed`); execução manual |

O seed não é endpoint: é pré-requisito de instalação. Sem ele, as rotas de
empresa/configuração respondem 404. `GET /horarios-funcionamento` não depende de
seed: lista vazia é estado válido.

---

## 6. Lacunas do Prisma (propostas, sem criar)

As tabelas `ConfiguracaoSistema`, `HorarioFuncionamento`,
`ConfiguracaoAgendamento` e `ConfiguracaoRecibo` **existem**
(`90-configuracoes.prisma:31-98`), assim como `Empresa`
(`10-empresa.prisma:19-37`). Não há lacuna de tabela para configurações,
agendamento ou recibo. As lacunas abaixo são de **modelagem** e ficam
registradas para decisão; nenhuma coluna, tabela ou migration será criada nesta
tarefa.

### 6.1 Múltiplos períodos por dia (ex.: manhã e tarde)

| Item | Onde aparece | Situação no Prisma | Decisão proposta |
|---|---|---|---|
| `periodos` por dia | `docs/casos-de-usos.md:5-9`; `HorarioFuncionamento.sobrepoe` (`src/modules/configuracoes/domain/horario-funcionamento.entity.ts:72-89`); "Lista de períodos por dia" no `PUT` | `HorarioFuncionamento` tem **um** par `abertura`/`fechamento` e `diaSemana @unique` (`90-configuracoes.prisma:50-60`). Não há tabela filha. | nesta versão, **um período por dia** e dia duplicado → 422 (seção 3.6). Múltiplos períodos exigem model novo **e** migration; proposta abaixo, **não criar agora**. |

Proposta para quando houver autorização de migration (não implementar agora):

```prisma
// Proposta — NÃO criar nesta tarefa.
model PeriodoFuncionamento {
  id                     Int                  @id @default(autoincrement())
  horarioFuncionamentoId Int
  horarioFuncionamento   HorarioFuncionamento @relation(fields: [horarioFuncionamentoId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  abertura               Time
  fechamento             Time
  +Timestamps

  @@check(expression: sql`"fechamento" > "abertura"`, name: "periodo_funcionamento_intervalo_valido")
}
```

Com o model novo, o wire passaria a aceitar `periodos: [{ abertura, fechamento }]`
por dia e a regra de sobreposição (`sobrepoe`) seria aplicada em 422. A mudança
de wire é incompatível com o formato plano atual; por isso **não** será feita
sem uma decisão explícita de versão.

### 6.2 Logo do recibo

| Item | Onde aparece | Situação no Prisma | Decisão proposta |
|---|---|---|---|
| imagem da logo | `ConfiguracaoRecibo.exibirLogo` (`90-configuracoes.prisma:91`) | só o boolean; `Empresa` não tem `logoUrl`/`logoChave` (`10-empresa.prisma:19-37`) | `exibirLogo` só liga/desliga a exibição; upload/URL de logo fica fora desta versão (sem coluna nova). Se o produto quiser, é decisão de storage + migration, como em `AnexoAnimal`. |

### 6.3 Seed da instalação

| Item | Onde aparece | Situação no Prisma/Repo | Decisão |
|---|---|---|---|
| criação inicial | `docs/modelo-de-dados.md:135-139` e `:350` | Prisma 8 não tem `db seed`; o seed é um script TS que importa o cliente | **implementado**: `prisma/seed.ts` + `src/seed/instalacao.ts`, idempotente, executado por `npm run seed`. Não cria migration. |

### 6.4 Dia sem linha = fechado

| Item | Onde aparece | Situação no Prisma | Decisão proposta |
|---|---|---|---|
| default de dia ausente | `docs/modelo-de-dados.md:360` | o banco não tem valor default: ausência de linha é ausência de dado | o contrato não sintetiza dias; o consumidor trata dia ausente como fechado. Alternativa: `GET` devolver sempre 7 dias — rejeitada para não inventar estado que não existe no banco. |

### 6.5 Fuso horário sem CHECK

`ConfiguracaoSistema.fusoHorario` é `String` livre (`:34`). O banco não valida
IANA; a validação é de aplicação e responde 422. Não há lista de fusos no
Prisma nem dependência nova para isso nesta tarefa.

### 6.6 Itens intencionalmente ausentes

| Item | Situação | Decisão |
|---|---|---|
| `Empresa.ativo`/`status` | não existe | não criar: a linha é única e não há `DELETE`; instalação desativada não é um caso deste módulo |
| `empresaId` | não existe em nenhuma tabela | não criar (single-tenant); rejeitar no wire como campo desconhecido (400) |
| `createdAt` no wire | existe no banco | não expor: a data de criação da instalação não é usada pelo operador; só `updatedAt` |
| trigger de auditoria | `LogAuditoria` existe (`95-auditoria.prisma`) | não criar trigger/migration; a gravação é da aplicação e, para empresa, sem valores (seção 1.8) |

---

## 7. Divergências entre o domain do módulo e o Prisma

| Domain (`src/modules/...`) | Prisma | Tratamento no contrato |
|---|---|---|
| `Empresa` exige `id` e força `id = 1` (`empresa.entity.ts:44-57`) | `Empresa.id` fixo 1 (`:20`) | adaptador passa 1; `id` não trafega |
| `Empresa` normaliza CNPJ (`:57`), UF (`:66-68`) e CEP (`:69-71`), inclusive removendo máscara | strings livres | na borda, máscara é 400 (padrão de Clientes); a normalização da entidade fica como defesa |
| `Empresa` valida razão social, CNPJ, UF e CEP (`:76-93`) | sem CHECKs além de `cnpj @unique` e `id = 1` | essas regras viram 422; e-mail, telefone e limites de texto **ainda não existem no domain** e precisam ser criados na Fase 2 |
| `HorarioFuncionamento.validarDiaSemana` testa `typeof dia === "number"` (`:91-102`) | `diaSemana` é enum string (`:19-28`, `:52`) | o branch numérico é morto; a validação real do wire é contra o enum (422) |
| entidade aceita `HH:mm:ss` (`:104-111`; teste `__tests__/horario-funcionamento.spec.ts:51-60`) | `Time` pode voltar com segundos | wire só aceita `HH:mm`; o adaptador trunca os segundos na saída |
| `definirHorario`/`fecharDia` (`:51-70`) | não há operação de banco | métodos são comportamento de domínio; a persistência é do repositório |
| `sobrepoe` (`:72-89`) | um período por dia (`@unique`) | regra pronta, sem uso enquanto o schema não permitir múltiplos períodos (seção 6.1) |
| entidades de configuração são espelhos de dados, sem validação (`configuracao-sistema.entity.ts:43-54` etc.) | CHECKs parciais no banco | as faixas e o fuso IANA são regra de aplicação (422) definidas neste contrato; precisam ser implementadas |
| `createdAt`/`updatedAt` no domain | `+Timestamps` | wire expõe só `updatedAt` |

---

## 8. Decisões aprovadas

1. **Registro único ausente = 404 + seed obrigatório.** `GET`/`PATCH` de
   empresa e das 3 configurações respondem 404 (`EMPRESA_NAO_CONFIGURADA` /
   `CONFIGURACAO_NAO_ENCONTRADA`) se a linha não existir. **Implementado** em
   `prisma/seed.ts` (`npm run seed`): insere `Empresa` (`id = 1`) a partir de
   `EMPRESA_RAZAO_SOCIAL` e `EMPRESA_CNPJ` (obrigatórias) e, opcionalmente,
   `EMPRESA_NOME_FANTASIA`, `EMPRESA_EMAIL` e `EMPRESA_TELEFONE`, além das 3
   configurações singleton com os defaults do banco; se a linha já existir,
   **não sobrescreve**. Não cria horários.
   *Alternativa rejeitada:* `GET` devolver defaults e `PATCH` fazer upsert —
   esconde instalação mal configurada, inventa `updatedAt` e transforma `PATCH`
   em criação implícita sem `POST`.
2. **`PUT /horarios-funcionamento` é atômico e lista vazia = 200 com
   `data: []`.** A substituição inteira roda em uma transação; falha desfaz
   tudo. `[]` limpa todos os dias e é resposta válida (não 204 nem 422).
   *Alternativa rejeitada:* 422 para lista vazia (a operação deixaria de ser um
   replace completo).
3. **Um período por dia nesta versão.** O wire plano (`abertura`/`fechamento`)
   reflete o Prisma; múltiplos períodos (manhã/tarde) ficam como lacuna
   (seção 6.1) até uma migration autorizada. Dia duplicado → 422. *Alternativa:*
   já expor `periodos[]` no wire, o que exigiria persistência que não existe.
4. **`GET /horarios-funcionamento` devolve só linhas cadastradas** (0..7), sem
   sintetizar dias; dia ausente = fechado, conforme `modelo-de-dados.md:360`.
   Sem paginação e sem `meta`.
5. **Wire enxuto:** sem `id`, `createdAt` ou `empresaId`; apenas `updatedAt`
   como metadado. Nenhuma query de paginação; query desconhecida → 400.
6. **`PATCH` com corpo vazio → 400**; `id`, `createdAt`, `updatedAt` e
   `empresaId` são campos desconhecidos → 400; `null` limpa opcionais e é 400
   em obrigatórios.
7. **Regras de horário em 422** (formato `HH:mm`, dia inválido no corpo,
   fim ≤ início, aberto/fechado incoerente, dia duplicado), inclusive o dia
   inválido — desvio consciente do padrão "enum inválido = 400" de
   Clientes/Animais/Serviços. Em query, `diaSemana` inválido continua 400.
   *Aprovar o desvio ou padronizar tudo em 400.*
8. **CNPJ, telefone e CEP entram só com dígitos, sem máscara** (como em
   Clientes): a saída devolve CNPJ com 14 dígitos e CEP formatado `00000-000`.
   Erros não ecoam valores e os dados da empresa não vão para logs (seção 1.8).
   CNPJ é editável, sem 409.
9. **Limites propostos** (o banco só impõe parte): empresa — razão social
   2..150, nome fantasia 150, inscrição estadual 30, e-mail 254, telefone 10..11
   dígitos, logradouro 150, número 20, complemento/bairro/cidade 100, UF 2 e CEP
   8; configuração — nome 1..80, fuso 50, dias 0..365; agendamento — 1..1440,
   0..1440, 0..10080, 0..365, 0..720; recibo — 500/500/1000. Confirmar os tetos
   antes da Fase 2.

**Pendências que não bloqueiam o contrato:** confirmar os limites da decisão 9;
executar o seed no banco de desenvolvimento; decidir se `EMPRESA_*` do seed
devem incluir endereço; decidir quando a migration de múltiplos períodos entra.

---

## 9. Fora de escopo desta versão

- Execução do seed no banco de desenvolvimento (requer `EMPRESA_*` e
  `DATABASE_URL`); o script está implementado, mas não foi rodado nesta rodada.
- Qualquer alteração em `prisma/contract/*`, migration, coluna, tabela ou
  constraint.
- Múltiplos períodos por dia, exceções de feriado e horário por profissional.
- Upload/URL de logo do recibo.
- Autenticação/autorização (papéis e permissões finas).
- Auditoria automática de `PATCH /empresa`.
- Paginação, `ETag`/`If-Match`, cache e rate limit.
- `POST`, `DELETE`, `204` e `409` neste módulo.
