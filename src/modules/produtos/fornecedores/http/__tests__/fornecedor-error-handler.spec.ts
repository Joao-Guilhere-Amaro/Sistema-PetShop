import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import {
  CnpjInvalidoError,
  CpfInvalidoError,
  EmailInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../../../domain/shared/errors";
import { DocumentoDuplicadoError, FornecedorNaoEncontradoError } from "../../domain/errors";
import {
  mapearErroFornecedor,
  tratarErrosDeFornecedor,
} from "../fornecedor-error-handler";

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

describe("mapeamento de erros de Fornecedores", () => {
  it("mapeia validação semântica para 422 VALIDATION_ERROR", () => {
    const casos = [
      [new CpfInvalidoError(), "documento"],
      [new CnpjInvalidoError(), "documento"],
      [new EmailInvalidoError(), "email"],
      [new TelefoneInvalidoError(), "telefone"],
      [new NomeInvalidoError("razaoSocial"), "razaoSocial"],
      [new ValorInvalidoError("uf"), "uf"],
      [new ValorInvalidoError("cep"), "cep"],
    ] as const;

    for (const [erro, campo] of casos) {
      const mapeado = mapearErroFornecedor(erro);
      expect(mapeado.status).toBe(422);
      expect(mapeado.code).toBe("VALIDATION_ERROR");
      expect(mapeado.details?.[0]?.field).toBe(campo);
    }
  });

  it("mapeia fornecedor inexistente para 404", () => {
    expect(mapearErroFornecedor(new FornecedorNaoEncontradoError("42"))).toMatchObject(
      {
        status: 404,
        code: "FORNECEDOR_NAO_ENCONTRADO",
      },
    );
  });

  it("mapeia documento duplicado para 409 sem revelar o outro fornecedor", () => {
    const mapeado = mapearErroFornecedor(new DocumentoDuplicadoError());

    expect(mapeado).toMatchObject({
      status: 409,
      code: "DOCUMENTO_DUPLICADO",
    });
    expect(mapeado.message).not.toMatch(/id|fornecedor "|razão/i);
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    const mapeado = mapearErroFornecedor(
      new Error("SQLSTATE 42601: relation \"x\" does not exist"),
    );

    expect(mapeado).toEqual({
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

    tratarErrosDeFornecedor(new Error("boom"), {} as Request, res as unknown as Response, next);

    expect(next.chamado).toBe(true);
    expect(res.body).toBeUndefined();
  });

  it("responde o envelope do contrato no middleware", () => {
    const res = respostaFake();

    tratarErrosDeFornecedor(
      new DocumentoDuplicadoError(),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as unknown as NextFunction,
    );

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "DOCUMENTO_DUPLICADO",
        message: "Já existe um fornecedor com este documento.",
      },
    });
  });
});
