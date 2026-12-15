import type { RequestHandler, Response } from "express";

import type { ResolvedorDePrincipal } from "../application/autenticacao";
import { ehPapel, pode } from "../domain/permissoes";
import type { Acao, Recurso } from "../domain/permissoes";
import { definirPrincipal, obterPrincipal } from "./contexto";

/** Envelope de erro do contrato para falhas de autenticação. */
export interface ErroDeAcesso {
  readonly status: 401 | 403;
  readonly code: "NAO_AUTENTICADO" | "SEM_PERMISSAO";
  readonly message: string;
}

/**
 * Extrai o token de `Authorization: Bearer <token>`.
 *
 * Devolve `null` quando o header está ausente, usa outro esquema ou vem vazio;
 * a borda converte qualquer um desses casos em 401, sem distinguir o motivo.
 */
export function credencialBearer(
  autorizacao: string | undefined,
): string | null {
  if (!autorizacao) return null;

  const [esquema, valor] = autorizacao.trim().split(/\s+/, 2);
  if (esquema?.toLowerCase() !== "bearer" || !valor) return null;

  return valor;
}

export function responderNaoAutenticado(res: Response): void {
  const erro: ErroDeAcesso = {
    status: 401,
    code: "NAO_AUTENTICADO",
    message: "Credencial ausente ou inválida.",
  };

  res.status(erro.status).json({
    success: false,
    error: { code: erro.code, message: erro.message },
  });
}

export function responderSemPermissao(res: Response): void {
  const erro: ErroDeAcesso = {
    status: 403,
    code: "SEM_PERMISSAO",
    message: "Seu perfil não tem permissão para esta operação.",
  };

  res.status(erro.status).json({
    success: false,
    error: { code: erro.code, message: erro.message },
  });
}

/**
 * Middleware de autenticação. Registre-o **antes** dos routers da API.
 *
 * Sem credencial, com credencial recusada pelo resolvedor ou com principal
 * malformado → 401 `NAO_AUTENTICADO`. O principal vai para `res.locals` e os
 * guards por rota (`autorizar`) decidem o 403.
 */
export function autenticar(
  resolvedor: ResolvedorDePrincipal,
): RequestHandler {
  return async (req, res, next): Promise<void> => {
    const credencial = credencialBearer(req.headers.authorization);
    if (!credencial) {
      responderNaoAutenticado(res);
      return;
    }

    let principal = null;
    try {
      principal = await resolvedor.resolver(credencial);
    } catch {
      // Falha do resolvedor não vira 500: o chamador não tem como distinguir
      // uma sessão inválida de um erro interno, e não se vaza detalhe técnico.
      principal = null;
    }

    if (
      !principal ||
      !ehPapel(principal.papel) ||
      !Number.isInteger(principal.usuarioId)
    ) {
      responderNaoAutenticado(res);
      return;
    }

    definirPrincipal(res, {
      usuarioId: principal.usuarioId,
      papel: principal.papel,
    });
    next();
  };
}

/**
 * Guard por rota: declara o recurso e a ação do endpoint.
 *
 * 401 quando o `autenticar` não rodou (defesa em profundidade), 403 quando o
 * papel não está na célula da matriz. Nenhum `if` de papel fica no controller.
 */
export function autorizar(recurso: Recurso, acao: Acao): RequestHandler {
  return (_req, res, next): void => {
    const principal = obterPrincipal(res);
    if (!principal) {
      responderNaoAutenticado(res);
      return;
    }

    if (!pode(principal.papel, recurso, acao)) {
      responderSemPermissao(res);
      return;
    }

    next();
  };
}
