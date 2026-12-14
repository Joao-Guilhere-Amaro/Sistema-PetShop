import { ServicoNaoEncontradoError } from "../../../../domain/servico/errors";
import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type {
  AlterarStatusServicoInput,
  AlterarStatusServicoSaida,
} from "../dto/servico.dto";
import { paraDataIso } from "../dto/servico.dto";
import type { ServicoRepository } from "../ports/servico-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `PATCH /servicos/:id/status`.
 *
 * Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`.
 */
export class AlterarStatusServico {
  constructor(
    private readonly servicos: ServicoRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: AlterarStatusServicoInput,
  ): Promise<AlterarStatusServicoSaida> {
    validarIdPositivo(id, "id");
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const servico = await this.servicos.buscarPorId(id);
    if (!servico) throw new ServicoNaoEncontradoError(String(id));

    const mudou = servico.alterarStatus(input.ativo, this.clock.agora());
    if (!mudou) {
      return {
        id: servico.id,
        ativo: servico.ativo,
        updatedAt: paraDataIso(servico.updatedAt),
      };
    }

    const salvo = await this.servicos.salvar(servico);
    if (!salvo) throw new ServicoNaoEncontradoError(String(id));

    return {
      id: salvo.id,
      ativo: salvo.ativo,
      updatedAt: paraDataIso(salvo.updatedAt),
    };
  }
}
