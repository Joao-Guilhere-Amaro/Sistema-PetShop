import type { Compra } from "../compra/compra";

export interface CompraRepository {
  buscarPorId(id: string): Promise<Compra | null>;
  salvar(compra: Compra): Promise<void>;
}
