import type { NextFunction, Request, Response } from "express";

import { DomainError } from "../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  EmailInvalidoError,
  NomeInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import { PapelInvalidoError } from "../../../domain/usuario/errors";
import { mapearErroDeAutorizacao } from "../../auth";
import {
  EmailDuplicadoError,
  FuncionarioDoVinculoNaoEncontradoError,
  SenhaFracaError,
  UsuarioNaoEncontradoError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpUsuario {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof EmailInvalidoError) return "email";
  if (erro instanceof SenhaFracaError) return "senha";
  if (erro instanceof PapelInvalidoError) return "papel";
  if (erro instanceof FuncionarioDoVinculoNaoEncontradoError) {
    return "funcionarioId";
  }

  if (
    erro instanceof NomeInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError ||
    erro instanceof ValorInvalidoError ||
    erro instanceof TextoInvalidoError
  ) {
    return erro.campo;
  }

  return null;
}

function erroDeValidacao(erro: DomainError): ErroHttpUsuario {
  const campo = campoDoErro(erro);

  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

/**
 * Traduz erros de domínio/persistência/autorização nos códigos estáveis do
 * contrato.
 *
 * - política de objeto/último ADMIN → 403 `SEM_PERMISSAO` / 409 `ULTIMO_ADMIN`;
 * - usuário inexistente → 404 `USUARIO_NAO_ENCONTRADO`;
 * - e-mail já cadastrado → 409 `EMAIL_JA_CADASTRADO` (sem revelar a conta);
 * - funcionário já vinculado → 409 `FUNCIONARIO_JA_VINCULADO`;
 * - validação semântica → 422 `VALIDATION_ERROR` (com `details` do campo);
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico.
 */
export function mapearErroUsuario(erro: unknown): ErroHttpUsuario {
  const deAutorizacao = mapearErroDeAutorizacao(erro);
  if (deAutorizacao) return deAutorizacao;

  if (erro instanceof UsuarioNaoEncontradoError) {
    return {
      status: 404,
      code: "USUARIO_NAO_ENCONTRADO",
      message: "Usuário não encontrado.",
    };
  }

  if (erro instanceof EmailDuplicadoError) {
    return {
      status: 409,
      code: "EMAIL_JA_CADASTRADO",
      message: "Já existe um usuário com este e-mail.",
    };
  }

  if (erro instanceof DomainError) {
    return erroDeValidacao(erro);
  }

  return {
    status: 500,
    code: "ERRO_INTERNO",
    message: "Erro interno.",
  };
}

/** Middleware de erro para as rotas de Usuários (registrar após o router). */
export function tratarErrosDeUsuario(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroUsuario(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
