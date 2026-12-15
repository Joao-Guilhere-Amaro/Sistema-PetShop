import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA } from "../../../../domain/__tests__/tempo";
import { autenticar, type Principal, type ResolvedorDePrincipal } from "../../../auth";
import { FuncionarioRepositorioEmMemoria } from "../../application/__tests__/funcionario-repositorio-em-memoria";
import { criarModuloFuncionarios } from "../../index";
import { tratarErrosDeFuncionario } from "../funcionario-error-handler";

const CPF_VALIDO = "52998224725";

/** Um token por papel, para exercitar 401/403 sem assinar um JWT real. */
const PRINCIPAIS: Record<string, Principal> = {
  ADMIN: { usuarioId: 1, papel: "ADMIN" },
  GERENTE: { usuarioId: 2, papel: "GERENTE" },
  ATENDENTE: { usuarioId: 3, papel: "ATENDENTE" },
  TOSADOR: { usuarioId: 4, papel: "TOSADOR" },
  VETERINARIO: { usuarioId: 5, papel: "VETERINARIO" },
};

const resolvedor: ResolvedorDePrincipal = {
  resolver: async (credencial) => PRINCIPAIS[credencial] ?? null,
};

let servidor: Server;
let base: string;
let repositorio: FuncionarioRepositorioEmMemoria;

interface Resposta {
  status: number;
  body: any;
  location: string | null;
}

async function pedir(
  metodo: string,
  caminho: string,
  opcoes: { token?: string; corpo?: unknown } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = {};
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";

  const resposta = await fetch(`${base}${API_PREFIX}${caminho}`, {
    method: metodo,
    headers,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });

  return {
    status: resposta.status,
    body: await resposta.json(),
    location: resposta.headers.get("location"),
  };
}

async function criarFuncionario(
  overrides: Record<string, unknown> = {},
): Promise<number> {
  const resposta = await pedir("POST", "/funcionarios", {
    token: "ADMIN",
    corpo: {
      nome: "Ana Paula Ribeiro",
      telefone: "82999123401",
      ...overrides,
    },
  });
  expect(resposta.status).toBe(201);
  return resposta.body.data.id as number;
}

