import { ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import type { ListarAnimaisInput, ListarAnimaisSaida } from "../dto/animal.dto";
import type { ClienteDoAnimalRepository } from "../ports/cliente-do-animal-repository";
import { validarIdPositivo } from "../validacao";
import { ListarAnimais } from "./listar-animais";

/**
 * `GET /clientes/:id/animais`.
 *
 * Reutiliza o caso de uso de listagem. O cliente é o recurso da rota: se não
 * existir, 404 (diferente do POST, onde o cliente é referência do body).
 */
export class ListarAnimaisDoCliente {
  constructor(
    private readonly clientes: ClienteDoAnimalRepository,
    private readonly listarAnimais: ListarAnimais,
  ) {}

  async executar(
    clienteId: number,
    input: Omit<ListarAnimaisInput, "clienteId"> = {},
  ): Promise<ListarAnimaisSaida> {
    validarIdPositivo(clienteId, "id");

    const cliente = await this.clientes.buscarPorId(clienteId);
    if (!cliente) throw new ClienteNaoEncontradoError(String(clienteId));

    return this.listarAnimais.executar({ ...input, clienteId });
  }
}
