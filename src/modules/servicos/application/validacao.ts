import { ValorInvalidoError } from "../../../domain/shared/errors";

/** Identificador inteiro positivo (colunas `Int` do Prisma). */
export function validarIdPositivo(id: number, campo: string): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError(campo);
  }
}