beforeEach(async () => {
  repositorio = new FuncionarioRepositorioEmMemoria({ agora: () => AGORA });
  const modulo = criarModuloFuncionarios(repositorio);

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, autenticar(resolvedor));
  app.use(`${API_PREFIX}/funcionarios`, modulo.router, tratarErrosDeFuncionario);

  servidor = app.listen(0);
  await new Promise<void>((resolver) => servidor.once("listening", resolver));
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(() => {
  servidor?.close();
});

describe("rotas de Funcionários", () => {
  it("responde 401 sem credencial", async () => {
    const lista = await pedir("GET", "/funcionarios");
    expect(lista.status).toBe(401);
    expect(lista.body.error.code).toBe("NAO_AUTENTICADO");

    const busca = await pedir("GET", "/funcionarios/1");
    expect(busca.status).toBe(401);

    const criacao = await pedir("POST", "/funcionarios", {
      corpo: { nome: "Ana Paula Ribeiro" },
    });
    expect(criacao.status).toBe(401);
  });

  it("responde 403 para TOSADOR e VETERINARIO em toda a superfície", async () => {
    for (const papel of ["TOSADOR", "VETERINARIO"]) {
      const lista = await pedir("GET", "/funcionarios", { token: papel });
      expect(lista.status, `${papel} GET`).toBe(403);
      expect(lista.body.error.code, `${papel} GET`).toBe("SEM_PERMISSAO");

      const busca = await pedir("GET", "/funcionarios/1", { token: papel });
      expect(busca.status, `${papel} GET/:id`).toBe(403);

      const criacao = await pedir("POST", "/funcionarios", {
        token: papel,
        corpo: { nome: "Ana Paula Ribeiro" },
      });
      expect(criacao.status, `${papel} POST`).toBe(403);
    }
  });

  it("responde 403 para ATENDENTE nas rotas de escrita", async () => {
    const id = await criarFuncionario();

    const criacao = await pedir("POST", "/funcionarios", {
      token: "ATENDENTE",
      corpo: { nome: "Bruno Lima" },
    });
    expect(criacao.status).toBe(403);

    const atualizacao = await pedir("PATCH", `/funcionarios/${id}`, {
      token: "ATENDENTE",
      corpo: { cargo: "Tosador" },
    });
    expect(atualizacao.status).toBe(403);

    const status = await pedir("PATCH", `/funcionarios/${id}/status`, {
      token: "ATENDENTE",
      corpo: { ativo: false },
    });
    expect(status.status).toBe(403);
  });

  it("cria com 201 e Location, aplicando os defaults do contrato", async () => {
    const resposta = await pedir("POST", "/funcionarios", {
      token: "ADMIN",
      corpo: { nome: "Ana Paula Ribeiro", telefone: "82999123401" },
    });

    expect(resposta.status).toBe(201);
    expect(resposta.location).toBe(
      `${API_PREFIX}/funcionarios/${resposta.body.data.id}`,
    );
    expect(resposta.body.data).toMatchObject({
      nome: "Ana Paula Ribeiro",
      comissao: "0.00",
      ativo: true,
      desligamento: null,
      possuiUsuario: false,
    });
  });

  it("aceita ATENDENTE e ADMIN na leitura, omitindo dados sensíveis do ATENDENTE", async () => {
    const id = await criarFuncionario({
      cpf: CPF_VALIDO,
      comissao: "12.50",
    });

    const atendente = await pedir("GET", `/funcionarios/${id}`, {
      token: "ATENDENTE",
    });
    expect(atendente.status).toBe(200);
    expect(atendente.body.data).not.toHaveProperty("cpf");
    expect(atendente.body.data).not.toHaveProperty("comissao");

    const listaAtendente = await pedir("GET", "/funcionarios", {
      token: "ATENDENTE",
    });
    expect(listaAtendente.status).toBe(200);
    expect(listaAtendente.body.data[0]).not.toHaveProperty("cpf");
    expect(listaAtendente.body.data[0]).not.toHaveProperty("comissao");

    const admin = await pedir("GET", `/funcionarios/${id}`, { token: "ADMIN" });
    expect(admin.status).toBe(200);
    expect(admin.body.data.cpf).toBe(CPF_VALIDO);
    expect(admin.body.data.comissao).toBe("12.50");
  });

  it("rejeita email como campo desconhecido (400)", async () => {
    const resposta = await pedir("POST", "/funcionarios", {
      token: "ADMIN",
      corpo: {
        nome: "Ana Paula Ribeiro",
        email: "ana@email.com",
      },
    });

    expect(resposta.status).toBe(400);
    expect(resposta.body.error.code).toBe("VALIDATION_ERROR");
    expect(
      resposta.body.error.details.map((detalhe: { field: string }) => detalhe.field),
    ).toContain("email");
  });

  it("responde 422 para CPF inválido com details do campo", async () => {
    const resposta = await pedir("POST", "/funcionarios", {
      token: "ADMIN",
      corpo: { nome: "Ana Paula Ribeiro", cpf: "11111111111" },
    });

    expect(resposta.status).toBe(422);
    expect(resposta.body.error.code).toBe("VALIDATION_ERROR");
    expect(resposta.body.error.details).toEqual([
      { field: "cpf", message: "O CPF informado é inválido." },
    ]);
  });

  it("responde 409 para CPF já cadastrado", async () => {
    await criarFuncionario({ cpf: CPF_VALIDO });

    const resposta = await pedir("POST", "/funcionarios", {
      token: "GERENTE",
      corpo: { nome: "Outra Pessoa", cpf: CPF_VALIDO },
    });

    expect(resposta.status).toBe(409);
    expect(resposta.body.error).toEqual({
      code: "FUNCIONARIO_CPF_DUPLICADO",
      message: "Já existe um funcionário com este CPF.",
    });
  });

  it("responde 404 e 400 no GET por id", async () => {
    const inexistente = await pedir("GET", "/funcionarios/999", {
      token: "ADMIN",
    });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.code).toBe("FUNCIONARIO_NAO_ENCONTRADO");

    const invalido = await pedir("GET", "/funcionarios/0", { token: "ADMIN" });
    expect(invalido.status).toBe(400);
  });

  it("grava desligamento só no PATCH /:id e exige limpar antes de ativar", async () => {
    const id = await criarFuncionario({ admissao: "2025-03-10" });

    const desligado = await pedir("PATCH", `/funcionarios/${id}/status`, {
      token: "GERENTE",
      corpo: { ativo: false },
    });
    expect(desligado.status).toBe(200);
    expect(desligado.body.data.ativo).toBe(false);

    const comData = await pedir("PATCH", `/funcionarios/${id}`, {
      token: "GERENTE",
      corpo: { desligamento: "2026-01-10" },
    });
    expect(comData.status).toBe(200);
    expect(comData.body.data.desligamento).toBe("2026-01-10");

    const ativacaoBloqueada = await pedir(
      "PATCH",
      `/funcionarios/${id}/status`,
      { token: "GERENTE", corpo: { ativo: true } },
    );
    expect(ativacaoBloqueada.status).toBe(422);
    expect(ativacaoBloqueada.body.error.details[0].field).toBe("desligamento");

    const limpo = await pedir("PATCH", `/funcionarios/${id}`, {
      token: "GERENTE",
      corpo: { desligamento: null },
    });
    expect(limpo.status).toBe(200);
    expect(limpo.body.data.desligamento).toBeNull();

    const ativado = await pedir("PATCH", `/funcionarios/${id}/status`, {
      token: "GERENTE",
      corpo: { ativo: true },
    });
    expect(ativado.status).toBe(200);
    expect(ativado.body.data.ativo).toBe(true);

    const repetido = await pedir("PATCH", `/funcionarios/${id}/status`, {
      token: "GERENTE",
      corpo: { ativo: true },
    });
    expect(repetido.status).toBe(200);
    expect(repetido.body.data.updatedAt).toBe(ativado.body.data.updatedAt);
  });

  it("rejeita desligamento anterior à admissão (422)", async () => {
    const id = await criarFuncionario({ admissao: "2025-03-10" });

    const resposta = await pedir("PATCH", `/funcionarios/${id}`, {
      token: "ADMIN",
      corpo: { desligamento: "2025-01-01" },
    });

    expect(resposta.status).toBe(422);
    expect(resposta.body.error.details[0].field).toBe("desligamento");
  });

  it("rejeita corpo vazio no PATCH (400)", async () => {
    const id = await criarFuncionario();

    const resposta = await pedir("PATCH", `/funcionarios/${id}`, {
      token: "ADMIN",
      corpo: {},
    });

    expect(resposta.status).toBe(400);
  });

  it("filtra a listagem por situação e período", async () => {
    await criarFuncionario({ nome: "Ana", admissao: "2025-03-10" });
    const bruno = await criarFuncionario({
      nome: "Bruno",
      admissao: "2024-01-05",
    });
    await pedir("PATCH", `/funcionarios/${bruno}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });

    const inativos = await pedir("GET", "/funcionarios?ativo=false", {
      token: "ADMIN",
    });
    expect(inativos.status).toBe(200);
    expect(inativos.body.meta.total).toBe(1);

    const periodo = await pedir(
      "GET",
      "/funcionarios?admissaoDe=2025-01-01&admissaoAte=2025-12-31",
      { token: "ADMIN" },
    );
    expect(periodo.body.meta.total).toBe(1);

    const invertido = await pedir(
      "GET",
      "/funcionarios?admissaoDe=2026-01-01&admissaoAte=2025-01-01",
      { token: "ADMIN" },
    );
    expect(invertido.status).toBe(422);

    const desconhecido = await pedir("GET", "/funcionarios?foo=bar", {
      token: "ADMIN",
    });
    expect(desconhecido.status).toBe(400);
  });
});
