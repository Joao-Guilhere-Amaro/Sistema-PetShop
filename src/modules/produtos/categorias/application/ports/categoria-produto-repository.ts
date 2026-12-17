import type { CategoriaProduto } from "../../domain/categoria-produto";
import type {
  CategoriaProdutoOrdenacao,
  DirecaoOrdenacao,
} from "../dto/categoria-produto.dto";

/** Filtros já normalizados da listagem. */
export interface CategoriaProdutoFiltros {
  busca?: string;
  ativo?: boolean;
  page: number;
  limit: number;
  ordenarPor: CategoriaProdutoOrdenacao;
  ordem: DirecaoOrdenacao;
}

/** Página de categorias mais o total antes da paginação. */
export interface CategoriaProdutoPaginado {
  itens: CategoriaProduto[];
  total: number;
}

/** Dados já validados e normalizados para criar uma categoria. */
export interface CategoriaProdutoCriacao {
  nome: string;
  descricao: string | null;
  ativo: boolean;
}

/**
 * Alteração parcial: chave ausente = não alterar; `null` limpa `descricao`.
 */
export type CategoriaProdutoAtualizacao =
  Partial<CategoriaProdutoCriacao>;

/**
 * Porta de persistência do submódulo Categorias.
 *
 * A comparação de `nome` para unicidade é feita sem diferenciar caixa no
 * repositório; a constraint do banco (`CategoriaProduto_nome_key`) é a
 * garantia de concorrência.
 */
export interface CategoriaProdutoRepository {
  listar(filtros: CategoriaProdutoFiltros): Promise<CategoriaProdutoPaginado>;
  buscarPorId(id: number): Promise<CategoriaProduto | null>;
  buscarPorNome(nome: string): Promise<CategoriaProduto | null>;
  criar(dados: CategoriaProdutoCriacao): Promise<CategoriaProduto>;
  /** Devolve `null` quando a categoria não existe. */
  atualizar(
    id: number,
    dados: CategoriaProdutoAtualizacao,
  ): Promise<CategoriaProduto | null>;
}
