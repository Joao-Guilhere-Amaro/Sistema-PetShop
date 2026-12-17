import { ValorInvalidoError } from "../../../domain/shared/errors";

export const PAGE_PADRAO = 1;
export const LIMITE_PADRAO = 20;
export const LIMITE_MAXIMO = 100;

/** Identificador do módulo: inteiro positivo (coluna `Int` no Prisma). */
export function validarIdPositivo(id: number, campo = "id"): void {
  if (!Number.isInteger(id) || id < 1) {
    throw new ValorInvalidoError(campo);
  }
}

export function validarPaginacao(page: number, limit: number): void {
  if (!Number.isInteger(page) || page < 1) {
    throw new ValorInvalidoError("page");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
    throw new ValorInvalidoError("limit");
  }
}
