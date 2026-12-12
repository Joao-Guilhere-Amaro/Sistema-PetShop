import type { Cliente } from "../cliente/cliente";

export interface ClienteRepository {
  buscarPorId(id: string): Promise<Cliente | null>;
  salvar(cliente: Cliente): Promise<void>;
}
