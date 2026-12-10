import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `CategoriaDespesa`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type CategoriaDespesa = Models.public_Despesa['categoria'];

/**
 * Valores do enum Prisma `StatusDespesa`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusDespesa = Models.public_Despesa['status'];
