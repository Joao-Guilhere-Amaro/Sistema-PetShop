import { cpf } from "cpf-cnpj-validator";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../../../../../prisma/db";
import type {
  ClienteCriacao,
  ClienteFiltros,
} from "../../application/ports/cliente-repository";
import type { ClienteData } from "../../domain/cliente.entity";
import { CpfCnpjDuplicadoError } from "../../domain/errors";
import { PrismaClienteRepository } from "../prisma-cliente-repository";

// O repositório de Clientes usa o `db` padrão; no teste ele é trocado pelo
// cliente do setup compartilhado, apontando para `TEST_DATABASE_URL`.
vi.mock("../../../../../prisma/db", async () => {
  const { contract, criarClienteDeTeste } = await import(
    "../../../../infra/prisma/test-database"
  );

  return { contract, db: criarClienteDeTeste() };
});

/**
 * Teste de integração real contra o PostgreSQL do `compose.yaml`.
 *
 * Cada teste usa um `marca` único no nome, e a listagem sempre filtra por ele,
 * para não depender nem enxergar dados de outros testes. As linhas criadas são
 * removidas no `afterAll`.
 */
const repositorio = new PrismaClienteRepository();
const criados: number[] = [];
let marca: string;

function base(overrides: Partial<ClienteCriacao> = {}): ClienteCriacao {
  return {
    nome: `${marca} Cliente`,
    cpfCnpj: cpf.generate(),
    email: null,
    telefone: "82999123401",
    whatsapp: false,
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

function filtros(overrides: Partial<ClienteFiltros> = {}): ClienteFiltros {
  return {
    busca: marca,
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

async function criar(overrides: Partial<ClienteCriacao> = {}) {
  const cliente = await repositorio.criar(base(overrides));
  criados.push(cliente.id);
  return cliente;
}

beforeEach(() => {
  marca = `TesteIntegracao-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
});

afterAll(async () => {
  if (criados.length > 0) {
    await db.orm.public.Cliente.where((cliente) =>
      cliente.id.in(criados),
    ).deleteAll();
  }
  await db.close();
});

describe("PrismaClienteRepository (integração)", () => {
  it("cria e busca por id", async () => {
    const criado = await criar({
      nome: `${marca} Ana`,
      email: "ana@teste.com",
    });

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.ativo).toBe(true);
    expect(criado.createdAt).toBeInstanceOf(Date);

    const encontrado = await repositorio.buscarPorId(criado.id);
    expect(encontrado?.nome).toBe(`${marca} Ana`);
    expect(encontrado?.email).toBe("ana@teste.com");
  });

  it("não devolve cliente inexistente ou logicamente excluído", async () => {
    expect(await repositorio.buscarPorId(9_999_999)).toBeNull();

    const criado = await criar();
    await db.orm.public.Cliente.where({ id: criado.id }).update({
      deletedAt: new Date(),
    });

    expect(await repositorio.buscarPorId(criado.id)).toBeNull();
    expect((await repositorio.listar(filtros())).total).toBe(0);
  });

  it("lista com paginação, filtros e busca", async () => {
    await criar({ nome: `${marca} Ana`, uf: "AL" as ClienteData["uf"] });
    await criar({ nome: `${marca} Bruno`, uf: "PE" as ClienteData["uf"] });
    await criar({ nome: `${marca} Carla`, uf: "AL" as ClienteData["uf"] });

    const primeira = await repositorio.listar(filtros({ limit: 2 }));
    expect(primeira.total).toBe(3);
    expect(primeira.itens).toHaveLength(2);
    expect(primeira.itens.map((cliente) => cliente.nome)).toEqual([
      `${marca} Ana`,
      `${marca} Bruno`,
    ]);

    const segunda = await repositorio.listar(filtros({ limit: 2, page: 2 }));
    expect(segunda.itens.map((cliente) => cliente.nome)).toEqual([
      `${marca} Carla`,
    ]);

    expect((await repositorio.listar(filtros({ uf: "AL" }))).total).toBe(2);
    expect((await repositorio.listar(filtros({ ativo: false }))).total).toBe(0);
  });

  it("atualiza parcialmente e limpa campo com null", async () => {
    const criado = await criar({ email: "antes@teste.com" });

    const atualizado = await repositorio.atualizar(criado.id, {
      nome: `${marca} Depois`,
      email: null,
    });

    expect(atualizado?.nome).toBe(`${marca} Depois`);
    expect(atualizado?.email).toBeNull();
    expect(await repositorio.atualizar(9_999_999, { nome: "Ninguém" })).toBeNull();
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

  it("busca telefone com máscara normalizando para dígitos", async () => {
    const telefone = `8299${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
    await criar({ nome: `${marca} Telefone`, telefone });

    const comMascara = `${telefone.slice(0, 4)}.${telefone.slice(4)}`;
    const resultado = await repositorio.listar(filtros({ busca: comMascara }));

    expect(resultado.total).toBe(1);
    expect(resultado.itens[0]?.telefone).toBe(telefone);
  });

  it("rejeita CPF/CNPJ duplicado entre não excluídos", async () => {
    const cpfUnico = cpf.generate();
    await criar({ cpfCnpj: cpfUnico });

    await expect(
      repositorio.criar(base({ cpfCnpj: cpfUnico })),
    ).rejects.toBeInstanceOf(CpfCnpjDuplicadoError);
  });
});
