import type { UnidadeMedida } from "../../../domain/produto/unidade-medida";
import type {
  FornecedorReferencia,
  ProdutoReferencia,
  ReferenciasDaCompraRepository,
} from "../application/ports/referencias-da-compra-repository";
import { dbPadrao, type ComprasDatabase } from "./database";

/** Consultas de referência (fornecedor/produto) usadas pelos casos de uso. */
export class PrismaReferenciasDaCompraRepository
  implements ReferenciasDaCompraRepository
{
  constructor(private readonly db: ComprasDatabase = dbPadrao) {}

  async buscarFornecedor(id: number): Promise<FornecedorReferencia | null> {
    const linha = await this.db.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.eq(id),
    ).first();
    if (!linha) return null;
    return {
      id: linha.id,
      razaoSocial: linha.razaoSocial,
      nomeFantasia: linha.nomeFantasia,
      cnpj: linha.cnpj,
      ativo: linha.ativo,
    };
  }

  async buscarProdutos(
    ids: readonly number[],
  ): Promise<ProdutoReferencia[]> {
    if (ids.length === 0) return [];
    const linhas = await this.db.orm.public.Produto.where((produto) =>
      produto.id.in([...ids]),
    ).all();
    return linhas.map((produto) => ({
      id: produto.id,
      nome: produto.nome,
      unidade: produto.unidade as UnidadeMedida,
      ativo: produto.ativo,
    }));
  }
}
