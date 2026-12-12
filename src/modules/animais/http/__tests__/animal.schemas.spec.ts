import { describe, expect, it } from "vitest";

import {
  atualizarAnimalSchema,
  criarAnimalSchema,
  idParamSchema,
  listarAnimaisDoClienteQuerySchema,
  listarAnimaisQuerySchema,
  statusAnimalSchema,
} from "../animal.schemas";

const minimo = { nome: "Thor", especie: "CACHORRO", clienteId: 42 };

describe("Schemas HTTP de Animais (forma e formato → 400)", () => {
  it("aceita a criação mínima", () => {
    expect(criarAnimalSchema.safeParse(minimo).success).toBe(true);
  });

  it("rejeita criação sem nome, espécie ou clienteId", () => {
    expect(criarAnimalSchema.safeParse({}).success).toBe(false);
    expect(
      criarAnimalSchema.safeParse({ nome: "Thor", clienteId: 42 }).success,
    ).toBe(false);
    expect(
      criarAnimalSchema.safeParse({ nome: "Thor", especie: "CACHORRO" }).success,
    ).toBe(false);
  });

  it("rejeita campo desconhecido no POST", () => {
    expect(
      criarAnimalSchema.safeParse({ ...minimo, empresaId: 1 }).success,
    ).toBe(false);
    expect(
      criarAnimalSchema.safeParse({ ...minimo, ativo: true }).success,
    ).toBe(false);
  });

  it("rejeita corpo vazio no PATCH", () => {
    expect(atualizarAnimalSchema.safeParse({}).success).toBe(false);
  });

  it("rejeita clienteId no PATCH (campo desconhecido)", () => {
    expect(atualizarAnimalSchema.safeParse({ clienteId: 42 }).success).toBe(
      false,
    );
    expect(
      atualizarAnimalSchema.safeParse({ clienteId: 42, nome: "Thor 2" }).success,
    ).toBe(false);
  });

  it("rejeita espécie e sexo fora do enum", () => {
    expect(
      criarAnimalSchema.safeParse({ ...minimo, especie: "PEIXE" }).success,
    ).toBe(false);
    expect(
      criarAnimalSchema.safeParse({ ...minimo, sexo: "OUTRO" }).success,
    ).toBe(false);
  });

  it("valida o formato da data e deixa o intervalo para o domain", () => {
    expect(
      criarAnimalSchema.safeParse({ ...minimo, nascimento: "2022-03-15" })
        .success,
    ).toBe(true);
    expect(
      criarAnimalSchema.safeParse({ ...minimo, nascimento: "15/03/2022" })
        .success,
    ).toBe(false);
    // Futuro é regra de domínio (422), não de borda.
    expect(
      criarAnimalSchema.safeParse({ ...minimo, nascimento: "2999-01-01" })
        .success,
    ).toBe(true);
  });

  it("valida o formato do peso e deixa precisão/valor para o domain", () => {
    expect(
      criarAnimalSchema.safeParse({ ...minimo, pesoKg: "1.2345" }).success,
    ).toBe(true);
    expect(
      criarAnimalSchema.safeParse({ ...minimo, pesoKg: "abc" }).success,
    ).toBe(false);
    expect(
      criarAnimalSchema.safeParse({ ...minimo, pesoKg: "-1" }).success,
    ).toBe(false);
  });

  it("rejeita textos acima dos limites propostos", () => {
    expect(
      criarAnimalSchema.safeParse({ ...minimo, raca: "x".repeat(121) }).success,
    ).toBe(false);
    expect(
      criarAnimalSchema.safeParse({
        ...minimo,
        observacoes: "x".repeat(1001),
      }).success,
    ).toBe(false);
  });

  it("aceita e normaliza a query de listagem", () => {
    const resultado = listarAnimaisQuerySchema.safeParse({
      page: "2",
      limit: "10",
      ativo: "true",
      castrado: "false",
      clienteId: "42",
      especie: "GATO",
      ordem: "desc",
    });

    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.page).toBe(2);
      expect(resultado.data.ativo).toBe(true);
      expect(resultado.data.castrado).toBe(false);
      expect(resultado.data.clienteId).toBe(42);
    }
  });

  it("rejeita query desconhecida e paginação fora da faixa", () => {
    expect(listarAnimaisQuerySchema.safeParse({ filtro: "x" }).success).toBe(
      false,
    );
    expect(listarAnimaisQuerySchema.safeParse({ page: "0" }).success).toBe(
      false,
    );
    expect(listarAnimaisQuerySchema.safeParse({ limit: "101" }).success).toBe(
      false,
    );
    expect(
      listarAnimaisQuerySchema.safeParse({ ordenarPor: "peso" }).success,
    ).toBe(false);
  });

  it("rejeita clienteId na query de /clientes/:id/animais", () => {
    expect(
      listarAnimaisDoClienteQuerySchema.safeParse({ clienteId: "42" }).success,
    ).toBe(false);
  });

  it("exige id inteiro positivo", () => {
    expect(idParamSchema.safeParse({ id: "7" }).success).toBe(true);
    expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);
  });

  it("exige ativo booleano no status", () => {
    expect(statusAnimalSchema.safeParse({ ativo: false }).success).toBe(true);
    expect(statusAnimalSchema.safeParse({}).success).toBe(false);
    expect(statusAnimalSchema.safeParse({ ativo: "false" }).success).toBe(false);
  });
});
