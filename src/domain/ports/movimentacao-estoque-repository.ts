import type { MovimentacaoEstoque } from "../estoque/movimentacao-estoque";

export interface MovimentacaoEstoqueRepository {
  buscarPorId(id: string): Promise<MovimentacaoEstoque | null>;
  salvar(movimentacao: MovimentacaoEstoque): Promise<void>;
}
