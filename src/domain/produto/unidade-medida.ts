import { UnidadeMedidaInvalidaError } from "./errors";

/** Unidades suportadas pelo catálogo (espelham o contrato Prisma). */
export const UNIDADES_MEDIDA = Object.freeze([
  "UNIDADE",
  "CAIXA",
  "PACOTE",
  "FRASCO",
  "QUILOGRAMA",
  "GRAMA",
  "LITRO",
  "MILILITRO",
  "OUTRO",
] as const);

export type UnidadeMedida = (typeof UNIDADES_MEDIDA)[number];

/**
 * Unidades discretas só aceitam quantidade inteira. Unidades de massa/volume
 * usam a precisão do contrato (três casas decimais); `OUTRO` é tratada como
 * contínua.
 */
export const UNIDADES_DISCRETAS: readonly UnidadeMedida[] = Object.freeze([
  "UNIDADE",
  "CAIXA",
  "PACOTE",
  "FRASCO",
]);

export function ehUnidadeMedida(valor: unknown): valor is UnidadeMedida {
  return (
    typeof valor === "string" &&
    (UNIDADES_MEDIDA as readonly string[]).includes(valor)
  );
}

export function validarUnidadeMedida(valor: unknown): UnidadeMedida {
  if (!ehUnidadeMedida(valor)) throw new UnidadeMedidaInvalidaError();
  return valor;
}

export function casasDecimaisDaUnidade(unidade: UnidadeMedida): number {
  return UNIDADES_DISCRETAS.includes(unidade) ? 0 : 3;
}
