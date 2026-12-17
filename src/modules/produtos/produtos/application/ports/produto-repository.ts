import type { TipoMovimentacaoEstoque } from "../../../domain/enums";
import type {
  CategoriaReferencia,
  FornecedorReferencia,
  MovimentacaoEstoque,
  Produto,
  ProdutoComEstoque,
} from "../../domain/produto";
import type {
  DirecaoOrdenacao,
  ProdutoEstoqueFiltro,
  ProdutoOrdenacao,
} from "../dto/produto.dto";

/** Filtros já normalizados da listagem de produtos. */
export interface ProdutoFiltros {
  busca?: string;
  categoriaId?: number;
  estoque?: ProdutoEstoqueFiltro;
  ativo?: boolean;
  page: number;
  limit: number;
  ordenarPor: ProdutoOrdenacao;
  ordem: DirecaoOrdenacao;
}

/** Página de produtos (com estoque derivado) mais o total. */
export interface ProdutoPaginado {
  itens: ProdutoComEstoque[];
  total: number;
}

/** Dados já validados e normalizados para criar um produto. */
export interface ProdutoCriacao {
  nome: string;
  descricao: string | null;
  sku: string | null;
  codigoBarras: string | null;
  unidade: Produto["unidade"];
  precoCusto: string;
  precoVenda: string;
  estoqueMinimo: string;
  ativo: boolean;
  categoriaId: number | null;
  fornecedorId: number | null;
}

/**
 * Alteração parcial: chave ausente = não alterar; `null` limpa os opcionais.
 *
 * `ativo` tem rota própria e `unidade` é imutável após a criação.
 */
export type ProdutoAtualizacao = Partial<
  Omit<ProdutoCriacao, "ativo" | "unidade">
>;

/** Filtros já resolvidos da listagem de movimentações. */
export interface MovimentacaoFiltros {
  produtoId: number;
  de?: Date;
  ate?: Date;
  tipo?: TipoMovimentacaoEstoque;
  page: number;
  limit: number;
}

/** Página de movimentações mais o total antes da paginação. */
export interface MovimentacaoPaginada {
  itens: MovimentacaoEstoque[];
  total: number;
}

/**
 * Porta de persistência do submódulo Produtos.
 *
 * Não altera as portas clássicas de `src/domain/ports/`. O saldo é derivado de
 * `MovimentacaoEstoque` e calculado pelo repositório; a unicidade de `sku` e
 * `codigoBarras` é garantida pelo banco e traduzida em erro de domínio.
 */
export interface ProdutoRepository {
  listar(filtros: ProdutoFiltros): Promise<ProdutoPaginado>;
  buscarPorId(id: number): Promise<ProdutoComEstoque | null>;
  buscarPorSku(sku: string): Promise<Produto | null>;
  buscarPorCodigoBarras(codigoBarras: string): Promise<Produto | null>;
  criar(dados: ProdutoCriacao): Promise<Produto>;
  /** Devolve `null` quando o produto não existe. */
  atualizar(id: number, dados: ProdutoAtualizacao): Promise<Produto | null>;
  /** Idempotente: repetir o estado atual não altera `updatedAt`. */
  alterarStatus(id: number, ativo: boolean): Promise<Produto | null>;
  /** Referência usada para validar `categoriaId` no body. */
  buscarCategoria(id: number): Promise<CategoriaReferencia | null>;
  /** Referência usada para validar `fornecedorId` no body. */
  buscarFornecedor(id: number): Promise<FornecedorReferencia | null>;
  listarMovimentacoes(
    filtros: MovimentacaoFiltros,
  ): Promise<MovimentacaoPaginada>;
}
