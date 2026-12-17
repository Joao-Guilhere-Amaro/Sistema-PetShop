#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/6ae5e04355484ea72c89576efa208c23883063bc7351042394daca007dc8b15e/contract';
import startContract from '../../snapshots/6ae5e04355484ea72c89576efa208c23883063bc7351042394daca007dc8b15e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9c4d6e9ee254c78da024b5a6d1eccf984fee40f8e3305532a5ee51533dfd8cbc/contract';
import endContract from '../../snapshots/9c4d6e9ee254c78da024b5a6d1eccf984fee40f8e3305532a5ee51533dfd8cbc/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ChaveIdempotencia',
        columns: [
          col('chave', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('escopo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('hashRequisicao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operacao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('resposta', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('statusCode', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PurchaseReceipt',
        columns: [
          col('compraId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataRecebimento', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('itemCompraId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'numeric(12,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
          }),
          col('recebimentoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'purchase_receipt_item_quantidade_positiva_83eeadeb',
            sql`quantidade > 0`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Compra',
        column: col('additionAmount', 'numeric(12,2)', {
          notNull: true,
          default: lit('0.00'),
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Compra',
        column: col('cancellationReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Compra',
        column: col('cancelledAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Compra',
        column: col('cancelledById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Compra',
        column: col('discountAmount', 'numeric(12,2)', {
          notNull: true,
          default: lit('0.00'),
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ItemCompra',
        column: col('quantidadeRecebida', 'numeric(12,3)', {
          notNull: true,
          default: lit('0.000'),
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ItemCompra',
        column: col('unidade', 'text', {
          notNull: true,
          default: lit('UNIDADE'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        column: col('itemRecebimentoId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        column: col('recebimentoId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'ChaveIdempotencia',
        constraint: 'ChaveIdempotencia_chave_key',
        columns: ['chave'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Compra',
        constraint: 'compra_acrescimo_nao_negativo_80b6da92',
        expression: sql`"additionAmount" >= 0`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Compra',
        constraint: 'compra_desconto_nao_negativo_f2689c28',
        expression: sql`"discountAmount" >= 0`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'ItemCompra',
        constraint: 'ItemCompra_unidade_check_9f6b19e4',
        expression: sql`"unidade" IN ('UNIDADE', 'CAIXA', 'PACOTE', 'FRASCO', 'QUILOGRAMA', 'GRAMA', 'LITRO', 'MILILITRO', 'OUTRO')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'ItemCompra',
        constraint: 'item_compra_quantidade_recebida_valida_a4a758bb',
        expression: sql`"quantidadeRecebida" >= 0 AND "quantidadeRecebida" <= "quantidade"`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        constraint: 'MovimentacaoEstoque_itemRecebimentoId_key',
        columns: ['itemRecebimentoId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        constraint: 'PurchaseReceiptItem_recebimentoId_itemCompraId_key',
        columns: ['recebimentoId', 'itemCompraId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ChaveIdempotencia',
        index: 'ChaveIdempotencia_operacao_idx_5dcbb0f9',
        columns: ['operacao'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Compra',
        index: 'Compra_cancelledById_idx_03ce7bea',
        columns: ['cancelledById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_recebimentoId_idx_7a36af6e',
        columns: ['recebimentoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PurchaseReceipt',
        index: 'PurchaseReceipt_compraId_idx_d088a211',
        columns: ['compraId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PurchaseReceipt',
        index: 'PurchaseReceipt_dataRecebimento_idx_e6fcdd16',
        columns: ['dataRecebimento'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PurchaseReceipt',
        index: 'PurchaseReceipt_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        index: 'PurchaseReceiptItem_itemCompraId_idx_69985a9b',
        columns: ['itemCompraId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        index: 'PurchaseReceiptItem_recebimentoId_idx_7a36af6e',
        columns: ['recebimentoId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Compra',
        foreignKey: {
          name: 'Compra_cancelledById_fkey',
          columns: ['cancelledById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PurchaseReceipt',
        foreignKey: {
          name: 'PurchaseReceipt_compraId_fkey',
          columns: ['compraId'],
          references: { schema: 'public', table: 'Compra', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PurchaseReceipt',
        foreignKey: {
          name: 'PurchaseReceipt_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_recebimentoId_fkey',
          columns: ['recebimentoId'],
          references: { schema: 'public', table: 'PurchaseReceipt', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        foreignKey: {
          name: 'PurchaseReceiptItem_itemCompraId_fkey',
          columns: ['itemCompraId'],
          references: { schema: 'public', table: 'ItemCompra', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PurchaseReceiptItem',
        foreignKey: {
          name: 'PurchaseReceiptItem_recebimentoId_fkey',
          columns: ['recebimentoId'],
          references: { schema: 'public', table: 'PurchaseReceipt', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_itemRecebimentoId_fkey',
          columns: ['itemRecebimentoId'],
          references: { schema: 'public', table: 'PurchaseReceiptItem', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
