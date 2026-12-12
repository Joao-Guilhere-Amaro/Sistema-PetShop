import type { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import { ClienteDoAnimalRepositorioEmMemoria } from "../../application/__tests__/cliente-do-animal-repositorio-em-memoria";
import { AnimalRepositorioEmMemoria } from "../../application/__tests__/animal-repositorio-em-memoria";
import {
  AlterarStatusAnimal,
  AtualizarAnimal,
  BuscarAnimal,
  CriarAnimal,
  ListarAnimais,
  ListarAnimaisDoCliente,
} from "../../application/use-cases";
import { AnimalController } from "../animal.controller";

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

const corpoMinimo = {
  nome: "Thor",
  especie: "CACHORRO",
  clienteId: 42,
};

describe("AnimalController", () => {
  let controller: AnimalController;
  let animais: AnimalRepositorioEmMemoria;

  beforeEach(() => {
    const clock = new RelogioFixo(AGORA);
    animais = new AnimalRepositorioEmMemoria(clock);
    const clientes = new ClienteDoAnimalRepositorioEmMemoria([
      { id: 42, ativo: true },
    ]);
    const listar = new ListarAnimais(animais);

    controller = new AnimalController(
      listar,
      new BuscarAnimal(animais),
      new CriarAnimal(animais, clientes, clock),
      new AtualizarAnimal(animais, clock),
      new AlterarStatusAnimal(animais, clock),
      new ListarAnimaisDoCliente(clientes, listar),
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

  it("responde 400 para clienteId no PATCH", async () => {
    const res = respostaFake();

    await controller.atualizar(
      requisicao({ params: { id: "1" }, body: { clienteId: 42 } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
  });

  it("cria e responde 201 com Location", async () => {
    const res = respostaFake();

    await controller.criar(
      requisicao({ body: corpoMinimo }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(201);
    expect(res.locationUrl).toBe(`${API_PREFIX}/animais/1`);
    expect(res.body).toMatchObject({
      success: true,
      data: { id: 1, nome: "Thor", ativo: true },
    });
  });

  it("busca, atualiza e altera o status", async () => {
    await controller.criar(
      requisicao({ body: corpoMinimo }),
      respostaFake() as unknown as Response,
    );

    const busca = respostaFake();
    await controller.buscar(
      requisicao({ params: { id: "1" } }),
      busca as unknown as Response,
    );
    expect(busca.statusCode).toBe(200);

    const atualizacao = respostaFake();
    await controller.atualizar(
      requisicao({ params: { id: "1" }, body: { pesoKg: "32.1" } }),
      atualizacao as unknown as Response,
    );
    expect(atualizacao.statusCode).toBe(200);
    expect(atualizacao.body).toMatchObject({ data: { pesoKg: "32.100" } });

    const status = respostaFake();
    await controller.alterarStatus(
      requisicao({ params: { id: "1" }, body: { ativo: false } }),
      status as unknown as Response,
    );
    expect(status.statusCode).toBe(200);
    expect(status.body).toMatchObject({ data: { ativo: false } });
  });

  it("lista com meta de paginação", async () => {
    await controller.criar(
      requisicao({ body: corpoMinimo }),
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

  it("lista os animais do cliente em /clientes/:id/animais", async () => {
    await controller.criar(
      requisicao({ body: corpoMinimo }),
      respostaFake() as unknown as Response,
    );

    const res = respostaFake();
    await controller.listarDoCliente(
      requisicao({ params: { id: "42" }, query: {} }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });
});
