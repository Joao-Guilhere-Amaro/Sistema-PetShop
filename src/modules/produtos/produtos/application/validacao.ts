import { ValorInvalidoError } from "../../../../domain/shared/errors";

/** Identificador de produto: inteiro positivo (coluna `Int`). */
export function validarIdProduto(id: number): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError("id");
  }
}

/** Identificador de categoria/fornecedor recebido no corpo. */
export function validarIdReferencia(id: number, campo: string): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError(campo);
  }
}
