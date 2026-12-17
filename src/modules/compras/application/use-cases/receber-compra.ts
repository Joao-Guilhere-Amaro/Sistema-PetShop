import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { planejarRecebimento } from "../../domain/recebimento.validacao";
import type { ReceberCompraInput, RecebimentoSaida } from "../dto/compra.dto";
import { paraRecebimentoSaida } from "../dto/compra.dto";
import { montarIdempotencia } from "../idempotencia";
import type { CompraRepository } from "../ports/compra-repository";
import { validarIdPositivo } from "../validacao";

export interface ContextoDeRecebimento {
  usuarioId: number;
  chaveIdempotencia?: string;
}

/** `POST /compras/:id/recebimentos` (recebimento total ou parcial). */
export class ReceberCompra {
  constructor(
    private readonly compras: CompraRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: ReceberCompraInput,
    contexto: ContextoDeRecebimento,
  ): Promise<RecebimentoSaida> {
    validarIdPositivo(id);
    if (!Number.isInteger(contexto.usuarioId) || contexto.usuarioId < 1) {
      throw new ValorInvalidoError("usuarioId");
    }

    const agora = this.clock.agora();
    const idempotencia = montarIdempotencia(
      contexto.chaveIdempotencia,
      "receber-compra",
      `compra:${id}`,
      { id, input },
    );

    return this.compras.receber(
      id,
      (compra) => planejarRecebimento(compra, input?.itens ?? [], agora),
      { dataOperacao: agora, usuarioId: contexto.usuarioId },
      paraRecebimentoSaida,
      idempotencia,
    );
  }
}
