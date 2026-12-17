import type { CategoriaProduto } from "../../domain/categoria-produto";

/** Ordenações aceitas pela listagem de categorias. */
export type CategoriaProdutoOrdenacao = "nome" | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/** Corpo aceito por `POST /categorias-produtos`. */
export interface CriarCategoriaProdutoInput {
  nome: string;
  descricao?: string | null;
}

/** Corpo aceito por `PATCH /categorias-produtos/:id`. */
export interface AtualizarCategoriaProdutoInput
  extends Partial<CriarCategoriaProdutoInput> {
  ativo?: boolean;
}

/** Query aceita por `GET /categorias-produtos`. */
export interface ListarCategoriasProdutosInput {
  busca?: string;
  ativo?: boolean;
  page?: number;
  limit?: number;
  ordenarPor?: CategoriaProdutoOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Categoria no formato do contrato (seção 2.1 de `docs/contratos/produtos.md`). */
export interface CategoriaProdutoSaida {
  id: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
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

/** Resultado de `GET /categorias-produtos`. */
export interface ListarCategoriasProdutosSaida {
  itens: CategoriaProdutoSaida[];
  meta: MetaPaginacao;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta a entidade no DTO de saída do contrato. */
export function paraCategoriaProdutoSaida(
  categoria: CategoriaProduto,
): CategoriaProdutoSaida {
  return {
    id: categoria.id,
    nome: categoria.nome,
    descricao: categoria.descricao,
    ativo: categoria.ativo,
    createdAt: paraDataIso(categoria.createdAt),
    updatedAt: paraDataIso(categoria.updatedAt),
  };
}
