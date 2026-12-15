import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

import {
  CnpjInvalidoError,
  EmailInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
  EmpresaNaoConfiguradaError,
} from "../../domain/errors";
import {
  mapearErroEmpresaConfiguracoes,
  tratarErrosDeEmpresaConfiguracoes,
} from "../empresa-configuracoes-error-handler";

interface RespostaFake {
  statusCode: number;
  body: unknown;
  headersSent: boolean;
  status(codigo: number): RespostaFake;
  json(corpo: unknown): RespostaFake;
}

function respostaFake(headersSent = false): RespostaFake {
  return {
    statusCode: 0,
    body: undefined,
    headersSent,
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

describe("mapearErroEmpresaConfiguracoes", () => {
  it("mapeia singletons ausentes para 404 com códigos estáveis", () => {
    expect(mapearErroEmpresaConfiguracoes(new EmpresaNaoConfiguradaError()))
      .toMatchObject({
        status: 404,
        code: "EMPRESA_NAO_CONFIGURADA",
      });

    expect(
      mapearErroEmpresaConfiguracoes(
        new ConfiguracaoNaoEncontradaError("agendamento"),
      ),
    ).toMatchObject({
      status: 404,
      code: "CONFIGURACAO_NAO_ENCONTRADA",
    });
  });

  it("mapeia PATCH vazio e JSON malformado para 400", () => {
    expect(mapearErroEmpresaConfiguracoes(new AtualizacaoVaziaError()))
      .toMatchObject({
        status: 400,
        code: "VALIDATION_ERROR",
        details: [{ field: "(corpo)" }],
      });

    expect(
      mapearErroEmpresaConfiguracoes({
        type: "entity.parse.failed",
        status: 400,
      }),
    ).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "(corpo)" }],
    });
  });

  it("mapeia validações do domain para 422 com o campo", () => {
    expect(
      mapearErroEmpresaConfiguracoes(new CnpjInvalidoError()),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "cnpj" }],
    });

    expect(
      mapearErroEmpresaConfiguracoes(new EmailInvalidoError()),
    ).toMatchObject({ details: [{ field: "email" }] });

    expect(
      mapearErroEmpresaConfiguracoes(new TelefoneInvalidoError()),
    ).toMatchObject({ details: [{ field: "telefone" }] });

    expect(
      mapearErroEmpresaConfiguracoes(
        new ValorInvalidoError("horarios[0].abertura"),
      ),
    ).toMatchObject({ details: [{ field: "horarios[0].abertura" }] });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    expect(mapearErroEmpresaConfiguracoes(new Error("boom"))).toEqual({
      status: 500,
      code: "ERRO_INTERNO",
      message: "Erro interno.",
    });
  });
});

describe("tratarErrosDeEmpresaConfiguracoes", () => {
  it("escreve o envelope de erro", () => {
    const res = respostaFake();
    const next = vi.fn();

    tratarErrosDeEmpresaConfiguracoes(
      new CnpjInvalidoError(),
      {} as Request,
      res as unknown as Response,
      next,
    );

    expect(res.statusCode).toBe(422);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Um ou mais campos são inválidos.",
        details: [{ field: "cnpj" }],
      },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("delega quando a resposta já começou", () => {
    const res = respostaFake(true);
    const next = vi.fn();
    const erro = new Error("depois do header");

    tratarErrosDeEmpresaConfiguracoes(
      erro,
      {} as Request,
      res as unknown as Response,
      next,
    );

    expect(next).toHaveBeenCalledWith(erro);
    expect(res.statusCode).toBe(0);
  });
});
