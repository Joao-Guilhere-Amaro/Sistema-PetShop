#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/30ac17bcedcb7a4f60dd3bdf71caac4fe637cccac06a780134b23cd04d498550/contract';
import startContract from '../../snapshots/30ac17bcedcb7a4f60dd3bdf71caac4fe637cccac06a780134b23cd04d498550/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cb371abb03909b51f21eb4554daee7660ec86c2bca301ced0ddeffbc92f600a6/contract';
import endContract from '../../snapshots/cb371abb03909b51f21eb4554daee7660ec86c2bca301ced0ddeffbc92f600a6/contract.json' with { type: 'json' };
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
        table: 'Caixa',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataAbertura', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataFechamento', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ABERTO'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('valorAbertura', 'numeric(12,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('valorFechamento', 'numeric(12,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Caixa_status_check_6ee20ba7', sql`"status" IN ('ABERTO', 'FECHADO')`),
          checkExpression(
            'caixa_fechamento_apos_abertura_cc1018b9',
            sql`"dataFechamento" IS NULL OR "dataFechamento" >= "dataAbertura"`,
          ),
          checkExpression('caixa_valor_abertura_nao_negativo_725e6cbf', sql`"valorAbertura" >= 0`),
          checkExpression(
            'caixa_valor_fechamento_nao_negativo_ecd7a2e2',
            sql`"valorFechamento" IS NULL OR "valorFechamento" >= 0`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Despesa',
        columns: [
          col('canceladaEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('categoria', 'text', {
            notNull: true,
            default: lit('OUTROS'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('descricao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fornecedorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivoCancelamento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('pagoEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDENTE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valor', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('vencimento', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Despesa_categoria_check_6d2cfd92',
            sql`"categoria" IN ('ALUGUEL', 'AGUA', 'ENERGIA', 'INTERNET', 'TELEFONE', 'SALARIOS', 'ENCARGOS', 'MARKETING', 'MANUTENCAO', 'INSUMOS', 'IMPOSTOS', 'OUTROS')`,
          ),
          checkExpression(
            'Despesa_status_check_f4cc82fb',
            sql`"status" IN ('PENDENTE', 'PAGA', 'CANCELADA')`,
          ),
          checkExpression('despesa_valor_positivo_d83a7efa', sql`"valor" > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Estorno',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('estornadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pagamentoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('valor', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('estorno_valor_positivo_d83a7efa', sql`"valor" > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        columns: [
          col('caixaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataHora', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('descricao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('despesaId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('pagamentoId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('tipo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valor', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'MovimentacaoCaixa_tipo_check_e095b9bf',
            sql`"tipo" IN ('SUPRIMENTO', 'SANGRIA', 'VENDA', 'DESPESA', 'ESTORNO', 'AJUSTE_ENTRADA', 'AJUSTE_SAIDA')`,
          ),
          checkExpression('movimentacao_caixa_valor_positivo_d83a7efa', sql`"valor" > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Pagamento',
        columns: [
          col('bandeira', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('codigoAutorizacao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dataPagamento', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('forma', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('parcelas', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDENTE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('valor', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('vendaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Pagamento_forma_check_e93d8eb1',
            sql`"forma" IN ('DINHEIRO', 'PIX', 'CARTAO_DEBITO', 'CARTAO_CREDITO', 'TRANSFERENCIA', 'CHEQUE', 'CONVENIO', 'OUTRO')`,
          ),
          checkExpression(
            'Pagamento_status_check_cb963c7d',
            sql`"status" IN ('PENDENTE', 'APROVADO', 'CANCELADO', 'ESTORNADO')`,
          ),
          checkExpression('pagamento_parcelas_positivas_d8f861cf', sql`"parcelas" > 0`),
          checkExpression('pagamento_valor_positivo_d83a7efa', sql`"valor" > 0`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Pagamento',
        constraint: 'Pagamento_codigoAutorizacao_key',
        columns: ['codigoAutorizacao'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Caixa',
        index: 'Caixa_dataAbertura_idx_b2dc0fd5',
        columns: ['dataAbertura'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Caixa',
        index: 'Caixa_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Caixa',
        index: 'uq_caixa_aberto_139451ac',
        columns: ['status'],
        extras: { where: sql`"status" = 'ABERTO'`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Despesa',
        index: 'Despesa_categoria_idx_06236822',
        columns: ['categoria'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Despesa',
        index: 'Despesa_fornecedorId_idx_26e93e22',
        columns: ['fornecedorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Despesa',
        index: 'Despesa_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Despesa',
        index: 'Despesa_vencimento_idx_da6ad332',
        columns: ['vencimento'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Estorno',
        index: 'Estorno_estornadoEm_idx_3051476b',
        columns: ['estornadoEm'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Estorno',
        index: 'Estorno_pagamentoId_idx_e79e4f15',
        columns: ['pagamentoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Estorno',
        index: 'Estorno_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_caixaId_idx_30752726',
        columns: ['caixaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_dataHora_idx_fff77af8',
        columns: ['dataHora'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_despesaId_idx_79da608f',
        columns: ['despesaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_pagamentoId_idx_e79e4f15',
        columns: ['pagamentoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_tipo_idx_2cc2d1f4',
        columns: ['tipo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_dataPagamento_idx_a7d2f26a',
        columns: ['dataPagamento'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_forma_idx_57ab10b8',
        columns: ['forma'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_vendaId_idx_6df73982',
        columns: ['vendaId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Caixa',
        foreignKey: {
          name: 'Caixa_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Despesa',
        foreignKey: {
          name: 'Despesa_fornecedorId_fkey',
          columns: ['fornecedorId'],
          references: { schema: 'public', table: 'Fornecedor', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Estorno',
        foreignKey: {
          name: 'Estorno_pagamentoId_fkey',
          columns: ['pagamentoId'],
          references: { schema: 'public', table: 'Pagamento', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Estorno',
        foreignKey: {
          name: 'Estorno_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        foreignKey: {
          name: 'MovimentacaoCaixa_caixaId_fkey',
          columns: ['caixaId'],
          references: { schema: 'public', table: 'Caixa', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        foreignKey: {
          name: 'MovimentacaoCaixa_despesaId_fkey',
          columns: ['despesaId'],
          references: { schema: 'public', table: 'Despesa', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        foreignKey: {
          name: 'MovimentacaoCaixa_pagamentoId_fkey',
          columns: ['pagamentoId'],
          references: { schema: 'public', table: 'Pagamento', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Pagamento',
        foreignKey: {
          name: 'Pagamento_vendaId_fkey',
          columns: ['vendaId'],
          references: { schema: 'public', table: 'Venda', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
