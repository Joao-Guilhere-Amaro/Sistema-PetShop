import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { validarCancelamentoCompra } from "../../domain/compra.validacao";
import type { CancelarCompraInput, CompraSaida } from "../dto/compra.dto";
import { paraCompraSaida } from "../dto/compra.dto";
import { montarIdempotencia } from "../idempotencia";
import type { CompraRepository } from "../ports/compra-repository";
import { validarIdPositivo } from "../validacao";

export interface ContextoDeCancelamento {
  usuarioId: number;
  chaveIdempotencia?: string;
}

/** `POST /compras/:id/cancelamentos`. */
export class CancelarCompra {
  constructor(
    private readonly compras: CompraRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: CancelarCompraInput,
    contexto: ContextoDeCancelamento,
  ): Promise<CompraSaida> {
    validarIdPositivo(id);
    if (!Number.isInteger(contexto.usuarioId) || contexto.usuarioId < 1) {
      throw new ValorInvalidoError("usuarioId");
    }

    const agora = this.clock.agora();
    const idempotencia = montarIdempotencia(
      contexto.chaveIdempotencia,
      "cancelar-compra",
      `compra:${id}`,
      { id, input },
    );

    return this.compras.cancelar(
      id,
      (compra) => validarCancelamentoCompra(compra, input?.motivo),
      { dataOperacao: agora, usuarioId: contexto.usuarioId },
      paraCompraSaida,
      idempotencia,
    );
  }
}
