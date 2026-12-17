import type { DiaSemana } from "../../../configuracoes/domain/enums";

export interface HorarioDaAgenda {
  diaSemana: DiaSemana;
  aberto: boolean;
  abertura: string | null;
  fechamento: string | null;
}

export interface ConfiguracaoDaAgenda {
  duracaoPadraoMinutos: number;
  intervaloEntreAgendamentosMinutos: number;
  antecedenciaMinimaMinutos: number;
  diasAntecedenciaMaxima: number;
  limiteCancelamentoHoras: number;
  permiteEncaixe: boolean;
  confirmacaoAutomatica: boolean;
}

export interface ContextoDaAgenda {
  configuracao: ConfiguracaoDaAgenda | null;
  horarios: HorarioDaAgenda[];
  fusoHorario: string | null;
}

/**
 * Leitura da configuração que a disponibilidade precisa.
 *
 * `configuracao` e `fusoHorario` podem ser `null` (singleton não semeado); o
 * caso de uso aplica os defaults do Prisma/instalação. `horarios` vazio
 * significa que nenhum dia está configurado (todos fechados).
 */
export interface ConfiguracaoDaAgendaRepository {
  obterContexto(): Promise<ContextoDaAgenda>;
}
