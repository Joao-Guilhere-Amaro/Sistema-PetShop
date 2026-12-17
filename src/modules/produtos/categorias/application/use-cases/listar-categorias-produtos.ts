import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import type {
  ListarCategoriasProdutosInput,
  ListarCategoriasProdutosSaida,
} from "../dto/categoria-produto.dto";
import { paraCategoriaProdutoSaida } from "../dto/categoria-produto.dto";
import type { CategoriaProdutoRepository } from "../ports/categoria-produto-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/** `GET /categorias-produtos`. */
export class ListarCategoriasProdutos {
  constructor(private readonly categorias: CategoriaProdutoRepository) {}

  async executar(
    input: ListarCategoriasProdutosInput = {},
  ): Promise<ListarCategoriasProdutosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const { itens, total } = await this.categorias.listar({
      busca: input.busca?.trim() || undefined,
      ativo: input.ativo,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraCategoriaProdutoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
