import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { cpf } from "cpf-cnpj-validator";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../../../../prisma/db";
import type { FornecedorData } from "../../../domain/fornecedor.entity";
import type {
  FornecedorCriacao,
  FornecedorFiltros,
} from "../../application/ports/fornecedor-repository";
import { DocumentoDuplicadoError } from "../../domain/errors";
import type { FornecedorDatabase } from "../database";
import { PrismaFornecedorRepository } from "../prisma-fornecedor-repository";

loadEnv({ override: true, quiet: true });

/**
 * Trava de segurança da integração: só roda em banco separado, com nome
 * terminando em `_test` e diferente do banco de desenvolvimento.
 */
function validarBancoDeTeste(): string {
  const url = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
  }
  if (url === dev) {
    throw new Error(
      "TEST_DATABASE_URL não pode ser igual a DATABASE_URL; abortando a integração.",
    );
  }

  const nome = new URL(url).pathname.replace(/^\//, "");
  if (!nome.endsWith("_test")) {
    throw new Error(
      `Banco de teste inválido (${nome}); o nome precisa terminar em _test.`,
    );
  }

  return url;
}

const testUrl = validarBancoDeTeste();
const testDb = postgres({ contract, url: testUrl }) as FornecedorDatabase;
const repositorio = new PrismaFornecedorRepository(testDb);

/**
 * Teste de integração real contra o PostgreSQL do `compose.yaml`.
 *
 * Cada teste usa um `marca` único na razão social, e a listagem sempre filtra
 * por ele, para não depender nem enxergar dados de outros testes. As linhas
 * criadas são removidas no `afterAll`.
 */
const criados: number[] = [];
let marca: string;

function base(overrides: Partial<FornecedorCriacao> = {}): FornecedorCriacao {
  return {
    razaoSocial: `${marca} Fornecedor`,
    nomeFantasia: null,
    documento: null,
    inscricaoEstadual: null,
    email: null,
    telefone: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    uf: null,
    cep: null,
    observacoes: null,
    ativo: true,
    ...overrides,
  };
}

function filtros(overrides: Partial<FornecedorFiltros> = {}): FornecedorFiltros {
  return {
    busca: marca,
    page: 1,
    limit: 20,
    ordenarPor: "razaoSocial",
    ordem: "asc",
    ...overrides,
  };
}

async function criar(overrides: Partial<FornecedorCriacao> = {}) {
  const fornecedor = await repositorio.criar(base(overrides));
  criados.push(fornecedor.id);
  return fornecedor;
}

beforeEach(() => {
  marca = `TesteIntegracao-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
});

afterAll(async () => {
  if (criados.length > 0) {
    await testDb.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.in(criados),
    ).deleteAll();
  }
  await testDb.close();
});

describe("PrismaFornecedorRepository (integração)", () => {
  it("cria e busca por id traduzindo documento ↔ coluna cnpj", async () => {
    const documento = cpf.generate(false);
    const criado = await criar({ documento });

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.documento).toBe(documento);
    expect(criado.ativo).toBe(true);
    expect(criado.createdAt).toBeInstanceOf(Date);

    const linha = await testDb.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.eq(criado.id),
    ).first();
    expect(linha?.cnpj).toBe(documento);

    const encontrado = await repositorio.buscarPorId(criado.id);
    expect(encontrado?.documento).toBe(documento);
    expect(encontrado?.razaoSocial).toBe(`${marca} Fornecedor`);
  });

  it("não devolve fornecedor inexistente", async () => {
    expect(await repositorio.buscarPorId(9_999_999)).toBeNull();
  });

  it("lista com paginação, filtros e busca por documento", async () => {
    const documento = cpf.generate(false);
    await criar({ razaoSocial: `${marca} Ana`, uf: "AL" as FornecedorData["uf"], documento });
    await criar({ razaoSocial: `${marca} Bruno`, uf: "PE" as FornecedorData["uf"] });
    await criar({ razaoSocial: `${marca} Carla`, uf: "AL" as FornecedorData["uf"] });

    const primeira = await repositorio.listar(filtros({ limit: 2 }));
    expect(primeira.total).toBe(3);
    expect(primeira.itens).toHaveLength(2);
    expect(primeira.itens.map((fornecedor) => fornecedor.razaoSocial)).toEqual([
      `${marca} Ana`,
      `${marca} Bruno`,
    ]);

    const segunda = await repositorio.listar(filtros({ limit: 2, page: 2 }));
    expect(segunda.itens.map((fornecedor) => fornecedor.razaoSocial)).toEqual([
      `${marca} Carla`,
    ]);

    expect((await repositorio.listar(filtros({ uf: "AL" }))).total).toBe(2);
    expect((await repositorio.listar(filtros({ ativo: false }))).total).toBe(0);
    expect((await repositorio.listar(filtros({ busca: documento }))).total).toBe(
      1,
    );
  });

  it("atualiza parcialmente e limpa campo com null", async () => {
    const criado = await criar({
      email: "antes@teste.com",
      documento: cpf.generate(false),
    });

    const atualizado = await repositorio.atualizar(criado.id, {
      razaoSocial: `${marca} Depois`,
      email: null,
      documento: null,
    });

    expect(atualizado?.razaoSocial).toBe(`${marca} Depois`);
    expect(atualizado?.email).toBeNull();
    expect(atualizado?.documento).toBeNull();
    expect(await repositorio.atualizar(9_999_999, { email: "x@y.com" })).toBeNull();
  });

  it("é idempotente ao repetir o status", async () => {
    const criado = await criar();

    const inativado = await repositorio.alterarStatus(criado.id, false);
    expect(inativado?.ativo).toBe(false);
    const updatedAt = inativado?.updatedAt.toISOString();

    const repetido = await repositorio.alterarStatus(criado.id, false);
    expect(repetido?.ativo).toBe(false);
    expect(repetido?.updatedAt.toISOString()).toBe(updatedAt);

    expect(await repositorio.alterarStatus(9_999_999, true)).toBeNull();
  });

  it("rejeita documento duplicado com DocumentoDuplicadoError (409)", async () => {
    const documento = cpf.generate(false);
    await criar({ documento });

    await expect(
      repositorio.criar(base({ documento })),
    ).rejects.toBeInstanceOf(DocumentoDuplicadoError);
  });

  it("rejeita documento de fornecedor inativo: a unicidade vale entre inativos", async () => {
    const documento = cpf.generate(false);
    const criado = await criar({ documento });
    await repositorio.alterarStatus(criado.id, false);

    await expect(
      repositorio.criar(base({ documento })),
    ).rejects.toBeInstanceOf(DocumentoDuplicadoError);
  });

  it("cadastro simultâneo do mesmo documento: um 201 e um 409, sem 500", async () => {
    const documento = cpf.generate(false);

    const resultados = await Promise.allSettled([
      repositorio.criar(base({ documento })),
      repositorio.criar(base({ documento })),
    ]);

    const aceitos = resultados.filter((resultado) => resultado.status === "fulfilled");
    const recusados = resultados.filter(
      (resultado) => resultado.status === "rejected",
    );

    expect(aceitos).toHaveLength(1);
    expect(recusados).toHaveLength(1);

    const recusado = recusados[0] as PromiseRejectedResult;
    expect(recusado.reason).toBeInstanceOf(DocumentoDuplicadoError);

    for (const aceito of aceitos) {
      const valor = (aceito as PromiseFulfilledResult<{ id: number }>).value;
      criados.push(valor.id);
    }
  });
});
