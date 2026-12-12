import { CategoriaDespesaInvalidaError } from "./errors";

/** Categorias de despesa aceitas. */
export const CATEGORIAS_DESPESA = [
  "ALUGUEL",
  "AGUA",
  "ENERGIA",
  "INTERNET",
  "TELEFONE",
  "SALARIOS",
  "ENCARGOS",
  "MARKETING",
  "MANUTENCAO",
  "INSUMOS",
  "IMPOSTOS",
  "OUTROS",
] as const;

export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number];

export const CATEGORIAS_DESPESA_VALIDAS: readonly CategoriaDespesa[] =
  Object.freeze([...CATEGORIAS_DESPESA]);

export function ehCategoriaDespesa(
  valor: unknown,
): valor is CategoriaDespesa {
  return (
    typeof valor === "string" &&
    (CATEGORIAS_DESPESA_VALIDAS as readonly string[]).includes(valor)
  );
}

export function validarCategoriaDespesa(valor: unknown): CategoriaDespesa {
  if (!ehCategoriaDespesa(valor)) throw new CategoriaDespesaInvalidaError();
  return valor;
}
