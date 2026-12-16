import { ValorInvalidoError } from "../../../../domain/shared/errors";

/** Identificador de fornecedor: inteiro positivo (coluna `Int` no Prisma). */
export function validarIdFornecedor(id: number): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError("id");
  }
}
