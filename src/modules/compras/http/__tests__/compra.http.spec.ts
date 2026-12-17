import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import {
  autenticar,
  type Principal,
  type ResolvedorDePrincipal,
} from "../../../auth";
import { CompraRepositorioEmMemoria } from "../../application/__tests__/compra-repositorio-em-memoria";
import { ReferenciasDaCompraEmMemoria } from "../../application/__tests__/referencias-da-compra-em-memoria";
import { criarModuloCompras } from "../../index";
import { tratarErrosDeCompra } from "../compra-error-handler";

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

interface Resposta {
  status: number;
  body: any;
  location: string | null;
}

let servidor: Server;
let base: string;
let referencias: ReferenciasDaCompraEmMemoria;
let repositorio: CompraRepositorioEmMemoria;

function pedir(
  metodo: string,
  caminho: string,
  opcoes: {
    token?: string;
    corpo?: unknown;
    idempotencia?: string;
  } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = {};
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";
  if (opcoes.idempotencia) headers["Idempotency-Key"] = opcoes.idempotencia;

  return fetch(`${base}${API_PREFIX}${caminho}`, {
    method: metodo,
    headers,
    body:
      opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  }).then(async (resposta) => ({
    status: resposta.status,
    body: await resposta.json(),
    location: resposta.headers.get("location"),
  }));
}

function corpoCompra(overrides: Record<string, unknown> = {}) {
  return {
    fornecedorId: 1,
    itens: [
      { produtoId: 10, quantidade: "2", custoUnitario: "10.00" },
      { produtoId: 11, quantidade: "1.500", custoUnitario: "4.00" },
    ],
    ...overrides,
  };
}

async function criarCompraViaHttp(
  overrides: Record<string, unknown> = {},
): Promise<any> {
  const resposta = await pedir("POST", "/compras", {
    token: "admin",
    corpo: corpoCompra(overrides),
  });
  expect(resposta.status, JSON.stringify(resposta.body)).toBe(201);
  return resposta.body.data;
}

