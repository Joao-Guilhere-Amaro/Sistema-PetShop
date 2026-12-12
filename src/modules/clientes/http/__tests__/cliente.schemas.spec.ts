import { describe, expect, it } from "vitest";

import {
  atualizarClienteSchema,
  clienteIdParamSchema,
  criarClienteSchema,
  listarClientesQuerySchema,
  statusClienteSchema,
} from "../cliente.schemas";

const corpoMinimo = { nome: "Marina Souza", telefone: "82999123401" };

describe("Schemas HTTP de Clientes (forma e formato → 400)", () => {
  it("aceita a criação mínima", () => {
    expect(criarClienteSchema.safeParse(corpoMinimo).success).toBe(true);
  });

  it("rejeita criação sem nome ou telefone", () => {
    expect(criarClienteSchema.safeParse({ nome: "Marina" }).success).toBe(false);
    expect(
      criarClienteSchema.safeParse({ telefone: "82999123401" }).success,
    ).toBe(false);
  });

  it("rejeita corpo vazio no PATCH", () => {
    const resultado = atualizarClienteSchema.safeParse({});

    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.message).toContain("ao menos um campo");
    }
  });

  it("rejeita campo desconhecido no POST e no PATCH", () => {
    expect(
      criarClienteSchema.safeParse({ ...corpoMinimo, empresaId: 1 }).success,
    ).toBe(false);
    expect(
      criarClienteSchema.safeParse({ ...corpoMinimo, ativo: true }).success,
    ).toBe(false);
    expect(
      atualizarClienteSchema.safeParse({ empresaId: 1 }).success,
    ).toBe(false);
  });

  it("rejeita telefone, CPF/CNPJ e CEP com máscara", () => {
    expect(
      criarClienteSchema.safeParse({
        ...corpoMinimo,
        telefone: "(82) 99912-3401",
      }).success,
    ).toBe(false);

    expect(
      criarClienteSchema.safeParse({
        ...corpoMinimo,
        cpfCnpj: "529.982.247-25",
      }).success,
    ).toBe(false);

    expect(
      criarClienteSchema.safeParse({ ...corpoMinimo, cep: "57020-000" }).success,
    ).toBe(false);
  });

  it("deixa nome curto e e-mail inválido para o domain (422)", () => {
    expect(
      criarClienteSchema.safeParse({ ...corpoMinimo, nome: "A" }).success,
    ).toBe(true);
    expect(
      criarClienteSchema.safeParse({
        ...corpoMinimo,
        email: "marina.pet.com",
      }).success,
    ).toBe(true);
  });

  it("rejeita endereço acima dos limites propostos", () => {
    expect(
      criarClienteSchema.safeParse({
        ...corpoMinimo,
        logradouro: "x".repeat(256),
      }).success,
    ).toBe(false);
    expect(
      criarClienteSchema.safeParse({
        ...corpoMinimo,
        observacoes: "x".repeat(1001),
      }).success,
    ).toBe(false);
  });

  it("aceita e normaliza a query de listagem", () => {
    const resultado = listarClientesQuerySchema.safeParse({
      page: "2",
      limit: "10",
      ativo: "true",
      busca: "marina",
      ordenarPor: "nome",
      ordem: "desc",
    });

    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.page).toBe(2);
      expect(resultado.data.limit).toBe(10);
      expect(resultado.data.ativo).toBe(true);
    }
  });

  it("rejeita query desconhecida, paginação fora da faixa e ordenação inválida", () => {
    expect(
      listarClientesQuerySchema.safeParse({ filtro: "x" }).success,
    ).toBe(false);
    expect(listarClientesQuerySchema.safeParse({ page: "0" }).success).toBe(
      false,
    );
    expect(listarClientesQuerySchema.safeParse({ limit: "101" }).success).toBe(
      false,
    );
    expect(
      listarClientesQuerySchema.safeParse({ ordenarPor: "cpf" }).success,
    ).toBe(false);
    expect(
      listarClientesQuerySchema.safeParse({ criadoDe: "ontem" }).success,
    ).toBe(false);
  });

  it("exige id inteiro positivo", () => {
    expect(clienteIdParamSchema.safeParse({ id: "42" }).success).toBe(true);
    expect(clienteIdParamSchema.safeParse({ id: "0" }).success).toBe(false);
    expect(clienteIdParamSchema.safeParse({ id: "abc" }).success).toBe(false);
  });

  it("exige ativo booleano no status", () => {
    expect(statusClienteSchema.safeParse({ ativo: false }).success).toBe(true);
    expect(statusClienteSchema.safeParse({}).success).toBe(false);
    expect(statusClienteSchema.safeParse({ ativo: "false" }).success).toBe(
      false,
    );
  });
});
