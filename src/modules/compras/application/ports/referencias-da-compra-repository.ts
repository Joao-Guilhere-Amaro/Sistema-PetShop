import type { UnidadeMedida } from "../../../../domain/produto/unidade-medida";

export interface FornecedorReferencia {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string | null;
  ativo: boolean;
}

export interface ProdutoReferencia {
  id: number;
  nome: string;
  unidade: UnidadeMedida;
  ativo: boolean;
}

/** Consultas de referência necessárias aos casos de uso de Compras. */
export interface ReferenciasDaCompraRepository {
  buscarFornecedor(id: number): Promise<FornecedorReferencia | null>;
  buscarProdutos(ids: readonly number[]): Promise<ProdutoReferencia[]>;
}
