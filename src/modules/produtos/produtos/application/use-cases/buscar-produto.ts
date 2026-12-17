import { ProdutoNaoEncontradoError } from "../../domain/errors";
import type { ProdutoSaida } from "../dto/produto.dto";
import { paraProdutoSaida } from "../dto/produto.dto";
import type { ProdutoRepository } from "../ports/produto-repository";
import { validarIdProduto } from "../validacao";

/** `GET /produtos/:id`. */
export class BuscarProduto {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(id: number): Promise<ProdutoSaida> {
    validarIdProduto(id);

    const produto = await this.produtos.buscarPorId(id);
    if (!produto) throw new ProdutoNaoEncontradoError(String(id));

    return paraProdutoSaida(produto);
  }
}
