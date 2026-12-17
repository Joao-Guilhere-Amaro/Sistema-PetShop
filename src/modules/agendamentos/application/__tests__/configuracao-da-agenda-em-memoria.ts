import { CONFIGURACAO_AGENDAMENTO_PADRAO } from "../../domain/disponibilidade";
import type {
  ConfiguracaoDaAgendaRepository,
  ContextoDaAgenda,
} from "../ports/configuracao-da-agenda-repository";

export class ConfiguracaoDaAgendaEmMemoria
  implements ConfiguracaoDaAgendaRepository
{
  private readonly contexto: ContextoDaAgenda;

  constructor(contexto: Partial<ContextoDaAgenda> = {}) {
    this.contexto = {
      configuracao: contexto.configuracao ?? {
        ...CONFIGURACAO_AGENDAMENTO_PADRAO,
      },
      horarios: contexto.horarios ?? [],
      fusoHorario: contexto.fusoHorario ?? "America/Maceio",
    };
  }

  async obterContexto(): Promise<ContextoDaAgenda> {
    return this.contexto;
  }
}
