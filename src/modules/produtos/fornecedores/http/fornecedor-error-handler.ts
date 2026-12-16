import type { NextFunction, Request, Response } from "express";

import { DomainError } from "../../../../domain/shared/domain-error";
import {
  CnpjInvalidoError,
  CpfInvalidoError,
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  EmailInvalidoError,
  MotivoInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { DocumentoDuplicadoError, FornecedorNaoEncontradoError } from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttp {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof CpfInvalidoError || erro instanceof CnpjInvalidoError) {
    return "documento";
  }
  if (erro instanceof EmailInvalidoError) return "email";
  if (erro instanceof TelefoneInvalidoError) return "telefone";

  if (
    erro instanceof NomeInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError ||
    erro instanceof ValorInvalidoError ||
    erro instanceof TextoInvalidoError ||
    erro instanceof MotivoInvalidoError ||
    erro instanceof DataInvalidaError
  ) {
    return erro.campo;
  }

  return null;
}

function erroDeValidacao(erro: DomainError): ErroHttp {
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
 * - validação semântica → 422 `VALIDATION_ERROR`
 * - fornecedor inexistente → 404 `FORNECEDOR_NAO_ENCONTRADO`
 * - documento já cadastrado (inclusive entre inativos) → 409
 *   `DOCUMENTO_DUPLICADO`, com mensagem genérica que não revela qual
 *   fornecedor detém o documento (decisão D2)
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico
 */
export function mapearErroFornecedor(erro: unknown): ErroHttp {
  if (erro instanceof FornecedorNaoEncontradoError) {
    return {
      status: 404,
      code: "FORNECEDOR_NAO_ENCONTRADO",
      message: "Fornecedor não encontrado.",
    };
  }

  if (erro instanceof DocumentoDuplicadoError) {
    return {
      status: 409,
      code: "DOCUMENTO_DUPLICADO",
      message: "Já existe um fornecedor com este documento.",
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

/** Middleware de erro para as rotas de Fornecedores (registrar após o router). */
export function tratarErrosDeFornecedor(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroFornecedor(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
