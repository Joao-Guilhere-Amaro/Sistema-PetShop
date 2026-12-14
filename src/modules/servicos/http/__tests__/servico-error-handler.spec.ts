import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../../domain/servico/errors";
import {
  NomeInvalidoError,
  PrecoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import {
  mapearErroServico,
  tratarErrosDeServicos,
} from "../servico-error-handler";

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

describe("mapeamento de erros de Serviços", () => {
  it("mapeia serviço inexistente para 404", () => {
    expect(mapearErroServico(new ServicoNaoEncontradoError("7"))).toMatchObject({
      status: 404,
      code: "SERVICO_NAO_ENCONTRADO",
      message: "Serviço não encontrado.",
    });
  });

  it("mapeia nome duplicado para 409 sem repetir o nome na mensagem", () => {
    const mapeado = mapearErroServico(
      new ServicoNomeDuplicadoError("Banho sigiloso"),
    );

    expect(mapeado).toMatchObject({
      status: 409,
      code: "SERVICO_NOME_DUPLICADO",
    });
    expect(mapeado.message).not.toContain("Banho sigiloso");
  });

  it("mapeia JSON malformado para 400 VALIDATION_ERROR", () => {
    const erro = Object.assign(new SyntaxError("Unexpected end of JSON"), {
      type: "entity.parse.failed",
      status: 400,
    });

    expect(mapearErroServico(erro)).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "(corpo)" }],
    });
  });

  it("mapeia os erros de validação do domain para 422 com o campo", () => {
    expect(mapearErroServico(new NomeInvalidoError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "nome" }],
    });
    expect(
      mapearErroServico(new DescricaoServicoInvalidaError()),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "descricao" }],
    });
    expect(mapearErroServico(new DuracaoServicoInvalidaError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "duracaoMinutos" }],
    });
    expect(mapearErroServico(new PrecoInvalidoError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "preco" }],
    });
    expect(mapearErroServico(new ValorInvalidoError("body"))).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "body" }],
    });
  });

  it("mapeia serviço inativo para 422 SERVICO_INATIVO", () => {
    expect(mapearErroServico(new ServicoInativoError())).toMatchObject({
      status: 422,
      code: "SERVICO_INATIVO",
    });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    const mapeado = mapearErroServico(new Error("segredo interno"));

    expect(mapeado.status).toBe(500);
    expect(mapeado.code).toBe("ERRO_INTERNO");
    expect(mapeado.message).toBe("Erro interno.");
    expect(JSON.stringify(mapeado)).not.toContain("segredo interno");
  });

  it("escreve o envelope do contrato no middleware", () => {
    const res = respostaFake();

    tratarErrosDeServicos(
      new ServicoNaoEncontradoError("7"),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as NextFunction,
    );

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "SERVICO_NAO_ENCONTRADO",
        message: "Serviço não encontrado.",
      },
    });
  });
});
