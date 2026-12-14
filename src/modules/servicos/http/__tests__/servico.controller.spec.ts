import type { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import { ServicoRepositorioEmMemoria } from "../../application/__tests__/servico-repositorio-em-memoria";
import {
  AlterarStatusServico,
  AtualizarServico,
  BuscarServico,
  CriarServico,
  ListarServicos,
} from "../../application/use-cases";
import { ServicoController } from "../servico.controller";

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
  nome: "Banho",
  descricao: "Banho completo",
  preco: "90.00",
  duracaoMinutos: 120,
};

describe("ServicoController", () => {
  let controller: ServicoController;

  beforeEach(() => {
    const clock = new RelogioFixo(AGORA);
    const servicos = new ServicoRepositorioEmMemoria(clock);

    controller = new ServicoController(
      new ListarServicos(servicos),
      new BuscarServico(servicos),
      new CriarServico(servicos),
      new AtualizarServico(servicos, clock),
      new AlterarStatusServico(servicos, clock),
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

  it("responde 400 para ativo no PATCH (use /status)", async () => {
    const res = respostaFake();

    await controller.atualizar(
      requisicao({ params: { id: "1" }, body: { ativo: false } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
  });

  it("responde 400 para descrição nula no POST", async () => {
    const res = respostaFake();

    await controller.criar(
      requisicao({ body: { ...corpoMinimo, descricao: null } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
  });

  it("responde 400 para id e query inválidos", async () => {
    const idInvalido = respostaFake();
    await controller.buscar(
      requisicao({ params: { id: "abc" } }),
      idInvalido as unknown as Response,
    );
    expect(idInvalido.statusCode).toBe(400);

    const categoria = respostaFake();
    await controller.listar(
      requisicao({ query: { categoria: "banho" } }),
      categoria as unknown as Response,
    );
    expect(categoria.statusCode).toBe(400);
  });

  it("cria e responde 201 com Location", async () => {
    const res = respostaFake();

    await controller.criar(
      requisicao({ body: corpoMinimo }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(201);
    expect(res.locationUrl).toBe(`${API_PREFIX}/servicos/1`);
    expect(res.body).toMatchObject({
      success: true,
      data: { id: 1, nome: "Banho", preco: "90.00", ativo: true },
    });
  });

  it("busca, atualiza e altera o status com as mensagens do contrato", async () => {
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
    expect(busca.body).toMatchObject({ message: "Serviço encontrado." });

    const atualizacao = respostaFake();
    await controller.atualizar(
      requisicao({ params: { id: "1" }, body: { preco: "105.00" } }),
      atualizacao as unknown as Response,
    );
    expect(atualizacao.statusCode).toBe(200);
    expect(atualizacao.body).toMatchObject({
      data: { preco: "105.00" },
      message: "Serviço atualizado com sucesso.",
    });

    const inativacao = respostaFake();
    await controller.alterarStatus(
      requisicao({ params: { id: "1" }, body: { ativo: false } }),
      inativacao as unknown as Response,
    );
    expect(inativacao.statusCode).toBe(200);
    expect(inativacao.body).toMatchObject({
      data: { ativo: false },
      message: "Serviço inativado com sucesso.",
    });

    const reativacao = respostaFake();
    await controller.alterarStatus(
      requisicao({ params: { id: "1" }, body: { ativo: true } }),
      reativacao as unknown as Response,
    );
    expect(reativacao.body).toMatchObject({
      data: { ativo: true },
      message: "Serviço ativado com sucesso.",
    });
  });

  it("lista com meta de paginação e aplica os filtros da query", async () => {
    await controller.criar(
      requisicao({ body: corpoMinimo }),
      respostaFake() as unknown as Response,
    );
    await controller.criar(
      requisicao({
        body: { ...corpoMinimo, nome: "Tosa", preco: "40.00" },
      }),
      respostaFake() as unknown as Response,
    );

    const res = respostaFake();
    await controller.listar(
      requisicao({ query: { page: "1", limit: "1", ordenarPor: "preco" } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      data: [{ nome: "Tosa" }],
      meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
    });
  });
});
