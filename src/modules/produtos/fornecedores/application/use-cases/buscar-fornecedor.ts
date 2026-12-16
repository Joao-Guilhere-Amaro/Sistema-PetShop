import { FornecedorNaoEncontradoError } from "../../domain/errors";
import type { FornecedorSaida } from "../dto/fornecedor.dto";
import { paraFornecedorSaida } from "../dto/fornecedor.dto";
import type { FornecedorRepository } from "../ports/fornecedor-repository";
import { validarIdFornecedor } from "../validacao";

/** `GET /fornecedores/:id`. */
export class BuscarFornecedor {
  constructor(private readonly fornecedores: FornecedorRepository) {}

  async executar(id: number): Promise<FornecedorSaida> {
    validarIdFornecedor(id);

    const fornecedor = await this.fornecedores.buscarPorId(id);
    if (!fornecedor) throw new FornecedorNaoEncontradoError(String(id));

    return paraFornecedorSaida(fornecedor);
  }
}
