# Autenticação — contrato

Módulo responsável por trocar e-mail/senha por um token Bearer e por validar
esse token nas demais rotas. Implementação em `src/modules/auth/`.

## 1. Convenções

- `Authorization: Bearer <token>` nas rotas protegidas.
- Sem token, token inválido, adulterado, expirado ou de usuário desativado →
  **401** `NAO_AUTENTICADO` (sem revelar qual condição falhou).
- Papel insuficiente → **403** `SEM_PERMISSAO` (matriz em
  `src/modules/auth/domain/permissoes.ts`).
- Senha e hash **nunca** aparecem em resposta nem em log.

## 2. `POST /api/v1/auth/login`

Rota **pública** (única da API que não exige token).

### 2.1 Requisição

```json
{
  "email": "admin@petmanager.local",
  "senha": "senha-do-usuario"
}
```

- `email`: obrigatório, formato de e-mail, normalizado para minúsculas.
- `senha`: obrigatória, 1..200 caracteres.
- Campo desconhecido, corpo vazio, `null` ou tipo errado → **400**.

### 2.2 Resposta 200

```json
{
  "success": true,
  "data": {
    "token": "<jwt compacto HS256>",
    "expiraEm": "2026-12-16T02:00:00.000Z",
    "usuario": {
      "id": 1,
      "nome": "Administrador",
      "email": "admin@petmanager.local",
      "papel": "ADMIN"
    }
  }
}
```

- Header `Cache-Control: no-store`.
- O papel **não** vai no token: é lido do banco a cada requisição, então
  desativação e alteração de papel valem imediatamente.
- Validade padrão de 8 horas, configurável por `AUTH_TOKEN_TTL_SEGUNDOS`.

### 2.3 Erros

| HTTP | Código | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | corpo malformado, e-mail inválido, senha ausente/vazia, campo desconhecido |
| 401 | `CREDENCIAIS_INVALIDAS` | e-mail inexistente, senha errada, conta inativa ou conta sem senha — resposta **idêntica** em todos os casos |
| 429 | `RATE_LIMITED` | limite por IP ou por e-mail excedido; header `Retry-After` em segundos |
| 500 | `ERRO_INTERNO` | falha inesperada, sem detalhe técnico |

## 3. Token

- JWT compacto assinado com HMAC-SHA256 (`alg` sempre `HS256`; `none`,
  `HS512`, `RS256` ou qualquer outro algoritmo são recusados).
- Claims: `sub` (id do usuário), `iat`, `exp`.
- Segredo obrigatório em `AUTH_TOKEN_SEGREDO` (mínimo de 32 caracteres); a
  aplicação **não inicia** sem ele.
- Assinatura, expiração e `alg` são verificados antes de qualquer consulta.

## 4. Senha

- Hash `scrypt` nativo (`scrypt$N$r$p$sal$hash`), sal aleatório por senha e
  comparação em tempo constante.
- Parâmetros padrão: **N=131072, r=8, p=1, maxmem=256 MiB** (~128 MiB por
  verificação). Hashes antigos com N=16384 continuam válidos, porque a
  verificação usa os parâmetros gravados no próprio hash.
- E-mail inexistente também executa uma verificação com hash fictício (mesmo
  custo), para não vazar existência de conta por tempo de resposta.

## 5. Rate limiting do login

Implementado em memória, com janela deslizante, por processo.

- **Por IP**: 10 requisições a cada 15 minutos. Toda requisição ao login
  consome uma unidade, inclusive as bem-sucedidas.
- **Por e-mail** (normalizado, minúsculo): 5 **falhas** a cada 15 minutos,
  global entre IPs e aplicado também a e-mails inexistentes. Login bem-sucedido
  não consome.
- Excedido → **429** `RATE_LIMITED` com header `Retry-After` (segundos) e
  mensagem única, idêntica para e-mail existente ou inexistente.
- O contador expira sozinho; não existe bloqueio permanente de conta.
- Configurável por `LOGIN_LIMITE_IP_MAX`, `LOGIN_LIMITE_IP_JANELA_SEGUNDOS`,
  `LOGIN_LIMITE_EMAIL_MAX` e `LOGIN_LIMITE_EMAIL_JANELA_SEGUNDOS`.
- O IP vem de `req.ip`; `TRUST_PROXY` define se `X-Forwarded-For` é confiável
  (padrão seguro: `false`; atrás de um proxy controlado use `1`).

**Limitação registrada:** o armazenamento é local do processo. Reiniciar zera
os contadores e cada réplica tem o seu, então uma frota com N instâncias
multiplica o limite efetivo por N. Antes de escalar horizontalmente, trocar por
armazenamento compartilhado (ex.: Redis) mantendo as mesmas chaves e janelas.
Enquanto for uma instância, o limite do contrato vale integralmente.
