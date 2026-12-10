import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `StatusCompra`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusCompra = Models.public_Compra['status'];
