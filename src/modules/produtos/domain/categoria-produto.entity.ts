import type { Models } from '../../../../prisma/contract';

import type { Produto } from './produto.entity';

/**
 * Dados escalares do model Prisma `CategoriaProduto`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type CategoriaProdutoData = Pick<
  Models.public_CategoriaProduto,
  'id' | 'nome' | 'descricao' | 'ativo' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `CategoriaProduto` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface CategoriaProdutoRelacionamentos {
  /** 1:N; alvo: `Produto`. */
  produtos: Produto[];
}

export type CategoriaProdutoProps = CategoriaProdutoData & Partial<CategoriaProdutoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `CategoriaProduto`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class CategoriaProduto implements CategoriaProdutoProps {
  id: CategoriaProdutoData['id'];
  nome: CategoriaProdutoData['nome'];
  descricao: CategoriaProdutoData['descricao'];
  ativo: CategoriaProdutoData['ativo'];
  createdAt: CategoriaProdutoData['createdAt'];
  updatedAt: CategoriaProdutoData['updatedAt'];
  produtos?: Produto[];

  constructor(props: CategoriaProdutoProps) {
    this.id = props.id;
    this.nome = props.nome;
    this.descricao = props.descricao;
    this.ativo = props.ativo;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.produtos = props.produtos;
  }
}
