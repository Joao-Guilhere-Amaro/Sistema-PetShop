import { CompraNaoEncontradaError } from "../../../../domain/compra/errors";
import type { ListarRecebimentosSaida } from "../dto/compra.dto";
import { paraRecebimentoSaida } from "../dto/compra.dto";
import type { CompraRepository } from "../ports/compra-repository";
import {
  LIMITE_PADRAO,
  PAGE_PADRAO,
  validarIdPositivo,
  validarPaginacao,
} from "../validacao";

/** `GET /compras/:id/recebimentos`. */
export class ListarRecebimentosCompra {
  constructor(private readonly compras: CompraRepository) {}

  async executar(
    id: number,
    page: number = PAGE_PADRAO,
    limit: number = LIMITE_PADRAO,
  ): Promise<ListarRecebimentosSaida> {
    validarIdPositivo(id);
    validarPaginacao(page, limit);

    const compra = await this.compras.buscarPorId(id);
    if (!compra) throw new CompraNaoEncontradaError(String(id));

    const { itens, total } = await this.compras.listarRecebimentos(
      id,
      page,
      limit,
    );

    return {
      itens: itens.map(paraRecebimentoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
