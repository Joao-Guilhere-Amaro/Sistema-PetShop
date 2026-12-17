import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import type { Agendamento } from "../../domain/agendamento.entity";
import type { BloqueioAgenda } from "../../domain/bloqueio-agenda.entity";

export type AgendamentoOrdenacao = "inicio" | "createdAt";
export type DirecaoOrdenacao = "asc" | "desc";

/** Corpo de `POST /agendamentos`. */
export interface CriarAgendamentoInput {
  clienteId: number;
  animalId: number;
  funcionarioId?: number | null;
  inicio: string;
  servicoIds: number[];
  observacoes?: string | null;
}

/** Corpo de `PATCH /agendamentos/:id`; todos os campos são opcionais. */
export type AtualizarAgendamentoInput = Partial<CriarAgendamentoInput>;

/** Corpo de `POST /agendamentos/:id/confirmacoes`. */
export interface ConfirmarAgendamentoInput {
  observacoes?: string | null;
}

/** Corpo de `POST /agendamentos/:id/cancelamentos`. */
export interface CancelarAgendamentoInput {
  motivo: string;
}

/** Corpo de `POST /agendamentos/:id/conclusao` e `/nao-comparecimento`. */
export interface ObservacaoAgendamentoInput {
  observacoes?: string | null;
}

/** Query de `GET /agendamentos`. */
export interface ListarAgendamentosInput {
  de?: string;
  ate?: string;
  funcionarioId?: number;
  status?: StatusAgendamento;
  page?: number;
  limit?: number;
  ordenarPor?: AgendamentoOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Query de `GET /agendamentos/disponibilidade`. */
export interface ConsultarDisponibilidadeInput {
  data: string;
  duracaoMinutos?: number;
  funcionarioId?: number;
  servicoId?: number;
}

export interface AgendamentoItemSaida {
  id: number;
  servicoId: number;
  precoAplicado: string;
  duracaoMinutos: number;
  createdAt: string;
  updatedAt: string;
}

/** Agendamento no formato do contrato (seção 2 de `agendamentos.md`). */
export interface AgendamentoSaida {
  id: number;
  clienteId: number;
  animalId: number;
  funcionarioId: number | null;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  observacoes: string | null;
  canceladoEm: string | null;
  motivoCancelamento: string | null;
  createdAt: string;
  updatedAt: string;
  itens: AgendamentoItemSaida[];
}

export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListarAgendamentosSaida {
  itens: AgendamentoSaida[];
  meta: MetaPaginacao;
}

export interface HorarioDisponivelSaida {
  inicio: string;
  fim: string;
}

export interface BloqueioAgendaSaida {
  id: number;
  funcionarioId: number;
  inicio: string;
  fim: string;
  motivo: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListarBloqueiosInput {
  de?: string;
  ate?: string;
  funcionarioId?: number;
  page?: number;
  limit?: number;
}

export interface ListarBloqueiosSaida {
  itens: BloqueioAgendaSaida[];
  meta: MetaPaginacao;
}

export interface CriarBloqueioInput {
  funcionarioId: number;
  inicio: string;
  fim: string;
  motivo: string;
}

export interface RemoverBloqueioAgendaSaida {
  id: number;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta a entidade de persistência no DTO de saída do contrato. */
export function paraAgendamentoSaida(agendamento: Agendamento): AgendamentoSaida {
  return {
    id: agendamento.id,
    clienteId: agendamento.clienteId,
    animalId: agendamento.animalId,
    funcionarioId: agendamento.funcionarioId,
    inicio: paraDataIso(agendamento.inicio),
    fim: paraDataIso(agendamento.fim),
    status: agendamento.status as StatusAgendamento,
    observacoes: agendamento.observacoes,
    canceladoEm: agendamento.canceladoEm
      ? paraDataIso(agendamento.canceladoEm)
      : null,
    motivoCancelamento: agendamento.motivoCancelamento,
    createdAt: paraDataIso(agendamento.createdAt),
    updatedAt: paraDataIso(agendamento.updatedAt),
    itens: agendamento.itens.map((item) => ({
      id: item.id,
      servicoId: item.servicoId,
      precoAplicado: String(item.precoAplicado),
      duracaoMinutos: item.duracaoMinutos,
      createdAt: paraDataIso(item.createdAt),
      updatedAt: paraDataIso(item.updatedAt),
    })),
  };
}

export function paraBloqueioSaida(bloqueio: BloqueioAgenda): BloqueioAgendaSaida {
  return {
    id: bloqueio.id,
    funcionarioId: bloqueio.funcionarioId,
    inicio: paraDataIso(bloqueio.inicio),
    fim: paraDataIso(bloqueio.fim),
    motivo: bloqueio.motivo,
    createdAt: paraDataIso(bloqueio.createdAt),
    updatedAt: paraDataIso(bloqueio.updatedAt),
  };
}
