import { ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type {
  AlterarStatusClienteInput,
  AlterarStatusClienteSaida,
} from "../dto/cliente.dto";
import { paraDataIso } from "../dto/cliente.dto";
import type { ClienteRepository } from "../ports/cliente-repository";
import { validarIdCliente } from "../validacao";

/**
 * `PATCH /clientes/:id/status`.
 *
 * Idempotente: repetir o valor atual devolve 200 com o estado atual e o
 * `updatedAt` inalterado (a porta de persistência não regrava).
 */
export class AlterarStatusCliente {
  constructor(private readonly clientes: ClienteRepository) {}

  async executar(
    id: number,
    input: AlterarStatusClienteInput,
  ): Promise<AlterarStatusClienteSaida> {
    validarIdCliente(id);
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const cliente = await this.clientes.alterarStatus(id, input.ativo);
    if (!cliente) throw new ClienteNaoEncontradoError(String(id));

    return {
      id: cliente.id,
      ativo: cliente.ativo,
      updatedAt: paraDataIso(cliente.updatedAt),
    };
  }
}
