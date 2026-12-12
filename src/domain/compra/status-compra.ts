/** Situação da compra no seu ciclo de vida. */
export const STATUS_COMPRA = {
  PENDENTE: "PENDENTE",
  RECEBIDA: "RECEBIDA",
  CANCELADA: "CANCELADA",
} as const;

export type StatusCompra = (typeof STATUS_COMPRA)[keyof typeof STATUS_COMPRA];

export const STATUS_COMPRA_VALIDOS: readonly StatusCompra[] = Object.freeze([
  STATUS_COMPRA.PENDENTE,
  STATUS_COMPRA.RECEBIDA,
  STATUS_COMPRA.CANCELADA,
]);

export const TRANSICOES_COMPRA: Readonly<
  Record<StatusCompra, readonly StatusCompra[]>
> = Object.freeze({
  PENDENTE: Object.freeze([STATUS_COMPRA.RECEBIDA, STATUS_COMPRA.CANCELADA]),
  RECEBIDA: Object.freeze([]),
  CANCELADA: Object.freeze([]),
});

export function ehStatusCompra(valor: unknown): valor is StatusCompra {
  return (
    typeof valor === "string" &&
    (STATUS_COMPRA_VALIDOS as readonly string[]).includes(valor)
  );
}

export function transicaoCompraPermitida(
  de: StatusCompra,
  para: StatusCompra,
): boolean {
  return TRANSICOES_COMPRA[de]?.includes(para) ?? false;
}
