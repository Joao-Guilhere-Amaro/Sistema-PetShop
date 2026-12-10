#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4942635343cf2f2d00759e1a4d63a8c36974d0e7461732408519bcc9c9a3f873/contract';
import endContract from '../../snapshots/4942635343cf2f2d00759e1a4d63a8c36974d0e7461732408519bcc9c9a3f873/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9ecb5d9c1ce6c36b0788dd7808429926d98855b6123260689e59e1ccab62f2e0/contract';
import startContract from '../../snapshots/9ecb5d9c1ce6c36b0788dd7808429926d98855b6123260689e59e1ccab62f2e0/contract.json' with { type: 'json' };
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
        table: 'Agendamento',
        columns: [
          col('animalId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('canceladoEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('clienteId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fim', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('funcionarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inicio', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('motivoCancelamento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('AGENDADO'),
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
            'Agendamento_status_check_a30d1b82',
            sql`"status" IN ('AGENDADO', 'CONFIRMADO', 'EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO', 'NAO_COMPARECEU')`,
          ),
          checkExpression('agendamento_intervalo_valido_257763ec', sql`fim > inicio`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'AgendamentoServico',
        columns: [
          col('agendamentoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('duracaoMinutos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('precoAplicado', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('servicoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'agendamento_servico_duracao_positiva_c8bfcb08',
            sql`"duracaoMinutos" > 0`,
          ),
          checkExpression(
            'agendamento_servico_preco_nao_negativo_093c9cfb',
            sql`"precoAplicado" >= 0`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Servico',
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
          col('duracaoMinutos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('preco', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('servico_duracao_positiva_c8bfcb08', sql`"duracaoMinutos" > 0`),
          checkExpression('servico_preco_nao_negativo_e54711fe', sql`preco >= 0`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AgendamentoServico',
        constraint: 'AgendamentoServico_agendamentoId_servicoId_key',
        columns: ['agendamentoId', 'servicoId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Servico',
        constraint: 'Servico_nome_key',
        columns: ['nome'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Agendamento',
        index: 'Agendamento_animalId_idx_ffe1386b',
        columns: ['animalId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Agendamento',
        index: 'Agendamento_clienteId_idx_7ae16308',
        columns: ['clienteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Agendamento',
        index: 'Agendamento_funcionarioId_idx_c2f05cc3',
        columns: ['funcionarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Agendamento',
        index: 'Agendamento_inicio_idx_01dc9c11',
        columns: ['inicio'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Agendamento',
        index: 'Agendamento_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AgendamentoServico',
        index: 'AgendamentoServico_agendamentoId_idx_b943086d',
        columns: ['agendamentoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AgendamentoServico',
        index: 'AgendamentoServico_servicoId_idx_49e97e5d',
        columns: ['servicoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Servico',
        index: 'Servico_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Agendamento',
        foreignKey: {
          name: 'Agendamento_animalId_fkey',
          columns: ['animalId'],
          references: { schema: 'public', table: 'Animal', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Agendamento',
        foreignKey: {
          name: 'Agendamento_clienteId_fkey',
          columns: ['clienteId'],
          references: { schema: 'public', table: 'Cliente', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Agendamento',
        foreignKey: {
          name: 'Agendamento_funcionarioId_fkey',
          columns: ['funcionarioId'],
          references: { schema: 'public', table: 'Funcionario', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AgendamentoServico',
        foreignKey: {
          name: 'AgendamentoServico_agendamentoId_fkey',
          columns: ['agendamentoId'],
          references: { schema: 'public', table: 'Agendamento', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AgendamentoServico',
        foreignKey: {
          name: 'AgendamentoServico_servicoId_fkey',
          columns: ['servicoId'],
          references: { schema: 'public', table: 'Servico', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
