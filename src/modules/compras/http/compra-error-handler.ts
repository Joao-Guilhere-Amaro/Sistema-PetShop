import type { NextFunction, Request, Response } from "express";

import {
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaCanceladaError,
  CompraJaRecebidaError,
  CompraNaoEncontradaError,
  CompraRecebidaNaoPodeSerCanceladaError,
  CompraSemItensError,
  DataRecebimentoInvalidaError,
  DescontoCompraInvalidoError,
  ItemCompraInvalidoError,
  TransicaoStatusCompraInvalidaError,
} from "../../../domain/compra/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../domain/fornecedor/errors";
import {
  ProdutoInativoError,
  ProdutoNaoEncontradoError,
  QuantidadeInvalidaError,
} from "../../../domain/produto/errors";
import { DomainError } from "../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  IdentificadorInvalidoError,
  MotivoInvalidoError,
  NomeInvalidoError,
  PrecoInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import { NaoAutenticadoError } from "../../auth";
import {
  CompraComRecebimentoNaoCancelavelError,
  CompraComRecebimentoNaoEditavelError,
  CompraNaoEditavelError,
  IdempotenciaConflitoError,
  ItemCompraNaoPertenceACompraError,
  NumeroCompraDuplicadoError,
  ProdutoInativoCompraError,
  QuantidadeRecebidaExcedeCompraError,
  RecebimentoItemDuplicadoError,
  RecebimentoSemItensError,
} from "../domain/errors";

export interface ErroHttpCompra {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (
    erro instanceof NomeInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError ||
    erro instanceof IdentificadorInvalidoError ||
    erro instanceof ValorInvalidoError ||
    erro instanceof TextoInvalidoError ||
    erro instanceof MotivoInvalidoError ||
    erro instanceof DataInvalidaError
  ) {
    return erro.campo;
  }
  if (erro instanceof QuantidadeInvalidaError) return "quantidade";
  if (erro instanceof DescontoCompraInvalidoError) return "desconto";
  if (erro instanceof CompraSemItensError) return "itens";
  if (erro instanceof RecebimentoSemItensError) return "itens";
  if (erro instanceof RecebimentoItemDuplicadoError) return "itens";
  if (erro instanceof ItemCompraNaoPertenceACompraError) return "itens";
  if (erro instanceof QuantidadeRecebidaExcedeCompraError) return "itens";
  if (erro instanceof ItemCompraInvalidoError) return "itens";
  if (erro instanceof PrecoInvalidoError) return "valorTotal";
  if (erro instanceof DataRecebimentoInvalidaError) return "dataRecebimento";
  return null;
}

function erroDeValidacao(erro: DomainError): ErroHttpCompra {
  const campo = campoDoErro(erro);
  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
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

/** Traduz erros do domínio/persistência nos códigos estáveis do contrato. */
export function mapearErroCompra(erro: unknown): ErroHttpCompra {
  if (erro instanceof NaoAutenticadoError) {
    return {
      status: 401,
      code: "NAO_AUTENTICADO",
      message: "Credencial ausente ou inválida.",
    };
  }
  if (erro instanceof CompraNaoEncontradaError) {
    return {
      status: 404,
      code: "COMPRA_NAO_ENCONTRADO",
      message: "Compra não encontrada.",
    };
  }
  if (erro instanceof NumeroCompraDuplicadoError) {
    return {
      status: 409,
      code: "COMPRA_NUMERO_DUPLICADO",
      message: erro.message,
    };
  }
  if (erro instanceof IdempotenciaConflitoError) {
    return {
      status: 409,
      code: "IDEMPOTENCIA_CONFLITO",
      message: erro.message,
    };
  }
  if (
    erro instanceof CompraCanceladaNaoPodeSerRecebidaError ||
    erro instanceof CompraJaRecebidaError ||
    erro instanceof CompraRecebidaNaoPodeSerCanceladaError ||
    erro instanceof CompraJaCanceladaError ||
    erro instanceof TransicaoStatusCompraInvalidaError ||
    erro instanceof CompraNaoEditavelError ||
    erro instanceof CompraComRecebimentoNaoEditavelError ||
    erro instanceof CompraComRecebimentoNaoCancelavelError
  ) {
    return {
      status: 409,
      code: "COMPRA_STATUS_CONFLITO",
      message: erro.message,
    };
  }
  if (erro instanceof QuantidadeRecebidaExcedeCompraError) {
    return {
      status: 422,
      code: "QUANTIDADE_RECEBIDA_EXCEDE_ITEM",
      message: erro.message,
      details: [{ field: "itens", message: erro.message }],
    };
  }
  if (erro instanceof ItemCompraNaoPertenceACompraError) {
    return {
      status: 422,
      code: "ITEM_COMPRA_NAO_ENCONTRADO",
      message: erro.message,
      details: [{ field: "itens", message: erro.message }],
    };
  }
  if (erro instanceof FornecedorNaoEncontradoError) {
    return {
      status: 422,
      code: "FORNECEDOR_NAO_ENCONTRADO",
      message: "Fornecedor informado não existe.",
      details: [{ field: "fornecedorId", message: erro.message }],
    };
  }
  if (erro instanceof FornecedorInativoError) {
    return {
      status: 422,
      code: "FORNECEDOR_INATIVO",
      message: erro.message,
      details: [{ field: "fornecedorId", message: erro.message }],
    };
  }
  if (erro instanceof ProdutoNaoEncontradoError) {
    return {
      status: 422,
      code: "PRODUTO_NAO_ENCONTRADO",
      message: "Produto informado não existe.",
      details: [{ field: "itens", message: erro.message }],
    };
  }
  if (erro instanceof ProdutoInativoCompraError || erro instanceof ProdutoInativoError) {
    return {
      status: 422,
      code: "PRODUTO_INATIVO",
      message: "Produto inativo não pode ser adicionado a uma compra.",
      details: [{ field: "itens", message: erro.message }],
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
  if (erro instanceof DomainError) return erroDeValidacao(erro);
  return {
    status: 500,
    code: "ERRO_INTERNO",
    message: "Erro interno.",
  };
}

/** Middleware de erro das rotas de Compras (registrar após o router). */
export function tratarErrosDeCompra(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }
  const mapeado = mapearErroCompra(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
