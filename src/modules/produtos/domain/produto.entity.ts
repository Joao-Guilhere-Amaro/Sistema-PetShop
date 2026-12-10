import type { Models } from '../../../../prisma/contract';

import type { ItemCompra } from '../../compras/domain/item-compra.entity';
import type { ItemVenda } from '../../vendas/domain/item-venda.entity';
import type { CategoriaProduto } from './categoria-produto.entity';
import type { Fornecedor } from './fornecedor.entity';
import type { MovimentacaoEstoque } from './movimentacao-estoque.entity';

/**
 * Dados escalares do model Prisma `Produto`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ProdutoData = Pick<
  Models.public_Produto,
  | 'id'
  | 'nome'
  | 'descricao'
  | 'sku'
  | 'codigoBarras'
  | 'unidade'
  | 'precoCusto'
  | 'precoVenda'
  | 'estoqueMinimo'
  | 'ativo'
  | 'categoriaId'
  | 'fornecedorId'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `Produto` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface ProdutoRelacionamentos {
  /** N:1 anulável; alvo: `CategoriaProduto`. */
  categoria: CategoriaProduto | null;
  /** N:1 anulável; alvo: `Fornecedor`. */
  fornecedor: Fornecedor | null;
  /** 1:N; alvo: `MovimentacaoEstoque`. */
  movimentacoes: MovimentacaoEstoque[];
  /** 1:N; alvo: `ItemCompra`. */
  itensCompra: ItemCompra[];
  /** 1:N; alvo: `ItemVenda`. */
  itensVenda: ItemVenda[];
}

export type ProdutoProps = ProdutoData & Partial<ProdutoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `Produto`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class Produto implements ProdutoProps {
  id: ProdutoData['id'];
  nome: ProdutoData['nome'];
  descricao: ProdutoData['descricao'];
  sku: ProdutoData['sku'];
  codigoBarras: ProdutoData['codigoBarras'];
  unidade: ProdutoData['unidade'];
  precoCusto: ProdutoData['precoCusto'];
  precoVenda: ProdutoData['precoVenda'];
  estoqueMinimo: ProdutoData['estoqueMinimo'];
  ativo: ProdutoData['ativo'];
  categoriaId: ProdutoData['categoriaId'];
  fornecedorId: ProdutoData['fornecedorId'];
  createdAt: ProdutoData['createdAt'];
  updatedAt: ProdutoData['updatedAt'];
  categoria?: CategoriaProduto | null;
  fornecedor?: Fornecedor | null;
  movimentacoes?: MovimentacaoEstoque[];
  itensCompra?: ItemCompra[];
  itensVenda?: ItemVenda[];

  constructor(props: ProdutoProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.descricao = props.descricao;
    this.sku = props.sku;
    this.codigoBarras = props.codigoBarras;
    this.unidade = props.unidade;
    this.precoCusto = props.precoCusto;
    this.precoVenda = props.precoVenda;
    this.estoqueMinimo = props.estoqueMinimo;
    this.ativo = props.ativo;
    this.categoriaId = props.categoriaId;
    this.fornecedorId = props.fornecedorId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.categoria = props.categoria;
    this.fornecedor = props.fornecedor;
    this.movimentacoes = props.movimentacoes;
    this.itensCompra = props.itensCompra;
    this.itensVenda = props.itensVenda;
  }
}
