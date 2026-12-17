import type { Models } from '../../../../prisma/contract';

import type { Produto } from '../../produtos/domain/produto.entity';
import type { Compra } from './compra.entity';
import type { PurchaseReceiptItem } from './recebimento.entity';

/**
 * Dados escalares do model Prisma `ItemCompra`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ItemCompraData = Pick<
  Models.public_ItemCompra,
  | 'id'
  | 'compraId'
  | 'produtoId'
  | 'quantidade'
  | 'custoUnitario'
  | 'unidade'
  | 'quantidadeRecebida'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `ItemCompra` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface ItemCompraRelacionamentos {
  /** N:1; alvo: `Compra`. */
  compra: Compra;
  /** N:1; alvo: `Produto`. */
  produto: Produto;
  /** 1:N; alvo: `PurchaseReceiptItem`. */
  recebimentos: PurchaseReceiptItem[];
}

export type ItemCompraProps = ItemCompraData & Partial<ItemCompraRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `ItemCompra`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class ItemCompra implements ItemCompraProps {
  id: ItemCompraData['id'];
  compraId: ItemCompraData['compraId'];
  produtoId: ItemCompraData['produtoId'];
  quantidade: ItemCompraData['quantidade'];
  custoUnitario: ItemCompraData['custoUnitario'];
  unidade: ItemCompraData['unidade'];
  quantidadeRecebida: ItemCompraData['quantidadeRecebida'];
  createdAt: ItemCompraData['createdAt'];
  updatedAt: ItemCompraData['updatedAt'];
  compra?: Compra;
  produto?: Produto;
  recebimentos?: PurchaseReceiptItem[];

  constructor(props: ItemCompraProps) {
    this.id = props.id;
    this.compraId = props.compraId;
    this.produtoId = props.produtoId;
    this.quantidade = props.quantidade;
    this.custoUnitario = props.custoUnitario;
    this.unidade = props.unidade;
    this.quantidadeRecebida = props.quantidadeRecebida;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.compra = props.compra;
    this.produto = props.produto;
    this.recebimentos = props.recebimentos;
  }
}
