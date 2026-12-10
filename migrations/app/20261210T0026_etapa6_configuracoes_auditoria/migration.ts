#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/aa3bacc13648f28999e5ae55ffa1b225f13ec18edd55a6ca9c606b12eaa3c8ea/contract';
import endContract from '../../snapshots/aa3bacc13648f28999e5ae55ffa1b225f13ec18edd55a6ca9c606b12eaa3c8ea/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/cb371abb03909b51f21eb4554daee7660ec86c2bca301ced0ddeffbc92f600a6/contract';
import startContract from '../../snapshots/cb371abb03909b51f21eb4554daee7660ec86c2bca301ced0ddeffbc92f600a6/contract.json' with { type: 'json' };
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
        table: 'ConfiguracaoAgendamento',
        columns: [
          col('antecedenciaMinimaMinutos', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('confirmacaoAutomatica', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('diasAntecedenciaMaxima', 'int4', {
            notNull: true,
            default: lit(90),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('duracaoPadraoMinutos', 'int4', {
            notNull: true,
            default: lit(30),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'int4', { notNull: true, default: lit(1), codecRef: { codecId: 'pg/int4@1' } }),
          col('intervaloEntreAgendamentosMinutos', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('limiteCancelamentoHoras', 'int4', {
            notNull: true,
            default: lit(24),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('permiteEncaixe', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'configuracao_agendamento_antecedencia_nao_negativa_46a9845e',
            sql`"antecedenciaMinimaMinutos" >= 0`,
          ),
          checkExpression(
            'configuracao_agendamento_cancelamento_nao_negativo_96c240ab',
            sql`"limiteCancelamentoHoras" >= 0`,
          ),
          checkExpression(
            'configuracao_agendamento_dias_maximos_nao_negativos_9e9648a6',
            sql`"diasAntecedenciaMaxima" >= 0`,
          ),
          checkExpression(
            'configuracao_agendamento_duracao_positiva_e68ba7ef',
            sql`"duracaoPadraoMinutos" > 0`,
          ),
          checkExpression('configuracao_agendamento_instalacao_unica_7faf435e', sql`id = 1`),
          checkExpression(
            'configuracao_agendamento_intervalo_nao_negativo_c424b5cc',
            sql`"intervaloEntreAgendamentosMinutos" >= 0`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ConfiguracaoRecibo',
        columns: [
          col('cabecalho', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('exibirCnpj', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('exibirEndereco', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('exibirLogo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('exibirTelefone', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'int4', { notNull: true, default: lit(1), codecRef: { codecId: 'pg/int4@1' } }),
          col('observacoesPadrao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rodape', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('configuracao_recibo_instalacao_unica_7faf435e', sql`id = 1`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ConfiguracaoSistema',
        columns: [
          col('alertaEstoqueBaixo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('diasAlertaVencimento', 'int4', {
            notNull: true,
            default: lit(30),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('fusoHorario', 'text', {
            notNull: true,
            default: lit('America/Maceio'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'int4', { notNull: true, default: lit(1), codecRef: { codecId: 'pg/int4@1' } }),
          col('moeda', 'character(3)', {
            notNull: true,
            default: lit('BRL'),
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('nomeSistema', 'text', {
            notNull: true,
            default: lit('PetManager'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('permiteVendaSemEstoque', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('tema', 'text', {
            notNull: true,
            default: lit('SISTEMA'),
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
            'ConfiguracaoSistema_tema_check_868172f3',
            sql`"tema" IN ('CLARO', 'ESCURO', 'SISTEMA')`,
          ),
          checkExpression(
            'configuracao_sistema_alerta_nao_negativo_8c2a7444',
            sql`"diasAlertaVencimento" >= 0`,
          ),
          checkExpression('configuracao_sistema_instalacao_unica_7faf435e', sql`id = 1`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'HorarioFuncionamento',
        columns: [
          col('aberto', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('abertura', 'time', { codecRef: { codecId: 'pg/time-string@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('diaSemana', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fechamento', 'time', { codecRef: { codecId: 'pg/time-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'HorarioFuncionamento_diaSemana_check_5d7a177f',
            sql`"diaSemana" IN ('SEGUNDA', 'TERCA', 'QUARTA', 'QUINTA', 'SEXTA', 'SABADO', 'DOMINGO')`,
          ),
          checkExpression(
            'horario_funcionamento_aberto_precisa_intervalo_188bf997',
            sql`("aberto" = false) OR ("abertura" IS NOT NULL AND "fechamento" IS NOT NULL)`,
          ),
          checkExpression(
            'horario_funcionamento_intervalo_valido_718b0ea7',
            sql`"abertura" IS NULL OR "fechamento" IS NULL OR "fechamento" > "abertura"`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'LogAuditoria',
        columns: [
          col('acao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dadosAnteriores', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('dadosNovos', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('descricao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entidade', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entidadeId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'BIGSERIAL', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('ip', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('userAgent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('usuarioId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'LogAuditoria_acao_check_dd034a9a',
            sql`"acao" IN ('CRIACAO', 'ATUALIZACAO', 'EXCLUSAO', 'CONSULTA', 'LOGIN', 'LOGOUT', 'EXPORTACAO', 'OUTRO')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'HorarioFuncionamento',
        constraint: 'HorarioFuncionamento_diaSemana_key',
        columns: ['diaSemana'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LogAuditoria',
        index: 'LogAuditoria_acao_idx_aaf04231',
        columns: ['acao'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LogAuditoria',
        index: 'LogAuditoria_criadoEm_idx_f1f7cf71',
        columns: ['criadoEm'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LogAuditoria',
        index: 'LogAuditoria_entidade_entidadeId_idx_8ba55fde',
        columns: ['entidade', 'entidadeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LogAuditoria',
        index: 'LogAuditoria_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LogAuditoria',
        foreignKey: {
          name: 'LogAuditoria_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
