import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";

import {
  AnimalInativoError,
  AnimalNaoEncontradoError,
  IdentificacaoAnimalInvalidaError,
  PesoAnimalInvalidoError,
} from "../../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../../domain/cliente/errors";
import {
  NomeInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import { ClienteDoAnimalNaoEncontradoError } from "../../domain/errors";
import { mapearErroAnimal, tratarErrosDeAnimais } from "../animal-error-handler";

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

describe("mapeamento de erros de Animais", () => {
  it("mapeia animal inexistente para 404", () => {
    expect(mapearErroAnimal(new AnimalNaoEncontradoError("7"))).toMatchObject({
      status: 404,
      code: "ANIMAL_NAO_ENCONTRADO",
    });
  });

  it("mapeia cliente inexistente da rota para 404", () => {
    expect(mapearErroAnimal(new ClienteNaoEncontradoError("42"))).toMatchObject({
      status: 404,
      code: "CLIENTE_NAO_ENCONTRADO",
    });
  });

  it("mapeia cliente inexistente do POST para 422 com details", () => {
    const mapeado = mapearErroAnimal(new ClienteDoAnimalNaoEncontradoError());

    expect(mapeado).toMatchObject({
      status: 422,
      code: "CLIENTE_NAO_ENCONTRADO",
      details: [{ field: "clienteId" }],
    });
  });

  it("mapeia cliente inativo para 422", () => {
    expect(mapearErroAnimal(new ClienteInativoError())).toMatchObject({
      status: 422,
      code: "CLIENTE_INATIVO",
    });
  });

  it("mapeia animal inativo para 422", () => {
    expect(mapearErroAnimal(new AnimalInativoError())).toMatchObject({
      status: 422,
      code: "ANIMAL_INATIVO",
    });
  });

  it("mapeia validação de identificação para 422 VALIDATION_ERROR", () => {
    expect(
      mapearErroAnimal(
        new IdentificacaoAnimalInvalidaError("espécie inválida."),
      ),
    ).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
    });
  });

  it("mapeia peso e nome para 422 com o campo", () => {
    expect(mapearErroAnimal(new PesoAnimalInvalidoError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "pesoKg" }],
    });
    expect(mapearErroAnimal(new NomeInvalidoError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "nome" }],
    });
    expect(mapearErroAnimal(new ValorInvalidoError("body"))).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "body" }],
    });
  });

  it("mapeia erro inesperado para 500 sem detalhe técnico", () => {
    const mapeado = mapearErroAnimal(new Error("segredo interno"));

    expect(mapeado.status).toBe(500);
    expect(mapeado.code).toBe("ERRO_INTERNO");
    expect(JSON.stringify(mapeado)).not.toContain("segredo interno");
  });

  it("escreve o envelope do contrato no middleware", () => {
    const res = respostaFake();

    tratarErrosDeAnimais(
      new AnimalNaoEncontradoError("7"),
      {} as Request,
      res as unknown as Response,
      (() => undefined) as NextFunction,
    );

    expect(res.statusCode).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "ANIMAL_NAO_ENCONTRADO" },
    });
  });
});
