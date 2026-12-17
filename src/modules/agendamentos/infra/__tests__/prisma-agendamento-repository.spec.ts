import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { criarClienteDeTeste } from "../../../../infra/prisma/test-database";
import {
  AgendamentoConflitoHorarioError,
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
  BloqueioAgendaConflitoHorarioError,
} from "../../domain/errors";
import type { AgendamentoCriacao } from "../../application/ports/agendamento-repository";
import type { AgendamentosDatabase } from "../database";
import { PrismaAgendamentoRepository } from "../prisma-agendamento-repository";
import { PrismaBloqueioAgendaRepository } from "../prisma-bloqueio-agenda-repository";
import { PrismaConfiguracaoDaAgendaRepository } from "../prisma-configuracao-da-agenda-repository";
import { PrismaReferenciasDoAgendamentoRepository } from "../prisma-referencias-do-agendamento-repository";

const testDb = criarClienteDeTeste() as AgendamentosDatabase;
const agendamentos = new PrismaAgendamentoRepository(testDb);
const bloqueios = new PrismaBloqueioAgendaRepository(testDb);
const referencias = new PrismaReferenciasDoAgendamentoRepository(testDb);
const configuracao = new PrismaConfiguracaoDaAgendaRepository(testDb);

const marcador = `ag${Date.now().toString(36)}${Math.random()
  .toString(36)
  .slice(2, 6)}`;

let clienteId: number;
let animalId: number;
let funcionarioId: number;
let funcionarioInativoId: number;
let servicoId: number;
let servico2Id: number;

const criadosAgendamentos: number[] = [];
const criadosBloqueios: number[] = [];

async function limparMovimentos(): Promise<void> {
  if (criadosAgendamentos.length > 0) {
    await testDb.orm.public.AgendamentoServico.where((item) =>
      item.agendamentoId.in(criadosAgendamentos),
    ).deleteAll();
    await testDb.orm.public.Agendamento.where((agendamento) =>
      agendamento.id.in(criadosAgendamentos),
    ).deleteAll();
    criadosAgendamentos.length = 0;
  }
  if (criadosBloqueios.length > 0) {
    await testDb.orm.public.BloqueioAgenda.where((bloqueio) =>
      bloqueio.id.in(criadosBloqueios),
    ).deleteAll();
    criadosBloqueios.length = 0;
  }
}

function dados(
  overrides: Partial<AgendamentoCriacao> = {},
): AgendamentoCriacao {
  return {
    clienteId,
    animalId,
    funcionarioId,
    inicio: new Date("2030-01-15T13:00:00.000Z"),
    fim: new Date("2030-01-15T14:00:00.000Z"),
    status: "AGENDADO",
    observacoes: null,
    itens: [
      {
        servicoId,
        precoAplicado: "90.00",
        duracaoMinutos: 60,
      },
    ],
    ...overrides,
  };
}

async function criar(overrides: Partial<AgendamentoCriacao> = {}) {
  const agendamento = await agendamentos.criar(dados(overrides));
  criadosAgendamentos.push(agendamento.id);
  return agendamento;
}

beforeAll(async () => {
  const cliente = await testDb.orm.public.Cliente.create({
    nome: `${marcador} Tutor`,
    telefone: "82999123401",
    whatsapp: false,
    ativo: true,
  });
  clienteId = cliente.id;

  const animal = await testDb.orm.public.Animal.create({
    nome: `${marcador} Rex`,
    especie: "CACHORRO",
    clienteId,
    ativo: true,
  });
  animalId = animal.id;

  const funcionario = await testDb.orm.public.Funcionario.create({
    nome: `${marcador} Profissional`,
    ativo: true,
  });
  funcionarioId = funcionario.id;

  const funcionarioInativo = await testDb.orm.public.Funcionario.create({
    nome: `${marcador} Inativo`,
    ativo: false,
  });
  funcionarioInativoId = funcionarioInativo.id;

  const servico = await testDb.orm.public.Servico.create({
    nome: `${marcador} Banho`,
    descricao: "Banho de teste.",
    preco: "90.00",
    duracaoMinutos: 60,
    ativo: true,
  });
  servicoId = servico.id;

  const servico2 = await testDb.orm.public.Servico.create({
    nome: `${marcador} Tosa`,
    descricao: "Tosa de teste.",
    preco: "50.00",
    duracaoMinutos: 30,
    ativo: true,
  });
  servico2Id = servico2.id;
});

