import type { NextFunction, Request, Response } from "express";

import {
  AgendamentoNaoEncontradoError,
  AgendamentoSemServicosError,
  DuracaoAgendamentoIncompativelError,
  IntervaloAgendamentoInvalidoError,
  ItemAgendamentoInvalidoError,
  ServicoDuplicadoNoAgendamentoError,
} from "../../../domain/agendamento/errors";
import {
  AnimalDeOutroClienteError,
  AnimalInativoError,
  AnimalNaoEncontradoError,
} from "../../../domain/animal/errors";
import {
  ClienteInativoError,
  ClienteNaoEncontradoError,
} from "../../../domain/cliente/errors";
import {
  FuncionarioDesligadoError,
  FuncionarioNaoEncontradoError,
} from "../../../domain/funcionario/errors";
import {
  ServicoInativoError,
  ServicoNaoEncontradoError,
} from "../../../domain/servico/errors";
import { DomainError } from "../../../domain/shared/domain-error";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  MotivoInvalidoError,
  NomeInvalidoError,
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import {
  AgendamentoConflitoHorarioError,
  AgendamentoNaoEditavelError,
  AgendamentoStatusInvalidoError,
  BloqueioAgendaConflitoHorarioError,
  BloqueioAgendaNaoEncontradoError,
} from "../domain/errors";

/** Erro já traduzido para o envelope do contrato. */
export interface ErroHttpAgendamento {
  status: number;
  code: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

function campoDoErro(erro: unknown): string | null {
  if (
    erro instanceof NomeInvalidoError ||
    erro instanceof DadosObrigatoriosAusentesError ||
    erro instanceof ValorInvalidoError ||
    erro instanceof TextoInvalidoError ||
    erro instanceof MotivoInvalidoError ||
    erro instanceof DataInvalidaError
  ) {
    return erro.campo;
  }
  if (erro instanceof AnimalDeOutroClienteError) return "animalId";
  if (erro instanceof AgendamentoSemServicosError) return "servicoIds";
  if (erro instanceof ServicoDuplicadoNoAgendamentoError) return "servicoIds";
  if (erro instanceof ItemAgendamentoInvalidoError) return "servicoIds";
  if (erro instanceof DuracaoAgendamentoIncompativelError) return "servicoIds";
  if (erro instanceof IntervaloAgendamentoInvalidoError) return "inicio";
  return null;
}

function erroDeValidacao(erro: DomainError): ErroHttpAgendamento {
  const campo = campoDoErro(erro);
  return {
    status: 422,
    code: "VALIDATION_ERROR",
    message: "Um ou mais campos são inválidos.",
    ...(campo ? { details: [{ field: campo, message: erro.message }] } : {}),
  };
}

function ehJsonMalformado(erro: unknown): boolean {
  if (typeof erro !== "object" || erro === null) return false;
  const candidato = erro as { type?: string; status?: number; statusCode?: number };
  const status = candidato.status ?? candidato.statusCode;
  return candidato.type === "entity.parse.failed" && status === 400;
}

/**
 * Traduz erros de domínio/persistência nos códigos estáveis do contrato de
 * Agendamentos.
 */
export function mapearErroAgendamento(erro: unknown): ErroHttpAgendamento {
  if (erro instanceof AgendamentoNaoEncontradoError) {
    return {
      status: 404,
      code: "AGENDAMENTO_NAO_ENCONTRADO",
      message: "Agendamento não encontrado.",
    };
  }
  if (erro instanceof AgendamentoConflitoHorarioError) {
    return {
      status: 409,
      code: "AGENDAMENTO_CONFLITO_HORARIO",
      message: "O funcionário já possui um agendamento neste horário.",
    };
  }
  if (
    erro instanceof AgendamentoStatusInvalidoError ||
    erro instanceof AgendamentoNaoEditavelError
  ) {
    return {
      status: 409,
      code: "AGENDAMENTO_STATUS_INVALIDO",
      message: erro.message,
    };
  }
  if (erro instanceof BloqueioAgendaNaoEncontradoError) {
    return {
      status: 404,
      code: "BLOQUEIO_NAO_ENCONTRADO",
      message: "Bloqueio de agenda não encontrado.",
    };
  }
  if (erro instanceof BloqueioAgendaConflitoHorarioError) {
    return {
      status: 409,
      code: "BLOQUEIO_CONFLITO_HORARIO",
      message: "Já existe um agendamento ou bloqueio neste horário.",
    };
  }
  if (erro instanceof ClienteNaoEncontradoError) {
    return {
      status: 422,
      code: "CLIENTE_NAO_ENCONTRADO",
      message: "Cliente informado não existe.",
      details: [{ field: "clienteId", message: erro.message }],
    };
  }
  if (erro instanceof ClienteInativoError) {
    return {
      status: 422,
      code: "CLIENTE_INATIVO",
      message: erro.message,
      details: [{ field: "clienteId", message: erro.message }],
    };
  }
  if (erro instanceof AnimalNaoEncontradoError) {
    return {
      status: 422,
      code: "ANIMAL_NAO_ENCONTRADO",
      message: "Animal informado não existe.",
      details: [{ field: "animalId", message: erro.message }],
    };
  }
  if (erro instanceof AnimalInativoError) {
    return {
      status: 422,
      code: "ANIMAL_INATIVO",
      message: erro.message,
      details: [{ field: "animalId", message: erro.message }],
    };
  }
  if (erro instanceof FuncionarioNaoEncontradoError) {
    return {
      status: 422,
      code: "FUNCIONARIO_NAO_ENCONTRADO",
      message: "Funcionário informado não existe.",
      details: [{ field: "funcionarioId", message: erro.message }],
    };
  }
  if (erro instanceof FuncionarioDesligadoError) {
    return {
      status: 422,
      code: "FUNCIONARIO_DESLIGADO",
      message: erro.message,
      details: [{ field: "funcionarioId", message: erro.message }],
    };
  }
  if (erro instanceof ServicoNaoEncontradoError) {
    return {
      status: 422,
      code: "SERVICO_NAO_ENCONTRADO",
      message: "Serviço informado não existe.",
      details: [{ field: "servicoIds", message: erro.message }],
    };
  }
  if (erro instanceof ServicoInativoError) {
    return {
      status: 422,
      code: "SERVICO_INATIVO",
      message: erro.message,
      details: [{ field: "servicoIds", message: erro.message }],
    };
  }
  if (ehJsonMalformado(erro)) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Um ou mais campos são inválidos.",
      details: [{ field: "(corpo)", message: "Corpo JSON malformado." }],
    };
  }
  if (erro instanceof DomainError) return erroDeValidacao(erro);
  return { status: 500, code: "ERRO_INTERNO", message: "Erro interno." };
}

/** Middleware de erro das rotas de Agendamentos (registrar após os routers). */
export function tratarErrosDeAgendamento(
  erro: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(erro);
    return;
  }
  const mapeado = mapearErroAgendamento(erro);
  res.status(mapeado.status).json({
    success: false,
    error: {
      code: mapeado.code,
      message: mapeado.message,
      ...(mapeado.details ? { details: mapeado.details } : {}),
    },
  });
}
