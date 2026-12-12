/** Estados possíveis de um fornecedor. */
export const STATUS_FORNECEDOR = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusFornecedor =
  (typeof STATUS_FORNECEDOR)[keyof typeof STATUS_FORNECEDOR];

export const STATUS_FORNECEDOR_VALIDOS: readonly StatusFornecedor[] =
  Object.freeze([STATUS_FORNECEDOR.ATIVO, STATUS_FORNECEDOR.INATIVO]);

export function ehStatusFornecedor(
  valor: unknown,
): valor is StatusFornecedor {
  return (
    typeof valor === "string" &&
    (STATUS_FORNECEDOR_VALIDOS as readonly string[]).includes(valor)
  );
}
