import type { RemoverBloqueioAgendaSaida } from "../dto/agendamento.dto";
import { BloqueioAgendaNaoEncontradoError } from "../../domain/errors";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import { validarIdPositivo } from "../validacao";

/** `DELETE /bloqueios-agenda/:id` (D1). */
export class RemoverBloqueioAgenda {
  constructor(private readonly bloqueios: BloqueioAgendaRepository) {}

  async executar(id: number): Promise<RemoverBloqueioAgendaSaida> {
    validarIdPositivo(id);
    const removido = await this.bloqueios.remover(id);
    if (!removido) {
      throw new BloqueioAgendaNaoEncontradoError(String(id));
    }
    return { id };
  }
}
