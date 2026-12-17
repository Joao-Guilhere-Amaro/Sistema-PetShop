/**
 * Bloqueio de agenda proposto em D1 do contrato.
 *
 * Ainda não existe model Prisma; o tipo local descreve o formato que a porta,
 * os casos de uso e a futura implementação Prisma devem respeitar.
 */
export interface BloqueioAgenda {
  id: number;
  funcionarioId: number;
  inicio: Date;
  fim: Date;
  motivo: string;
  createdAt: Date;
  updatedAt: Date;
}
