import { describe, expect, it } from "vitest";

import {
  AgendamentoNaoEncontradoError,
  AgendamentoSemServicosError,
} from "../../../../domain/agendamento/errors";
import { ClienteInativoError } from "../../../../domain/cliente/errors";
import { ServicoInativoError } from "../../../../domain/servico/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  AgendamentoConflitoHorarioError,
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
  BloqueioAgendaConflitoHorarioError,
  BloqueioAgendaNaoEncontradoError,
} from "../../domain/errors";
import { mapearErroAgendamento } from "../agendamento-error-handler";

describe("mapeamento de erros de Agendamentos", () => {
  it("mapeia não encontrado e conflitos para 404/409", () => {
    expect(mapearErroAgendamento(new AgendamentoNaoEncontradoError("1"))).toMatchObject({
      status: 404,
      code: "AGENDAMENTO_NAO_ENCONTRADO",
    });
    expect(mapearErroAgendamento(new AgendamentoConflitoHorarioError())).toMatchObject({
      status: 409,
      code: "AGENDAMENTO_CONFLITO_HORARIO",
    });
    expect(mapearErroAgendamento(new AgendamentoStatusInvalidoError("AGENDADO", "CONCLUIDO"))).toMatchObject({
      status: 409,
      code: "AGENDAMENTO_STATUS_INVALIDO",
    });
    expect(mapearErroAgendamento(new AgendamentoNaoEditavelError("CONCLUIDO"))).toMatchObject({
      status: 409,
      code: "AGENDAMENTO_STATUS_INVALIDO",
    });
    expect(mapearErroAgendamento(new BloqueioAgendaNaoEncontradoError("1"))).toMatchObject({
      status: 404,
      code: "BLOQUEIO_NAO_ENCONTRADO",
    });
    expect(mapearErroAgendamento(new BloqueioAgendaConflitoHorarioError())).toMatchObject({
      status: 409,
      code: "BLOQUEIO_CONFLITO_HORARIO",
    });
  });

  it("mapeia validação semântica e referências para 422", () => {
    expect(mapearErroAgendamento(new AgendamentoSemServicosError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "servicoIds" }],
    });
    expect(mapearErroAgendamento(new ValorInvalidoError("duracaoMinutos"))).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "duracaoMinutos" }],
    });
    expect(mapearErroAgendamento(new ClienteInativoError())).toMatchObject({
      status: 422,
      code: "CLIENTE_INATIVO",
    });
    expect(mapearErroAgendamento(new ServicoInativoError())).toMatchObject({
      status: 422,
      code: "SERVICO_INATIVO",
    });
  });

  it("mapeia JSON malformado e erro inesperado", () => {
    const malformado = Object.assign(new Error("bad json"), {
      type: "entity.parse.failed",
      status: 400,
    });
    expect(mapearErroAgendamento(malformado)).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
    });
    expect(mapearErroAgendamento(new Error("SQLSTATE 42601"))).toEqual({
      status: 500,
      code: "ERRO_INTERNO",
      message: "Erro interno.",
    });
  });
});