beforeEach(async () => {
  await limparMovimentos();
});

afterAll(async () => {
  await limparMovimentos();
  await testDb.orm.public.Servico.where((servico) =>
    servico.id.in([servicoId, servico2Id]),
  ).deleteAll();
  await testDb.orm.public.Animal.where((animal) =>
    animal.id.eq(animalId),
  ).deleteAll();
  await testDb.orm.public.Cliente.where((cliente) =>
    cliente.id.eq(clienteId),
  ).deleteAll();
  await testDb.orm.public.Funcionario.where((funcionario) =>
    funcionario.id.in([funcionarioId, funcionarioInativoId]),
  ).deleteAll();
  await testDb.close();
});

describe("PrismaAgendamentoRepository (integração)", () => {
  it("cria com itens e busca por id, traduzindo o snapshot", async () => {
    const criado = await criar({
      observacoes: "  Recado  ",
      itens: [
        { servicoId, precoAplicado: "90.00", duracaoMinutos: 60 },
        { servicoId: servico2Id, precoAplicado: "50.00", duracaoMinutos: 30 },
      ],
    });

    expect(criado.id).toBeGreaterThan(0);
    expect(criado.observacoes).toBe("  Recado  ");
    expect(criado.itens).toHaveLength(2);
    expect(criado.itens.map((item) => item.servicoId)).toEqual([
      servicoId,
      servico2Id,
    ]);
    expect(criado.itens.map((item) => String(item.precoAplicado))).toEqual([
      "90.00",
      "50.00",
    ]);

    const encontrado = await agendamentos.buscarPorId(criado.id);
    expect(encontrado?.itens).toHaveLength(2);
    expect(encontrado?.createdAt).toBeInstanceOf(Date);
    expect(await agendamentos.buscarPorId(9_999_999)).toBeNull();
  });

  it("lista com filtros de período/funcionário/status, ordem e paginação", async () => {
    const primeiro = await criar({
      inicio: new Date("2030-01-15T13:00:00.000Z"),
      fim: new Date("2030-01-15T14:00:00.000Z"),
    });
    const segundo = await criar({
      inicio: new Date("2030-01-15T15:00:00.000Z"),
      fim: new Date("2030-01-15T16:00:00.000Z"),
    });
    await agendamentos.alterarStatus(
      segundo.id,
      { status: "CONFIRMADO" },
      "AGENDADO",
    );

    const filtrados = await agendamentos.listar({
      funcionarioId,
      de: new Date("2030-01-15T00:00:00.000Z"),
      ate: new Date("2030-01-15T23:59:59.000Z"),
      page: 1,
      limit: 20,
      ordenarPor: "inicio",
      ordem: "asc",
    });
    expect(filtrados.itens.map((item) => item.id)).toEqual([
      primeiro.id,
      segundo.id,
    ]);

    const confirmados = await agendamentos.listar({
      funcionarioId,
      status: "CONFIRMADO",
      page: 1,
      limit: 20,
      ordenarPor: "inicio",
      ordem: "asc",
    });
    expect(confirmados.itens.map((item) => item.id)).toEqual([segundo.id]);

    const pagina2 = await agendamentos.listar({
      funcionarioId,
      page: 2,
      limit: 1,
      ordenarPor: "inicio",
      ordem: "asc",
    });
    expect(pagina2.itens.map((item) => item.id)).toEqual([segundo.id]);
  });

  it("atualiza parcialmente e substitui itens em transação", async () => {
    const criado = await criar();
    const atualizado = await agendamentos.atualizar(criado.id, {
      inicio: new Date("2030-01-15T17:00:00.000Z"),
      fim: new Date("2030-01-15T17:30:00.000Z"),
      observacoes: "Alterado",
      itens: [
        {
          servicoId: servico2Id,
          precoAplicado: "50.00",
          duracaoMinutos: 30,
        },
      ],
    });

    expect(atualizado?.inicio.toISOString()).toBe(
      "2030-01-15T17:00:00.000Z",
    );
    expect(atualizado?.fim.toISOString()).toBe("2030-01-15T17:30:00.000Z");
    expect(atualizado?.observacoes).toBe("Alterado");
    expect(atualizado?.itens.map((item) => item.servicoId)).toEqual([
      servico2Id,
    ]);
    expect(
      await agendamentos.atualizar(9_999_999, { observacoes: "x" }),
    ).toBeNull();
  });

  it("altera status gravando cancelamento e devolve itens", async () => {
    const criado = await criar();
    const cancelado = await agendamentos.alterarStatus(
      criado.id,
      {
        status: "CANCELADO",
        canceladoEm: new Date("2030-01-15T14:05:00.000Z"),
        motivoCancelamento: "Cliente desmarcou.",
      },
      "AGENDADO",
    );

    expect(cancelado?.status).toBe("CANCELADO");
    expect(cancelado?.motivoCancelamento).toBe("Cliente desmarcou.");
    expect(cancelado?.canceladoEm?.toISOString()).toBe(
      "2030-01-15T14:05:00.000Z",
    );
    expect(cancelado?.itens).toHaveLength(1);
    expect(
      await agendamentos.alterarStatus(
        9_999_999,
        { status: "CONFIRMADO" },
        "AGENDADO",
      ),
    ).toBeNull();
  });

  it("lista ocupados no intervalo e rejeita criação concorrente conflitante", async () => {
    const criado = await criar();
    const noIntervalo = await agendamentos.listarNoIntervalo(
      new Date("2030-01-15T13:30:00.000Z"),
      new Date("2030-01-15T14:30:00.000Z"),
      funcionarioId,
    );
    expect(noIntervalo.map((item) => item.id)).toEqual([criado.id]);

    const resultados = await Promise.allSettled([
      agendamentos.criar(
        dados({
          inicio: new Date("2030-01-15T16:00:00.000Z"),
          fim: new Date("2030-01-15T17:00:00.000Z"),
        }),
      ),
      agendamentos.criar(
        dados({
          inicio: new Date("2030-01-15T16:20:00.000Z"),
          fim: new Date("2030-01-15T17:20:00.000Z"),
        }),
      ),
    ]);
    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") {
        criadosAgendamentos.push(resultado.value.id);
      }
    }
    expect(
      resultados.filter((resultado) => resultado.status === "fulfilled"),
    ).toHaveLength(1);
    const recusado = resultados.find(
      (resultado) => resultado.status === "rejected",
    );
    expect(recusado && recusado.status === "rejected" ? recusado.reason : null)
      .toBeInstanceOf(AgendamentoConflitoHorarioError);
  });

  it("transições de status concorrentes: uma vence e a outra recebe status inválido", async () => {
    const criado = await criar();
    const resultados = await Promise.allSettled([
      agendamentos.alterarStatus(
        criado.id,
        { status: "CONFIRMADO" },
        "AGENDADO",
      ),
      agendamentos.alterarStatus(
        criado.id,
        {
          status: "CANCELADO",
          canceladoEm: new Date("2030-01-15T14:05:00.000Z"),
          motivoCancelamento: "Cancelamento concorrente.",
        },
        "AGENDADO",
      ),
    ]);

    expect(
      resultados.filter((resultado) => resultado.status === "fulfilled"),
    ).toHaveLength(1);
    const recusado = resultados.find(
      (resultado) => resultado.status === "rejected",
    );
    expect(recusado && recusado.status === "rejected" ? recusado.reason : null)
      .toBeInstanceOf(AgendamentoStatusInvalidoError);
    const final = await agendamentos.buscarPorId(criado.id);
    expect(["CONFIRMADO", "CANCELADO"]).toContain(final?.status);
  });

  it("reagendamento e criação concorrentes no mesmo horário: um vence e o outro recebe conflito", async () => {
    const existente = await criar();
    const inicio = new Date("2030-01-15T17:00:00.000Z");
    const fim = new Date("2030-01-15T18:00:00.000Z");
    const resultados = await Promise.allSettled([
      agendamentos.atualizar(existente.id, { inicio, fim }),
      agendamentos.criar(dados({ inicio, fim })),
    ]);

    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") {
        const criado = resultado.value as { id: number };
        if (!criadosAgendamentos.includes(criado.id)) {
          criadosAgendamentos.push(criado.id);
        }
      }
    }
    expect(
      resultados.filter((resultado) => resultado.status === "fulfilled"),
    ).toHaveLength(1);
    const recusado = resultados.find(
      (resultado) => resultado.status === "rejected",
    );
    expect(recusado && recusado.status === "rejected" ? recusado.reason : null)
      .toBeInstanceOf(AgendamentoConflitoHorarioError);
  });

  it("rejeita edição concorrente quando o status virou final", async () => {
    const criado = await criar();
    await agendamentos.alterarStatus(
      criado.id,
      {
        status: "CANCELADO",
        canceladoEm: new Date("2030-01-15T14:05:00.000Z"),
        motivoCancelamento: "Cancelado antes da edição.",
      },
      "AGENDADO",
    );

    await expect(
      agendamentos.atualizar(criado.id, { observacoes: "Tarde demais." }),
    ).rejects.toBeInstanceOf(AgendamentoNaoEditavelError);
  });
});

