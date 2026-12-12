import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import { ClienteInativoError, ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import {
  CpfInvalidoError,
  DadosObrigatoriosAusentesError,
  EmailInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { CpfCnpjDuplicadoError } from "../../domain/errors";
import { mapearErroCliente, tratarErrosDeCliente } from "../cliente-error-handler";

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

describe("mapeamento de erros de Clientes", () => {
  it("mapeia validação semântica para 422 VALIDATION_ERROR", () => {
    const casos = [
      [new CpfInvalidoError(), "cpfCnpj"],
      [new EmailInvalidoError(), "email"],
      [new TelefoneInvalidoError(), "telefone"],
      [new NomeInvalidoError(), "nome"],
      [new ValorInvalidoError("uf"), "uf"],
      [new DadosObrigatoriosAusentesError("nome"), "nome"],
    ] as const;

    for (const [erro, campo] of casos) {
      const mapeado = mapearErroCliente(erro);
      expect(mapeado.status).toBe(422);
      expect(mapeado.code).toBe("VALIDATION_ERROR");
      expect(mapeado.details?.[0]?.field).toBe(campo);
    }
  });

  it("mapeia cliente inexistente para 404", () => {
    expect(mapearErroCliente(new ClienteNaoEncontradoError("42"))).toMatchObject({
      status: 404,
      code: "CLIENTE_NAO_ENCONTRADO",
    });
  });

  it("mapeia CPF/CNPJ duplicado para 409", () => {
    expect(mapearErroCliente(new CpfCnpjDuplicadoError())).toMatchObject({
      status: 409,
      code: "CPF_CNPJ_DUPLICADO",
    });
  });

  it("mapeia cliente inativo para 422 CLIENTE_INATIVO", () => {
    expect(mapearErroCliente(new ClienteInativoError())).toMatchObject({
      status: 422,
      code: "CLIENTE_INATIVO",
    });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    const mapeado = mapearErroCliente(new Error("segredo interno"));

    expect(mapeado.status).toBe(500);
    expect(mapeado.code).toBe("ERRO_INTERNO");
    expect(JSON.stringify(mapeado)).not.toContain("segredo interno");
  });

  it("escreve o envelope do contrato no middleware", () => {
    const res = respostaFake();

    tratarErrosDeCliente(
      new CpfInvalidoError(),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as NextFunction,
    );

    expect(res.statusCode).toBe(422);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [{ field: "cpfCnpj" }],
      },
    });
  });
});
