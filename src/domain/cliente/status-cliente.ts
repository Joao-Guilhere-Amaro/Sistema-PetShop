/** Estados possíveis de um cliente. */
export const STATUS_CLIENTE = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusCliente =
  (typeof STATUS_CLIENTE)[keyof typeof STATUS_CLIENTE];

export const STATUS_CLIENTE_VALIDOS: readonly StatusCliente[] = Object.freeze([
  STATUS_CLIENTE.ATIVO,
  STATUS_CLIENTE.INATIVO,
]);

export function ehStatusCliente(valor: unknown): valor is StatusCliente {
  return (
    typeof valor === "string" &&
    (STATUS_CLIENTE_VALIDOS as readonly string[]).includes(valor)
  );
}
