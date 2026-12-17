import { AgendamentoNaoEncontradoError } from "../../../../domain/agendamento/errors";
import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import type { Clock } from "../../../../domain/shared/clock";
import {
  validarMotivoCancelamento,
  validarTransicaoAgendamento,
} from "../../domain/agendamento.validacao";
import type {
  AgendamentoSaida,
  CancelarAgendamentoInput,
} from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `POST /agendamentos/:id/cancelamentos`. */
export class CancelarAgendamento {
  constructor(
    private readonly agendamentos: AgendamentoRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: CancelarAgendamentoInput,
  ): Promise<AgendamentoSaida> {
    validarIdPositivo(id);
    const atual = await this.agendamentos.buscarPorId(id);
    if (!atual) throw new AgendamentoNaoEncontradoError(String(id));

    const statusAtual = atual.status as StatusAgendamento;
    validarTransicaoAgendamento(statusAtual, "CANCELADO");
    const motivo = validarMotivoCancelamento(input?.motivo);
    const canceladoEm = this.clock.agora();

    const atualizado = await this.agendamentos.alterarStatus(
      id,
      {
        status: "CANCELADO",
        canceladoEm,
        motivoCancelamento: motivo,
      },
      statusAtual,
    );
    if (!atualizado) throw new AgendamentoNaoEncontradoError(String(id));
    return paraAgendamentoSaida(atualizado);
  }
}
