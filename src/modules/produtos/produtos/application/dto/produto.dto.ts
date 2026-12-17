import type {
  TipoMovimentacaoEstoque,
  UnidadeMedida,
} from "../../../domain/enums";
import type {
  MovimentacaoEstoque,
  ProdutoComEstoque,
} from "../../domain/produto";

/** Ordenações aceitas pela listagem de produtos. */
export type ProdutoOrdenacao =
  | "nome"
  | "precoVenda"
  | "precoCusto"
  | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/** Valores do filtro de estoque da listagem. */
export type ProdutoEstoqueFiltro =
  | "COM_ESTOQUE"
  | "SEM_ESTOQUE"
  | "ABAIXO_MINIMO";

/** Corpo aceito por `POST /produtos`. */
export interface CriarProdutoInput {
  nome: string;
  descricao?: string | null;
  sku?: string | null;
  codigoBarras?: string | null;
  unidade: UnidadeMedida;
  precoCusto: string;
  precoVenda: string;
  estoqueMinimo?: string;
  categoriaId?: number | null;
  fornecedorId?: number | null;
}

/** Corpo aceito por `PATCH /produtos/:id`; `unidade` e `ativo` não entram. */
export type AtualizarProdutoInput = Partial<Omit<CriarProdutoInput, "unidade">>;

/** Corpo aceito por `PATCH /produtos/:id/status`. */
export interface AlterarStatusProdutoInput {
  ativo: boolean;
}

/** Query aceita por `GET /produtos`. */
export interface ListarProdutosInput {
  busca?: string;
  categoriaId?: number;
  estoque?: ProdutoEstoqueFiltro;
  ativo?: boolean;
  page?: number;
  limit?: number;
  ordenarPor?: ProdutoOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Query aceita por `GET /produtos/:id/movimentacoes`. */
export interface ListarMovimentacoesProdutoInput {
  de?: string;
  ate?: string;
  tipo?: TipoMovimentacaoEstoque;
  page?: number;
  limit?: number;
}

/** Resumo de categoria no produto de saída. */
export interface CategoriaResumoSaida {
  id: number;
  nome: string;
  ativo: boolean;
}

/** Resumo de fornecedor no produto de saída. */
export interface FornecedorResumoSaida {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  ativo: boolean;
}

/** Produto no formato do contrato (seção 2.2 de `docs/contratos/produtos.md`). */
export interface ProdutoSaida {
  id: number;
  nome: string;
  descricao: string | null;
  sku: string | null;
  codigoBarras: string | null;
  unidade: UnidadeMedida;
  precoCusto: string;
  precoVenda: string;
  estoqueMinimo: string;
  estoqueAtual: string;
  ativo: boolean;
  categoriaId: number | null;
  categoria: CategoriaResumoSaida | null;
  fornecedorId: number | null;
  fornecedor: FornecedorResumoSaida | null;
  createdAt: string;
  updatedAt: string;
}

/** Metadados de paginação do contrato. */
export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Resultado de `GET /produtos`. */
export interface ListarProdutosSaida {
  itens: ProdutoSaida[];
  meta: MetaPaginacao;
}

/** Resultado de `PATCH /produtos/:id/status`. */
export interface AlterarStatusProdutoSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Movimentação de estoque no formato do contrato (seção 2.3). */
export interface MovimentacaoEstoqueSaida {
  id: number;
  produtoId: number;
  tipo: TipoMovimentacaoEstoque;
  quantidade: string;
  custoUnitario: string | null;
  motivo: string | null;
  observacoes: string | null;
  dataHora: string;
  usuarioId: number | null;
  compraId: number | null;
  vendaId: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Resultado de `GET /produtos/:id/movimentacoes`. */
export interface ListarMovimentacoesProdutoSaida {
  itens: MovimentacaoEstoqueSaida[];
  meta: MetaPaginacao;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta o produto com estoque no DTO de saída do contrato. */
export function paraProdutoSaida(produto: ProdutoComEstoque): ProdutoSaida {
  return {
    id: produto.id,
    nome: produto.nome,
    descricao: produto.descricao,
    sku: produto.sku,
    codigoBarras: produto.codigoBarras,
    unidade: produto.unidade,
    precoCusto: produto.precoCusto as string,
    precoVenda: produto.precoVenda as string,
    estoqueMinimo: produto.estoqueMinimo as string,
    estoqueAtual: produto.estoqueAtual,
    ativo: produto.ativo,
    categoriaId: produto.categoriaId,
    categoria: produto.categoria,
    fornecedorId: produto.fornecedorId,
    fornecedor: produto.fornecedor,
    createdAt: paraDataIso(produto.createdAt),
    updatedAt: paraDataIso(produto.updatedAt),
  };
}

/** Projeta a movimentação no DTO de saída do contrato. */
export function paraMovimentacaoSaida(
  movimentacao: MovimentacaoEstoque,
): MovimentacaoEstoqueSaida {
  return {
    id: movimentacao.id,
    produtoId: movimentacao.produtoId,
    tipo: movimentacao.tipo,
    quantidade: movimentacao.quantidade as string,
    custoUnitario: movimentacao.custoUnitario as string | null,
    motivo: movimentacao.motivo,
    observacoes: movimentacao.observacoes,
    dataHora: paraDataIso(movimentacao.dataHora),
    usuarioId: movimentacao.usuarioId,
    compraId: movimentacao.compraId,
    vendaId: movimentacao.vendaId,
    createdAt: paraDataIso(movimentacao.createdAt),
    updatedAt: paraDataIso(movimentacao.updatedAt),
  };
}
