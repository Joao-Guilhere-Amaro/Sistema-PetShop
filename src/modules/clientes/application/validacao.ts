import { ValorInvalidoError } from "../../../domain/shared/errors";

/** Identificador de cliente: inteiro positivo (coluna `Int` no Prisma). */
export function validarIdCliente(id: number): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError("id");
  }
}
