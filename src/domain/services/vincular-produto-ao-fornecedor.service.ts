import {
  FornecedorNaoEncontradoError,
} from "../fornecedor/errors";
import { VinculoProdutoFornecedor } from "../fornecedor/vinculo-produto-fornecedor";
import type { FornecedorRepository } from "../ports/fornecedor-repository";
import type { ProdutoRepository } from "../ports/produto-repository";
import { ProdutoNaoEncontradoError } from "../produto/errors";
import { validarId } from "../shared/validacao";

export interface VincularProdutoAoFornecedorCommand {
  produtoId: string;
  fornecedorId: string;
}

/**
 * Valida a associação produto ↔ fornecedor. Persistir o `fornecedorId` no
 * produto é responsabilidade da Application.
 */
export class VincularProdutoAoFornecedorService {
  constructor(
    private readonly produtos: ProdutoRepository,
    private readonly fornecedores: FornecedorRepository,
  ) {}

  async executar(
    command: VincularProdutoAoFornecedorCommand,
  ): Promise<VinculoProdutoFornecedor> {
    const produtoId = validarId(command.produtoId, "produtoId");
    const fornecedorId = validarId(command.fornecedorId, "fornecedorId");

    const produto = await this.produtos.buscarPorId(produtoId);
    if (!produto) throw new ProdutoNaoEncontradoError(produtoId);

    const fornecedor = await this.fornecedores.buscarPorId(fornecedorId);
    if (!fornecedor) throw new FornecedorNaoEncontradoError(fornecedorId);
    fornecedor.garantirAtivo();

    return VinculoProdutoFornecedor.criar({ produtoId, fornecedorId });
  }
}
