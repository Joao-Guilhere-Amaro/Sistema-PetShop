import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import type {
  ListarProdutosInput,
  ListarProdutosSaida,
} from "../dto/produto.dto";
import { paraProdutoSaida } from "../dto/produto.dto";
import type { ProdutoRepository } from "../ports/produto-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/** `GET /produtos`. */
export class ListarProdutos {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(input: ListarProdutosInput = {}): Promise<ListarProdutosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }
    if (
      input.categoriaId !== undefined &&
      (!Number.isInteger(input.categoriaId) || input.categoriaId < 1)
    ) {
      throw new ValorInvalidoError("categoriaId");
    }

    const { itens, total } = await this.produtos.listar({
      busca: input.busca?.trim() || undefined,
      categoriaId: input.categoriaId,
      estoque: input.estoque,
      ativo: input.ativo,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraProdutoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
