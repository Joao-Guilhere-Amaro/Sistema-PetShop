import type { NextFunction, Request, Response } from "express";

import { ClienteNaoEncontradoError, ClienteInativoError } from "../../../domain/cliente/errors";
import { DomainError } from "../../../domain/shared/domain-error";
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
} from "../../../domain/shared/errors";
import { CpfCnpjDuplicadoError } from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttp {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof CpfInvalidoError || erro instanceof CnpjInvalidoError) {
    return "cpfCnpj";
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
 * - cliente inexistente/excluído → 404 `CLIENTE_NAO_ENCONTRADO`
 * - CPF/CNPJ já cadastrado → 409 `CPF_CNPJ_DUPLICADO`
 * - qualquer outro erro → 500 `ERRO_INTERNO`, sem detalhe técnico
 */
export function mapearErroCliente(erro: unknown): ErroHttp {
  if (erro instanceof ClienteNaoEncontradoError) {
    return {
      status: 404,
      code: "CLIENTE_NAO_ENCONTRADO",
      message: "Cliente não encontrado.",
    };
  }

  if (erro instanceof CpfCnpjDuplicadoError) {
    return {
      status: 409,
      code: "CPF_CNPJ_DUPLICADO",
      message: "Já existe um cliente com este CPF/CNPJ.",
    };
  }

  if (erro instanceof ClienteInativoError) {
    return {
      status: 422,
      code: "CLIENTE_INATIVO",
      message: "Cliente inativo não pode iniciar novas operações.",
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

/** Middleware de erro para as rotas de Clientes (registrar após o router). */
export function tratarErrosDeCliente(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroCliente(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
