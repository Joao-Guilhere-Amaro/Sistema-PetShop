import { ValorInvalidoError } from "../../../../domain/shared/errors";

/** Identificador de categoria: inteiro positivo (coluna `Int`). */
export function validarIdCategoria(id: number): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError("id");
  }
}
