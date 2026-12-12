/** Situação da despesa. */
export const STATUS_DESPESA = {
  PENDENTE: "PENDENTE",
  PAGA: "PAGA",
  CANCELADA: "CANCELADA",
} as const;

export type StatusDespesa =
  (typeof STATUS_DESPESA)[keyof typeof STATUS_DESPESA];

export const STATUS_DESPESA_VALIDOS: readonly StatusDespesa[] = Object.freeze([
  STATUS_DESPESA.PENDENTE,
  STATUS_DESPESA.PAGA,
  STATUS_DESPESA.CANCELADA,
]);

export function ehStatusDespesa(valor: unknown): valor is StatusDespesa {
  return (
    typeof valor === "string" &&
    (STATUS_DESPESA_VALIDOS as readonly string[]).includes(valor)
  );
}
