import type { NextFunction, Request, Response } from "express";

import {
  CategoriaProdutoInativaError,
  CategoriaProdutoNaoEncontradaError,
} from "../../categorias/domain/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../../domain/fornecedor/errors";
import {
  ProdutoInativoError,
  UnidadeMedidaInvalidaError,
} from "../../../../domain/produto/errors";
import { DomainError } from "../../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  MotivoInvalidoError,
  NomeInvalidoError,
  PrecoInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoNaoEncontradoError,
  ProdutoSkuDuplicadoError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpProduto {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (erro instanceof UnidadeMedidaInvalidaError) return "unidade";
  if (erro instanceof PrecoInvalidoError) return "preco";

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

function erroDeValidacao(erro: DomainError): ErroHttpProduto {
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
 * Produtos (`docs/contratos/produtos.md`).
 */
export function mapearErroProduto(erro: unknown): ErroHttpProduto {
  if (erro instanceof ProdutoNaoEncontradoError) {
    return {
      status: 404,
      code: "PRODUTO_NAO_ENCONTRADO",
      message: "Produto não encontrado.",
    };
  }

  if (erro instanceof ProdutoSkuDuplicadoError) {
    return {
      status: 409,
      code: "PRODUTO_SKU_DUPLICADO",
      message: "Já existe um produto com este SKU.",
    };
  }

  if (erro instanceof ProdutoCodigoBarrasDuplicadoError) {
    return {
      status: 409,
      code: "PRODUTO_CODIGO_BARRAS_DUPLICADO",
      message: "Já existe um produto com este código de barras.",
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

  if (erro instanceof CategoriaProdutoNaoEncontradaError) {
    return {
      status: 422,
      code: "CATEGORIA_NAO_ENCONTRADA",
      message: "Categoria não encontrada.",
      details: [{ field: "categoriaId", message: erro.message }],
    };
  }

  if (erro instanceof CategoriaProdutoInativaError) {
    return {
      status: 422,
      code: "CATEGORIA_INATIVA",
      message: "Categoria inativa.",
      details: [{ field: "categoriaId", message: erro.message }],
    };
  }

  if (erro instanceof FornecedorNaoEncontradoError) {
    return {
      status: 422,
      code: "FORNECEDOR_NAO_ENCONTRADO",
      message: "Fornecedor não encontrado.",
      details: [{ field: "fornecedorId", message: erro.message }],
    };
  }

  if (erro instanceof FornecedorInativoError) {
    return {
      status: 422,
      code: "FORNECEDOR_INATIVO",
      message: "Fornecedor inativo.",
      details: [{ field: "fornecedorId", message: erro.message }],
    };
  }

  if (erro instanceof ProdutoInativoError) {
    return {
      status: 422,
      code: "PRODUTO_INATIVO",
      message: "Produto inativo não pode ser vendido.",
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

/** Middleware de erro das rotas de Produtos (registrar após o router). */
export function tratarErrosDeProduto(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }

  const mapeado = mapearErroProduto(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
