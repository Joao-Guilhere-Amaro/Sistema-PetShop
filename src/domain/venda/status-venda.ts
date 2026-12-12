/** Situação da venda no seu ciclo de vida. */
export const STATUS_VENDA = {
  ABERTA: "ABERTA",
  CONCLUIDA: "CONCLUIDA",
  CANCELADA: "CANCELADA",
} as const;

export type StatusVenda = (typeof STATUS_VENDA)[keyof typeof STATUS_VENDA];

export const STATUS_VENDA_VALIDOS: readonly StatusVenda[] = Object.freeze([
  STATUS_VENDA.ABERTA,
  STATUS_VENDA.CONCLUIDA,
  STATUS_VENDA.CANCELADA,
]);

export const TRANSICOES_VENDA: Readonly<
  Record<StatusVenda, readonly StatusVenda[]>
> = Object.freeze({
  ABERTA: Object.freeze([STATUS_VENDA.CONCLUIDA, STATUS_VENDA.CANCELADA]),
  CONCLUIDA: Object.freeze([]),
  CANCELADA: Object.freeze([]),
});

export function ehStatusVenda(valor: unknown): valor is StatusVenda {
  return (
    typeof valor === "string" &&
    (STATUS_VENDA_VALIDOS as readonly string[]).includes(valor)
  );
}

export function transicaoVendaPermitida(
  de: StatusVenda,
  para: StatusVenda,
): boolean {
  return TRANSICOES_VENDA[de]?.includes(para) ?? false;
}
