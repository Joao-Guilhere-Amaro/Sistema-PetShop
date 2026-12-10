import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `StatusCaixa`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusCaixa = Models.public_Caixa['status'];

/**
 * Valores do enum Prisma `TipoMovimentacaoCaixa`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type TipoMovimentacaoCaixa = Models.public_MovimentacaoCaixa['tipo'];
