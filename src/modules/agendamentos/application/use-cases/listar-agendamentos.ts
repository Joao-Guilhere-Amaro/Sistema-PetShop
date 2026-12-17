import {
  ehStatusAgendamento,
} from "../../../../domain/agendamento/status-agendamento";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { interpretarData } from "../../domain/agendamento.validacao";
import type {
  ListarAgendamentosInput,
  ListarAgendamentosSaida,
} from "../dto/agendamento.dto";
import { paraAgendamentoSaida } from "../dto/agendamento.dto";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import {
  LIMITE_PADRAO,
  PAGE_PADRAO,
  validarIdPositivo,
  validarPaginacao,
} from "../validacao";

/** `GET /agendamentos`. */
export class ListarAgendamentos {
  constructor(private readonly agendamentos: AgendamentoRepository) {}

  async executar(
    input: ListarAgendamentosInput = {},
  ): Promise<ListarAgendamentosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;
    validarPaginacao(page, limit);

    if (input.funcionarioId !== undefined) {
      validarIdPositivo(input.funcionarioId, "funcionarioId");
    }
    if (input.status !== undefined && !ehStatusAgendamento(input.status)) {
      throw new ValorInvalidoError("status");
    }

    const de =
      input.de !== undefined && input.de.trim() !== ""
        ? interpretarData(input.de, "de")
        : undefined;
    const ate =
      input.ate !== undefined && input.ate.trim() !== ""
        ? interpretarData(input.ate, "ate")
        : undefined;
    if (de && ate && de.getTime() > ate.getTime()) {
      throw new ValorInvalidoError("periodo");
    }

    const { itens, total } = await this.agendamentos.listar({
      de,
      ate,
      funcionarioId: input.funcionarioId,
      status: input.status,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "inicio",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraAgendamentoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
