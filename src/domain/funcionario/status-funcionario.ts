/** Estados possíveis de um funcionário. */
export const STATUS_FUNCIONARIO = {
  ATIVO: "ATIVO",
  DESLIGADO: "DESLIGADO",
} as const;

export type StatusFuncionario =
  (typeof STATUS_FUNCIONARIO)[keyof typeof STATUS_FUNCIONARIO];

export const STATUS_FUNCIONARIO_VALIDOS: readonly StatusFuncionario[] =
  Object.freeze([STATUS_FUNCIONARIO.ATIVO, STATUS_FUNCIONARIO.DESLIGADO]);

export function ehStatusFuncionario(valor: unknown): valor is StatusFuncionario {
  return (
    typeof valor === "string" &&
    (STATUS_FUNCIONARIO_VALIDOS as readonly string[]).includes(valor)
  );
}
