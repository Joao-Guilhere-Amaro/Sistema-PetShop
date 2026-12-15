import { cpf } from "cpf-cnpj-validator";
import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import type {
  FuncionarioCriacao,
  FuncionarioFiltros,
} from "../../application/ports/funcionario-repository";
import { FuncionarioCpfDuplicadoError } from "../../domain/errors";
import type { FuncionarioDatabase } from "../database";
import { PrismaFuncionarioRepository } from "../prisma-funcionario-repository";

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
const testDb = postgres({ contract, url: testUrl }) as FuncionarioDatabase;
const repositorio = new PrismaFuncionarioRepository(testDb);
const criados: number[] = [];
let marca: string;

function base(overrides: Partial<FuncionarioCriacao> = {}): FuncionarioCriacao {
  return {
    nome: `${marca} Funcionario`,
    cpf: cpf.generate(),
    cargo: "Banhista",
    telefone: "82999123401",
    comissao: "12.50",
    admissao: "2025-03-10",
    ativo: true,
    ...overrides,
  };
}

function filtros(overrides: Partial<FuncionarioFiltros> = {}): FuncionarioFiltros {
  return {
    busca: marca,
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

async function criar(overrides: Partial<FuncionarioCriacao> = {}) {
  const funcionario = await repositorio.criar(base(overrides));
  criados.push(funcionario.id);
  return funcionario;
}

beforeEach(() => {
  marca = `TesteIntegracao-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
});

afterAll(async () => {
  if (criados.length > 0) {
    await testDb.orm.public.Funcionario.where((funcionario) =>
      funcionario.id.in(criados),
    ).deleteAll();
  }
  await testDb.close();
});

describe("PrismaFuncionarioRepository (integração)", () => {
  it("cria e busca por id", async () => {
    const criado = await criar({ nome: `${marca} Ana` });

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.ativo).toBe(true);
    expect(criado.desligamento).toBeNull();
    expect(criado.userId).toBeNull();
    expect(criado.comissao).toBe("12.50");
    expect(criado.admissao).toBe("2025-03-10");
    expect(criado.createdAt).toBeInstanceOf(Date);

    const encontrado = await repositorio.buscarPorId(criado.id);
    expect(encontrado?.nome).toBe(`${marca} Ana`);
    expect(encontrado?.cargo).toBe("Banhista");
    expect(await repositorio.buscarPorId(9_999_999)).toBeNull();
  });

  it("lista com paginação, filtros e busca", async () => {
    await criar({ nome: `${marca} Ana`, cargo: "Banhista" });
    await criar({
      nome: `${marca} Bruno`,
      cargo: "Tosador",
      admissao: "2024-01-05",
    });
    await criar({
      nome: `${marca} Carla`,
      cargo: "Banhista",
      admissao: "2025-08-01",
      ativo: false,
    });

    const primeira = await repositorio.listar(filtros({ limit: 2 }));
    expect(primeira.total).toBe(3);
    expect(primeira.itens).toHaveLength(2);
    expect(primeira.itens.map((f) => f.nome)).toEqual([
      `${marca} Ana`,
      `${marca} Bruno`,
    ]);

    const segunda = await repositorio.listar(filtros({ limit: 2, page: 2 }));
    expect(segunda.itens.map((f) => f.nome)).toEqual([`${marca} Carla`]);

    expect((await repositorio.listar(filtros({ cargo: "Banhista" }))).total).toBe(
      2,
    );
    expect((await repositorio.listar(filtros({ ativo: false }))).total).toBe(1);
    expect(
      (await repositorio.listar(filtros({ busca: `${marca} Bru` }))).total,
    ).toBe(1);
    expect(
      (await repositorio.listar(filtros({ admissaoDe: "2025-01-01" }))).total,
    ).toBe(2);
    expect(
      (await repositorio.listar(filtros({ admissaoAte: "2024-12-31" }))).total,
    ).toBe(1);
  });

  it("busca casando CPF por dígitos", async () => {
    const cpfUnico = cpf.generate();
    await criar({ nome: `${marca} Cpf`, cpf: cpfUnico });

    const formatado = cpf.format(cpfUnico);

    expect((await repositorio.listar(filtros({ busca: cpfUnico }))).total).toBe(1);
    expect((await repositorio.listar(filtros({ busca: formatado }))).total).toBe(
      1,
    );
  });

  it("atualiza parcialmente, limpa com null e grava desligamento", async () => {
    const criado = await criar();

    const atualizado = await repositorio.atualizar(criado.id, {
      nome: `${marca} Depois`,
      comissao: "0.00",
      desligamento: "2026-01-10",
    });

    expect(atualizado?.nome).toBe(`${marca} Depois`);
    expect(atualizado?.comissao).toBe("0.00");
    expect(atualizado?.desligamento).toBe("2026-01-10");

    const limpo = await repositorio.atualizar(criado.id, {
      desligamento: null,
      cargo: null,
    });
    expect(limpo?.desligamento).toBeNull();
    expect(limpo?.cargo).toBeNull();

    expect(await repositorio.atualizar(9_999_999, { nome: "Ninguém" })).toBeNull();
  });

  it("é idempotente ao repetir o status e não toca desligamento", async () => {
    const criado = await criar();

    const desligado = await repositorio.alterarStatus(criado.id, false);
    expect(desligado?.ativo).toBe(false);
    expect(desligado?.desligamento).toBeNull();
    const updatedAt = desligado?.updatedAt.toISOString();

    const repetido = await repositorio.alterarStatus(criado.id, false);
    expect(repetido?.ativo).toBe(false);
    expect(repetido?.updatedAt.toISOString()).toBe(updatedAt);

    expect(await repositorio.alterarStatus(9_999_999, true)).toBeNull();
  });

  it("rejeita CPF duplicado, inclusive de funcionário desligado", async () => {
    const cpfUnico = cpf.generate();
    const primeiro = await criar({ cpf: cpfUnico });

    await expect(
      repositorio.criar(base({ cpf: cpfUnico })),
    ).rejects.toBeInstanceOf(FuncionarioCpfDuplicadoError);

    await repositorio.alterarStatus(primeiro.id, false);

    await expect(
      repositorio.criar(base({ cpf: cpfUnico })),
    ).rejects.toBeInstanceOf(FuncionarioCpfDuplicadoError);
  });

  it("na criação simultânea do mesmo CPF, um cria e o outro recebe 409", async () => {
    const cpfUnico = cpf.generate();

    const resultados = await Promise.allSettled([
      repositorio.criar(base({ cpf: cpfUnico, nome: `${marca} Corrida A` })),
      repositorio.criar(base({ cpf: cpfUnico, nome: `${marca} Corrida B` })),
    ]);

    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") {
        criados.push(resultado.value.id);
      }
    }

    const criadosComSucesso = resultados.filter(
      (resultado) => resultado.status === "fulfilled",
    );
    const rejeitados = resultados.filter(
      (resultado) => resultado.status === "rejected",
    );

    expect(criadosComSucesso).toHaveLength(1);
    expect(rejeitados).toHaveLength(1);
    expect((rejeitados[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      FuncionarioCpfDuplicadoError,
    );
    expect((await repositorio.listar(filtros())).total).toBe(1);
  });
});
