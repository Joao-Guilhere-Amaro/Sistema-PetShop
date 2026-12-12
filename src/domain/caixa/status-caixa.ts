/** Situação do caixa. */
export const STATUS_CAIXA = {
  ABERTO: "ABERTO",
  FECHADO: "FECHADO",
} as const;

export type StatusCaixa = (typeof STATUS_CAIXA)[keyof typeof STATUS_CAIXA];

export const STATUS_CAIXA_VALIDOS: readonly StatusCaixa[] = Object.freeze([
  STATUS_CAIXA.ABERTO,
  STATUS_CAIXA.FECHADO,
]);

export function ehStatusCaixa(valor: unknown): valor is StatusCaixa {
  return (
    typeof valor === "string" &&
    (STATUS_CAIXA_VALIDOS as readonly string[]).includes(valor)
  );
}
