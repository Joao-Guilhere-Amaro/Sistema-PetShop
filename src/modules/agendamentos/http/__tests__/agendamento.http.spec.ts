import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import {
  autenticar,
  type Principal,
  type ResolvedorDePrincipal,
} from "../../../auth";
import {
  AgendamentoRepositorioEmMemoria,
} from "../../application/__tests__/agendamento-repositorio-em-memoria";
import {
  BloqueioAgendaRepositorioEmMemoria,
} from "../../application/__tests__/bloqueio-agenda-repositorio-em-memoria";
import {
  ConfiguracaoDaAgendaEmMemoria,
} from "../../application/__tests__/configuracao-da-agenda-em-memoria";
import {
  ReferenciasDoAgendamentoEmMemoria,
} from "../../application/__tests__/referencias-do-agendamento-em-memoria";
import {
  CONFIGURACAO_AGENDAMENTO_PADRAO,
  type HorarioFuncionamentoDisponibilidade,
} from "../../domain/disponibilidade";
import {
  criarModuloAgendamentos,
  tratarErrosDeAgendamento,
} from "../../index";

const PRINCIPAIS: Record<string, Principal> = {
  ADMIN: { usuarioId: 1, papel: "ADMIN" },
  GERENTE: { usuarioId: 2, papel: "GERENTE" },
  ATENDENTE: { usuarioId: 3, papel: "ATENDENTE" },
  TOSADOR: { usuarioId: 4, papel: "TOSADOR" },
  VETERINARIO: { usuarioId: 5, papel: "VETERINARIO" },
};

const resolvedor: ResolvedorDePrincipal = {
  resolver: async (credencial) => PRINCIPAIS[credencial] ?? null,
};

const QUINTA: HorarioFuncionamentoDisponibilidade = {
  diaSemana: "QUINTA",
  aberto: true,
  abertura: "08:00",
  fechamento: "12:00",
};

let servidor: Server;
let base: string;

interface Resposta {
  status: number;
  body: any;
  location: string | null;
}

async function pedir(
  metodo: string,
  caminho: string,
  opcoes: { token?: string; corpo?: unknown } = {},
): Promise<Resposta> {
  const headers: Record<string, string> = {};
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) headers["Content-Type"] = "application/json";
  const resposta = await fetch(`${base}${API_PREFIX}${caminho}`, {
    method: metodo,
    headers,
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  });
  return {
    status: resposta.status,
    body: await resposta.json(),
    location: resposta.headers.get("location"),
  };
}

function referenciaBase(): ReferenciasDoAgendamentoEmMemoria {
  const referencias = new ReferenciasDoAgendamentoEmMemoria();
  referencias.adicionarCliente({ id: 42, ativo: true });
  referencias.adicionarAnimal({ id: 7, clienteId: 42, ativo: true });
  referencias.adicionarFuncionario({ id: 3, ativo: true });
  referencias.adicionarServico({
    id: 2,
    preco: "90.00",
    duracaoMinutos: 60,
    ativo: true,
  });
  return referencias;
}

