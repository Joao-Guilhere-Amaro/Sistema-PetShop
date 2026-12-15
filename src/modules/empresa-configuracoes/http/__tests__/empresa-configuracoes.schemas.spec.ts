import { describe, expect, it } from "vitest";

import {
  atualizarConfiguracaoAgendamentoSchema,
  atualizarConfiguracaoReciboSchema,
  atualizarConfiguracaoSistemaSchema,
  atualizarEmpresaSchema,
  empresaQuerySchema,
  listarHorariosQuerySchema,
  substituirHorariosSchema,
} from "../empresa-configuracoes.schemas";

describe("Schemas HTTP de Empresa e configurações (forma → 400)", () => {
  it("aceita um PATCH completo de empresa", () => {
    expect(
      atualizarEmpresaSchema.safeParse({
        razaoSocial: "PetManager",
        nomeFantasia: null,
        cnpj: "11222333000181",
        inscricaoEstadual: null,
        email: "contato@petmanager.com",
        telefone: "82999990000",
        logradouro: "Rua das Flores",
        numero: "123",
        complemento: null,
        bairro: "Centro",
        cidade: "Maceió",
        uf: "AL",
        cep: "57020000",
      }).success,
    ).toBe(true);
  });

  it("recusa corpo vazio, campo desconhecido e campo imutável", () => {
    expect(atualizarEmpresaSchema.safeParse({}).success).toBe(false);
    expect(
      atualizarEmpresaSchema.safeParse({ id: 1, razaoSocial: "X" }).success,
    ).toBe(false);
    expect(
      atualizarEmpresaSchema.safeParse({ empresaId: 1 }).success,
    ).toBe(false);
  });

  it("recusa máscara em CNPJ, telefone e CEP", () => {
    expect(
      atualizarEmpresaSchema.safeParse({ cnpj: "11.222.333/0001-81" }).success,
    ).toBe(false);
    expect(
      atualizarEmpresaSchema.safeParse({ telefone: "(82) 99999-0000" }).success,
    ).toBe(false);
    expect(
      atualizarEmpresaSchema.safeParse({ cep: "57020-000" }).success,
    ).toBe(false);
  });

  it("recusa null em campo obrigatório e aceita null nos opcionais", () => {
    expect(
      atualizarEmpresaSchema.safeParse({ razaoSocial: null }).success,
    ).toBe(false);
    expect(atualizarEmpresaSchema.safeParse({ cnpj: null }).success).toBe(false);
    expect(
      atualizarEmpresaSchema.safeParse({ nomeFantasia: null, cep: null }).success,
    ).toBe(true);
  });

  it("aceita pelo menos um campo e valida os schemas das configurações", () => {
    expect(atualizarEmpresaSchema.safeParse({ email: null }).success).toBe(true);

    expect(
      atualizarConfiguracaoSistemaSchema.safeParse({ moeda: "usd" }).success,
    ).toBe(true);
    expect(
      atualizarConfiguracaoSistemaSchema.safeParse({ moeda: "BR" }).success,
    ).toBe(false);
    expect(
      atualizarConfiguracaoSistemaSchema.safeParse({ agendamento: {} }).success,
    ).toBe(false);
    expect(atualizarConfiguracaoSistemaSchema.safeParse({}).success).toBe(false);

    // Faixas são regra de domínio (422); a borda só exige inteiro.
    expect(
      atualizarConfiguracaoAgendamentoSchema.safeParse({
        duracaoPadraoMinutos: 0,
      }).success,
    ).toBe(true);
    expect(
      atualizarConfiguracaoAgendamentoSchema.safeParse({
        duracaoPadraoMinutos: 1.5,
      }).success,
    ).toBe(false);

    expect(
      atualizarConfiguracaoReciboSchema.safeParse({ cabecalho: null }).success,
    ).toBe(true);
    expect(
      atualizarConfiguracaoReciboSchema.safeParse({ exibirLogo: "true" })
        .success,
    ).toBe(false);
  });

  it("valida PUT de horários", () => {
    expect(substituirHorariosSchema.safeParse({ horarios: [] }).success).toBe(
      true,
    );
    expect(substituirHorariosSchema.safeParse({}).success).toBe(false);
    expect(
      substituirHorariosSchema.safeParse({
        horarios: [{ diaSemana: "SEGUNDA", aberto: true }],
      }).success,
    ).toBe(true);

    // Dia inválido é regra de domínio (422), não 400: o schema só exige string.
    expect(
      substituirHorariosSchema.safeParse({
        horarios: [{ diaSemana: "FERIADO", aberto: false }],
      }).success,
    ).toBe(true);

    expect(
      substituirHorariosSchema.safeParse({
        horarios: [{ aberto: true }],
      }).success,
    ).toBe(false);
    expect(
      substituirHorariosSchema.safeParse({
        horarios: [{ diaSemana: "SEGUNDA", aberto: true, extra: 1 }],
      }).success,
    ).toBe(false);
  });

  it("valida a query de horários e a query vazia", () => {
    expect(
      listarHorariosQuerySchema.safeParse({ diaSemana: "SEGUNDA" }).success,
    ).toBe(true);
    expect(
      listarHorariosQuerySchema.safeParse({ diaSemana: "FERIADO" }).success,
    ).toBe(false);
    expect(
      listarHorariosQuerySchema.parse({ aberto: "true" }).aberto,
    ).toBe(true);
    expect(
      listarHorariosQuerySchema.safeParse({ page: "1" }).success,
    ).toBe(false);

    expect(empresaQuerySchema.safeParse({}).success).toBe(true);
    expect(empresaQuerySchema.safeParse({ page: "1" }).success).toBe(false);
  });
});
