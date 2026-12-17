import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import { ProdutoNaoEncontradoError } from "../../domain/errors";
import type {
  ListarMovimentacoesProdutoInput,
  ListarMovimentacoesProdutoSaida,
} from "../dto/produto.dto";
import { paraMovimentacaoSaida } from "../dto/produto.dto";
import type { ProdutoRepository } from "../ports/produto-repository";
import { validarIdProduto } from "../validacao";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/** `GET /produtos/:id/movimentacoes`. */
export class ListarMovimentacoesProduto {
  constructor(private readonly produtos: ProdutoRepository) {}

  async executar(
    id: number,
    input: ListarMovimentacoesProdutoInput = {},
  ): Promise<ListarMovimentacoesProdutoSaida> {
    validarIdProduto(id);

    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;
    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const produto = await this.produtos.buscarPorId(id);
    if (!produto) throw new ProdutoNaoEncontradoError(String(id));

    const de = this.dataOpcional(input.de, "de");
    const ate = this.dataOpcional(input.ate, "ate");
    if (de && ate && de.getTime() > ate.getTime()) {
      throw new ValorInvalidoError("periodo");
    }

    const { itens, total } = await this.produtos.listarMovimentacoes({
      produtoId: id,
      de,
      ate,
      tipo: input.tipo,
      page,
      limit,
    });

    return {
      itens: itens.map(paraMovimentacaoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  private dataOpcional(
    valor: string | undefined,
    campo: string,
  ): Date | undefined {
    if (valor === undefined || valor.trim() === "") return undefined;

    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) throw new ValorInvalidoError(campo);

    return data;
  }
}
