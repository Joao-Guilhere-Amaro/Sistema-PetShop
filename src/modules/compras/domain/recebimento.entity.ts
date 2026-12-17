import type { Models } from '../../../../prisma/contract';

import type { Compra } from './compra.entity';
import type { ItemCompra } from './item-compra.entity';

/**
 * Dados escalares do model Prisma `PurchaseReceipt`.
 *
 * Os tipos derivam do contrato Prisma para preservar nomes, nulabilidade e
 * codecs (inclusive Decimal como string).
 */
export type PurchaseReceiptData = Pick<
  Models.public_PurchaseReceipt,
  | 'id'
  | 'compraId'
  | 'dataRecebimento'
  | 'usuarioId'
  | 'createdAt'
  | 'updatedAt'
>;

export interface PurchaseReceiptRelacionamentos {
  /** N:1; alvo: `Compra`. */
  compra: Compra;
  /** 1:N; alvo: `PurchaseReceiptItem`. */
  itens: PurchaseReceiptItem[];
}

export type PurchaseReceiptProps = PurchaseReceiptData &
  Partial<PurchaseReceiptRelacionamentos>;

/** Recebimento (total ou parcial) de uma compra. */
export class PurchaseReceipt implements PurchaseReceiptProps {
  id: PurchaseReceiptData['id'];
  compraId: PurchaseReceiptData['compraId'];
  dataRecebimento: PurchaseReceiptData['dataRecebimento'];
  usuarioId: PurchaseReceiptData['usuarioId'];
  createdAt: PurchaseReceiptData['createdAt'];
  updatedAt: PurchaseReceiptData['updatedAt'];
  compra?: Compra;
  itens?: PurchaseReceiptItem[];

  constructor(props: PurchaseReceiptProps) {
    this.id = props.id;
    this.compraId = props.compraId;
    this.dataRecebimento = props.dataRecebimento;
    this.usuarioId = props.usuarioId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.compra = props.compra;
    this.itens = props.itens;
  }
}

/** Dados escalares do model Prisma `PurchaseReceiptItem`. */
export type PurchaseReceiptItemData = Pick<
  Models.public_PurchaseReceiptItem,
  | 'id'
  | 'recebimentoId'
  | 'itemCompraId'
  | 'quantidade'
  | 'createdAt'
  | 'updatedAt'
>;

export interface PurchaseReceiptItemRelacionamentos {
  /** N:1; alvo: `PurchaseReceipt`. */
  recebimento: PurchaseReceipt;
  /** N:1; alvo: `ItemCompra`. */
  itemCompra: ItemCompra;
}

export type PurchaseReceiptItemProps = PurchaseReceiptItemData &
  Partial<PurchaseReceiptItemRelacionamentos>;

/** Quantidade recebida de um item em uma operação de recebimento. */
export class PurchaseReceiptItem implements PurchaseReceiptItemProps {
  id: PurchaseReceiptItemData['id'];
  recebimentoId: PurchaseReceiptItemData['recebimentoId'];
  itemCompraId: PurchaseReceiptItemData['itemCompraId'];
  quantidade: PurchaseReceiptItemData['quantidade'];
  createdAt: PurchaseReceiptItemData['createdAt'];
  updatedAt: PurchaseReceiptItemData['updatedAt'];
  recebimento?: PurchaseReceipt;
  itemCompra?: ItemCompra;

  constructor(props: PurchaseReceiptItemProps) {
    this.id = props.id;
    this.recebimentoId = props.recebimentoId;
    this.itemCompraId = props.itemCompraId;
    this.quantidade = props.quantidade;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.recebimento = props.recebimento;
    this.itemCompra = props.itemCompra;
  }
}
