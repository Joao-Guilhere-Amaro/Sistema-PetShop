import type { Models } from '../../../../prisma/contract';

/**
 * Valores do enum Prisma `AcaoAuditoria`.
 *
 * Derivado do contrato para não duplicar a lista de membros.
 */
export type AcaoAuditoria = Models.public_LogAuditoria['acao'];