describe("PrismaBloqueioAgendaRepository (integração)", () => {
  it("cria, lista, busca por intervalo e remove bloqueio", async () => {
    const criado = await bloqueios.criar({
      funcionarioId,
      inicio: new Date("2030-01-16T10:00:00.000Z"),
      fim: new Date("2030-01-16T11:00:00.000Z"),
      motivo: "Almoço",
    });
    criadosBloqueios.push(criado.id);

    expect(criado.motivo).toBe("Almoço");
    expect(await bloqueios.buscarPorId(criado.id)).toMatchObject({
      id: criado.id,
      funcionarioId,
    });
    expect(await bloqueios.buscarPorId(9_999_999)).toBeNull();

    const lista = await bloqueios.listar({
      funcionarioId,
      de: new Date("2030-01-16T00:00:00.000Z"),
      ate: new Date("2030-01-16T23:59:59.000Z"),
      page: 1,
      limit: 20,
    });
    expect(lista.total).toBe(1);
    expect(lista.itens[0].id).toBe(criado.id);

    const noIntervalo = await bloqueios.listarNoIntervalo(
      new Date("2030-01-16T10:30:00.000Z"),
      new Date("2030-01-16T12:00:00.000Z"),
      funcionarioId,
    );
    expect(noIntervalo.map((item) => item.id)).toEqual([criado.id]);

    expect(await bloqueios.remover(criado.id)).toBe(true);
    expect(await bloqueios.remover(criado.id)).toBe(false);
  });

  it("rejeita sobreposição com agendamento ocupante ou outro bloqueio", async () => {
    const agendamento = await criar();
    await expect(
      bloqueios.criar({
        funcionarioId,
        inicio: new Date("2030-01-15T13:30:00.000Z"),
        fim: new Date("2030-01-15T14:30:00.000Z"),
        motivo: "Conflito",
      }),
    ).rejects.toBeInstanceOf(BloqueioAgendaConflitoHorarioError);
    expect(
      await bloqueios.buscarPorId(agendamento.id),
    ).toBeNull();

    const primeiro = await bloqueios.criar({
      funcionarioId,
      inicio: new Date("2030-01-17T10:00:00.000Z"),
      fim: new Date("2030-01-17T11:00:00.000Z"),
      motivo: "Primeiro",
    });
    criadosBloqueios.push(primeiro.id);
    await expect(
      bloqueios.criar({
        funcionarioId,
        inicio: new Date("2030-01-17T10:30:00.000Z"),
        fim: new Date("2030-01-17T11:30:00.000Z"),
        motivo: "Segundo",
      }),
    ).rejects.toBeInstanceOf(BloqueioAgendaConflitoHorarioError);
  });

  it("criações concorrentes de bloqueio sobreposto: uma vence e a outra recebe conflito", async () => {
    const resultados = await Promise.allSettled([
      bloqueios.criar({
        funcionarioId,
        inicio: new Date("2030-01-18T13:00:00.000Z"),
        fim: new Date("2030-01-18T14:00:00.000Z"),
        motivo: "Concorrente A",
      }),
      bloqueios.criar({
        funcionarioId,
        inicio: new Date("2030-01-18T13:30:00.000Z"),
        fim: new Date("2030-01-18T14:30:00.000Z"),
        motivo: "Concorrente B",
      }),
    ]);
    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") {
        criadosBloqueios.push(resultado.value.id);
      }
    }

    expect(
      resultados.filter((resultado) => resultado.status === "fulfilled"),
    ).toHaveLength(1);
    const recusado = resultados.find(
      (resultado) => resultado.status === "rejected",
    );
    expect(recusado && recusado.status === "rejected" ? recusado.reason : null)
      .toBeInstanceOf(BloqueioAgendaConflitoHorarioError);
  });

  it("agendamento e bloqueio concorrentes no mesmo horário: exatamente um vence", async () => {
    const inicio = new Date("2030-01-19T13:00:00.000Z");
    const fim = new Date("2030-01-19T14:00:00.000Z");
    const resultados = await Promise.allSettled([
      agendamentos.criar(dados({ inicio, fim })),
      bloqueios.criar({ funcionarioId, inicio, fim, motivo: "Bloqueio" }),
    ]);
    if (resultados[0].status === "fulfilled") {
      criadosAgendamentos.push(resultados[0].value.id);
    }
    if (resultados[1].status === "fulfilled") {
      criadosBloqueios.push(resultados[1].value.id);
    }

    expect(
      resultados.filter((resultado) => resultado.status === "fulfilled"),
    ).toHaveLength(1);
    const recusado = resultados.find(
      (resultado) => resultado.status === "rejected",
    );
    const motivo =
      recusado && recusado.status === "rejected" ? recusado.reason : null;
    expect(
      motivo instanceof AgendamentoConflitoHorarioError ||
        motivo instanceof BloqueioAgendaConflitoHorarioError,
    ).toBe(true);
  });
});

