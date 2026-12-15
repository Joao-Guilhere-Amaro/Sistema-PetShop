import { beforeEach, describe, expect, it } from "vitest";

import type { Clock } from "../../../../domain/shared/clock";
import {
  CnpjInvalidoError,
  EmailInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  ConfiguracaoAgendamento,
  type ConfiguracaoAgendamentoData,
} from "../../../configuracoes/domain/configuracao-agendamento.entity";
import {
  ConfiguracaoRecibo,
  type ConfiguracaoReciboData,
} from "../../../configuracoes/domain/configuracao-recibo.entity";
import {
  ConfiguracaoSistema,
  type ConfiguracaoSistemaData,
} from "../../../configuracoes/domain/configuracao-sistema.entity";
import { Empresa, type EmpresaData } from "../../../empresa/domain/empresa.entity";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
  EmpresaNaoConfiguradaError,
} from "../../domain/errors";
import {
  AtualizarConfiguracaoAgendamento,
  AtualizarConfiguracaoRecibo,
  AtualizarConfiguracaoSistema,
  AtualizarEmpresa,
  ListarHorariosFuncionamento,
  ObterConfiguracaoAgendamento,
  ObterConfiguracaoRecibo,
  ObterConfiguracaoSistema,
  ObterEmpresa,
  SubstituirHorariosFuncionamento,
} from "../use-cases";
import { EmpresaConfiguracoesRepositorioEmMemoria } from "./repositorio-em-memoria";

const CRIADO_EM = new Date("2026-12-14T12:00:00.000Z");
const ATUALIZADO_EM = new Date("2026-12-14T18:00:00.000Z");

function empresaValida(overrides: Partial<EmpresaData> = {}): Empresa {
  return new Empresa({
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
    cep: "57020000" as any,
    createdAt: CRIADO_EM,
    updatedAt: CRIADO_EM,
    ...overrides,
  });
}

function sistemaValido(
  overrides: Partial<ConfiguracaoSistemaData> = {},
): ConfiguracaoSistema {
  return new ConfiguracaoSistema({
    id: 1,
    nomeSistema: "PetManager",
    fusoHorario: "America/Maceio",
    moeda: "BRL" as any,
    tema: "SISTEMA",
    permiteVendaSemEstoque: false,
    alertaEstoqueBaixo: true,
    diasAlertaVencimento: 30,
    createdAt: CRIADO_EM,
    updatedAt: CRIADO_EM,
    ...overrides,
  });
}

function agendamentoValido(
  overrides: Partial<ConfiguracaoAgendamentoData> = {},
): ConfiguracaoAgendamento {
  return new ConfiguracaoAgendamento({
    id: 1,
    duracaoPadraoMinutos: 30,
    intervaloEntreAgendamentosMinutos: 0,
    antecedenciaMinimaMinutos: 0,
    diasAntecedenciaMaxima: 90,
    limiteCancelamentoHoras: 24,
    permiteEncaixe: true,
    confirmacaoAutomatica: false,
    createdAt: CRIADO_EM,
    updatedAt: CRIADO_EM,
    ...overrides,
  });
}

function reciboValido(
  overrides: Partial<ConfiguracaoReciboData> = {},
): ConfiguracaoRecibo {
  return new ConfiguracaoRecibo({
    id: 1,
    cabecalho: "PetManager — Banho e Tosa",
    rodape: "Obrigado pela preferência!",
    exibirLogo: true,
    exibirCnpj: true,
    exibirEndereco: true,
    exibirTelefone: true,
    observacoesPadrao: null,
    createdAt: CRIADO_EM,
    updatedAt: CRIADO_EM,
    ...overrides,
  });
}

