import { ehStatusCompra } from "../../../../domain/compra/status-compra";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type {
  ListarComprasInput,
  ListarComprasSaida,
} from "../dto/compra.dto";
import { paraCompraResumoSaida } from "../dto/compra.dto";
import type { CompraRepository } from "../ports/compra-repository";
import {
  LIMITE_PADRAO,
  PAGE_PADRAO,
  interpretarData,
  validarIdPositivo,
  validarPaginacao,
} from "../validacao";

/** `GET /compras`. */
export class ListarCompras {
  constructor(private readonly compras: CompraRepository) {}

  async executar(
    input: ListarComprasInput = {},
  ): Promise<ListarComprasSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;
    validarPaginacao(page, limit);

    if (input.fornecedorId !== undefined) {
      validarIdPositivo(input.fornecedorId, "fornecedorId");
    }
    if (input.status !== undefined && !ehStatusCompra(input.status)) {
      throw new ValorInvalidoError("status");
    }

    const de =
      input.de !== undefined && input.de.trim() !== ""
        ? interpretarData(input.de, "de")
        : undefined;
    const ate =
      input.ate !== undefined && input.ate.trim() !== ""
        ? interpretarData(input.ate, "ate")
        : undefined;
    if (de && ate && de.getTime() > ate.getTime()) {
      throw new ValorInvalidoError("periodo");
    }

    const { itens, total } = await this.compras.listar({
      de,
      ate,
      fornecedorId: input.fornecedorId,
      status: input.status,
      page,
      limit,
    });

    return {
      itens: itens.map(paraCompraResumoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
