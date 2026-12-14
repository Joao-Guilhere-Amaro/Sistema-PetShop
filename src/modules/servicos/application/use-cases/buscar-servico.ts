import { ServicoNaoEncontradoError } from "../../../../domain/servico/errors";
import type { ServicoSaida } from "../dto/servico.dto";
import { paraServicoSaida } from "../dto/servico.dto";
import type { ServicoRepository } from "../ports/servico-repository";
import { validarIdPositivo } from "../validacao";

/** `GET /servicos/:id`. */
export class BuscarServico {
  constructor(private readonly servicos: ServicoRepository) {}

  async executar(id: number): Promise<ServicoSaida> {
    validarIdPositivo(id, "id");

    const servico = await this.servicos.buscarPorId(id);
    if (!servico) throw new ServicoNaoEncontradoError(String(id));

    return paraServicoSaida(servico);
  }
}
