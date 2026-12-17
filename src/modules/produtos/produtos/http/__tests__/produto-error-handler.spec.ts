import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import {
  CategoriaProdutoInativaError,
  CategoriaProdutoNaoEncontradaError,
} from "../../../categorias/domain/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../../../domain/fornecedor/errors";
import {
  ProdutoInativoError,
  UnidadeMedidaInvalidaError,
} from "../../../../../domain/produto/errors";
import {
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../../domain/shared/errors";
import {
  ProdutoCodigoBarrasDuplicadoError,
  ProdutoNaoEncontradoError,
  ProdutoSkuDuplicadoError,
} from "../../domain/errors";
import {
  mapearErroProduto,
  tratarErrosDeProduto,
} from "../produto-error-handler";

interface RespostaFake {
  statusCode: number;
  body: unknown;
  status(codigo: number): RespostaFake;
  json(corpo: unknown): RespostaFake;
}

function respostaFake(): RespostaFake {
  return {
    statusCode: 0,
    body: undefined,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(corpo) {
      this.body = corpo;
      return this;
    },
  };
}

describe("mapeamento de erros de Produtos", () => {
  it("mapeia produto inexistente para 404", () => {
    expect(mapearErroProduto(new ProdutoNaoEncontradoError("7"))).toMatchObject({
      status: 404,
      code: "PRODUTO_NAO_ENCONTRADO",
      message: "Produto não encontrado.",
    });
  });

  it("mapeia SKU e código de barras duplicados para 409", () => {
    expect(mapearErroProduto(new ProdutoSkuDuplicadoError())).toMatchObject({
      status: 409,
      code: "PRODUTO_SKU_DUPLICADO",
    });
    expect(
      mapearErroProduto(new ProdutoCodigoBarrasDuplicadoError()),
    ).toMatchObject({
      status: 409,
      code: "PRODUTO_CODIGO_BARRAS_DUPLICADO",
    });
  });

  it("mapeia referências de categoria e fornecedor para 422 com details", () => {
    const casos = [
      [new CategoriaProdutoNaoEncontradaError(), "CATEGORIA_NAO_ENCONTRADA", "categoriaId"],
      [new CategoriaProdutoInativaError(), "CATEGORIA_INATIVA", "categoriaId"],
      [new FornecedorNaoEncontradoError("9"), "FORNECEDOR_NAO_ENCONTRADO", "fornecedorId"],
      [new FornecedorInativoError(), "FORNECEDOR_INATIVO", "fornecedorId"],
    ] as const;

    for (const [erro, code, campo] of casos) {
      const mapeado = mapearErroProduto(erro);
      expect(mapeado).toMatchObject({ status: 422, code });
      expect(mapeado.details?.[0]?.field).toBe(campo);
    }
  });

  it("mapeia validação semântica, unidade e produto inativo", () => {
    expect(mapearErroProduto(new NomeInvalidoError("nome"))).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "nome" }],
    });
    expect(
      mapearErroProduto(new ValorInvalidoError("precoCusto")),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "precoCusto" }],
    });
    expect(
      mapearErroProduto(new UnidadeMedidaInvalidaError()),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "unidade" }],
    });
    expect(mapearErroProduto(new ProdutoInativoError())).toMatchObject({
      status: 422,
      code: "PRODUTO_INATIVO",
    });
  });

  it("mapeia JSON malformado para 400", () => {
    const erro = Object.assign(new SyntaxError("Unexpected end of JSON"), {
      type: "entity.parse.failed",
      status: 400,
    });
    expect(mapearErroProduto(erro)).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "(corpo)" }],
    });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    expect(
      mapearErroProduto(new Error("segredo interno do banco")),
    ).toEqual({
      status: 500,
      code: "ERRO_INTERNO",
      message: "Erro interno.",
    });
  });

  it("não escreve corpo quando os headers já foram enviados", () => {
    const res = respostaFake();
    Object.assign(res, { headersSent: true });
    const next = (() => {
      next.chamado = true;
    }) as NextFunction & { chamado?: boolean };

    tratarErrosDeProduto(
      new Error("boom"),
      {} as Request,
      res as unknown as Response,
      next,
    );

    expect(next.chamado).toBe(true);
    expect(res.body).toBeUndefined();
  });

  it("responde o envelope do contrato no middleware", () => {
    const res = respostaFake();

    tratarErrosDeProduto(
      new ProdutoSkuDuplicadoError(),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as unknown as NextFunction,
    );

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "PRODUTO_SKU_DUPLICADO",
        message: "Já existe um produto com este SKU.",
      },
    });
  });
});
