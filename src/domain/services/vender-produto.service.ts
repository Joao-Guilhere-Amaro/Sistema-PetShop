import type { ItemVendaSnapshot } from "../produto/item-venda-snapshot";
import { ProdutoNaoEncontradoError } from "../produto/errors";
import type { ProdutoRepository } from "../ports/produto-repository";
import type { Clock } from "../shared/clock";
import { validarId } from "../shared/validacao";

export interface VenderProdutoCommand {
  produtoId: string;
  quantidade: number;
}

/**
 * Valida a venda de um produto e devolve o snapshot imutável do item.
 * A persistência da venda e a baixa de estoque pertencem à Application.
 */
export class VenderProdutoService {
  constructor(
    private readonly produtos: ProdutoRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    command: VenderProdutoCommand,
  ): Promise<ItemVendaSnapshot> {
    const produtoId = validarId(command.produtoId, "produtoId");
    const produto = await this.produtos.buscarPorId(produtoId);
    if (!produto) throw new ProdutoNaoEncontradoError(produtoId);

    return produto.prepararVenda(command.quantidade, this.clock.agora());
  }
}
