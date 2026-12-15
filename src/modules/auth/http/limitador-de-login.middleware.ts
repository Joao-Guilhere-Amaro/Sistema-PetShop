import type { RequestHandler, Response } from "express";

import type { LimitadorDeLogin } from "../application/ports/limitador-de-login";

/** Código estável do contrato para excesso de tentativas. */
export const CODIGO_RATE_LIMITED = "RATE_LIMITED";

/** Mensagem única para bloqueio por IP ou por e-mail (não revela a chave). */
export const MENSAGEM_RATE_LIMITED =
  "Muitas tentativas de login. Tente novamente mais tarde.";

/**
 * Extrai e normaliza o e-mail do corpo sem validar formato.
 *
 * O contador por e-mail precisa valer também para e-mails inexistentes; o
 * formato é validado depois, pelo controller (400 não conta como falha).
 */
export function emailDoCorpo(corpo: unknown): string | null {
  if (corpo === null || typeof corpo !== "object") return null;

  const email = (corpo as { email?: unknown }).email;
  if (typeof email !== "string") return null;

  const normalizado = email.trim().toLowerCase();
  return normalizado.length > 0 ? normalizado : null;
}

function responderRateLimited(
  res: Response,
  retryAfterSegundos: number,
): void {
  res.setHeader("Retry-After", String(retryAfterSegundos));
  res.setHeader("Cache-Control", "no-store");
  res.status(429).json({
    success: false,
    error: {
      code: CODIGO_RATE_LIMITED,
      message: MENSAGEM_RATE_LIMITED,
    },
  });
}

/**
 * Middleware do login: aplica os limites por IP e por e-mail.
 *
 * - IP: toda requisição consome uma unidade;
 * - e-mail: só falhas (resposta 401) consomem, inclusive de e-mails
 *   inexistentes, e o contador é global entre IPs;
 * - excedido → 429 `RATE_LIMITED` + `Retry-After` (segundos), com a mesma
 *   resposta para qualquer e-mail.
 */
export function limitarLogin(limitador: LimitadorDeLogin): RequestHandler {
  return (req, res, next): void => {
    const ip = req.ip ?? req.socket.remoteAddress ?? "desconhecido";
    const email = emailDoCorpo(req.body);
    const resultado = limitador.verificar(ip, email);

    if (resultado.bloqueado) {
      responderRateLimited(res, resultado.retryAfterSegundos);
      return;
    }

    limitador.registrarTentativa(ip);

    if (email) {
      res.once("finish", () => {
        // 401 no login = credenciais inválidas (e-mail inexistente incluso).
        if (res.statusCode === 401) limitador.registrarFalha(email);
      });
    }

    next();
  };
}
