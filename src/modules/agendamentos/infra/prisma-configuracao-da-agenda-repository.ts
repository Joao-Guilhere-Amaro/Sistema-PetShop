import type {
  ConfiguracaoDaAgendaRepository,
  ContextoDaAgenda,
} from "../application/ports/configuracao-da-agenda-repository";
import { dbPadrao, type AgendamentosDatabase } from "./database";

export class PrismaConfiguracaoDaAgendaRepository
  implements ConfiguracaoDaAgendaRepository
{
  constructor(private readonly db: AgendamentosDatabase = dbPadrao) {}

  async obterContexto(): Promise<ContextoDaAgenda> {
    const configuracao = await this.db.orm.public.ConfiguracaoAgendamento.where(
      (item) => item.id.eq(1),
    ).first();
    const sistema = await this.db.orm.public.ConfiguracaoSistema.where((item) =>
      item.id.eq(1),
    ).first();
    const horarios = await this.db.orm.public.HorarioFuncionamento.where(
      (item) => item.id.gt(0),
    ).all();

    return {
      configuracao: configuracao
        ? {
            duracaoPadraoMinutos: configuracao.duracaoPadraoMinutos,
            intervaloEntreAgendamentosMinutos:
              configuracao.intervaloEntreAgendamentosMinutos,
            antecedenciaMinimaMinutos:
              configuracao.antecedenciaMinimaMinutos,
            diasAntecedenciaMaxima: configuracao.diasAntecedenciaMaxima,
            limiteCancelamentoHoras: configuracao.limiteCancelamentoHoras,
            permiteEncaixe: configuracao.permiteEncaixe,
            confirmacaoAutomatica: configuracao.confirmacaoAutomatica,
          }
        : null,
      horarios: horarios.map((horario) => ({
        diaSemana: horario.diaSemana,
        aberto: horario.aberto,
        abertura: horario.abertura ?? null,
        fechamento: horario.fechamento ?? null,
      })),
      fusoHorario: sistema?.fusoHorario ?? null,
    };
  }
}
