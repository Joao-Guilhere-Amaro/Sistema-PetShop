import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../../config/api";
import { AGORA } from "../../../../../domain/__tests__/tempo";
import type { Clock } from "../../../../../domain/shared/clock";
import {
  autenticar,
  type Principal,
  type ResolvedorDePrincipal,
} from "../../../../auth";
import { CategoriaProdutoRepositorioEmMemoria } from "../../application/__tests__/categoria-produto-repositorio-em-memoria";
import { criarModuloCategoriasProdutos } from "../../index";
import type { CategoriaProdutoRepository } from "../../application/ports/categoria-produto-repository";
import { tratarErrosDeCategoriaProduto } from "../categoria-produto-error-handler";

const PRINCIPAIS: Record<string, Principal> = {
  admin: { usuarioId: 1, papel: "ADMIN" },
  gerente: { usuarioId: 2, papel: "GERENTE" },
  atendente: { usuarioId: 3, papel: "ATENDENTE" },
  tosador: { usuarioId: 4, papel: "TOSADOR" },
  veterinario: { usuarioId: 5, papel: "VETERINARIO" },
};

const resolvedor: ResolvedorDePrincipal = {
  resolver: async (credencial) => PRINCIPAIS[credencial] ?? null,
};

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

interface Resposta {
  status: number;
  body: any;
  location: string | null;
}

async function subirApp(repositorio: CategoriaProdutoRepository): Promise<{
  base: string;
  fechar: () => Promise<void>;
}> {
  const app = express();
  app.use(express.json());
  app.use(autenticar(resolvedor));
  app.use(
    `${API_PREFIX}/categorias-produtos`,
    criarModuloCategoriasProdutos(repositorio).router,
    tratarErrosDeCategoriaProduto,
  );

  const servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;

  return {
    base: `http://127.0.0.1:${port}${API_PREFIX}/categorias-produtos`,
    fechar: () =>
      new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      }),
  };
}

async function pedir(
  base: string,
  metodo: string,
  caminho: string,
  opcoes: { token?: string; corpo?: unknown } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = {};
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";

  const resposta = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers,
    body:
      opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });

  return {
    status: resposta.status,
    body: await resposta.json(),
    location: resposta.headers.get("location"),
  };
}

let app: Awaited<ReturnType<typeof subirApp>>;
let repositorio: CategoriaProdutoRepositorioEmMemoria;

beforeEach(async () => {
  repositorio = new CategoriaProdutoRepositorioEmMemoria(
    new RelogioSequencial(AGORA),
  );
  app = await subirApp(repositorio);
});

afterEach(async () => {
  await app.fechar();
});

describe("Categorias via HTTP", () => {
  it("responde 401 sem credencial em todas as rotas", async () => {
    const rotas = [
      ["GET", ""],
      ["POST", ""],
      ["GET", "/1"],
      ["PATCH", "/1"],
    ] as const;

    for (const [metodo, caminho] of rotas) {
      const resposta = await pedir(app.base, metodo, caminho);
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("responde 403 para ATENDENTE/TOSADOR/VETERINARIO na escrita e permite leitura", async () => {
    const leitura = await pedir(app.base, "GET", "", { token: "atendente" });
    expect(leitura.status).toBe(200);

    for (const token of ["atendente", "tosador", "veterinario"]) {
      const criar = await pedir(app.base, "POST", "", {
        token,
        corpo: { nome: "Rações" },
      });
      expect(criar.status, `${token} POST`).toBe(403);
      expect(criar.body.error.code).toBe("SEM_PERMISSAO");

      const atualizar = await pedir(app.base, "PATCH", "/1", {
        token,
        corpo: { nome: "Outra" },
      });
      expect(atualizar.status, `${token} PATCH`).toBe(403);
    }
  });

  it("rejeita JSON malformado, campo desconhecido, corpo vazio e descrição longa com 400", async () => {
    const malformado = await fetch(app.base, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer admin",
      },
      body: '{"nome": ',
    });
    expect(malformado.status).toBe(400);
    expect(await malformado.json()).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR", details: [{ field: "(corpo)" }] },
    });

    const desconhecido = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "Rações", ativo: false },
    });
    expect(desconhecido.status).toBe(400);

    const vazio = await pedir(app.base, "PATCH", "/1", {
      token: "admin",
      corpo: {},
    });
    expect(vazio.status).toBe(400);

    const descricaoLonga = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "Rações", descricao: "x".repeat(501) },
    });
    expect(descricaoLonga.status).toBe(400);
  });

  it("cria (201 + Location), lista, busca e atualiza", async () => {
    const criar = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "Rações", descricao: "Alimentos" },
    });
    expect(criar.status).toBe(201);
    expect(criar.body).toMatchObject({
      success: true,
      data: { nome: "Rações", descricao: "Alimentos", ativo: true },
      message: "Categoria criada com sucesso.",
    });
    expect(criar.location).toBe(
      `${API_PREFIX}/categorias-produtos/${criar.body.data.id}`,
    );

    const lista = await pedir(app.base, "GET", "?busca=ra", {
      token: "gerente",
    });
    expect(lista.status).toBe(200);
    expect(lista.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
    expect(lista.body.data[0].nome).toBe("Rações");

    const detalhe = await pedir(app.base, "GET", `/${criar.body.data.id}`, {
      token: "atendente",
    });
    expect(detalhe.status).toBe(200);
    expect(detalhe.body).toMatchObject({
      success: true,
      data: { id: criar.body.data.id, nome: "Rações" },
      message: "Categoria encontrada.",
    });

    const atualizar = await pedir(
      app.base,
      "PATCH",
      `/${criar.body.data.id}`,
      {
        token: "gerente",
        corpo: { descricao: null, ativo: false },
      },
    );
    expect(atualizar.status).toBe(200);
    expect(atualizar.body).toMatchObject({
      success: true,
      data: { descricao: null, ativo: false },
      message: "Categoria atualizada com sucesso.",
    });
  });

  it("responde 409 no nome duplicado e 422 para nome inválido", async () => {
    await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "Rações" },
    });

    const repetido = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "rações" },
    });
    expect(repetido.status).toBe(409);
    expect(repetido.body).toMatchObject({
      success: false,
      error: { code: "CATEGORIA_NOME_DUPLICADO" },
    });

    const nomeInvalido = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: { nome: "A" },
    });
    expect(nomeInvalido.status).toBe(422);
    expect(nomeInvalido.body.error).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "nome" }],
    });
  });

  it("responde 404 para categoria inexistente e 400 para id inválido", async () => {
    const inexistente = await pedir(app.base, "GET", "/999999999", {
      token: "admin",
    });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body).toMatchObject({
      success: false,
      error: {
        code: "CATEGORIA_NAO_ENCONTRADA",
        message: "Categoria não encontrada.",
      },
    });

    const invalido = await pedir(app.base, "GET", "/0", { token: "admin" });
    expect(invalido.status).toBe(400);
  });

  it("responde 500 sem vazar detalhe interno", async () => {
    repositorio.listar = async () => {
      throw new Error("segredo interno do banco");
    };

    const resposta = await pedir(app.base, "GET", "", { token: "admin" });
    expect(resposta.status).toBe(500);
    expect(resposta.body).toEqual({
      success: false,
      error: { code: "ERRO_INTERNO", message: "Erro interno." },
    });
    expect(JSON.stringify(resposta.body)).not.toContain("segredo");
  });
});
