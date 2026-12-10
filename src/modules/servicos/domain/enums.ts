import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `StatusAgendamento`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type StatusAgendamento = Models.public_Agendamento['status'];