describe("Empresa e configurações — use cases", () => {
  let repo: EmpresaConfiguracoesRepositorioEmMemoria;
  let obterEmpresa: ObterEmpresa;
  let atualizarEmpresa: AtualizarEmpresa;
  let obterSistema: ObterConfiguracaoSistema;
  let atualizarSistema: AtualizarConfiguracaoSistema;
  let obterAgendamento: ObterConfiguracaoAgendamento;
  let atualizarAgendamento: AtualizarConfiguracaoAgendamento;
  let obterRecibo: ObterConfiguracaoRecibo;
  let atualizarRecibo: AtualizarConfiguracaoRecibo;
  let listarHorarios: ListarHorariosFuncionamento;
  let substituirHorarios: SubstituirHorariosFuncionamento;

  beforeEach(() => {
    const clock: Clock = { agora: () => new Date(ATUALIZADO_EM.getTime()) };
    repo = new EmpresaConfiguracoesRepositorioEmMemoria(clock);
    obterEmpresa = new ObterEmpresa(repo);
    atualizarEmpresa = new AtualizarEmpresa(repo, clock);
    obterSistema = new ObterConfiguracaoSistema(repo);
    atualizarSistema = new AtualizarConfiguracaoSistema(repo, clock);
    obterAgendamento = new ObterConfiguracaoAgendamento(repo);
    atualizarAgendamento = new AtualizarConfiguracaoAgendamento(repo, clock);
    obterRecibo = new ObterConfiguracaoRecibo(repo);
    atualizarRecibo = new AtualizarConfiguracaoRecibo(repo, clock);
    listarHorarios = new ListarHorariosFuncionamento(repo);
    substituirHorarios = new SubstituirHorariosFuncionamento(repo);
  });

  describe("Empresa", () => {
    it("devolve 404 quando a linha única não existe", async () => {
      await expect(obterEmpresa.executar()).rejects.toBeInstanceOf(
        EmpresaNaoConfiguradaError,
      );
      await expect(atualizarEmpresa.executar({ razaoSocial: "Nova" }))
        .rejects.toBeInstanceOf(EmpresaNaoConfiguradaError);
    });

    it("projeta a empresa sem id/createdAt e com CEP formatado", async () => {
      await repo.salvarEmpresa(empresaValida());

      const saida = await obterEmpresa.executar();

      expect(saida).not.toHaveProperty("id");
      expect(saida).not.toHaveProperty("createdAt");
      expect(saida.cnpj).toBe("11222333000181");
      expect(saida.cep).toBe("57020-000");
      expect(saida.updatedAt).toBe(CRIADO_EM.toISOString());
    });

    it("atualiza e normaliza os campos enviados", async () => {
      await repo.salvarEmpresa(empresaValida());

      const saida = await atualizarEmpresa.executar({
        razaoSocial: "  Nova Razão Social  ",
        nomeFantasia: null,
        email: "  NOVO@EXEMPLO.COM ",
        telefone: "11999999999",
        uf: "pe",
        cep: "50000000",
      });

      expect(saida.razaoSocial).toBe("Nova Razão Social");
      expect(saida.nomeFantasia).toBeNull();
      expect(saida.email).toBe("novo@exemplo.com");
      expect(saida.telefone).toBe("11999999999");
      expect(saida.uf).toBe("PE");
      expect(saida.cep).toBe("50000-000");
      expect(saida.updatedAt).toBe(ATUALIZADO_EM.toISOString());
    });

    it("rejeita CNPJ e e-mail inválidos", async () => {
      await repo.salvarEmpresa(empresaValida());

      await expect(
        atualizarEmpresa.executar({ cnpj: "11222333000199" }),
      ).rejects.toBeInstanceOf(CnpjInvalidoError);

      await expect(
        atualizarEmpresa.executar({ email: "sem-arroba" }),
      ).rejects.toBeInstanceOf(EmailInvalidoError);
    });

    it("rejeita corpo vazio", async () => {
      await repo.salvarEmpresa(empresaValida());

      await expect(atualizarEmpresa.executar({})).rejects.toBeInstanceOf(
        AtualizacaoVaziaError,
      );
    });
  });

  describe("Configuração do sistema", () => {
    it("devolve 404 quando o singleton não existe", async () => {
      await expect(obterSistema.executar()).rejects.toBeInstanceOf(
        ConfiguracaoNaoEncontradaError,
      );
    });

    it("atualiza e normaliza os campos", async () => {
      await repo.salvarConfiguracaoSistema(sistemaValido());

      const saida = await atualizarSistema.executar({
        nomeSistema: "  PetShop  ",
        moeda: "usd",
        diasAlertaVencimento: 45,
      });

      expect(saida.nomeSistema).toBe("PetShop");
      expect(saida.moeda).toBe("USD");
      expect(saida.diasAlertaVencimento).toBe(45);
      expect(saida.updatedAt).toBe(ATUALIZADO_EM.toISOString());
    });

    it("rejeita fuso inválido e faixa de dias", async () => {
      await repo.salvarConfiguracaoSistema(sistemaValido());

      await expect(
        atualizarSistema.executar({ fusoHorario: "Marte/Olympus" }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);

      await expect(
        atualizarSistema.executar({ diasAlertaVencimento: 366 }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("Configuração de agendamento", () => {
    it("devolve 404 quando o singleton não existe", async () => {
      await expect(obterAgendamento.executar()).rejects.toBeInstanceOf(
        ConfiguracaoNaoEncontradaError,
      );
    });

    it("atualiza os campos e rejeita faixas inválidas", async () => {
      await repo.salvarConfiguracaoAgendamento(agendamentoValido());

      const saida = await atualizarAgendamento.executar({
        duracaoPadraoMinutos: 60,
        limiteCancelamentoHoras: 48,
      });
      expect(saida.duracaoPadraoMinutos).toBe(60);
      expect(saida.limiteCancelamentoHoras).toBe(48);

      await expect(
        atualizarAgendamento.executar({ duracaoPadraoMinutos: 0 }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
      await expect(
        atualizarAgendamento.executar({ limiteCancelamentoHoras: 721 }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("Configuração de recibo", () => {
    it("devolve 404 quando o singleton não existe", async () => {
      await expect(obterRecibo.executar()).rejects.toBeInstanceOf(
        ConfiguracaoNaoEncontradaError,
      );
    });

    it("atualiza textos e limpa com null", async () => {
      await repo.salvarConfiguracaoRecibo(reciboValido());

      const saida = await atualizarRecibo.executar({
        cabecalho: "   ",
        exibirLogo: false,
      });

      expect(saida.cabecalho).toBeNull();
      expect(saida.exibirLogo).toBe(false);

      await expect(
        atualizarRecibo.executar({ rodape: "x".repeat(501) }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });
  });

  describe("Horários de funcionamento", () => {
    it("começa vazio e devolve lista vazia", async () => {
      await expect(listarHorarios.executar()).resolves.toEqual([]);
    });

    it("substitui a lista e devolve na ordem canônica", async () => {
      const saida = await substituirHorarios.executar({
        horarios: [
          {
            diaSemana: "DOMINGO",
            aberto: false,
            abertura: null,
            fechamento: null,
          },
          {
            diaSemana: "SEGUNDA",
            aberto: true,
            abertura: "08:00",
            fechamento: "18:00",
          },
        ],
      });

      expect(saida.map((horario) => horario.diaSemana)).toEqual([
        "SEGUNDA",
        "DOMINGO",
      ]);
      expect(saida[0]).toEqual({
        diaSemana: "SEGUNDA",
        aberto: true,
        abertura: "08:00",
        fechamento: "18:00",
      });
      expect(saida[1].abertura).toBeNull();
    });

    it("filtra por dia e por aberto", async () => {
      await substituirHorarios.executar({
        horarios: [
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
        ],
      });

      const segunda = await listarHorarios.executar({
        diaSemana: "SEGUNDA",
      });
      expect(segunda).toHaveLength(1);
      expect(segunda[0].diaSemana).toBe("SEGUNDA");

      const fechados = await listarHorarios.executar({ aberto: false });
      expect(fechados).toHaveLength(1);
      expect(fechados[0].diaSemana).toBe("DOMINGO");
    });

    it("lista vazia limpa todos os dias", async () => {
      await substituirHorarios.executar({
        horarios: [
          {
            diaSemana: "SEGUNDA",
            aberto: true,
            abertura: "08:00",
            fechamento: "18:00",
          },
        ],
      });

      await expect(
        substituirHorarios.executar({ horarios: [] }),
      ).resolves.toEqual([]);
      await expect(listarHorarios.executar()).resolves.toEqual([]);
    });

    it("rejeita dia duplicado, formato inválido e fim anterior", async () => {
      await expect(
        substituirHorarios.executar({
          horarios: [
            {
              diaSemana: "SEGUNDA",
              aberto: true,
              abertura: "08:00",
              fechamento: "12:00",
            },
            {
              diaSemana: "SEGUNDA",
              aberto: true,
              abertura: "14:00",
              fechamento: "18:00",
            },
          ],
        }),
      ).rejects.toMatchObject({ campo: "horarios[1].diaSemana" });

      await expect(
        substituirHorarios.executar({
          horarios: [
            {
              diaSemana: "SEGUNDA",
              aberto: true,
              abertura: "8:00",
              fechamento: "18:00",
            },
          ],
        }),
      ).rejects.toMatchObject({ campo: "horarios[0].abertura" });

      await expect(
        substituirHorarios.executar({
          horarios: [
            {
              diaSemana: "SEGUNDA",
              aberto: true,
              abertura: "18:00",
              fechamento: "08:00",
            },
          ],
        }),
      ).rejects.toMatchObject({ campo: "horarios[0].fechamento" });
    });

    it("rejeita dia fechado com horário e dia aberto sem horário", async () => {
      await expect(
        substituirHorarios.executar({
          horarios: [
            {
              diaSemana: "DOMINGO",
              aberto: false,
              abertura: "08:00",
              fechamento: null,
            },
          ],
        }),
      ).rejects.toMatchObject({ campo: "horarios[0].abertura" });

      await expect(
        substituirHorarios.executar({
          horarios: [{ diaSemana: "SEGUNDA", aberto: true }],
        }),
      ).rejects.toMatchObject({ campo: "horarios[0].abertura" });
    });
  });
});
