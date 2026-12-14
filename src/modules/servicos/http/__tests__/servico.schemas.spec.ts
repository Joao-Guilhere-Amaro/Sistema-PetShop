import { describe, expect, it } from "vitest";

import {
  atualizarServicoSchema,
  criarServicoSchema,
  idParamSchema,
  listarServicosQuerySchema,
  statusServicoSchema,
} from "../servico.schemas";

const minimo = {
  nome: "Banho",
  descricao: "Banho completo",
  preco: "90.00",
  duracaoMinutos: 120,
};

describe("Schemas HTTP de Serviços (forma e formato → 400)", () => {
  it("aceita a criação mínima", () => {
    expect(criarServicoSchema.safeParse(minimo).success).toBe(true);
  });

  it("rejeita criação sem campos obrigatórios", () => {
    expect(criarServicoSchema.safeParse({}).success).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, descricao: undefined }).success,
    ).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: undefined }).success,
    ).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, duracaoMinutos: undefined })
        .success,
    ).toBe(false);
  });

  it("rejeita campo desconhecido no POST", () => {
    for (const campo of ["ativo", "id", "empresaId", "createdAt"]) {
      expect(
        criarServicoSchema.safeParse({ ...minimo, [campo]: 1 }).success,
      ).toBe(false);
    }
  });

  it("rejeita tipos errados", () => {
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: 90 }).success,
    ).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, nome: 1 }).success,
    ).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, descricao: null }).success,
    ).toBe(false);
    expect(
      criarServicoSchema.safeParse({ ...minimo, duracaoMinutos: "120" })
        .success,
    ).toBe(false);
  });

  it("valida o formato do preço e deixa valor/precisão para o domain", () => {
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: "90" }).success,
    ).toBe(true);
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: "90.5" }).success,
    ).toBe(true);
    // Mais de 2 casas e negativo são regra de negócio (422), não de borda.
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: "10.123" }).success,
    ).toBe(true);
    expect(
      criarServicoSchema.safeParse({ ...minimo, preco: "-10.00" }).success,
    ).toBe(true);
    for (const preco of ["abc", "1,50", "90.00.0", ""]) {
      expect(criarServicoSchema.safeParse({ ...minimo, preco }).success).toBe(
        false,
      );
    }
  });

  it("exige duração inteira e deixa a faixa para o domain", () => {
    expect(
      criarServicoSchema.safeParse({ ...minimo, duracaoMinutos: 1.5 }).success,
    ).toBe(false);
    // Zero, negativo e acima de 1440 são regra de negócio (422).
    for (const duracaoMinutos of [0, -5, 1441]) {
      expect(
        criarServicoSchema.safeParse({ ...minimo, duracaoMinutos }).success,
      ).toBe(true);
    }
  });

  it("rejeita corpo vazio e campo imutável no PATCH", () => {
    expect(atualizarServicoSchema.safeParse({}).success).toBe(false);
    expect(atualizarServicoSchema.safeParse({ ativo: false }).success).toBe(
      false,
    );
    expect(
      atualizarServicoSchema.safeParse({ ativo: false, preco: "90.00" }).success,
    ).toBe(false);
    expect(atualizarServicoSchema.safeParse({ preco: "90.00" }).success).toBe(
      true,
    );
  });

  it("rejeita descrição nula no PATCH", () => {
    expect(
      atualizarServicoSchema.safeParse({ descricao: null }).success,
    ).toBe(false);
  });

  it("aceita e normaliza a query de listagem", () => {
    const resultado = listarServicosQuerySchema.safeParse({
      page: "2",
      limit: "10",
      ativo: "false",
      busca: "banho",
      ordenarPor: "preco",
      ordem: "desc",
    });

    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.page).toBe(2);
      expect(resultado.data.limit).toBe(10);
      expect(resultado.data.ativo).toBe(false);
      expect(resultado.data.ordenarPor).toBe("preco");
    }
  });

  it("rejeita categoria, query desconhecida e paginação fora da faixa", () => {
    expect(
      listarServicosQuerySchema.safeParse({ categoria: "banho" }).success,
    ).toBe(false);
    expect(listarServicosQuerySchema.safeParse({ filtro: "x" }).success).toBe(
      false,
    );
    expect(listarServicosQuerySchema.safeParse({ page: "0" }).success).toBe(
      false,
    );
    expect(listarServicosQuerySchema.safeParse({ limit: "101" }).success).toBe(
      false,
    );
    expect(
      listarServicosQuerySchema.safeParse({ ordenarPor: "peso" }).success,
    ).toBe(false);
    expect(
      listarServicosQuerySchema.safeParse({ ativo: "sim" }).success,
    ).toBe(false);
  });

  it("exige id inteiro positivo", () => {
    expect(idParamSchema.safeParse({ id: "7" }).success).toBe(true);
    expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);
  });

  it("exige ativo booleano no status", () => {
    expect(statusServicoSchema.safeParse({ ativo: false }).success).toBe(true);
    expect(statusServicoSchema.safeParse({}).success).toBe(false);
    expect(statusServicoSchema.safeParse({ ativo: "false" }).success).toBe(
      false,
    );
    expect(
      statusServicoSchema.safeParse({ ativo: true, motivo: "x" }).success,
    ).toBe(false);
  });
});
