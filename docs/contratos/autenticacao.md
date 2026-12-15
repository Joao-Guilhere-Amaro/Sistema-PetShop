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
- E-mail inexistente também executa uma verificação com hash fictício, para
  não vazar existência de conta por tempo de resposta.

## 5. Pendência obrigatória antes de exposição pública

### 5.1 Rate limiting / lockout no login

**Não implementado.** O login hoje aceita tentativas ilimitadas. Isso é
**bloqueante** para expor a API fora de rede confiável (internet ou rede de
cliente sem controle de acesso), pois permite força bruta e pulverização de
credenciais.

Critérios de aceite propostos:

- limitar por **IP** e por **e-mail normalizado** em janela deslizante;
- sugerido: 5 falhas por e-mail a cada 15 min e 20 falhas por IP a cada
  15 min, com bloqueio temporário (lockout) e decaimento;
- excedido o limite → **429** `RATE_LIMITED`, com `Retry-After` em segundos;
- adicionar `RATE_LIMITED` ao enum `CodigoErro` e ao OpenAPI;
- resposta 429 não pode revelar se o e-mail existe;
- métricas/alertas de tentativas falhas, sem registrar senha, hash ou token;
- teste cobrindo sucesso, bloqueio, decaimento e resposta genérica.

Enquanto a pendência não for resolvida, a recomendação é não expor
`/api/v1/auth/login` publicamente.
