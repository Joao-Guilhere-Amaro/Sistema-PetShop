import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `FormaPagamento`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type FormaPagamento = Models.public_Pagamento['forma'];

/**
 * Valores do enum Prisma `StatusPagamento`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusPagamento = Models.public_Pagamento['status'];
