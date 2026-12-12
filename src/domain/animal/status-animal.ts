/** Estados possíveis de um animal. */
export const STATUS_ANIMAL = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
} as const;

export type StatusAnimal =
  (typeof STATUS_ANIMAL)[keyof typeof STATUS_ANIMAL];

export const STATUS_ANIMAL_VALIDOS: readonly StatusAnimal[] = Object.freeze([
  STATUS_ANIMAL.ATIVO,
  STATUS_ANIMAL.INATIVO,
]);

export function ehStatusAnimal(valor: unknown): valor is StatusAnimal {
  return (
    typeof valor === "string" &&
    (STATUS_ANIMAL_VALIDOS as readonly string[]).includes(valor)
  );
}
