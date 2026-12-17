import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import { ProdutoNaoEncontradoError } from "../../domain/errors";
import type {
  AlterarStatusProdutoInput,
  AlterarStatusProdutoSaida,
} from "../dto/produto.dto";
import { paraDataIso } from "../dto/produto.dto";
import type { ProdutoRepository } from "../ports/produto-repository";
import { validarIdProduto } from "../validacao";

/** `PATCH /produtos/:id/status`. */
export class AlterarStatusProduto {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(
    id: number,
    input: AlterarStatusProdutoInput,
  ): Promise<AlterarStatusProdutoSaida> {
    validarIdProduto(id);
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const produto = await this.produtos.alterarStatus(id, input.ativo);
    if (!produto) throw new ProdutoNaoEncontradoError(String(id));

    return {
      id: produto.id,
      ativo: produto.ativo,
      updatedAt: paraDataIso(produto.updatedAt),
    };
  }
}
