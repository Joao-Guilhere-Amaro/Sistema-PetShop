import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `PapelUsuario`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type PapelUsuario = Models.public_User['papel'];
