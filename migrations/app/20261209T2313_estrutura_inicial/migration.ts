#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/9ecb5d9c1ce6c36b0788dd7808429926d98855b6123260689e59e1ccab62f2e0/contract';
import endContract from '../../snapshots/9ecb5d9c1ce6c36b0788dd7808429926d98855b6123260689e59e1ccab62f2e0/contract.json' with { type: 'json' };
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

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'AnexoAnimal',
        columns: [
          col('animalId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('chave', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('descricao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('mimeType', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tamanhoBytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Animal',
        columns: [
          col('alerta', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('castrado', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('clienteId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deletedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('especie', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nascimento', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('pelagem', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('pesoKg', 'numeric(6,3)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 6, scale: 3 } },
          }),
          col('raca', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sexo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Animal_especie_check_1c147835',
            sql`"especie" IN ('CACHORRO', 'GATO', 'AVE', 'ROEDOR', 'REPTIL', 'OUTRO')`,
          ),
          checkExpression('Animal_sexo_check_e158f265', sql`"sexo" IN ('MACHO', 'FEMEA')`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Cliente',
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
          col('complemento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cpfCnpj', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deletedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('logradouro', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('numero', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('observacoes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('telefone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('uf', 'character(2)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('whatsapp', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Empresa',
        columns: [
          col('bairro', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cep', 'character varying(9)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 9 } },
          }),
          col('cidade', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cnpj', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('complemento', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'int4', { notNull: true, default: lit(1), codecRef: { codecId: 'pg/int4@1' } }),
          col('inscricaoEstadual', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('logradouro', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('nomeFantasia', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('numero', 'text', { codecRef: { codecId: 'pg/text@1' } }),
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
        constraints: [
          primaryKey(['id']),
          checkExpression('empresa_instalacao_unica_7faf435e', sql`id = 1`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Funcionario',
        columns: [
          col('admissao', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('cargo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('comissao', 'numeric(5,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('cpf', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('desligamento', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('telefone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'funcionario_comissao_valida_c9d1e3ce',
            sql`comissao >= 0 AND comissao <= 100`,
          ),
          checkExpression(
            'funcionario_periodo_valido_ca3664dd',
            sql`desligamento IS NULL OR admissao IS NULL OR desligamento >= admissao`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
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
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('papel', 'text', {
            notNull: true,
            default: lit('ATENDENTE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('senhaHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('ultimoLogin', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('username', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'User_papel_check_168f5e5e',
            sql`"papel" IN ('ADMIN', 'GERENTE', 'ATENDENTE', 'TOSADOR', 'VETERINARIO')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AnexoAnimal',
        constraint: 'AnexoAnimal_chave_key',
        columns: ['chave'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Empresa',
        constraint: 'Empresa_cnpj_key',
        columns: ['cnpj'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Funcionario',
        constraint: 'Funcionario_cpf_key',
        columns: ['cpf'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Funcionario',
        constraint: 'Funcionario_userId_key',
        columns: ['userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AnexoAnimal',
        index: 'AnexoAnimal_animalId_idx_ffe1386b',
        columns: ['animalId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Animal',
        index: 'Animal_clienteId_idx_7ae16308',
        columns: ['clienteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Animal',
        index: 'Animal_especie_idx_ec18ea95',
        columns: ['especie'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Animal',
        index: 'Animal_nome_idx_a0375f56',
        columns: ['nome'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Cliente',
        index: 'Cliente_email_idx_46df9cad',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Cliente',
        index: 'Cliente_nome_idx_a0375f56',
        columns: ['nome'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Cliente',
        index: 'Cliente_telefone_idx_15d68930',
        columns: ['telefone'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Cliente',
        index: 'uq_cliente_cpfcnpj_ativo_15cb461c',
        columns: ['cpfCnpj'],
        extras: { where: sql`"deletedAt" IS NULL`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Funcionario',
        index: 'Funcionario_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Funcionario',
        index: 'Funcionario_nome_idx_a0375f56',
        columns: ['nome'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'User',
        index: 'User_ativo_idx_f5f908d7',
        columns: ['ativo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'User',
        index: 'User_papel_idx_174da028',
        columns: ['papel'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AnexoAnimal',
        foreignKey: {
          name: 'AnexoAnimal_animalId_fkey',
          columns: ['animalId'],
          references: { schema: 'public', table: 'Animal', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Animal',
        foreignKey: {
          name: 'Animal_clienteId_fkey',
          columns: ['clienteId'],
          references: { schema: 'public', table: 'Cliente', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Funcionario',
        foreignKey: {
          name: 'Funcionario_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
