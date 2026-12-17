#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6ae5e04355484ea72c89576efa208c23883063bc7351042394daca007dc8b15e/contract';
import endContract from '../../snapshots/6ae5e04355484ea72c89576efa208c23883063bc7351042394daca007dc8b15e/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/aa3bacc13648f28999e5ae55ffa1b225f13ec18edd55a6ca9c606b12eaa3c8ea/contract';
import startContract from '../../snapshots/aa3bacc13648f28999e5ae55ffa1b225f13ec18edd55a6ca9c606b12eaa3c8ea/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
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
        table: 'BloqueioAgenda',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fim', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('funcionarioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inicio', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('motivo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('bloqueio_agenda_intervalo_valido_257763ec', sql`fim > inicio`),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BloqueioAgenda',
        index: 'BloqueioAgenda_funcionarioId_idx_c2f05cc3',
        columns: ['funcionarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BloqueioAgenda',
        index: 'BloqueioAgenda_inicio_idx_01dc9c11',
        columns: ['inicio'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BloqueioAgenda',
        foreignKey: {
          name: 'BloqueioAgenda_funcionarioId_fkey',
          columns: ['funcionarioId'],
          references: { schema: 'public', table: 'Funcionario', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
