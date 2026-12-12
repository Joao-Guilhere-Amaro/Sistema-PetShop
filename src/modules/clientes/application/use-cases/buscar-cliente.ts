import { ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import type { ClienteSaida } from "../dto/cliente.dto";
import { paraClienteSaida } from "../dto/cliente.dto";
import type { ClienteRepository } from "../ports/cliente-repository";
import { validarIdCliente } from "../validacao";

/** `GET /clientes/:id`. */
export class BuscarCliente {
  constructor(private readonly clientes: ClienteRepository) {}

  async executar(id: number): Promise<ClienteSaida> {
    validarIdCliente(id);

    const cliente = await this.clientes.buscarPorId(id);
    if (!cliente) throw new ClienteNaoEncontradoError(String(id));

    return paraClienteSaida(cliente);
  }
}
