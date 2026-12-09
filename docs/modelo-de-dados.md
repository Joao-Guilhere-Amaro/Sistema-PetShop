# PetManager — modelo de dados (contrato Prisma 8 RC)

Este documento registra **decisões**, **regras que o contrato não garante** e
**pendências** do modelo de dados do PetManager. O contrato em si está em
[`prisma/contract/`](../prisma/contract/) e é a fonte da verdade.

## 1. Versão e fluxo

| Item | Valor |
|---|---|
| `prisma` (CLI) | `8.0.0-rc.42` |
| `@prisma/orm-postgres` | `8.0.0-rc.28` |
| Fluxo | contract-first (`contract.prisma` + `prisma contract emit`) |
| Banco | PostgreSQL 18 (`postgres18` + `postgresDriver`) |

Artefatos gerados, comitados no repositório:

- `prisma/contract.json` — IR canônica do contrato
- `prisma/contract.d.ts` — tipos TypeScript

Nunca edite esses dois arquivos à mão; rode `npm run contract:emit`.

## 2. Organização modular (verificada nesta versão)

O Prisma 8 RC **permite** um contrato dividido em vários arquivos `.prisma`,
desde que a entrada seja um glob e **cada arquivo comece com
`// use prisma-8`** (sem a diretiva o arquivo é ignorado e, se nenhum arquivo
a tiver, o emit falha com `PSL_NO_OPTED_IN_SCHEMA_FILES`).

`prisma.config.ts`:

```ts
contract: {
  path: './prisma/contract/*.prisma',
  requiredCapabilities: [...postgres18, ...postgresDriver],
},
output: './prisma',
```

O `output` é necessário: sem ele o emit colocaria os artefatos em
`prisma/contract/`, quebrando o import relativo de `db.ts`.

Todos os arquivos são interpretados como **um único contrato**. Mixins,
enums e relações podem ser referenciados entre arquivos (verificado). A ordem
lexicográfica dos nomes (`00-`, `10-`, …) é só convenção de leitura.

Divisão por domínio:

| Arquivo | Conteúdo |
|---|---|
| `00-base.prisma` | mixin `Timestamps` e enums compartilhados |
| `10-empresa.prisma` | `Empresa` |
| `20-usuarios.prisma` | `User`, `Funcionario` |
| `30-clientes.prisma` | `Cliente`, `Animal`, `AnexoAnimal` |

## 3. Compatibilidade com o contrato original

O contrato original tinha `User` e `Post`:

- `User`: `id`, `email` (`@unique`), `username`, `name`, `createdAt`,
  `updatedAt` mantêm os mesmos tipos e unicidade. Os campos novos são todos
  opcionais ou têm default, então a evolução é **aditiva** (nenhum `DROP`/
  `ALTER TYPE`).
- `Post`: **removido** por não pertencer a nenhum domínio do petshop. A
  remoção foi feita antes do primeiro baseline aplicado (banco vazio), então
  não houve migração destrutiva nem perda de dados. A referência `User.posts`
  saiu junto.

Uma migração de baseline do contrato antigo reproduz exatamente o hash
`de0326a8209b6a1a2663b6c532079b8e86f21dae6728979fa9cb63826a867b5e`,
o que confirma que nada do original foi reinterpretado.

`Post` não existe mais no contrato. Como o baseline só foi aplicado depois
da remoção, nenhuma migração de `DROP TABLE` precisou ser escrita.

## 4. Decisões de modelagem por domínio

### 4.1 Empresa — uma instalação, um banco

Cada instalação tem seu próprio banco (requisito do projeto). Portanto **não
existe `empresaId` em nenhuma tabela**: seria uma FK redundante repetida em
todas as tabelas, sempre com o mesmo valor.

A cardinalidade "no máximo uma empresa" é garantida no banco:

```prisma
id Int @id @default(1)
@@check(expression: sql`id = 1`, name: "empresa_instalacao_unica")
```

- A primeira inserção, sem informar `id`, grava a linha `1`.
- Uma segunda inserção é recusada pelo `CHECK`.
- Ausência de linha = instalação ainda não configurada.

**Limitação:** o contrato não impede deixar a tabela vazia nem apagar a única
linha. A aplicação deve (a) tratar "sem empresa" como instalação não
configurada, (b) bloquear `DELETE` de `Empresa`, e (c) rodar o seed inicial.

### 4.2 Usuário e funcionário

Relação **1:1 opcional** (`Funcionario.userId Int? @unique`):

- Nem todo funcionário tem login (banhista, tosador).
- Nem todo usuário é funcionário (administrador).
- `onDelete: SetNull`: apagar o usuário **não** apaga o funcionário, porque
  agendamentos e vendas futuros apontarão para ele.
- `@unique` em `userId` é o que garante a cardinalidade 1:1 (sem ele o
  contrato falha com `PSL_NON_UNIQUE_BACKRELATION`).

`papel` é um enum com CHECK gerado (`User_papel_check_…`). Permissões finas
por recurso **não** foram modeladas — ver §6.

`senhaHash` é opcional porque o convite pode preceder o primeiro acesso. A
aplicação deve impedir login com `senhaHash` nulo.

### 4.3 Cliente e animal

- `Cliente 1 — N Animal`, FK `Restrict`: um cliente com animais não pode ser
  apagado. Exclusão deve ser lógica (`ativo`/`deletedAt`).
- `AnexoAnimal` usa `Cascade`: anexo não tem existência própria.
- `cpfCnpj` é único **apenas entre clientes não excluídos**, via índice
  parcial único sobre `deletedAt IS NULL`. Não é `@unique` porque o soft
  delete liberaria o documento para um novo cadastro.
