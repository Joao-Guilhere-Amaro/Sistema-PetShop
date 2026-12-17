import {
  AgendamentoSemServicosError,
  DuracaoAgendamentoIncompativelError,
  ServicoDuplicadoNoAgendamentoError,
} from "../../../domain/agendamento/errors";
import type { StatusAgendamento } from "../../../domain/agendamento/status-agendamento";
import {
  transicaoAgendamentoPermitida,
} from "../../../domain/agendamento/status-agendamento";
import {
  DataInvalidaError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import { motivoObrigatorio } from "../../../domain/shared/validacao";
import {
  AgendamentoStatusInvalidoError,
} from "./errors";

/**
 * Status que ocupam a agenda: um agendamento nesses estados impede outro do
 * mesmo funcionário no intervalo. `CANCELADO` e `NAO_COMPARECEU` liberam.
 */
export const STATUS_QUE_OCUPAM_AGENDA: readonly StatusAgendamento[] = [
  "AGENDADO",
  "CONFIRMADO",
  "EM_ANDAMENTO",
  "CONCLUIDO",
];

export function statusOcupaAgenda(status: StatusAgendamento): boolean {
  return STATUS_QUE_OCUPAM_AGENDA.includes(status);
}

/** Valida a transição de status pela mesma tabela do domain clássico. */
export function validarTransicaoAgendamento(
  de: StatusAgendamento,
  para: StatusAgendamento,
): void {
  if (!transicaoAgendamentoPermitida(de, para)) {
    throw new AgendamentoStatusInvalidoError(de, para);
  }
}

/** Lista de serviços válida: >= 1, IDs positivos e sem repetição. */
export function validarListaDeServicos(ids: readonly number[]): number[] {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new AgendamentoSemServicosError();
  }

  const vistos = new Set<number>();
  const normalizados: number[] = [];
  for (const id of ids) {
    if (!Number.isInteger(id) || id < 1) {
      throw new ValorInvalidoError("servicoIds");
    }
    if (vistos.has(id)) throw new ServicoDuplicadoNoAgendamentoError();
    vistos.add(id);
    normalizados.push(id);
  }

  return normalizados;
}

export function interpretarData(valor: string, campo: string): Date {
  if (typeof valor !== "string" || valor.trim() === "") {
    throw new DataInvalidaError(campo);
  }
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) throw new DataInvalidaError(campo);
  return data;
}

export function calcularFim(
  inicio: Date,
  itens: readonly { duracaoMinutos: number }[],
): Date {
  const duracaoTotal = itens.reduce(
    (total, item) => total + item.duracaoMinutos,
    0,
  );
  if (!Number.isInteger(duracaoTotal) || duracaoTotal <= 0) {
    throw new DuracaoAgendamentoIncompativelError();
  }
  return new Date(inicio.getTime() + duracaoTotal * 60_000);
}

export function montarItensDosServicos(
  servicos: readonly {
    id: number;
    preco: string;
    duracaoMinutos: number;
  }[],
): { servicoId: number; precoAplicado: string; duracaoMinutos: number }[] {
  return servicos.map((servico) => ({
    servicoId: servico.id,
    precoAplicado: servico.preco,
    duracaoMinutos: servico.duracaoMinutos,
  }));
}

export function validarMotivoCancelamento(valor: unknown): string {
  return motivoObrigatorio(valor, "motivoCancelamento");
}

export function intervalosSobrepoem(
  aInicio: Date,
  aFim: Date,
  bInicio: Date,
  bFim: Date,
): boolean {
  return aInicio.getTime() < bFim.getTime() && aFim.getTime() > bInicio.getTime();
}
