import { AgendamentoNaoEncontradoError } from "../../../../domain/agendamento/errors";
import type { StatusAgendamento } from "../../../../domain/agendamento/status-agendamento";
import { textoOpcional } from "../../../../domain/shared/validacao";
import { validarTransicaoAgendamento } from "../../domain/agendamento.validacao";
import type {
  AgendamentoSaida,
  ConfirmarAgendamentoInput,
} from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import type {
  AgendamentoRepository,
  AgendamentoStatusAtualizacao,
} from "../ports/agendamento-repository";
import { validarIdPositivo } from "../validacao";

/** `POST /agendamentos/:id/confirmacoes` (AGENDADO → CONFIRMADO). */
export class ConfirmarAgendamento {
  constructor(private readonly agendamentos: AgendamentoRepository) {}

  async executar(
    id: number,
    input: ConfirmarAgendamentoInput = {},
  ): Promise<AgendamentoSaida> {
    validarIdPositivo(id);
    const atual = await this.agendamentos.buscarPorId(id);
    if (!atual) throw new AgendamentoNaoEncontradoError(String(id));

    validarTransicaoAgendamento(
      atual.status as StatusAgendamento,
      "CONFIRMADO",
    );
    const dados: AgendamentoStatusAtualizacao = { status: "CONFIRMADO" };
    if (input.observacoes !== undefined) {
      dados.observacoes = textoOpcional(input.observacoes, "observacoes");
    }

    const atualizado = await this.agendamentos.alterarStatus(
      id,
      dados,
      atual.status as StatusAgendamento,
    );
    if (!atualizado) throw new AgendamentoNaoEncontradoError(String(id));
    return paraAgendamentoSaida(atualizado);
  }
}