- `pesoKg` é `Decimal(6,3)` e `comissao` é `Decimal(5,2)` — **nunca** `Float`.
- `nascimento` é `Date` (data de calendário, sem hora); `admissao` e
  `desligamento` também.
- `AnexoAnimal` guarda metadados; o binário fica no storage, referenciado pela
  `chave` (`@unique`).

### 4.4 Índices e unicidade

- Todo FK recebe índice automaticamente pela relação; **não** repetimos
  `@@index` no lado da FK. Verificado: declarar `@@index` sobre a coluna da FK
  é redundante — o contrato colapsa em um único índice com o mesmo nome.
- `Empresa.cnpj`, `Funcionario.cpf`, `Funcionario.userId`, `AnexoAnimal.chave`
  e `User.email` são `@unique`.
- Índices de busca: `Cliente.nome/telefone/email`, `Animal.nome/especie`,
  `Funcionario.nome/ativo`, `User.papel/ativo`.

## 5. Regras de negócio ainda não representadas no contrato

Estas regras pertencem a domínios das próximas etapas; ficam registradas
aqui para não se perderem.

1. **Valores monetários** — sempre `Decimal(precision, scale)`. Nunca `Float`.
   Regra do projeto, aplicada a partir da etapa 3.
2. **Snapshot de item de venda** — `ItemVenda` guardará descrição e preço
   copiados no momento da venda, sem FK obrigatória para o preço atual do
   produto. (Etapa 4)
3. **Venda com vários itens e vários pagamentos** — `Venda 1—N ItemVenda` e
   `Venda 1—N Pagamento`. (Etapas 4 e 5)
4. **Pagamentos mistos** — vários `Pagamento` por venda, cada um com sua forma.
   (Etapa 5)
5. **Estornos parciais/totais** — `Estorno` referencia `Pagamento`; o valor
   estornado é somado e comparado ao valor pago na aplicação. (Etapa 5)
6. **Movimentação de estoque com origem** — cada `MovimentacaoEstoque` aponta
   para a compra, venda ou ajuste que a originou; o saldo é derivado das
   movimentações, não armazenado. (Etapas 3 e 4)
7. **Compra só gera estoque quando recebida** — a entrada é criada por um ato
   explícito de recebimento, nunca na criação da compra. (Etapa 4)
8. **Serviço não movimenta estoque**; venda de produto movimenta. (Etapa 4)
9. **Item de venda é produto XOR serviço** — garantido na aplicação, porque o
   contrato não expressa exclusão mútua entre duas FKs opcionais. (Etapa 4)
10. **Despesa pendente não sai do caixa** — só o pagamento efetivo gera
    `MovimentacaoCaixa`. (Etapa 5)
11. **Histórico financeiro imutável** — cancelamento e estorno criam novos
    registros; nada é apagado ou sobrescrito. (Etapa 5)
12. **Auditoria** — `LogAuditoria` entra na etapa 6, com `BigInt` como PK e
    sem `updatedAt` (registro só de inserção). O `entidadeId` será texto, sem
    FK, para o log sobreviver à exclusão do alvo.

## 6. Pendências e decisões abertas

| # | Pendência | Impacto |
|---|---|---|
| 1 | Permissões por recurso (além de `papel`) | Se necessárias, criar `Permissao`/`PapelPermissao` na etapa 6 |
| 2 | Seed da `Empresa` | Necessário para instalação nova |
| 3 | Soft delete: `ativo` **e** `deletedAt` em `Cliente`/`Animal` | Dois mecanismos podem divergir; definir qual é a fonte da verdade |
| 4 | Unicidade de `Cliente.cpfCnpj` | Índice parcial já cobre não-excluídos; decidir se documento é obrigatório |
| 5 | Auditoria de alterações | `LogAuditoria` (etapa 6) vs. trigger no banco |

## 7. Comandos

```bash
docker compose up -d                                  # sobe o PostgreSQL local
npm run contract:emit                                 # regenera os artefatos
npx prisma contract format                            # formata o contrato
npx prisma contract print                             # imprime o contrato consolidado
npx prisma migration plan --from @empty --name ...    # planeja (offline)
npx prisma db migrate                                 # aplica no banco
npx prisma db verify                                  # confere schema × contrato
npx prisma migration status                           # estado das migrações
```

Migrações planejadas ficam em `migrations/app/<timestamp>_<nome>/`; snapshots
do contrato em `migrations/snapshots/<hash>/`. Ambos devem ser versionados.

### 7.1 Variável de ambiente

O `.env` é carregado com `override: true` em `prisma.config.ts` e em
`prisma/db.ts`. Motivo: este ambiente exporta um `DATABASE_URL` global de
outro projeto no shell e o `dotenv` **não** sobrescreve variável já definida
por padrão — sem o override, o CLI tentava migrar o banco errado e falhava com
`password authentication failed`. Como o `.env` é local e está no
`.gitignore`, em produção não existe arquivo para sobrepor a variável da
plataforma.

### 7.2 Armadilhas confirmadas na prática

- **Identificadores em `where:`/`expression:` de índices e checks são SQL
  cru.** `sql\`deletedAt IS NULL\`` falha no Postgres (que dobra para
  `deletedat`); escreva `sql\`"deletedAt" IS NULL\``.
- **`updatedAt` não tem default no banco** — é gerado pelo ORM via
  `@onUpdate(now())`/`@onCreate(now())`. Inserções por SQL cru precisam
  informá-lo, senão falham com *not-null violation*.
- **`@default(1)` + `@@check(id = 1)`** faz a segunda inserção de `Empresa`
  falhar; na prática o erro que aparece primeiro é o da PK (`Empresa_pkey`),
  mas o CHECK também está lá como rede de segurança.
- **`@@check` deve caber em uma linha**: quebrar a expressão em várias linhas
  gera `PSL_INVALID_MODEL_MEMBER`.
