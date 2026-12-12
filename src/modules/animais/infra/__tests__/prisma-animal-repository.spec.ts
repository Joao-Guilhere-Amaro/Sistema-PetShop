import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { contract } from "../../../../../prisma/db";
import type { AnimalFiltros } from "../../application/ports/animal-repository";
import { Animal } from "../../domain/animal.entity";
import type { AnimalDadosCriacao } from "../../domain/animal.types";
import type { AnimalDatabase } from "../database";
import { PrismaAnimalRepository } from "../prisma-animal-repository";
import { PrismaClienteDoAnimalRepository } from "../prisma-cliente-do-animal-repository";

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
const testDb = postgres({ contract, url: testUrl }) as AnimalDatabase;
const animais = new PrismaAnimalRepository(testDb);
const clientes = new PrismaClienteDoAnimalRepository(testDb);

let clienteId: number;
let clienteId2: number;

function dados(
  overrides: Partial<AnimalDadosCriacao> = {},
): AnimalDadosCriacao {
  return {
    nome: `Animal ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    especie: "CACHORRO",
    raca: null,
    sexo: null,
    nascimento: null,
    pesoKg: null,
    castrado: false,
    pelagem: null,
    observacoes: null,
    alerta: null,
    clienteId,
    ativo: true,
    ...overrides,
  };
}

function filtros(overrides: Partial<AnimalFiltros> = {}): AnimalFiltros {
  return {
    page: 1,
    limit: 20,
    ordenarPor: "nome",
    ordem: "asc",
    ...overrides,
  };
}

beforeAll(async () => {
  const primeiro = await testDb.orm.public.Cliente.create({
    nome: "Tutor de Teste",
    telefone: "82999123401",
    whatsapp: false,
    ativo: true,
  });
  clienteId = primeiro.id;

  const segundo = await testDb.orm.public.Cliente.create({
    nome: "Segundo Tutor",
    telefone: "82999123402",
    whatsapp: false,
    ativo: true,
  });
  clienteId2 = segundo.id;
});

beforeEach(async () => {
  await testDb.orm.public.Animal.where((animal) =>
    animal.id.gt(0),
  ).deleteAll();
});

afterAll(async () => {
  await testDb.orm.public.Animal.where((animal) =>
    animal.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.Cliente.where((cliente) =>
    cliente.id.in([clienteId, clienteId2]),
  ).deleteAll();
  await testDb.close();
});

describe("PrismaAnimalRepository (integração)", () => {
  it("cria e busca por id", async () => {
    const criado = await animais.criar(
      dados({
        nome: "Thor",
        sexo: "MACHO",
        nascimento: "2022-03-15",
        pesoKg: "31.500",
        castrado: true,
      }),
    );

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.ativo).toBe(true);
    expect(criado.pesoKg).toBe("31.500");
    expect(criado.nascimento).toBe("2022-03-15");

    const encontrado = await animais.buscarPorId(criado.id);
    expect(encontrado?.nome).toBe("Thor");
    expect(encontrado?.clienteId).toBe(clienteId);
    expect(encontrado?.castrado).toBe(true);
  });

  it("lista com filtros, busca e paginação", async () => {
    await animais.criar(
      dados({
        nome: "Ana",
        especie: "GATO",
        sexo: "FEMEA",
        castrado: true,
      }),
    );
    await animais.criar(
      dados({
        nome: "Bruno",
        clienteId: clienteId2,
        sexo: "MACHO",
      }),
    );
    await animais.criar(dados({ nome: "Carla", raca: "Poodle" }));

    const todos = await animais.listar(filtros());
    expect(todos.total).toBe(3);
    expect(todos.itens.map((animal) => animal.nome)).toEqual([
      "Ana",
      "Bruno",
      "Carla",
    ]);

    expect((await animais.listar(filtros({ clienteId }))).total).toBe(2);
    expect(
      (await animais.listar(filtros({ clienteId: clienteId2 }))).total,
    ).toBe(1);
    expect((await animais.listar(filtros({ especie: "CACHORRO" }))).total).toBe(
      2,
    );
    expect((await animais.listar(filtros({ sexo: "FEMEA" }))).total).toBe(1);
    expect((await animais.listar(filtros({ castrado: true }))).total).toBe(1);
    expect((await animais.listar(filtros({ busca: "poodle" }))).total).toBe(1);
    expect((await animais.listar(filtros({ ativo: false }))).total).toBe(0);

    const segundaPagina = await animais.listar(filtros({ limit: 2, page: 2 }));
    expect(segundaPagina.itens.map((animal) => animal.nome)).toEqual([
      "Carla",
    ]);
  });

  it("persiste a atualização feita na entidade", async () => {
    const criado = await animais.criar(
      dados({ nome: "Thor", pesoKg: "31.500" }),
    );
    const quando = new Date(Date.now() + 60_000);

    criado.atualizar(
      { nome: "Thor 2", pesoKg: "32.100", castrado: true },
      quando,
    );
    const salvo = await animais.salvar(criado);

    expect(salvo?.nome).toBe("Thor 2");
    expect(salvo?.pesoKg).toBe("32.100");
    expect(salvo?.castrado).toBe(true);
    expect(salvo?.updatedAt.toISOString()).toBe(quando.toISOString());
  });

  it("devolve null ao salvar um id inexistente", async () => {
    const criado = await animais.criar(dados({ nome: "Thor" }));
    const fantasma = new Animal({ ...criado, id: 9_999_999 });

    expect(await animais.salvar(fantasma)).toBeNull();
  });

  it("esconde registros com deletedAt em busca e listagem", async () => {
    const criado = await animais.criar(dados({ nome: "Oculto" }));

    await testDb.orm.public.Animal.where({ id: criado.id }).update({
      deletedAt: new Date(),
    });

    expect(await animais.buscarPorId(criado.id)).toBeNull();
    expect((await animais.listar(filtros())).total).toBe(0);
  });

  it("lê o cliente existente e devolve null para inexistente", async () => {
    expect(await clientes.buscarPorId(clienteId)).toEqual({
      id: clienteId,
      ativo: true,
    });
    expect(await clientes.buscarPorId(9_999_999)).toBeNull();
  });
});
