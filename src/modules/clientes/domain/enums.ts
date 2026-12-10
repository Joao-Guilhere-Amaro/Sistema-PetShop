import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `Especie`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type Especie = Models.public_Animal['especie'];

/**
 * Valores do enum Prisma `SexoAnimal`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type SexoAnimal = NonNullable<Models.public_Animal['sexo']>;
