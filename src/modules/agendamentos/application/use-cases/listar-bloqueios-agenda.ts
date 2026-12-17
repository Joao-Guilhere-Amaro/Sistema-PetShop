import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { interpretarData } from "../../domain/agendamento.validacao";
import type {
  ListarBloqueiosInput,
  ListarBloqueiosSaida,
} from "../dto/agendamento.dto";
import { paraBloqueioSaida } from "../dto/agendamento.dto";
import type { BloqueioAgendaRepository } from "../ports/bloqueio-agenda-repository";
import {
  LIMITE_PADRAO,
  PAGE_PADRAO,
  validarIdPositivo,
  validarPaginacao,
} from "../validacao";

/** `GET /bloqueios-agenda`. */
export class ListarBloqueiosAgenda {
  constructor(private readonly bloqueios: BloqueioAgendaRepository) {}

  async executar(
    input: ListarBloqueiosInput = {},
  ): Promise<ListarBloqueiosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;
    validarPaginacao(page, limit);

    if (input.funcionarioId !== undefined) {
      validarIdPositivo(input.funcionarioId, "funcionarioId");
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

    const { itens, total } = await this.bloqueios.listar({
      de,
      ate,
      funcionarioId: input.funcionarioId,
      page,
      limit,
    });

    return {
      itens: itens.map(paraBloqueioSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
