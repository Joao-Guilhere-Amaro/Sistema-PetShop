import type { CategoriaProdutoData } from "../../domain/categoria-produto.entity";
import type { MovimentacaoEstoqueData } from "../../domain/movimentacao-estoque.entity";
import type { ProdutoData } from "../../domain/produto.entity";

/**
 * Tipos de domínio do submódulo Produtos, derivados do contrato Prisma.
 *
 * Os tipos-espelho de `src/modules/produtos/domain/` não são alterados; estes
 * aliases apenas dão nome ao que a aplicação usa.
 */
export type Produto = ProdutoData;
export type MovimentacaoEstoque = MovimentacaoEstoqueData;

/** Resumo da categoria embutido no produto. */
export interface CategoriaResumo {
  id: number;
  nome: string;
  ativo: boolean;
}

/** Resumo do fornecedor principal embutido no produto. */
export interface FornecedorResumo {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  ativo: boolean;
}

/** Produto com relações de leitura e saldo derivado. */
export interface ProdutoComEstoque extends Produto {
  categoria: CategoriaResumo | null;
  fornecedor: FornecedorResumo | null;
  estoqueAtual: string;
}

/** Referência de categoria usada na validação do produto. */
export interface CategoriaReferencia {
  id: number;
  ativo: boolean;
}

/** Referência de fornecedor usada na validação do produto. */
export interface FornecedorReferencia {
  id: number;
  ativo: boolean;
}

/** Tipo do cadastro de categoria usado apenas na tipagem de projeção. */
export type CategoriaProdutoRegistro = CategoriaProdutoData;
