import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../../config/api";
import { AGORA } from "../../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../../domain/shared/clock";
import {
  autenticar,
  type Principal,
  type ResolvedorDePrincipal,
} from "../../../../auth";
import { FornecedorRepositorioEmMemoria } from "../../application/__tests__/fornecedor-repositorio-em-memoria";
import { criarModuloFornecedores } from "../../index";
import { tratarErrosDeFornecedor } from "../fornecedor-error-handler";

const CNPJ_VALIDO = "11222333000181";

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

/** Relógio que avança 1 minuto a cada leitura, para observar `updatedAt`. */
class RelogioSequencial implements Clock {
  private atual: Date;

  constructor(inicial: Date) {
    this.atual = new Date(inicial.getTime());
  }

  agora(): Date {
    const agora = new Date(this.atual.getTime());
    this.atual = new Date(this.atual.getTime() + 60_000);
    return agora;
  }
}

let servidor: Server;
let base: string;
let repositorio: FornecedorRepositorioEmMemoria;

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

async function criarFornecedor(
  overrides: Record<string, unknown> = {},
): Promise<number> {
  const resposta = await pedir("POST", "/fornecedores", {
    token: "ADMIN",
    corpo: {
      razaoSocial: "Distribuidora Pet Alimentos Ltda",
      documento: CNPJ_VALIDO,
      ...overrides,
    },
  });
  expect(resposta.status).toBe(201);
  return resposta.body.data.id as number;
}

