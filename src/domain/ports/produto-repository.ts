import type { Produto } from "../produto/produto";

export interface ProdutoRepository {
  buscarPorId(id: string): Promise<Produto | null>;
  salvar(produto: Produto): Promise<void>;
}