beforeEach(async () => {
  const clock = new RelogioFixo(AGORA);
  const referencias = referenciaBase();
  const agendamentos = new AgendamentoRepositorioEmMemoria(clock);
  const configuracao = new ConfiguracaoDaAgendaEmMemoria({
    configuracao: {
      ...CONFIGURACAO_AGENDAMENTO_PADRAO,
      duracaoPadraoMinutos: 60,
    },
    horarios: [QUINTA],
    fusoHorario: "America/Maceio",
  });
  const bloqueios = new BloqueioAgendaRepositorioEmMemoria(clock);
  const modulo = criarModuloAgendamentos({
    agendamentos,
    referencias,
    configuracao,
    bloqueios,
    clock,
  });

  const app = express();
  app.use(express.json());
  app.use(API_PREFIX, autenticar(resolvedor));
  app.use(
    `${API_PREFIX}/agendamentos`,
    modulo.router,
    tratarErrosDeAgendamento,
  );
  app.use(
    `${API_PREFIX}/bloqueios-agenda`,
    modulo.routerBloqueios,
    tratarErrosDeAgendamento,
  );

  servidor = app.listen(0);
  await new Promise<void>((resolver) => servidor.once("listening", resolver));
  const { port } = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterEach(() => {
  servidor?.close();
});

async function criarAgendamento(
  overrides: Record<string, unknown> = {},
): Promise<number> {
  const resposta = await pedir("POST", "/agendamentos", {
    token: "ADMIN",
    corpo: {
      clienteId: 42,
      animalId: 7,
      funcionarioId: 3,
      inicio: "2026-12-18T13:00:00.000Z",
      servicoIds: [2],
      ...overrides,
    },
  });
  expect(resposta.status).toBe(201);
  return resposta.body.data.id as number;
}

describe("rotas de Agendamentos", () => {
  it("responde 401 sem credencial em todas as rotas", async () => {
    const rotas: Array<[string, string, unknown?]> = [
      ["GET", "/agendamentos"],
      ["GET", "/agendamentos/1"],
      ["GET", "/agendamentos/disponibilidade"],
      ["POST", "/agendamentos", {}],
      ["PATCH", "/agendamentos/1", {}],
      ["POST", "/agendamentos/1/confirmacoes", {}],
      ["POST", "/agendamentos/1/cancelamentos", { motivo: "Teste" }],
      ["POST", "/agendamentos/1/inicio", {}],
      ["POST", "/agendamentos/1/conclusao", {}],
      ["POST", "/agendamentos/1/nao-comparecimento", {}],
      ["GET", "/bloqueios-agenda"],
      ["POST", "/bloqueios-agenda", {}],
      ["DELETE", "/bloqueios-agenda/1"],
    ];
    for (const [metodo, caminho, corpo] of rotas) {
      const resposta = await pedir(metodo, caminho, { corpo });
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect(resposta.body.error.code).toBe("NAO_AUTENTICADO");
    }
  });

  it("TOSADOR/VETERINARIO leem, mas recebem 403 nas escritas", async () => {
    for (const papel of ["TOSADOR", "VETERINARIO"]) {
      expect((await pedir("GET", "/agendamentos", { token: papel })).status).toBe(200);
      expect((await pedir("GET", "/bloqueios-agenda", { token: papel })).status).toBe(200);
      expect(
        (
          await pedir("GET", "/agendamentos/disponibilidade?data=2026-01-15", {
            token: papel,
          })
        ).status,
      ).toBe(200);

      const escritas: Array<[string, string, unknown?]> = [
        ["POST", "/agendamentos", {}],
        ["PATCH", "/agendamentos/1", {}],
        ["POST", "/agendamentos/1/confirmacoes", {}],
        ["POST", "/agendamentos/1/cancelamentos", { motivo: "Teste" }],
        ["POST", "/agendamentos/1/inicio", {}],
        ["POST", "/agendamentos/1/conclusao", {}],
        ["POST", "/agendamentos/1/nao-comparecimento", {}],
        ["POST", "/bloqueios-agenda", {}],
        ["DELETE", "/bloqueios-agenda/1"],
      ];
      for (const [metodo, caminho, corpo] of escritas) {
        const resposta = await pedir(metodo, caminho, { token: papel, corpo });
        expect(resposta.status, `${papel} ${metodo} ${caminho}`).toBe(403);
        expect(resposta.body.error.code).toBe("SEM_PERMISSAO");
      }
    }
  });

  it("ATENDENTE cria e atualiza; valida 400 e 422 do contrato", async () => {
    const resposta = await pedir("POST", "/agendamentos", {
      token: "ATENDENTE",
      corpo: {
        clienteId: 42,
        animalId: 7,
        funcionarioId: 3,
        inicio: "2026-12-18T13:00:00.000Z",
        servicoIds: [2],
      },
    });
    expect(resposta.status).toBe(201);
    expect(resposta.location).toBe(
      `${API_PREFIX}/agendamentos/${resposta.body.data.id}`,
    );
    expect(resposta.body.data).toMatchObject({
      status: "AGENDADO",
      fim: "2026-12-18T14:00:00.000Z",
    });
    const id = resposta.body.data.id as number;

    const extra = await pedir("POST", "/agendamentos", {
      token: "ADMIN",
      corpo: {
        clienteId: 42,
        animalId: 7,
        inicio: "2026-12-18T15:00:00.000Z",
        servicoIds: [2],
        empresaId: 1,
      },
    });
    expect(extra.status).toBe(400);
    expect(extra.body.error.code).toBe("VALIDATION_ERROR");

    const semServico = await pedir("POST", "/agendamentos", {
      token: "ADMIN",
      corpo: {
        clienteId: 42,
        animalId: 7,
        inicio: "2026-12-18T16:00:00.000Z",
        servicoIds: [],
      },
    });
    expect(semServico.status).toBe(422);
    expect(semServico.body.error.details[0].field).toBe("servicoIds");

    const vazio = await pedir("PATCH", `/agendamentos/${id}`, {
      token: "ATENDENTE",
      corpo: {},
    });
    expect(vazio.status).toBe(400);

    const atualizado = await pedir("PATCH", `/agendamentos/${id}`, {
      token: "ATENDENTE",
      corpo: { observacoes: "Cliente prefere WhatsApp." },
    });
    expect(atualizado.status).toBe(200);
    expect(atualizado.body.data.observacoes).toBe("Cliente prefere WhatsApp.");

    const busca = await pedir("GET", `/agendamentos/${id}`, { token: "GERENTE" });
    expect(busca.status).toBe(200);
    const lista = await pedir("GET", "/agendamentos", { token: "GERENTE" });
    expect(lista.status).toBe(200);
    expect(lista.body.meta.total).toBe(1);
  });

  it("documenta disponibilidade pela rota específica e não por :id", async () => {
    const resposta = await pedir(
      "GET",
      "/agendamentos/disponibilidade?data=2026-01-15&funcionarioId=3",
      { token: "ADMIN" },
    );
    expect(resposta.status).toBe(200);
    expect(resposta.body.data.length).toBeGreaterThan(0);
  });

  it("aplica transições, conflito, 404 e motivo inválido com códigos estáveis", async () => {
    const id = await criarAgendamento();
    const confirmado = await pedir("POST", `/agendamentos/${id}/confirmacoes`, {
      token: "ADMIN",
      corpo: { observacoes: "Confirmado por telefone." },
    });
    expect(confirmado.status).toBe(200);
    expect(confirmado.body.data.status).toBe("CONFIRMADO");

    const repetido = await pedir("POST", `/agendamentos/${id}/confirmacoes`, {
      token: "ADMIN",
    });
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.code).toBe("AGENDAMENTO_STATUS_INVALIDO");

    const conflito = await pedir("POST", "/agendamentos", {
      token: "ADMIN",
      corpo: {
        clienteId: 42,
        animalId: 7,
        funcionarioId: 3,
        inicio: "2026-12-18T13:30:00.000Z",
        servicoIds: [2],
      },
    });
    expect(conflito.status).toBe(409);
    expect(conflito.body.error.code).toBe("AGENDAMENTO_CONFLITO_HORARIO");

    const inexistente = await pedir("GET", "/agendamentos/99999", {
      token: "ADMIN",
    });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.code).toBe("AGENDAMENTO_NAO_ENCONTRADO");

    const motivoCurto = await pedir("POST", `/agendamentos/${id}/cancelamentos`, {
      token: "ADMIN",
      corpo: { motivo: "ab" },
    });
    expect(motivoCurto.status).toBe(422);
    expect(motivoCurto.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("cria, lista e remove bloqueio de agenda", async () => {
    const criado = await pedir("POST", "/bloqueios-agenda", {
      token: "ADMIN",
      corpo: {
        funcionarioId: 3,
        inicio: "2026-12-20T10:00:00.000Z",
        fim: "2026-12-20T11:00:00.000Z",
        motivo: "Almoço",
      },
    });
    expect(criado.status).toBe(201);
    expect(criado.location).toBe(
      `${API_PREFIX}/bloqueios-agenda/${criado.body.data.id}`,
    );

    const lista = await pedir("GET", "/bloqueios-agenda", { token: "ADMIN" });
    expect(lista.status).toBe(200);
    expect(lista.body.meta.total).toBe(1);

    const removido = await pedir(
      "DELETE",
      `/bloqueios-agenda/${criado.body.data.id}`,
      { token: "ADMIN" },
    );
    expect(removido.status).toBe(200);
    const repetido = await pedir(
      "DELETE",
      `/bloqueios-agenda/${criado.body.data.id}`,
      { token: "ADMIN" },
    );
    expect(repetido.status).toBe(404);
    expect(repetido.body.error.code).toBe("BLOQUEIO_NAO_ENCONTRADO");
  });
});
