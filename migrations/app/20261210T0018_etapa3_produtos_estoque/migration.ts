#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4942635343cf2f2d00759e1a4d63a8c36974d0e7461732408519bcc9c9a3f873/contract';
import startContract from '../../snapshots/4942635343cf2f2d00759e1a4d63a8c36974d0e7461732408519bcc9c9a3f873/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ee5e01e315073202df4239379ca334bc6124b390cbd269842f1fb93007af00ce/contract';
import endContract from '../../snapshots/ee5e01e315073202df4239379ca334bc6124b390cbd269842f1fb93007af00ce/contract.json' with { type: 'json' };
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
        table: 'CategoriaProduto',
        columns: [
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('descricao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Fornecedor',
        columns: [
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('bairro', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cep', 'character varying(9)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 9 } },
          }),
          col('cidade', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cnpj', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('complemento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inscricaoEstadual', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('logradouro', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('nomeFantasia', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('numero', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('razaoSocial', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('telefone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('uf', 'character(2)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('custoUnitario', 'numeric(10,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('dataHora', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('produtoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'numeric(12,3)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
          }),
          col('tipo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'MovimentacaoEstoque_tipo_check_f6fbfc80',
            sql`"tipo" IN ('ENTRADA', 'SAIDA', 'AJUSTE_ENTRADA', 'AJUSTE_SAIDA')`,
          ),
          checkExpression(
            'movimentacao_estoque_custo_nao_negativo_323f675a',
            sql`"custoUnitario" IS NULL OR "custoUnitario" >= 0`,
          ),
          checkExpression('movimentacao_estoque_quantidade_positiva_83eeadeb', sql`quantidade > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Produto',
        columns: [
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('categoriaId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('codigoBarras', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('descricao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('estoqueMinimo', 'numeric(12,3)', {
            notNull: true,
            default: lit('0.000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 3 } },
          }),
          col('fornecedorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('precoCusto', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('precoVenda', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('sku', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('unidade', 'text', {
            notNull: true,
            default: lit('UNIDADE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Produto_unidade_check_9f6b19e4',
            sql`"unidade" IN ('UNIDADE', 'CAIXA', 'PACOTE', 'FRASCO', 'QUILOGRAMA', 'GRAMA', 'LITRO', 'MILILITRO', 'OUTRO')`,
          ),
          checkExpression(
            'produto_estoque_minimo_nao_negativo_ec653d26',
            sql`"estoqueMinimo" >= 0`,
          ),
          checkExpression('produto_preco_custo_nao_negativo_c6e7fdc5', sql`"precoCusto" >= 0`),
          checkExpression('produto_preco_venda_nao_negativo_0a5e1152', sql`"precoVenda" >= 0`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'CategoriaProduto',
        constraint: 'CategoriaProduto_nome_key',
        columns: ['nome'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Fornecedor',
        constraint: 'Fornecedor_cnpj_key',
        columns: ['cnpj'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Produto',
        constraint: 'Produto_codigoBarras_key',
        columns: ['codigoBarras'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Produto',
        constraint: 'Produto_sku_key',
        columns: ['sku'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CategoriaProduto',
        index: 'CategoriaProduto_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Fornecedor',
        index: 'Fornecedor_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Fornecedor',
        index: 'Fornecedor_razaoSocial_idx_04e515a2',
        columns: ['razaoSocial'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_dataHora_idx_fff77af8',
        columns: ['dataHora'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_produtoId_idx_eb62fdb9',
        columns: ['produtoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_tipo_idx_2cc2d1f4',
        columns: ['tipo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Produto',
        index: 'Produto_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Produto',
        index: 'Produto_categoriaId_idx_63b46427',
        columns: ['categoriaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Produto',
        index: 'Produto_fornecedorId_idx_26e93e22',
        columns: ['fornecedorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Produto',
        index: 'Produto_nome_idx_a0375f56',
        columns: ['nome'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_produtoId_fkey',
          columns: ['produtoId'],
          references: { schema: 'public', table: 'Produto', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Produto',
        foreignKey: {
          name: 'Produto_categoriaId_fkey',
          columns: ['categoriaId'],
          references: { schema: 'public', table: 'CategoriaProduto', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Produto',
        foreignKey: {
          name: 'Produto_fornecedorId_fkey',
          columns: ['fornecedorId'],
          references: { schema: 'public', table: 'Fornecedor', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
