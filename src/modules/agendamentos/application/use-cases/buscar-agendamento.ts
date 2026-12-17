import { AgendamentoNaoEncontradoError } from "../../../../domain/agendamento/errors";
import type { AgendamentoSaida } from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `GET /agendamentos/:id`. */
export class BuscarAgendamento {
  constructor(private readonly agendamentos: AgendamentoRepository) {}

  async executar(id: number): Promise<AgendamentoSaida> {
    validarIdPositivo(id);
    const agendamento = await this.agendamentos.buscarPorId(id);
    if (!agendamento) throw new AgendamentoNaoEncontradoError(String(id));
    return paraAgendamentoSaida(agendamento);
  }
}
