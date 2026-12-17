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
import type { ProdutoRepository } from "../../application/ports/produto-repository";
import { ProdutoRepositorioEmMemoria } from "../../application/__tests__/produto-repositorio-em-memoria";
import { criarModuloProdutos } from "../../index";
import { tratarErrosDeProduto } from "../produto-error-handler";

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

async function subirApp(repositorio: ProdutoRepository): Promise<{
  base: string;
  fechar: () => Promise<void>;
}> {
  const app = express();
  app.use(express.json());
  app.use(autenticar(resolvedor));
  app.use(
    `${API_PREFIX}/produtos`,
    criarModuloProdutos(repositorio).router,
    tratarErrosDeProduto,
  );

  const servidor = await new Promise<Server>((resolver) => {
    const aberto = app.listen(0, () => resolver(aberto));
  });
  const { port } = servidor.address() as AddressInfo;

  return {
    base: `http://127.0.0.1:${port}${API_PREFIX}/produtos`,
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

function corpoProduto(overrides: Record<string, unknown> = {}) {
  return {
    nome: "Ração Premium",
    unidade: "UNIDADE",
    precoCusto: "10.00",
    precoVenda: "20.00",
    ...overrides,
  };
}

let app: Awaited<ReturnType<typeof subirApp>>;
let repositorio: ProdutoRepositorioEmMemoria;

beforeEach(async () => {
  repositorio = new ProdutoRepositorioEmMemoria(
    new RelogioSequencial(AGORA),
  );
  repositorio.semearCategoria(1, "Rações", true);
  repositorio.semearCategoria(2, "Inativa", false);
  repositorio.semearFornecedor(10, true, "Distribuidora Pet", "Pet");
  repositorio.semearFornecedor(11, false, "Fornecedor Inativo");
  app = await subirApp(repositorio);
});

afterEach(async () => {
  await app.fechar();
});

describe("Produtos via HTTP", () => {
  it("responde 401 sem credencial em todas as rotas", async () => {
    const rotas = [
      ["GET", ""],
      ["POST", ""],
      ["GET", "/1"],
      ["PATCH", "/1"],
      ["PATCH", "/1/status"],
      ["GET", "/1/movimentacoes"],
    ] as const;

    for (const [metodo, caminho] of rotas) {
      const resposta = await pedir(app.base, metodo, caminho);
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("responde 403 na escrita para papéis sem permissão e permite leitura", async () => {
    const leitura = await pedir(app.base, "GET", "", { token: "atendente" });
    expect(leitura.status).toBe(200);

    for (const token of ["atendente", "tosador", "veterinario"]) {
      const criar = await pedir(app.base, "POST", "", {
        token,
        corpo: corpoProduto(),
      });
      expect(criar.status, `${token} POST`).toBe(403);
      expect(criar.body.error.code).toBe("SEM_PERMISSAO");

      const atualizar = await pedir(app.base, "PATCH", "/1", {
        token,
        corpo: { nome: "Outro" },
      });
      expect(atualizar.status, `${token} PATCH`).toBe(403);

      const status = await pedir(app.base, "PATCH", "/1/status", {
        token,
        corpo: { ativo: false },
      });
      expect(status.status, `${token} PATCH status`).toBe(403);
    }
  });

  it("rejeita JSON malformado, campo desconhecido, obrigatório ausente e enum inválido com 400", async () => {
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

    for (const corpo of [
      corpoProduto({ ativo: true }),
      corpoProduto({ estoqueAtual: "10.000" }),
      corpoProduto({ unidade: "LATA" }),
      corpoProduto({ precoCusto: 10 }),
      corpoProduto({ precoVenda: "10,00" }),
      (() => {
        const { unidade: _unidade, ...semUnidade } = corpoProduto();
        return semUnidade;
      })(),
    ]) {
      const resposta = await pedir(app.base, "POST", "", {
        token: "admin",
        corpo,
      });
      expect(resposta.status).toBe(400);
      expect(resposta.body.error.code).toBe("VALIDATION_ERROR");
    }

    for (const corpo of [
      {},
      { unidade: "UNIDADE" },
      { ativo: false },
      { nome: null },
    ]) {
      const resposta = await pedir(app.base, "PATCH", "/1", {
        token: "admin",
        corpo,
      });
      expect(resposta.status).toBe(400);
    }
  });

  it("rejeita query e período inválidos com 400", async () => {
    for (const query of [
      "?status=ATIVO",
      "?estoque=BAIXO",
      "?limit=101",
      "?categoriaId=0",
      "?ativo=sim",
    ]) {
      const resposta = await pedir(app.base, "GET", query, {
        token: "admin",
      });
      expect(resposta.status, query).toBe(400);
    }

    const tipoInvalido = await pedir(
      app.base,
      "GET",
      "/1/movimentacoes?tipo=INVALIDO",
      { token: "admin" },
    );
    expect(tipoInvalido.status).toBe(400);

    const dataInvalida = await pedir(
      app.base,
      "GET",
      "/1/movimentacoes?de=nao-e-data",
      { token: "admin" },
    );
    expect(dataInvalida.status).toBe(400);
  });

  it("cria (201 + Location), normaliza preços e devolve os resumos", async () => {
    const resposta = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({
        nome: "  Ração Premium  ",
        descricao: "  Ração seca  ",
        sku: "  RAC-015  ",
        precoCusto: "10",
        precoVenda: "20.5",
        categoriaId: 1,
        fornecedorId: 10,
      }),
    });

    expect(resposta.status).toBe(201);
    expect(resposta.body).toMatchObject({
      success: true,
      data: {
        nome: "Ração Premium",
        descricao: "Ração seca",
        sku: "RAC-015",
        precoCusto: "10.00",
        precoVenda: "20.50",
        estoqueMinimo: "0.000",
        estoqueAtual: "0.000",
        ativo: true,
        categoria: { id: 1, nome: "Rações", ativo: true },
        fornecedor: {
          id: 10,
          razaoSocial: "Distribuidora Pet",
          nomeFantasia: "Pet",
          ativo: true,
        },
      },
      message: "Produto criado com sucesso.",
    });
    expect(resposta.location).toBe(
      `${API_PREFIX}/produtos/${resposta.body.data.id}`,
    );
  });

  it("responde 422 para nome, preço, estoque e referências inválidas", async () => {
    const casos: Array<[Record<string, unknown>, string]> = [
      [{ nome: "A" }, "nome"],
      [{ precoCusto: "-1" }, "precoCusto"],
      [{ precoVenda: "1.234" }, "precoVenda"],
      [{ estoqueMinimo: "-1" }, "estoqueMinimo"],
    ];
    for (const [override, campo] of casos) {
      const resposta = await pedir(app.base, "POST", "", {
        token: "admin",
        corpo: corpoProduto(override),
      });
      expect(resposta.status, campo).toBe(422);
      expect(resposta.body.error).toMatchObject({
        code: "VALIDATION_ERROR",
        details: [{ field: campo }],
      });
    }

    const referencias: Array<[Record<string, unknown>, string]> = [
      [{ categoriaId: 99 }, "CATEGORIA_NAO_ENCONTRADA"],
      [{ categoriaId: 2 }, "CATEGORIA_INATIVA"],
      [{ fornecedorId: 99 }, "FORNECEDOR_NAO_ENCONTRADO"],
      [{ fornecedorId: 11 }, "FORNECEDOR_INATIVO"],
    ];
    for (const [override, code] of referencias) {
      const resposta = await pedir(app.base, "POST", "", {
        token: "admin",
        corpo: corpoProduto(override),
      });
      expect(resposta.status, code).toBe(422);
      expect(resposta.body.error.code).toBe(code);
      expect(resposta.body.error.details?.length).toBeGreaterThan(0);
    }
  });

  it("responde 409 para SKU e código de barras duplicados", async () => {
    await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({ sku: "RAC-1", codigoBarras: "111" }),
    });

    const sku = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({ nome: "Outro", sku: "RAC-1" }),
    });
    expect(sku.status).toBe(409);
    expect(sku.body.error.code).toBe("PRODUTO_SKU_DUPLICADO");

    const codigo = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({ nome: "Outro 2", codigoBarras: "111" }),
    });
    expect(codigo.status).toBe(409);
    expect(codigo.body.error.code).toBe("PRODUTO_CODIGO_BARRAS_DUPLICADO");
  });

  it("lista com filtros e estoque, busca detalhe e movimentações", async () => {
    const criado = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({
        nome: "Ração",
        descricao: "Alimento",
        sku: "RAC-2",
        estoqueMinimo: "5.000",
        categoriaId: 1,
      }),
    });
    const id = criado.body.data.id as number;
    const abaixo = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({
        nome: "Brinquedo",
        precoVenda: "15.00",
        estoqueMinimo: "10.000",
        categoriaId: 1,
      }),
    });
    const idAbaixo = abaixo.body.data.id as number;

    repoMovimentar(id, "ENTRADA", "10.500", "2026-01-10T12:00:00.000Z");
    repoMovimentar(id, "SAIDA", "2.250", "2026-01-11T12:00:00.000Z");
    repoMovimentar(idAbaixo, "ENTRADA", "3.000", "2026-01-12T12:00:00.000Z");

    const lista = await pedir(app.base, "GET", "?busca=ra", {
      token: "atendente",
    });
    expect(lista.status).toBe(200);
    expect(lista.body.meta.total).toBe(1);
    expect(lista.body.data[0]).toMatchObject({
      id,
      nome: "Ração",
      estoqueAtual: "8.250",
      categoria: { id: 1, nome: "Rações" },
    });

    const semEstoque = await pedir(
      app.base,
      "GET",
      "?busca=ra&estoque=SEM_ESTOQUE",
      { token: "admin" },
    );
    expect(semEstoque.body.data).toEqual([]);

    const abaixoMinimo = await pedir(
      app.base,
      "GET",
      "?estoque=ABAIXO_MINIMO",
      { token: "admin" },
    );
    expect(abaixoMinimo.body.data.map((p: any) => p.id)).toEqual([idAbaixo]);

    const detalhe = await pedir(app.base, "GET", `/${id}`, {
      token: "admin",
    });
    expect(detalhe.status).toBe(200);
    expect(detalhe.body).toMatchObject({
      success: true,
      data: { id, estoqueAtual: "8.250" },
      message: "Produto encontrado.",
    });

    const naoEncontrado = await pedir(app.base, "GET", "/999999999", {
      token: "admin",
    });
    expect(naoEncontrado.status).toBe(404);
    expect(naoEncontrado.body.error.code).toBe("PRODUTO_NAO_ENCONTRADO");

    const movimentos = await pedir(
      app.base,
      "GET",
      `/${id}/movimentacoes?tipo=SAIDA`,
      { token: "atendente" },
    );
    expect(movimentos.status).toBe(200);
    expect(movimentos.body.meta.total).toBe(1);
    expect(movimentos.body.data[0].quantidade).toBe("2.250");

    const periodoInvertido = await pedir(
      app.base,
      "GET",
      `/${id}/movimentacoes?de=2026-02-01T00:00:00.000Z&ate=2026-01-01T00:00:00.000Z`,
      { token: "admin" },
    );
    expect(periodoInvertido.status).toBe(422);
    expect(periodoInvertido.body.error.code).toBe("VALIDATION_ERROR");

    const movimentosInexistente = await pedir(
      app.base,
      "GET",
      "/999999999/movimentacoes",
      { token: "admin" },
    );
    expect(movimentosInexistente.status).toBe(404);
  });

  it("atualiza, limpa campos e altera status de forma idempotente", async () => {
    const criado = await pedir(app.base, "POST", "", {
      token: "admin",
      corpo: corpoProduto({
        descricao: "Antiga",
        sku: "RAC-3",
        categoriaId: 1,
        fornecedorId: 10,
      }),
    });
    const id = criado.body.data.id as number;

    const atualizado = await pedir(app.base, "PATCH", `/${id}`, {
      token: "gerente",
      corpo: {
        nome: "Ração Nova",
        descricao: null,
        sku: null,
        precoCusto: "12.5",
        precoVenda: "25",
        categoriaId: null,
        fornecedorId: null,
      },
    });
    expect(atualizado.status).toBe(200);
    expect(atualizado.body).toMatchObject({
      success: true,
      data: {
        nome: "Ração Nova",
        descricao: null,
        sku: null,
        precoCusto: "12.50",
        precoVenda: "25.00",
        categoria: null,
        fornecedor: null,
      },
      message: "Produto atualizado com sucesso.",
    });

    const inativado = await pedir(app.base, "PATCH", `/${id}/status`, {
      token: "gerente",
      corpo: { ativo: false },
    });
    expect(inativado.status).toBe(200);
    expect(inativado.body).toMatchObject({
      success: true,
      data: { id, ativo: false },
      message: "Produto inativado com sucesso.",
    });

    const repetido = await pedir(app.base, "PATCH", `/${id}/status`, {
      token: "gerente",
      corpo: { ativo: false },
    });
    expect(repetido.body.data.updatedAt).toBe(inativado.body.data.updatedAt);

    const ativado = await pedir(app.base, "PATCH", `/${id}/status`, {
      token: "gerente",
      corpo: { ativo: true },
    });
    expect(ativado.body).toMatchObject({
      data: { ativo: true },
      message: "Produto ativado com sucesso.",
    });

    const naoEncontrado = await pedir(app.base, "PATCH", "/999999999", {
      token: "admin",
      corpo: { nome: "Produto Inexistente" },
    });
    expect(naoEncontrado.status).toBe(404);

    const statusInvalido = await pedir(app.base, "PATCH", `/${id}/status`, {
      token: "admin",
      corpo: {},
    });
    expect(statusInvalido.status).toBe(400);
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

function repoMovimentar(
  produtoId: number,
  tipo: "ENTRADA" | "SAIDA" | "AJUSTE_ENTRADA" | "AJUSTE_SAIDA",
  quantidade: string,
  dataHora: string,
) {
  repositorio.semearMovimentacao({
    produtoId,
    tipo,
    quantidade,
    dataHora: new Date(dataHora),
  });
}
