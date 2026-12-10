import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `StatusVenda`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusVenda = Models.public_Venda['status'];
