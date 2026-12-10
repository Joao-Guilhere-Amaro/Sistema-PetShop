import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `TipoMovimentacaoEstoque`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type TipoMovimentacaoEstoque = Models.public_MovimentacaoEstoque['tipo'];

/**
 * Valores do enum Prisma `UnidadeMedida`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type UnidadeMedida = Models.public_Produto['unidade'];
