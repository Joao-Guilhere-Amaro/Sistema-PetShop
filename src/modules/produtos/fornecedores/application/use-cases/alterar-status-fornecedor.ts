import { FornecedorNaoEncontradoError } from "../../domain/errors";
import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import type {
  AlterarStatusFornecedorInput,
  AlterarStatusFornecedorSaida,
} from "../dto/fornecedor.dto";
import { paraDataIso } from "../dto/fornecedor.dto";
import type { FornecedorRepository } from "../ports/fornecedor-repository";
import { validarIdFornecedor } from "../validacao";

/**
 * `PATCH /fornecedores/:id/status`.
 *
 * Idempotente: repetir o valor atual devolve 200 com o estado atual e o
 * `updatedAt` inalterado (a porta de persistência não regrava). Não existe
 * `motivo`: desativar só troca `ativo` (decisão do contrato).
 */
export class AlterarStatusFornecedor {
  constructor(private readonly fornecedores: FornecedorRepository) {}

  async executar(
    id: number,
    input: AlterarStatusFornecedorInput,
  ): Promise<AlterarStatusFornecedorSaida> {
    validarIdFornecedor(id);
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const fornecedor = await this.fornecedores.alterarStatus(id, input.ativo);
    if (!fornecedor) throw new FornecedorNaoEncontradoError(String(id));

    return {
      id: fornecedor.id,
      ativo: fornecedor.ativo,
      updatedAt: paraDataIso(fornecedor.updatedAt),
    };
  }
}