describe("PrismaReferenciasDoAgendamentoRepository (integração)", () => {
  it("lê as referências mínimas usadas pelo módulo", async () => {
    expect(await referencias.buscarCliente(clienteId)).toEqual({
      id: clienteId,
      ativo: true,
    });
    expect(await referencias.buscarCliente(9_999_999)).toBeNull();
    expect(await referencias.buscarAnimal(animalId)).toEqual({
      id: animalId,
      clienteId,
      ativo: true,
    });
    expect(await referencias.buscarFuncionario(funcionarioId)).toEqual({
      id: funcionarioId,
      ativo: true,
    });
    expect(await referencias.buscarFuncionario(funcionarioInativoId)).toEqual({
      id: funcionarioInativoId,
      ativo: false,
    });

    const ativos = await referencias.listarFuncionariosAtivos();
    expect(ativos.map((item) => item.id)).toContain(funcionarioId);
    expect(ativos.map((item) => item.id)).not.toContain(funcionarioInativoId);

    const servicos = await referencias.buscarServicos([servicoId, servico2Id]);
    expect(servicos).toEqual(
      expect.arrayContaining([
        { id: servicoId, preco: "90.00", duracaoMinutos: 60, ativo: true },
        { id: servico2Id, preco: "50.00", duracaoMinutos: 30, ativo: true },
      ]),
    );
  });
});

