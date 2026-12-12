/** Estados possíveis de um usuário do sistema. */
export const STATUS_USUARIO = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusUsuario =
  (typeof STATUS_USUARIO)[keyof typeof STATUS_USUARIO];

export const STATUS_USUARIO_VALIDOS: readonly StatusUsuario[] = Object.freeze([
  STATUS_USUARIO.ATIVO,
  STATUS_USUARIO.INATIVO,
]);

export function ehStatusUsuario(valor: unknown): valor is StatusUsuario {
  return (
    typeof valor === "string" &&
    (STATUS_USUARIO_VALIDOS as readonly string[]).includes(valor)
  );
}
