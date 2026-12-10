import type { Models } from '../../../../prisma/contract';

import type { Produto } from '../../produtos/domain/produto.entity';
import type { Servico } from '../../servicos/domain/servico.entity';
import type { Venda } from './venda.entity';

/**
 * Dados escalares do model Prisma `ItemVenda`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ItemVendaData = Pick<
  Models.public_ItemVenda,
  | 'id'
  | 'vendaId'
  | 'produtoId'
  | 'servicoId'
  | 'descricao'
  | 'quantidade'
  | 'precoUnitario'
  | 'desconto'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `ItemVenda` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface ItemVendaRelacionamentos {
  /** N:1; alvo: `Venda`. */
  venda: Venda;
  /** N:1 anulável; alvo: `Produto`. */
  produto: Produto | null;
  /** N:1 anulável; alvo: `Servico`. */
  servico: Servico | null;
}

export type ItemVendaProps = ItemVendaData & Partial<ItemVendaRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `ItemVenda`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class ItemVenda implements ItemVendaProps {
  id: ItemVendaData['id'];
  vendaId: ItemVendaData['vendaId'];
  produtoId: ItemVendaData['produtoId'];
  servicoId: ItemVendaData['servicoId'];
  descricao: ItemVendaData['descricao'];
  quantidade: ItemVendaData['quantidade'];
  precoUnitario: ItemVendaData['precoUnitario'];
  desconto: ItemVendaData['desconto'];
  createdAt: ItemVendaData['createdAt'];
  updatedAt: ItemVendaData['updatedAt'];
  venda?: Venda;
  produto?: Produto | null;
  servico?: Servico | null;

  constructor(props: ItemVendaProps) {
    this.id = props.id;
    this.vendaId = props.vendaId;
    this.produtoId = props.produtoId;
    this.servicoId = props.servicoId;
    this.descricao = props.descricao;
    this.quantidade = props.quantidade;
    this.precoUnitario = props.precoUnitario;
    this.desconto = props.desconto;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.venda = props.venda;
    this.produto = props.produto;
    this.servico = props.servico;
  }
}
