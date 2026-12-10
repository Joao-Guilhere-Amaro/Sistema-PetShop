#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/30ac17bcedcb7a4f60dd3bdf71caac4fe637cccac06a780134b23cd04d498550/contract';
import endContract from '../../snapshots/30ac17bcedcb7a4f60dd3bdf71caac4fe637cccac06a780134b23cd04d498550/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ee5e01e315073202df4239379ca334bc6124b390cbd269842f1fb93007af00ce/contract';
import startContract from '../../snapshots/ee5e01e315073202df4239379ca334bc6124b390cbd269842f1fb93007af00ce/contract.json' with { type: 'json' };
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
        table: 'Compra',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataCompra', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataRecebimento', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fornecedorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('numero', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDENTE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('valorTotal', 'numeric(12,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Compra_status_check_a39a0a6b',
            sql`"status" IN ('PENDENTE', 'RECEBIDA', 'CANCELADA')`,
          ),
          checkExpression(
            'compra_recebimento_apos_compra_99551c4c',
            sql`"dataRecebimento" IS NULL OR "dataRecebimento" >= "dataCompra"`,
          ),
          checkExpression('compra_valor_total_nao_negativo_c63972f9', sql`"valorTotal" >= 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ItemCompra',
        columns: [
          col('compraId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('custoUnitario', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('produtoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'numeric(12,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('item_compra_custo_nao_negativo_495bfec1', sql`"custoUnitario" >= 0`),
          checkExpression('item_compra_quantidade_positiva_83eeadeb', sql`quantidade > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ItemVenda',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('desconto', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('descricao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('precoUnitario', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('produtoId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'numeric(12,3)', {
            notNull: true,
            default: lit('1.000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
          }),
          col('servicoId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('vendaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'item_venda_desconto_nao_excede_linha_74f16cf9',
            sql`"desconto" <= "precoUnitario" * quantidade`,
          ),
          checkExpression('item_venda_desconto_nao_negativo_f5950f6e', sql`"desconto" >= 0`),
          checkExpression('item_venda_preco_nao_negativo_45f185f6', sql`"precoUnitario" >= 0`),
          checkExpression(
            'item_venda_produto_xor_servico_3d4bffa9',
            sql`(("produtoId" IS NULL) <> ("servicoId" IS NULL))`,
          ),
          checkExpression('item_venda_quantidade_positiva_83eeadeb', sql`quantidade > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Venda',
        columns: [
          col('canceladaEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('clienteId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataVenda', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('desconto', 'numeric(12,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('funcionarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivoCancelamento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('numero', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ABERTA'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('subtotal', 'numeric(12,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valorTotal', 'numeric(12,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Venda_status_check_b49cd707',
            sql`"status" IN ('ABERTA', 'CONCLUIDA', 'CANCELADA')`,
          ),
          checkExpression(
            'venda_desconto_nao_excede_subtotal_8f7e1671',
            sql`"desconto" <= "subtotal"`,
          ),
          checkExpression('venda_desconto_nao_negativo_f5950f6e', sql`"desconto" >= 0`),
          checkExpression('venda_subtotal_nao_negativo_1411f68b', sql`"subtotal" >= 0`),
          checkExpression('venda_valor_total_nao_negativo_c63972f9', sql`"valorTotal" >= 0`),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        column: col('compraId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        column: col('vendaId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'Compra',
        constraint: 'Compra_numero_key',
        columns: ['numero'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        constraint: 'movimentacao_estoque_origem_unica_10e9d62f',
        expression: sql`NOT ("compraId" IS NOT NULL AND "vendaId" IS NOT NULL)`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Venda',
        constraint: 'Venda_numero_key',
        columns: ['numero'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Compra',
        index: 'Compra_dataCompra_idx_328c1021',
        columns: ['dataCompra'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Compra',
        index: 'Compra_fornecedorId_idx_26e93e22',
        columns: ['fornecedorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Compra',
        index: 'Compra_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Compra',
        index: 'Compra_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemCompra',
        index: 'ItemCompra_compraId_idx_d088a211',
        columns: ['compraId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemCompra',
        index: 'ItemCompra_produtoId_idx_eb62fdb9',
        columns: ['produtoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemVenda',
        index: 'ItemVenda_produtoId_idx_eb62fdb9',
        columns: ['produtoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemVenda',
        index: 'ItemVenda_servicoId_idx_49e97e5d',
        columns: ['servicoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemVenda',
        index: 'ItemVenda_vendaId_idx_6df73982',
        columns: ['vendaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_compraId_idx_d088a211',
        columns: ['compraId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_vendaId_idx_6df73982',
        columns: ['vendaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Venda',
        index: 'Venda_clienteId_idx_7ae16308',
        columns: ['clienteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Venda',
        index: 'Venda_dataVenda_idx_64714b64',
        columns: ['dataVenda'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Venda',
        index: 'Venda_funcionarioId_idx_c2f05cc3',
        columns: ['funcionarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Venda',
        index: 'Venda_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Compra',
        foreignKey: {
          name: 'Compra_fornecedorId_fkey',
          columns: ['fornecedorId'],
          references: { schema: 'public', table: 'Fornecedor', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Compra',
        foreignKey: {
          name: 'Compra_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemCompra',
        foreignKey: {
          name: 'ItemCompra_compraId_fkey',
          columns: ['compraId'],
          references: { schema: 'public', table: 'Compra', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemCompra',
        foreignKey: {
          name: 'ItemCompra_produtoId_fkey',
          columns: ['produtoId'],
          references: { schema: 'public', table: 'Produto', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemVenda',
        foreignKey: {
          name: 'ItemVenda_produtoId_fkey',
          columns: ['produtoId'],
          references: { schema: 'public', table: 'Produto', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemVenda',
        foreignKey: {
          name: 'ItemVenda_servicoId_fkey',
          columns: ['servicoId'],
          references: { schema: 'public', table: 'Servico', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemVenda',
        foreignKey: {
          name: 'ItemVenda_vendaId_fkey',
          columns: ['vendaId'],
          references: { schema: 'public', table: 'Venda', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_compraId_fkey',
          columns: ['compraId'],
          references: { schema: 'public', table: 'Compra', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Venda',
        foreignKey: {
          name: 'Venda_clienteId_fkey',
          columns: ['clienteId'],
          references: { schema: 'public', table: 'Cliente', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Venda',
        foreignKey: {
          name: 'Venda_funcionarioId_fkey',
          columns: ['funcionarioId'],
          references: { schema: 'public', table: 'Funcionario', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_vendaId_fkey',
          columns: ['vendaId'],
          references: { schema: 'public', table: 'Venda', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
