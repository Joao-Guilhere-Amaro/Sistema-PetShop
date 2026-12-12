/** Estados possíveis de um serviço do catálogo. */
export const STATUS_SERVICO = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusServico =
  (typeof STATUS_SERVICO)[keyof typeof STATUS_SERVICO];

export const STATUS_SERVICO_VALIDOS: readonly StatusServico[] = Object.freeze([
  STATUS_SERVICO.ATIVO,
  STATUS_SERVICO.INATIVO,
]);

export function ehStatusServico(valor: unknown): valor is StatusServico {
  return (
    typeof valor === "string" &&
    (STATUS_SERVICO_VALIDOS as readonly string[]).includes(valor)
  );
}
