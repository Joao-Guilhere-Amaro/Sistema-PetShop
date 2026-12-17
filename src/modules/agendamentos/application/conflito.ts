import type { StatusAgendamento } from "../../../domain/agendamento/status-agendamento";
import { statusOcupaAgenda } from "../domain/agendamento.validacao";
import { AgendamentoConflitoHorarioError } from "../domain/errors";
import type { AgendamentoRepository } from "./ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "./ports/bloqueio-agenda-repository";
import type { ConfiguracaoDaAgendaRepository } from "./ports/configuracao-da-agenda-repository";

export interface ParametrosConflito {
  agendamentos: AgendamentoRepository;
  bloqueios: BloqueioAgendaRepository;
  configuracao: ConfiguracaoDaAgendaRepository;
  funcionarioId: number | null;
  inicio: Date;
  fim: Date;
  ignorarAgendamentoId?: number | null;
}

/**
 * Garante que o funcionário não tem agendamento ocupante nem bloqueio no
 * intervalo, respeitando `intervaloEntreAgendamentosMinutos` como folga dos
 * dois lados. Sem funcionário não há conflito de agenda.
 *
 * A checagem é de regra; a implementação Prisma também precisa reconferir
 * sob transação/bloqueio antes de gravar (D5).
 */
export async function garantirHorarioLivre(
  parametros: ParametrosConflito,
): Promise<void> {
  const {
    agendamentos,
    bloqueios,
    configuracao,
    funcionarioId,
    inicio,
    fim,
    ignorarAgendamentoId = null,
  } = parametros;

  if (funcionarioId === null) return;

  const contexto = await configuracao.obterContexto();
  const intervaloMinutos = Math.max(
    0,
    contexto.configuracao?.intervaloEntreAgendamentosMinutos ?? 0,
  );
  const intervaloMs = intervaloMinutos * 60_000;
  const buscaInicio = new Date(inicio.getTime() - intervaloMs);
  const buscaFim = new Date(fim.getTime() + intervaloMs);

  const agendamentosNoIntervalo = await agendamentos.listarNoIntervalo(
    buscaInicio,
    buscaFim,
    funcionarioId,
  );
  if (
    agendamentosNoIntervalo.some(
      (agendamento) =>
        agendamento.id !== ignorarAgendamentoId &&
        statusOcupaAgenda(agendamento.status as StatusAgendamento) &&
        agendamento.inicio.getTime() < fim.getTime() + intervaloMs &&
        agendamento.fim.getTime() > inicio.getTime() - intervaloMs,
    )
  ) {
    throw new AgendamentoConflitoHorarioError();
  }

  const bloqueiosNoIntervalo = await bloqueios.listarNoIntervalo(
    buscaInicio,
    buscaFim,
    funcionarioId,
  );
  if (
    bloqueiosNoIntervalo.some(
      (bloqueio) =>
        bloqueio.inicio.getTime() < fim.getTime() + intervaloMs &&
        bloqueio.fim.getTime() > inicio.getTime() - intervaloMs,
    )
  ) {
    throw new AgendamentoConflitoHorarioError();
  }
}