beforeEach(async () => {
  referencias = new ReferenciasDaCompraEmMemoria();
  referencias.adicionarFornecedor({ id: 1, razaoSocial: "Fornecedor Ativo" });
  referencias.adicionarFornecedor({
    id: 2,
    razaoSocial: "Fornecedor Inativo",
    ativo: false,
  });
  referencias.adicionarProduto({ id: 10, nome: "Ração", unidade: "UNIDADE" });
  referencias.adicionarProduto({
    id: 11,
    nome: "Ração a granel",
    unidade: "QUILOGRAMA",
  });
  referencias.adicionarProduto({
    id: 12,
    nome: "Produto Inativo",
    unidade: "UNIDADE",
    ativo: false,
  });

  repositorio = new CompraRepositorioEmMemoria(
    referencias,
    new RelogioFixo(AGORA),
  );
  const modulo = criarModuloCompras({
    compras: repositorio,
    referencias,
    clock: new RelogioFixo(AGORA),
  });

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, autenticar(resolvedor));
  app.use(`${API_PREFIX}/compras`, modulo.router, tratarErrosDeCompra);

  servidor = await new Promise<Server>((resolve) => {
    const aberto = app.listen(0, () => resolve(aberto));
  });
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterEach(async () => {
  if (servidor) {
    await new Promise<void>((resolve, reject) => {
      servidor.close((erro) => (erro ? reject(erro) : resolve()));
    });
  }
});

describe("Compras via HTTP", () => {
  it("responde 401 sem credencial em todas as rotas", async () => {
    const rotas: Array<[string, string]> = [
      ["GET", "/compras"],
      ["GET", "/compras/1"],
      ["POST", "/compras"],
      ["PATCH", "/compras/1"],
      ["POST", "/compras/1/recebimentos"],
      ["POST", "/compras/1/cancelamentos"],
      ["GET", "/compras/1/recebimentos"],
    ];
    for (const [metodo, caminho] of rotas) {
      const resposta = await pedir(metodo, caminho);
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("responde 403 para ATENDENTE, TOSADOR e VETERINARIO em todas as rotas", async () => {
    for (const token of ["atendente", "tosador", "veterinario"]) {
      const rotas: Array<[string, string, unknown?]> = [
        ["GET", "/compras"],
        ["GET", "/compras/1"],
        ["POST", "/compras", corpoCompra()],
        ["PATCH", "/compras/1", { observacoes: "x" }],
        ["POST", "/compras/1/recebimentos", { itens: [] }],
        ["POST", "/compras/1/cancelamentos", { motivo: "teste" }],
        ["GET", "/compras/1/recebimentos"],
      ];
      for (const [metodo, caminho, corpo] of rotas) {
        const resposta = await pedir(metodo, caminho, { token, corpo });
        expect(resposta.status, `${token} ${metodo} ${caminho}`).toBe(403);
        expect(resposta.body.error.code).toBe("SEM_PERMISSAO");
      }
    }
  });

  it("cria compra (201 + Location), lista, busca e devolve totais calculados", async () => {
    const resposta = await pedir("POST", "/compras", {
      token: "admin",
      corpo: corpoCompra({ numero: "NF-1", desconto: "2.00", acrescimo: "1.00" }),
    });
    expect(resposta.status).toBe(201);
    const compra = resposta.body.data;
    expect(resposta.location).toBe(`${API_PREFIX}/compras/${compra.id}`);
    expect(compra).toMatchObject({
      numero: "NF-1",
      status: "PENDENTE",
      valorTotal: "25.00",
      desconto: "2.00",
      acrescimo: "1.00",
      fornecedor: { id: 1, razaoSocial: "Fornecedor Ativo" },
    });
    expect(compra.itens[0].subtotal).toBe("20.00");

    const lista = await pedir("GET", "/compras?fornecedorId=1&status=PENDENTE", {
      token: "gerente",
    });
    expect(lista.status).toBe(200);
    expect(lista.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });

    const detalhe = await pedir("GET", `/compras/${compra.id}`, {
      token: "gerente",
    });
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.data.itens).toHaveLength(2);
  });

  it("valida forma (400), referências e regras (422) e duplicidade (409)", async () => {
    for (const corpo of [
      corpoCompra({ status: "PENDENTE" }),
      corpoCompra({ ativo: true }),
      corpoCompra({ desconto: 2 }),
      corpoCompra({ itens: "nao-e-array" }),
    ]) {
      const resposta = await pedir("POST", "/compras", {
        token: "admin",
        corpo,
      });
      expect(resposta.status).toBe(400);
      expect(resposta.body.error.code).toBe("VALIDATION_ERROR");
    }

    const inativo = await pedir("POST", "/compras", {
      token: "admin",
      corpo: corpoCompra({
        itens: [{ produtoId: 12, quantidade: "1", custoUnitario: "10.00" }],
      }),
    });
    expect(inativo.status).toBe(422);
    expect(inativo.body.error.code).toBe("PRODUTO_INATIVO");

    const fornecedorInativo = await pedir("POST", "/compras", {
      token: "admin",
      corpo: corpoCompra({ fornecedorId: 2 }),
    });
    expect(fornecedorInativo.status).toBe(422);
    expect(fornecedorInativo.body.error.code).toBe("FORNECEDOR_INATIVO");

    const semItens = await pedir("POST", "/compras", {
      token: "admin",
      corpo: corpoCompra({ itens: [] }),
    });
    expect(semItens.status).toBe(422);
    expect(semItens.body.error.code).toBe("VALIDATION_ERROR");

    await criarCompraViaHttp({ numero: "NF-DUP" });
    const duplicada = await pedir("POST", "/compras", {
      token: "admin",
      corpo: corpoCompra({ numero: "NF-DUP" }),
    });
    expect(duplicada.status).toBe(409);
    expect(duplicada.body.error.code).toBe("COMPRA_NUMERO_DUPLICADO");
  });

  it("PATCH aceita campos permitidos, rejeita status/total/numero e corpo vazio", async () => {
    const compra = await criarCompraViaHttp();

    const atualizada = await pedir("PATCH", `/compras/${compra.id}`, {
      token: "admin",
      corpo: {
        observacoes: "Entrega às terças",
        itens: [{ produtoId: 11, quantidade: "2.000", custoUnitario: "5.00" }],
        desconto: "1.00",
        acrescimo: "0.50",
      },
    });
    expect(atualizada.status, JSON.stringify(atualizada.body)).toBe(200);
    expect(atualizada.body.data).toMatchObject({
      valorTotal: "9.50",
      desconto: "1.00",
      acrescimo: "0.50",
      observacoes: "Entrega às terças",
    });

    for (const corpo of [
      {},
      { status: "RECEBIDA" },
      { valorTotal: "1.00" },
      { numero: "NF-ALTERADA" },
      { dataRecebimento: AGORA.toISOString() },
      { usuarioId: 1 },
    ]) {
      const resposta = await pedir("PATCH", `/compras/${compra.id}`, {
        token: "admin",
        corpo,
      });
      expect(resposta.status, JSON.stringify(corpo)).toBe(400);
    }
  });

  it("recebe parcialmente com idempotência, bloqueia excesso e devolve histórico", async () => {
    const compra = await criarCompraViaHttp();
    const [item1] = compra.itens;
    const corpo = { itens: [{ itemCompraId: item1.id, quantidade: "1.000" }] };

    const recebido = await pedir("POST", `/compras/${compra.id}/recebimentos`, {
      token: "admin",
      corpo,
      idempotencia: "rec-http-1",
    });
    expect(recebido.status).toBe(201);
    expect(recebido.body.data.itens[0]).toMatchObject({
      itemCompraId: item1.id,
      produtoId: 10,
      quantidade: "1.000",
      custoUnitario: "10.00",
    });

    const repetido = await pedir("POST", `/compras/${compra.id}/recebimentos`, {
      token: "admin",
      corpo,
      idempotencia: "rec-http-1",
    });
    expect(repetido.status).toBe(201);
    expect(repetido.body.data).toEqual(recebido.body.data);

    const conflito = await pedir("POST", `/compras/${compra.id}/recebimentos`, {
      token: "admin",
      corpo: { itens: [{ itemCompraId: item1.id, quantidade: "2.000" }] },
      idempotencia: "rec-http-1",
    });
    expect(conflito.status).toBe(409);
    expect(conflito.body.error.code).toBe("IDEMPOTENCIA_CONFLITO");

    const excesso = await pedir("POST", `/compras/${compra.id}/recebimentos`, {
      token: "admin",
      corpo: { itens: [{ itemCompraId: item1.id, quantidade: "2.000" }] },
    });
    expect(excesso.status).toBe(422);
    expect(excesso.body.error.code).toBe("QUANTIDADE_RECEBIDA_EXCEDE_ITEM");

    const invalido = await pedir("POST", `/compras/${compra.id}/recebimentos`, {
      token: "admin",
      corpo: { itens: [{ itemCompraId: 999, quantidade: "1.000" }] },
    });
    expect(invalido.status).toBe(422);
    expect(invalido.body.error.code).toBe("ITEM_COMPRA_NAO_ENCONTRADO");

    const historico = await pedir(
      "GET",
      `/compras/${compra.id}/recebimentos`,
      { token: "gerente" },
    );
    expect(historico.status).toBe(200);
    expect(historico.body.meta.total).toBe(1);

    const cancelarParcial = await pedir(
      "POST",
      `/compras/${compra.id}/cancelamentos`,
      { token: "admin", corpo: { motivo: "Motivo válido" } },
    );
    expect(cancelarParcial.status).toBe(409);
    expect(cancelarParcial.body.error.code).toBe("COMPRA_STATUS_CONFLITO");

    const atualizarAposRecebimento = await pedir(
      "PATCH",
      `/compras/${compra.id}`,
      { token: "admin", corpo: { desconto: "1.00" } },
    );
    expect(atualizarAposRecebimento.status).toBe(409);

    const observacoesAposRecebimento = await pedir(
      "PATCH",
      `/compras/${compra.id}`,
      { token: "admin", corpo: { observacoes: "Ainda editável" } },
    );
    expect(observacoesAposRecebimento.status).toBe(200);
  });

  it("cancela com motivo obrigatório e devolve 422/409 conforme o caso", async () => {
    const compra = await criarCompraViaHttp();
    const semMotivo = await pedir("POST", `/compras/${compra.id}/cancelamentos`, {
      token: "admin",
      corpo: {},
    });
    expect(semMotivo.status).toBe(400);

    const curto = await pedir("POST", `/compras/${compra.id}/cancelamentos`, {
      token: "admin",
      corpo: { motivo: "ab" },
    });
    expect(curto.status).toBe(422);
    expect(curto.body.error.code).toBe("VALIDATION_ERROR");

    const cancelada = await pedir(
      "POST",
      `/compras/${compra.id}/cancelamentos`,
      {
        token: "admin",
        corpo: { motivo: "Fornecedor sem estoque" },
        idempotencia: "cancel-http-1",
      },
    );
    expect(cancelada.status).toBe(200);
    expect(cancelada.body.data).toMatchObject({
      status: "CANCELADA",
      motivoCancelamento: "Fornecedor sem estoque",
    });

    const denovo = await pedir("POST", `/compras/${compra.id}/cancelamentos`, {
      token: "admin",
      corpo: { motivo: "Outro motivo" },
    });
    expect(denovo.status).toBe(409);
    expect(denovo.body.error.code).toBe("COMPRA_STATUS_CONFLITO");

    const receberCancelada = await pedir(
      "POST",
      `/compras/${compra.id}/recebimentos`,
      {
        token: "admin",
        corpo: {
          itens: [
            { itemCompraId: compra.itens[0].id, quantidade: "1.000" },
          ],
        },
      },
    );
    expect(receberCancelada.status).toBe(409);
    expect(receberCancelada.body.error.code).toBe("COMPRA_STATUS_CONFLITO");
  });

  it("trata 404, JSON malformado e query inválida", async () => {
    const inexistente = await pedir("GET", "/compras/999", { token: "admin" });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.code).toBe("COMPRA_NAO_ENCONTRADO");

    const malformado = await fetch(`${base}${API_PREFIX}/compras`, {
      method: "POST",
      headers: {
        Authorization: "Bearer admin",
        "Content-Type": "application/json",
      },
      body: '{"fornecedorId": ',
    });
    expect(malformado.status).toBe(400);
    expect(await malformado.json()).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR", details: [{ field: "(corpo)" }] },
    });

    for (const query of [
      "?status=ABERTA",
      "?page=0",
      "?limit=101",
      "?desconhecido=1",
      "?de=nao-e-data",
    ]) {
      const resposta = await pedir("GET", `/compras${query}`, { token: "admin" });
      expect(resposta.status, query).toBe(400);
    }

    const periodo = await pedir(
      "GET",
      "/compras?de=2027-01-01T00:00:00.000Z&ate=2026-01-01T00:00:00.000Z",
      { token: "admin" },
    );
    expect(periodo.status).toBe(422);
  });
});
