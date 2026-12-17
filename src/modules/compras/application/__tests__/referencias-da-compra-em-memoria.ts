import type { UnidadeMedida } from "../../../../domain/produto/unidade-medida";
import type {
  FornecedorReferencia,
  ProdutoReferencia,
  ReferenciasDaCompraRepository,
} from "../ports/referencias-da-compra-repository";

/** Fake das consultas de fornecedor/produto para os casos de uso e HTTP. */
export class ReferenciasDaCompraEmMemoria
  implements ReferenciasDaCompraRepository
{
  readonly fornecedores = new Map<number, FornecedorReferencia>();
  readonly produtos = new Map<number, ProdutoReferencia>();

  adicionarFornecedor(
    fornecedor: Partial<FornecedorReferencia> & { id: number },
  ): void {
    this.fornecedores.set(fornecedor.id, {
      id: fornecedor.id,
      razaoSocial: fornecedor.razaoSocial ?? `Fornecedor ${fornecedor.id}`,
      nomeFantasia: fornecedor.nomeFantasia ?? null,
      cnpj: fornecedor.cnpj ?? null,
      ativo: fornecedor.ativo ?? true,
    });
  }

  adicionarProduto(
    produto: Partial<ProdutoReferencia> & { id: number },
  ): void {
    this.produtos.set(produto.id, {
      id: produto.id,
      nome: produto.nome ?? `Produto ${produto.id}`,
      unidade: (produto.unidade ?? "UNIDADE") as UnidadeMedida,
      ativo: produto.ativo ?? true,
    });
  }

  desativarProduto(id: number): void {
    const produto = this.produtos.get(id);
    if (produto) this.produtos.set(id, { ...produto, ativo: false });
  }

  async buscarFornecedor(id: number): Promise<FornecedorReferencia | null> {
    return this.fornecedores.get(id) ?? null;
  }

  async buscarProdutos(
    ids: readonly number[],
  ): Promise<ProdutoReferencia[]> {
    return ids
      .map((id) => this.produtos.get(id))
      .filter((produto): produto is ProdutoReferencia => produto !== undefined);
  }
}
