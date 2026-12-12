import type { Fornecedor } from "../fornecedor/fornecedor";

export interface FornecedorRepository {
  buscarPorId(id: string): Promise<Fornecedor | null>;
  salvar(fornecedor: Fornecedor): Promise<void>;
}
