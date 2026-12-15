import type { Response } from "express";

import type { Principal } from "../application/autenticacao";

/**
 * Chave em `res.locals` onde o middleware `autenticar` deposita o principal.
 *
 * Usar `res.locals` (e não `req`) mantém a identidade no escopo da resposta e
 * evita aumentar o tipo global de `Request`. Quem precisa do ator num caso de
 * uso chama `obterPrincipal(res)`.
 */
const CHAVE_DO_PRINCIPAL = "principal";

export function definirPrincipal(res: Response, principal: Principal): void {
  res.locals[CHAVE_DO_PRINCIPAL] = principal;
}

export function obterPrincipal(res: Response): Principal | null {
  const principal = res.locals?.[CHAVE_DO_PRINCIPAL] as
    | Principal
    | undefined;

  return principal ?? null;
}

export function limparPrincipal(res: Response): void {
  delete res.locals[CHAVE_DO_PRINCIPAL];
}
