import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import {
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../../domain/shared/errors";
import {
  CategoriaProdutoNaoEncontradaError,
  CategoriaProdutoNomeDuplicadoError,
} from "../../domain/errors";
import {
  mapearErroCategoriaProduto,
  tratarErrosDeCategoriaProduto,
} from "../categoria-produto-error-handler";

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

describe("mapeamento de erros de Categorias", () => {
  it("mapeia categoria inexistente para 404", () => {
    expect(mapearErroCategoriaProduto(new CategoriaProdutoNaoEncontradaError())).toMatchObject({
      status: 404,
      code: "CATEGORIA_NAO_ENCONTRADA",
    });
  });

  it("mapeia nome duplicado para 409 sem repetir o nome", () => {
    const mapeado = mapearErroCategoriaProduto(
      new CategoriaProdutoNomeDuplicadoError("Rações secretas"),
    );
    expect(mapeado).toMatchObject({
      status: 409,
      code: "CATEGORIA_NOME_DUPLICADO",
    });
    expect(mapeado.message).not.toContain("Rações secretas");
  });

  it("mapeia JSON malformado para 400", () => {
    const erro = Object.assign(new SyntaxError("Unexpected end of JSON"), {
      type: "entity.parse.failed",
      status: 400,
    });
    expect(mapearErroCategoriaProduto(erro)).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "(corpo)" }],
    });
  });

  it("mapeia validação semântica para 422 com o campo", () => {
    expect(
      mapearErroCategoriaProduto(new NomeInvalidoError("nome")),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "nome" }],
    });
    expect(
      mapearErroCategoriaProduto(new ValorInvalidoError("ativo")),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "ativo" }],
    });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    expect(
      mapearErroCategoriaProduto(new Error("SQLSTATE 42601: relation x")),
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

    tratarErrosDeCategoriaProduto(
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

    tratarErrosDeCategoriaProduto(
      new CategoriaProdutoNomeDuplicadoError("Rações"),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as unknown as NextFunction,
    );

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "CATEGORIA_NOME_DUPLICADO",
        message: "Já existe uma categoria com este nome.",
      },
    });
  });
});
