import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { criarClienteDeTeste } from "../../../../infra/prisma/test-database";
import { ConfiguracaoAgendamento } from "../../../configuracoes/domain/configuracao-agendamento.entity";
import { ConfiguracaoRecibo } from "../../../configuracoes/domain/configuracao-recibo.entity";
import { ConfiguracaoSistema } from "../../../configuracoes/domain/configuracao-sistema.entity";
import { Empresa } from "../../../empresa/domain/empresa.entity";
import type { EmpresaConfiguracoesDatabase } from "../database";
import { PrismaEmpresaConfiguracoesRepository } from "../prisma-empresa-configuracoes-repository";

const testDb = criarClienteDeTeste() as EmpresaConfiguracoesDatabase;
const repo = new PrismaEmpresaConfiguracoesRepository(testDb);

/** Remove as linhas das tabelas singleton e dos horários do banco de teste. */
async function limparTudo(): Promise<void> {
  await testDb.orm.public.HorarioFuncionamento.where((horario) =>
    horario.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoRecibo.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoAgendamento.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.ConfiguracaoSistema.where((configuracao) =>
    configuracao.id.gt(0),
  ).deleteAll();
  await testDb.orm.public.Empresa.where((empresa) =>
    empresa.id.gt(0),
  ).deleteAll();
}

async function semearEmpresa(): Promise<void> {
  await testDb.orm.public.Empresa.create({
    id: 1,
    razaoSocial: "PetManager Serviços Ltda",
    nomeFantasia: "PetManager",
    cnpj: "11222333000181",
    inscricaoEstadual: null,
    email: "contato@petmanager.com",
    telefone: "82999990000",
    logradouro: "Rua das Flores",
    numero: "123",
    complemento: null,
    bairro: "Centro",
    cidade: "Maceió",
    uf: "AL" as any,
    cep: "57020-000" as any,
  });
}

async function semearConfiguracoes(): Promise<void> {
  await testDb.orm.public.ConfiguracaoSistema.create({
    id: 1,
    nomeSistema: "PetManager",
    fusoHorario: "America/Maceio",
    moeda: "BRL" as any,
    tema: "SISTEMA",
    permiteVendaSemEstoque: false,
    alertaEstoqueBaixo: true,
    diasAlertaVencimento: 30,
  });
  await testDb.orm.public.ConfiguracaoAgendamento.create({
    id: 1,
    duracaoPadraoMinutos: 30,
    intervaloEntreAgendamentosMinutos: 0,
    antecedenciaMinimaMinutos: 0,
    diasAntecedenciaMaxima: 90,
    limiteCancelamentoHoras: 24,
    permiteEncaixe: true,
    confirmacaoAutomatica: false,
  });
  await testDb.orm.public.ConfiguracaoRecibo.create({
    id: 1,
    cabecalho: "PetManager — Banho e Tosa",
    rodape: "Obrigado pela preferência!",
    exibirLogo: true,
    exibirCnpj: true,
    exibirEndereco: true,
    exibirTelefone: true,
    observacoesPadrao: null,
  });
}

beforeEach(async () => {
  await limparTudo();
});

afterAll(async () => {
  await limparTudo();
  await testDb.close();
});

describe("PrismaEmpresaConfiguracoesRepository (integração)", () => {
  it("busca e atualiza a empresa única", async () => {
    expect(await repo.buscarEmpresa()).toBeNull();

    await semearEmpresa();
    const encontrada = await repo.buscarEmpresa();
    expect(encontrada).toBeInstanceOf(Empresa);
    expect(encontrada?.cnpj).toBe("11222333000181");
    expect(encontrada?.cep).toBe("57020000");

    const atualizada = new Empresa({
      ...encontrada!,
      razaoSocial: "PetManager Serviços ME",
      nomeFantasia: null,
      uf: "PE" as any,
      cep: "50000000" as any,
      updatedAt: new Date("2026-12-15T10:00:00.000Z"),
    });

    const salva = await repo.salvarEmpresa(atualizada);
    expect(salva.razaoSocial).toBe("PetManager Serviços ME");
    expect(salva.nomeFantasia).toBeNull();
    expect(salva.uf).toBe("PE");
    expect(salva.updatedAt.toISOString()).toBe(
      "2026-12-15T10:00:00.000Z",
    );

    const relida = await repo.buscarEmpresa();
    expect(relida?.razaoSocial).toBe("PetManager Serviços ME");
  });

  it("busca e atualiza as três configurações singleton", async () => {
    expect(await repo.buscarConfiguracaoSistema()).toBeNull();
    expect(await repo.buscarConfiguracaoAgendamento()).toBeNull();
    expect(await repo.buscarConfiguracaoRecibo()).toBeNull();

    await semearConfiguracoes();

    const sistema = await repo.buscarConfiguracaoSistema();
    expect(sistema).toBeInstanceOf(ConfiguracaoSistema);
    const sistemaSalvo = await repo.salvarConfiguracaoSistema(
      new ConfiguracaoSistema({
        ...sistema!,
        moeda: "USD" as any,
        diasAlertaVencimento: 45,
        updatedAt: new Date("2026-12-15T10:00:00.000Z"),
      }),
    );
    expect(sistemaSalvo.moeda).toBe("USD");
    expect(sistemaSalvo.diasAlertaVencimento).toBe(45);

    const agendamento = await repo.buscarConfiguracaoAgendamento();
    expect(agendamento).toBeInstanceOf(ConfiguracaoAgendamento);
    const agendamentoSalvo = await repo.salvarConfiguracaoAgendamento(
      new ConfiguracaoAgendamento({
        ...agendamento!,
        duracaoPadraoMinutos: 60,
        updatedAt: new Date("2026-12-15T10:00:00.000Z"),
      }),
    );
    expect(agendamentoSalvo.duracaoPadraoMinutos).toBe(60);

    const recibo = await repo.buscarConfiguracaoRecibo();
    expect(recibo).toBeInstanceOf(ConfiguracaoRecibo);
    const reciboSalvo = await repo.salvarConfiguracaoRecibo(
      new ConfiguracaoRecibo({
        ...recibo!,
        cabecalho: null,
        exibirLogo: false,
        updatedAt: new Date("2026-12-15T10:00:00.000Z"),
      }),
    );
    expect(reciboSalvo.cabecalho).toBeNull();
    expect(reciboSalvo.exibirLogo).toBe(false);
  });

  it("substitui a lista de horários e filtra", async () => {
    const substituidos = await repo.substituirHorarios([
      {
        diaSemana: "SEGUNDA",
        aberto: true,
        abertura: "08:00",
        fechamento: "18:00",
      },
      {
        diaSemana: "DOMINGO",
        aberto: false,
        abertura: null,
        fechamento: null,
      },
    ]);

    expect(substituidos).toHaveLength(2);

    const segunda = await repo.listarHorarios({ diaSemana: "SEGUNDA" });
    expect(segunda).toHaveLength(1);
    expect(segunda[0]?.abertura).toBe("08:00");

    const fechados = await repo.listarHorarios({ aberto: false });
    expect(fechados).toHaveLength(1);
    expect(fechados[0]?.diaSemana).toBe("DOMINGO");

    await expect(repo.substituirHorarios([])).resolves.toEqual([]);
    await expect(repo.listarHorarios({})).resolves.toEqual([]);
  });

  it("faz rollback da lista inteira quando um item viola o CHECK", async () => {
    await repo.substituirHorarios([
      {
        diaSemana: "SEGUNDA",
        aberto: true,
        abertura: "08:00",
        fechamento: "18:00",
      },
    ]);

    await expect(
      repo.substituirHorarios([
        {
          diaSemana: "SEGUNDA",
          aberto: true,
          abertura: "18:00",
          fechamento: "08:00",
        },
      ]),
    ).rejects.toBeTruthy();

    const restantes = await repo.listarHorarios({});
    expect(restantes).toHaveLength(1);
    expect(restantes[0]?.abertura).toBe("08:00");
  });
});