describe("PrismaConfiguracaoDaAgendaRepository (integração)", () => {
  it("lê configuração, fuso e horários do banco", async () => {
    const horario = await testDb.orm.public.HorarioFuncionamento.create({
      diaSemana: "SEGUNDA",
      aberto: true,
      abertura: "08:00",
      fechamento: "18:00",
    });
    try {
      await testDb.orm.public.ConfiguracaoAgendamento.create({
        id: 1,
        duracaoPadraoMinutos: 45,
        intervaloEntreAgendamentosMinutos: 10,
        antecedenciaMinimaMinutos: 15,
        diasAntecedenciaMaxima: 30,
        limiteCancelamentoHoras: 12,
        permiteEncaixe: false,
        confirmacaoAutomatica: true,
      });
      await testDb.orm.public.ConfiguracaoSistema.create({
        id: 1,
        fusoHorario: "America/Sao_Paulo",
      });

      const contexto = await configuracao.obterContexto();
      expect(contexto.configuracao).toMatchObject({
        duracaoPadraoMinutos: 45,
        intervaloEntreAgendamentosMinutos: 10,
        confirmacaoAutomatica: true,
      });
      expect(contexto.fusoHorario).toBe("America/Sao_Paulo");
      expect(contexto.horarios).toEqual(
        expect.arrayContaining([
          {
            diaSemana: "SEGUNDA",
            aberto: true,
            abertura: "08:00:00",
            fechamento: "18:00:00",
          },
        ]),
      );
    } finally {
      await testDb.orm.public.HorarioFuncionamento.where((item) =>
        item.id.eq(horario.id),
      ).deleteAll();
      await testDb.orm.public.ConfiguracaoAgendamento.where((item) =>
        item.id.eq(1),
      ).deleteAll();
      await testDb.orm.public.ConfiguracaoSistema.where((item) =>
        item.id.eq(1),
      ).deleteAll();
    }
  });
});
