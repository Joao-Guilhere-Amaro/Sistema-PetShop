import { CompraNaoEncontradaError } from "../../../../domain/compra/errors";
import type { CompraSaida } from "../dto/compra.dto";
import { paraCompraSaida } from "../dto/compra.dto";
import type { CompraRepository } from "../ports/compra-repository";
import { validarIdPositivo } from "../validacao";

/** `GET /compras/:id`. */
export class BuscarCompra {
  constructor(private readonly compras: CompraRepository) {}

  async executar(id: number): Promise<CompraSaida> {
    validarIdPositivo(id);
    const compra = await this.compras.buscarPorId(id);
    if (!compra) throw new CompraNaoEncontradaError(String(id));
    return paraCompraSaida(compra);
  }
}
