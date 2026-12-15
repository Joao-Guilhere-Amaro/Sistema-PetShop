import { ValorInvalidoError } from "../../../domain/shared/errors";

/** Identificador de funcionário: inteiro positivo (coluna `Int` no Prisma). */
export function validarIdFuncionario(id: number): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError("id");
  }
}
