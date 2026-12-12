import type { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";

import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import { API_PREFIX } from "../../../../config/api";
import { ClienteRepositorioEmMemoria } from "../../application/__tests__/cliente-repositorio-em-memoria";
import {
  AlterarStatusCliente,
  AtualizarCliente,
  BuscarCliente,
  CriarCliente,
  ListarClientes,
} from "../../application/use-cases";
import { ClienteController } from "../cliente.controller";

interface RespostaFake {
  statusCode: number;
  body: unknown;
  locationUrl: string;
  status(codigo: number): RespostaFake;
  json(corpo: unknown): RespostaFake;
  location(url: string): RespostaFake;
}

function respostaFake(): RespostaFake {
  return {
    statusCode: 0,
    body: undefined,
    locationUrl: "",
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(corpo) {
      this.body = corpo;
      return this;
    },
    location(url) {
      this.locationUrl = url;
      return this;
    },
  };
}

function requisicao(partes: {
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
}): Request {
  return partes as unknown as Request;
}

describe("ClienteController", () => {
  let controller: ClienteController;

  beforeEach(() => {
    const repositorio = new ClienteRepositorioEmMemoria(
      new RelogioFixo(AGORA),
    );

    controller = new ClienteController(
      new ListarClientes(repositorio),
      new BuscarCliente(repositorio),
      new CriarCliente(repositorio),
      new AtualizarCliente(repositorio),
      new AlterarStatusCliente(repositorio),
    );
  });

  it("responde 400 para corpo {} no PATCH (via Zod)", async () => {
    const res = respostaFake();

    await controller.atualizar(
      requisicao({ params: { id: "1" }, body: {} }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("responde 400 para campo desconhecido no POST", async () => {
    const res = respostaFake();

    await controller.criar(
      requisicao({
        body: {
          nome: "Marina Souza",
          telefone: "82999123401",
          empresaId: 1,
        },
      }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
  });

  it("cria e responde 201 com Location", async () => {
    const res = respostaFake();

    await controller.criar(
      requisicao({
        body: { nome: "Marina Souza", telefone: "82999123401" },
      }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(201);
    expect(res.locationUrl).toBe(`${API_PREFIX}/clientes/1`);
    expect(res.body).toMatchObject({
      success: true,
      data: { id: 1, nome: "Marina Souza", ativo: true },
    });
  });

  it("lista com meta de paginação", async () => {
    await controller.criar(
      requisicao({
        body: { nome: "Marina Souza", telefone: "82999123401" },
      }),
      respostaFake() as unknown as Response,
    );

    const res = respostaFake();
    await controller.listar(
      requisicao({ query: {} }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });
});
