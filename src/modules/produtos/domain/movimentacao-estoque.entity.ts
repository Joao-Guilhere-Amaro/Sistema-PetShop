import type { Models } from '../../../../prisma/contract';

import type { Compra } from '../../compras/domain/compra.entity';
import type { User } from '../../usuarios/domain/user.entity';
import type { Venda } from '../../vendas/domain/venda.entity';
import type { Produto } from './produto.entity';

/**
 * Dados escalares do model Prisma `MovimentacaoEstoque`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type MovimentacaoEstoqueData = Pick<
  Models.public_MovimentacaoEstoque,
  | 'id'
  | 'produtoId'
  | 'tipo'
  | 'quantidade'
  | 'custoUnitario'
  | 'motivo'
  | 'observacoes'
  | 'dataHora'
  | 'usuarioId'
  | 'compraId'
  | 'vendaId'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `MovimentacaoEstoque` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface MovimentacaoEstoqueRelacionamentos {
  /** N:1; alvo: `Produto`. */
  produto: Produto;
  /** N:1 anulável; alvo: `User`. */
  usuario: User | null;
  /** N:1 anulável; alvo: `Compra`. */
  compra: Compra | null;
  /** N:1 anulável; alvo: `Venda`. */
  venda: Venda | null;
}

export type MovimentacaoEstoqueProps = MovimentacaoEstoqueData & Partial<MovimentacaoEstoqueRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `MovimentacaoEstoque`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class MovimentacaoEstoque implements MovimentacaoEstoqueProps {
  id: MovimentacaoEstoqueData['id'];
  produtoId: MovimentacaoEstoqueData['produtoId'];
  tipo: MovimentacaoEstoqueData['tipo'];
  quantidade: MovimentacaoEstoqueData['quantidade'];
  custoUnitario: MovimentacaoEstoqueData['custoUnitario'];
  motivo: MovimentacaoEstoqueData['motivo'];
  observacoes: MovimentacaoEstoqueData['observacoes'];
  dataHora: MovimentacaoEstoqueData['dataHora'];
  usuarioId: MovimentacaoEstoqueData['usuarioId'];
  compraId: MovimentacaoEstoqueData['compraId'];
  vendaId: MovimentacaoEstoqueData['vendaId'];
  createdAt: MovimentacaoEstoqueData['createdAt'];
  updatedAt: MovimentacaoEstoqueData['updatedAt'];
  produto?: Produto;
  usuario?: User | null;
  compra?: Compra | null;
  venda?: Venda | null;

  constructor(props: MovimentacaoEstoqueProps) {
    this.id = props.id;
    this.produtoId = props.produtoId;
    this.tipo = props.tipo;
    this.quantidade = props.quantidade;
    this.custoUnitario = props.custoUnitario;
    this.motivo = props.motivo;
    this.observacoes = props.observacoes;
    this.dataHora = props.dataHora;
    this.usuarioId = props.usuarioId;
    this.compraId = props.compraId;
    this.vendaId = props.vendaId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.produto = props.produto;
    this.usuario = props.usuario;
    this.compra = props.compra;
    this.venda = props.venda;
  }
}
