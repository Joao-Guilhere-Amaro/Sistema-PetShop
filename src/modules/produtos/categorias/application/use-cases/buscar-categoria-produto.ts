import { CategoriaProdutoNaoEncontradaError } from "../../domain/errors";
import type { CategoriaProdutoSaida } from "../dto/categoria-produto.dto";
import { paraCategoriaProdutoSaida } from "../dto/categoria-produto.dto";
import type { CategoriaProdutoRepository } from "../ports/categoria-produto-repository";
import { validarIdCategoria } from "../validacao";

/** `GET /categorias-produtos/:id`. */
export class BuscarCategoriaProduto {
  constructor(private readonly categorias: CategoriaProdutoRepository) {}

  async executar(id: number): Promise<CategoriaProdutoSaida> {
    validarIdCategoria(id);

    const categoria = await this.categorias.buscarPorId(id);
    if (!categoria) throw new CategoriaProdutoNaoEncontradaError();

    return paraCategoriaProdutoSaida(categoria);
  }
}
