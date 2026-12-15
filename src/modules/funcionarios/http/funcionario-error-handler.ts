import type { NextFunction, Request, Response } from "express";

import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
  FuncionarioNaoEncontradoError,
} from "../../../domain/funcionario/errors";
import { DomainError } from "../../../domain/shared/domain-error";
import {
  CpfInvalidoError,
  DadosObrigatoriosAusentesError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import {
  FuncionarioAtivoComDesligamentoError,
  FuncionarioCpfDuplicadoError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpFuncionario {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof CpfInvalidoError) return "cpf";
  if (erro instanceof TelefoneInvalidoError) return "telefone";
  if (erro instanceof ComissaoInvalidaError) return "comissao";
  if (erro instanceof DataDesligamentoInvalidaError) return "desligamento";
  if (erro instanceof FuncionarioAtivoComDesligamentoError) return "desligamento";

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

function erroDeValidacao(erro: DomainError): ErroHttpFuncionario {
  const campo = campoDoErro(erro);

  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

/**
 * Traduz erros de domínio/persistência nos códigos estáveis do contrato.
 *
 * - validação semântica → 422 `VALIDATION_ERROR` (com `details` do campo)
 * - funcionário inexistente → 404 `FUNCIONARIO_NAO_ENCONTRADO`
 * - CPF já cadastrado → 409 `FUNCIONARIO_CPF_DUPLICADO` (sem revelar de quem é)
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico
 */
export function mapearErroFuncionario(erro: unknown): ErroHttpFuncionario {
  if (erro instanceof FuncionarioNaoEncontradoError) {
    return {
      status: 404,
      code: "FUNCIONARIO_NAO_ENCONTRADO",
      message: "Funcionário não encontrado.",
    };
  }

  if (erro instanceof FuncionarioCpfDuplicadoError) {
    return {
      status: 409,
      code: "FUNCIONARIO_CPF_DUPLICADO",
      message: "Já existe um funcionário com este CPF.",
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

/** Middleware de erro para as rotas de Funcionários (registrar após o router). */
export function tratarErrosDeFuncionario(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroFuncionario(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
