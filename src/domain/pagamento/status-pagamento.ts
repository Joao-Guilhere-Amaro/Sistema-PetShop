/** Situação do pagamento. */
export const STATUS_PAGAMENTO = {
  PENDENTE: "PENDENTE",
  APROVADO: "APROVADO",
  CANCELADO: "CANCELADO",
  ESTORNADO: "ESTORNADO",
} as const;

export type StatusPagamento =
  (typeof STATUS_PAGAMENTO)[keyof typeof STATUS_PAGAMENTO];

export const STATUS_PAGAMENTO_VALIDOS: readonly StatusPagamento[] =
  Object.freeze([
    STATUS_PAGAMENTO.PENDENTE,
    STATUS_PAGAMENTO.APROVADO,
    STATUS_PAGAMENTO.CANCELADO,
    STATUS_PAGAMENTO.ESTORNADO,
  ]);

export function ehStatusPagamento(
  valor: unknown,
): valor is StatusPagamento {
  return (
    typeof valor === "string" &&
    (STATUS_PAGAMENTO_VALIDOS as readonly string[]).includes(valor)
  );
}
