import type { Request, Response } from "express";
import { beforeEach, describe, expect, it } from "vitest";

import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { ConfiguracaoSistema, type ConfiguracaoSistemaData } from "../../../configuracoes/domain/configuracao-sistema.entity";
import { Empresa, type EmpresaData } from "../../../empresa/domain/empresa.entity";
import { EmpresaConfiguracoesRepositorioEmMemoria } from "../../application/__tests__/repositorio-em-memoria";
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
} from "../../application/use-cases";
import { EmpresaNaoConfiguradaError } from "../../domain/errors";
import { EmpresaConfiguracoesController } from "../empresa-configuracoes.controller";

interface RespostaFake {
  statusCode: number;
  body: unknown;
  status(codigo: number): RespostaFake;
  json(corpo: unknown): RespostaFake;
}

function respostaFake(): RespostaFake {
  return {
    statusCode: 0,
    body: undefined,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(corpo) {
      this.body = corpo;
      return this;
    },
  };
}

function requisicaoFake(
  dados: { body?: unknown; query?: unknown; params?: unknown } = {},
): Request {
  return {
    body: dados.body ?? {},
    query: dados.query ?? {},
    params: dados.params ?? {},
  } as Request;
}

function empresaValida(): Empresa {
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
    createdAt: new Date("2026-12-14T12:00:00.000Z"),
    updatedAt: new Date("2026-12-14T12:00:00.000Z"),
  });
}

function sistemaValido(): ConfiguracaoSistema {
  return new ConfiguracaoSistema({
    id: 1,
    nomeSistema: "PetManager",
    fusoHorario: "America/Maceio",
    moeda: "BRL" as ConfiguracaoSistemaData["moeda"],
    tema: "SISTEMA",
    permiteVendaSemEstoque: false,
    alertaEstoqueBaixo: true,
    diasAlertaVencimento: 30,
    createdAt: new Date("2026-12-14T12:00:00.000Z"),
    updatedAt: new Date("2026-12-14T12:00:00.000Z"),
  });
}

describe("EmpresaConfiguracoesController", () => {
  let repo: EmpresaConfiguracoesRepositorioEmMemoria;
  let controller: EmpresaConfiguracoesController;

  beforeEach(() => {
    const clock: Clock = {
      agora: () => new Date("2026-12-14T18:00:00.000Z"),
    };
    repo = new EmpresaConfiguracoesRepositorioEmMemoria(clock);
    controller = new EmpresaConfiguracoesController(
      new ObterEmpresa(repo),
      new AtualizarEmpresa(repo, clock),
      new ObterConfiguracaoSistema(repo),
      new AtualizarConfiguracaoSistema(repo, clock),
      new ObterConfiguracaoAgendamento(repo),
      new AtualizarConfiguracaoAgendamento(repo, clock),
      new ObterConfiguracaoRecibo(repo),
      new AtualizarConfiguracaoRecibo(repo, clock),
      new ListarHorariosFuncionamento(repo),
      new SubstituirHorariosFuncionamento(repo),
    );
  });

  it("GET /empresa devolve o envelope de sucesso", async () => {
    await repo.salvarEmpresa(empresaValida());
    const res = respostaFake();

    await controller.obterEmpresaHandler(requisicaoFake(), res as unknown as Response);

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      message: "Empresa encontrada.",
      data: { cnpj: "11222333000181", cep: "57020-000" },
    });
  });

  it("GET /empresa propaga o 404 de instalação não configurada", async () => {
    await expect(
      controller.obterEmpresaHandler(
        requisicaoFake(),
        respostaFake() as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(EmpresaNaoConfiguradaError);
  });

  it("PATCH /empresa recusa máscara antes de chamar o caso de uso", async () => {
    await repo.salvarEmpresa(empresaValida());
    const res = respostaFake();

    await controller.atualizarEmpresaHandler(
      requisicaoFake({ body: { cnpj: "11.222.333/0001-81" } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("PATCH /empresa atualiza e devolve mensagem", async () => {
    await repo.salvarEmpresa(empresaValida());
    const res = respostaFake();

    await controller.atualizarEmpresaHandler(
      requisicaoFake({ body: { razaoSocial: "  Nova Razão  " } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      message: "Empresa atualizada com sucesso.",
      data: { razaoSocial: "Nova Razão" },
    });
  });

  it("GET /horarios-funcionamento devolve lista sem mensagem", async () => {
    const res = respostaFake();

    await controller.listarHorariosHandler(requisicaoFake(), res as unknown as Response);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, data: [] });
  });

  it("PUT /horarios-funcionamento vazio limpa e devolve mensagem", async () => {
    await repo.substituirHorarios([
      {
        diaSemana: "SEGUNDA",
        aberto: true,
        abertura: "08:00",
        fechamento: "18:00",
      },
    ]);
    const res = respostaFake();

    await controller.substituirHorariosHandler(
      requisicaoFake({ body: { horarios: [] } }),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      data: [],
      message:
        "Horários de funcionamento removidos; nenhum dia cadastrado.",
    });
  });

  it("PUT /horarios-funcionamento propaga o 422 de dia inválido", async () => {
    await expect(
      controller.substituirHorariosHandler(
        requisicaoFake({
          body: {
            horarios: [{ diaSemana: "FERIADO", aberto: false }],
          },
        }),
        respostaFake() as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(ValorInvalidoError);
  });

  it("GET /configuracoes devolve o singleton", async () => {
    await repo.salvarConfiguracaoSistema(sistemaValido());
    const res = respostaFake();

    await controller.obterConfiguracaoSistemaHandler(
      requisicaoFake(),
      res as unknown as Response,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      message: "Configurações encontradas.",
      data: { nomeSistema: "PetManager", moeda: "BRL" },
    });
  });
});