beforeEach(async () => {
  repositorio = new FornecedorRepositorioEmMemoria(
    new RelogioSequencial(AGORA),
  );

  const app = express();
  const modulo = criarModuloFornecedores(repositorio);
  app.use(express.json());
  app.use(API_PREFIX, autenticar(resolvedor));
  app.use(
    `${API_PREFIX}/fornecedores`,
    modulo.router,
    tratarErrosDeFornecedor,
  );

  servidor = app.listen(0);
  await new Promise<void>((resolver) => servidor.once("listening", resolver));
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterEach(() => {
  servidor?.close();
});

afterAll(() => {
  servidor?.close();
});

describe("rotas de Fornecedores", () => {
  it("responde 401 sem credencial em todas as rotas", async () => {
    const lista = await pedir("GET", "/fornecedores");
    const busca = await pedir("GET", "/fornecedores/1");
    const criacao = await pedir("POST", "/fornecedores", {
      corpo: { razaoSocial: "X" },
    });
    const atualizacao = await pedir("PATCH", "/fornecedores/1", {
      corpo: { nomeFantasia: "Y" },
    });
    const status = await pedir("PATCH", "/fornecedores/1/status", {
      corpo: { ativo: false },
    });

    for (const resposta of [lista, busca, criacao, atualizacao, status]) {
      expect(resposta.status).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("responde 403 para ATENDENTE, TOSADOR e VETERINARIO em todas as rotas", async () => {
    for (const papel of ["ATENDENTE", "TOSADOR", "VETERINARIO"]) {
      const rotas: Array<[string, string, unknown?]> = [
        ["GET", "/fornecedores"],
        ["GET", "/fornecedores/1"],
        ["POST", "/fornecedores", { razaoSocial: "X" }],
        ["PATCH", "/fornecedores/1", { nomeFantasia: "Y" }],
        ["PATCH", "/fornecedores/1/status", { ativo: false }],
      ];

      for (const [metodo, caminho, corpo] of rotas) {
        const resposta = await pedir(metodo, caminho, { token: papel, corpo });
        expect(resposta.status, `${papel} ${metodo} ${caminho}`).toBe(403);
        expect(resposta.body.error.code, `${papel} ${metodo}`).toBe(
          "SEM_PERMISSAO",
        );
      }
    }
  });

  it("ADMIN cria com 201 e Location, e GERENTE lê a listagem", async () => {
    const resposta = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: {
        razaoSocial: "Distribuidora Pet Alimentos Ltda",
        nomeFantasia: "Pet Alimentos",
        documento: CNPJ_VALIDO,
        email: "comercial@petalimentos.com.br",
        telefone: "82999123401",
        uf: "al",
        cep: "57081000",
      },
    });

    expect(resposta.status).toBe(201);
    expect(resposta.location).toBe(
      `${API_PREFIX}/fornecedores/${resposta.body.data.id}`,
    );
    expect(resposta.body.data).toMatchObject({
      razaoSocial: "Distribuidora Pet Alimentos Ltda",
      nomeFantasia: "Pet Alimentos",
      documento: CNPJ_VALIDO,
      email: "comercial@petalimentos.com.br",
      telefone: "82999123401",
      uf: "AL",
      cep: "57081-000",
      ativo: true,
    });

    const lista = await pedir("GET", "/fornecedores", { token: "GERENTE" });
    expect(lista.status).toBe(200);
    expect(lista.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
    expect(lista.body.data).toHaveLength(1);
  });

  it("responde 400 para campo desconhecido, máscara e corpo vazio", async () => {
    const extra = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: { razaoSocial: "Alfa", empresaId: 1 },
    });
    expect(extra.status).toBe(400);
    expect(extra.body.error.code).toBe("VALIDATION_ERROR");

    const mascara = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: {
        razaoSocial: "Alfa",
        documento: "11.222.333/0001-81",
      },
    });
    expect(mascara.status).toBe(400);
    expect(mascara.body.error.details[0].field).toBe("documento");

    const id = await criarFornecedor({ documento: undefined });

    const vazio = await pedir("PATCH", `/fornecedores/${id}`, {
      token: "ADMIN",
      corpo: {},
    });
    expect(vazio.status).toBe(400);

    const ativo = await pedir("PATCH", `/fornecedores/${id}`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(ativo.status).toBe(400);
    expect(ativo.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("responde 422 para documento inválido, UF e telefone", async () => {
    const documento = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: { razaoSocial: "Alfa", documento: "11111111111" },
    });
    expect(documento.status).toBe(422);
    expect(documento.body.error.code).toBe("VALIDATION_ERROR");
    expect(documento.body.error.details[0].field).toBe("documento");

    const uf = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: { razaoSocial: "Alfa", uf: "ALX" },
    });
    expect(uf.status).toBe(422);
    expect(uf.body.error.details[0].field).toBe("uf");

    const telefone = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: { razaoSocial: "Alfa", telefone: "123" },
    });
    expect(telefone.status).toBe(422);
    expect(telefone.body.error.details[0].field).toBe("telefone");
  });

  it("responde 409 para documento duplicado sem revelar o outro fornecedor", async () => {
    await criarFornecedor();

    const duplicado = await pedir("POST", "/fornecedores", {
      token: "ADMIN",
      corpo: {
        razaoSocial: "Outro Fornecedor",
        documento: CNPJ_VALIDO,
      },
    });

    expect(duplicado.status).toBe(409);
    expect(duplicado.body.error.code).toBe("DOCUMENTO_DUPLICADO");
    expect(duplicado.body.error.message).not.toMatch(
      /Distribuidora|id|razão social/i,
    );
  });

  it("responde 404 para fornecedor inexistente", async () => {
    const busca = await pedir("GET", "/fornecedores/9999", {
      token: "ADMIN",
    });
    expect(busca.status).toBe(404);
    expect(busca.body.error.code).toBe("FORNECEDOR_NAO_ENCONTRADO");

    const status = await pedir("PATCH", "/fornecedores/9999/status", {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(status.status).toBe(404);
  });

  it("atualiza parcialmente e é idempotente no status", async () => {
    const id = await criarFornecedor();

    const atualizado = await pedir("PATCH", `/fornecedores/${id}`, {
      token: "GERENTE",
      corpo: { nomeFantasia: "Pet Alimentos Brasil" },
    });
    expect(atualizado.status).toBe(200);
    expect(atualizado.body.data.nomeFantasia).toBe("Pet Alimentos Brasil");
    expect(atualizado.body.data.documento).toBe(CNPJ_VALIDO);

    const inativado = await pedir("PATCH", `/fornecedores/${id}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(inativado.status).toBe(200);
    expect(inativado.body.data.ativo).toBe(false);
    expect(inativado.body.message).toBe("Fornecedor inativado com sucesso.");

    const repetido = await pedir("PATCH", `/fornecedores/${id}/status`, {
      token: "ADMIN",
      corpo: { ativo: false },
    });
    expect(repetido.status).toBe(200);
    expect(repetido.body.data.updatedAt).toBe(inativado.body.data.updatedAt);

    const reativado = await pedir("PATCH", `/fornecedores/${id}/status`, {
      token: "ADMIN",
      corpo: { ativo: true },
    });
    expect(reativado.body.data.ativo).toBe(true);
    expect(reativado.body.data.updatedAt).not.toBe(
      inativado.body.data.updatedAt,
    );
  });
});
