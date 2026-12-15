import type { NextFunction, Request, Response } from "express";

import {
  CredenciaisInvalidasError,
  FuncionarioJaVinculadoError,
  NaoAutenticadoError,
  SemPermissaoError,
  UltimoAdminError,
} from "../domain/errors";

/** Erro de autenticação/autorização já traduzido para o envelope do contrato. */
export interface ErroHttpDeAutorizacao {
  readonly status: number;
  readonly code: string;
  readonly message: string;
}

/**
 * Traduz erros de autenticação/autorização nos códigos do contrato:
 *
 * - `NaoAutenticadoError` → 401 `NAO_AUTENTICADO`
 * - `CredenciaisInvalidasError` → 401 `CREDENCIAIS_INVALIDAS`
 * - `SemPermissaoError` (inclui autoalteração) → 403 `SEM_PERMISSAO`
 * - `UltimoAdminError` → 409 `ULTIMO_ADMIN`
 * - `FuncionarioJaVinculadoError` → 409 `FUNCIONARIO_JA_VINCULADO`
 *
 * Devolve `null` para qualquer outro erro, deixando-o para o handler do
 * módulo dono da rota.
 */
export function mapearErroDeAutorizacao(
  erro: unknown,
): ErroHttpDeAutorizacao | null {
  if (erro instanceof NaoAutenticadoError) {
    return { status: 401, code: "NAO_AUTENTICADO", message: erro.message };
  }

  if (erro instanceof CredenciaisInvalidasError) {
    return {
      status: 401,
      code: "CREDENCIAIS_INVALIDAS",
      message: erro.message,
    };
  }

  if (erro instanceof UltimoAdminError) {
    return { status: 409, code: "ULTIMO_ADMIN", message: erro.message };
  }

  if (erro instanceof FuncionarioJaVinculadoError) {
    return {
      status: 409,
      code: "FUNCIONARIO_JA_VINCULADO",
      message: erro.message,
    };
  }

  if (erro instanceof SemPermissaoError) {
    return { status: 403, code: "SEM_PERMISSAO", message: erro.message };
  }

  return null;
}

/** Envelope de erro interno; nunca inclui detalhe técnico. */
function responderErroInterno(res: Response): void {
  res.status(500).json({
    success: false,
    error: { code: "ERRO_INTERNO", message: "Erro interno." },
  });
}

/**
 * Middleware de erro das rotas de autenticação (login).
 *
 * Erros de autorização/credencial viram 401/403/409; qualquer outro vira 500
 * no mesmo envelope, sem vazar mensagem de banco ou de criptografia.
 */
export function tratarErrosDeAutenticacao(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroDeAutorizacao(erro);
  if (!mapeado) {
    responderErroInterno(res);
    return;
  }

  res.status(mapeado.status).json({
    success: false,
    error: { code: mapeado.code, message: mapeado.message },
  });
}

/**
 * Middleware de erro para os futuros módulos de Usuários/Funcionários.
 *
 * Erros que não são de autorização seguem para o próximo handler, então este
 * middleware pode ser montado antes do handler de domínio do módulo.
 */
export function tratarErrosDeAutorizacao(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroDeAutorizacao(erro);
  if (!mapeado) {
    next(erro);
    return;
  }

  res.status(mapeado.status).json({
    success: false,
    error: { code: mapeado.code, message: mapeado.message },
  });
}
