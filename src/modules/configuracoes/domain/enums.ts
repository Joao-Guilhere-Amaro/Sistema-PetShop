import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `DiaSemana`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type DiaSemana = Models.public_HorarioFuncionamento['diaSemana'];

/**
 * Valores do enum Prisma `TemaSistema`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type TemaSistema = Models.public_ConfiguracaoSistema['tema'];
