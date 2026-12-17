import { AgendamentoNaoEncontradoError } from "../../../../domain/agendamento/errors";
import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import { validarTransicaoAgendamento } from "../../domain/agendamento.validacao";
import type { AgendamentoSaida } from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `POST /agendamentos/:id/inicio` (CONFIRMADO → EM_ANDAMENTO). */
export class IniciarAgendamento {
  constructor(private readonly agendamentos: AgendamentoRepository) {}

  async executar(id: number): Promise<AgendamentoSaida> {
    validarIdPositivo(id);
    const atual = await this.agendamentos.buscarPorId(id);
    if (!atual) throw new AgendamentoNaoEncontradoError(String(id));

    validarTransicaoAgendamento(
      atual.status as StatusAgendamento,
      "EM_ANDAMENTO",
    );
    const atualizado = await this.agendamentos.alterarStatus(
      id,
      { status: "EM_ANDAMENTO" },
      atual.status as StatusAgendamento,
    );
    if (!atualizado) throw new AgendamentoNaoEncontradoError(String(id));
    return paraAgendamentoSaida(atualizado);
  }
}
