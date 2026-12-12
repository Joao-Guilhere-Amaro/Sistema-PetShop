/** Situação de uma parcela de despesa. */
export const STATUS_PARCELA_DESPESA = {
  PENDENTE: "PENDENTE",
  PAGA: "PAGA",
} as const;

export type StatusParcelaDespesa =
  (typeof STATUS_PARCELA_DESPESA)[keyof typeof STATUS_PARCELA_DESPESA];

export function ehStatusParcelaDespesa(
  valor: unknown,
): valor is StatusParcelaDespesa {
  return valor === "PENDENTE" || valor === "PAGA";
}
