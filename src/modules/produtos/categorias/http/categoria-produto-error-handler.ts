import type { NextFunction, Request, Response } from "express";

import { DomainError } from "../../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  MotivoInvalidoError,
  NomeInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  CategoriaProdutoNaoEncontradaError,
  CategoriaProdutoNomeDuplicadoError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpCategoriaProduto {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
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

function ehJsonMalformado(erro: unknown): boolean {
  if (typeof erro !== "object" || erro === null) return false;

  const candidato = erro as {
    type?: string;
    status?: number;
    statusCode?: number;
  };
  const status = candidato.status ?? candidato.statusCode;

  return candidato.type === "entity.parse.failed" && status === 400;
}

function erroDeValidacao(erro: DomainError): ErroHttpCategoriaProduto {
  const campo = campoDoErro(erro);

  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

/**
 * Traduz erros de domínio/persistência nos códigos estáveis do contrato de
 * Categorias (`docs/contratos/produtos.md`).
 */
export function mapearErroCategoriaProduto(
  erro: unknown,
): ErroHttpCategoriaProduto {
  if (erro instanceof CategoriaProdutoNaoEncontradaError) {
    return {
      status: 404,
      code: "CATEGORIA_NAO_ENCONTRADA",
      message: "Categoria não encontrada.",
    };
  }

  if (erro instanceof CategoriaProdutoNomeDuplicadoError) {
    return {
      status: 409,
      code: "CATEGORIA_NOME_DUPLICADO",
      message: "Já existe uma categoria com este nome.",
    };
  }

  if (ehJsonMalformado(erro)) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: [{ field: "(corpo)", message: "Corpo JSON malformado." }],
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

/** Middleware de erro das rotas de Categorias (registrar após o router). */
export function tratarErrosDeCategoriaProduto(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroCategoriaProduto(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
