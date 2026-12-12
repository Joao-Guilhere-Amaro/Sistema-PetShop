import { PapelInvalidoError } from "./errors";

/** Papéis suportados pelo sistema. Fonte única da regra de pertinência. */
export const PAPEIS = [
  "ADMIN",
  "GERENTE",
  "ATENDENTE",
  "TOSADOR",
  "VETERINARIO",
] as const;

export type Papel = (typeof PAPEIS)[number];

export function ehPapel(valor: unknown): valor is Papel {
  return typeof valor === "string" && (PAPEIS as readonly string[]).includes(valor);
}

export function validarPapel(valor: unknown): Papel {
  if (!ehPapel(valor)) throw new PapelInvalidoError();
  return valor;
}

/**
 * Encapsula a regra de alteração de papel: tanto o papel atual quanto o
 * destino precisam pertencer ao conjunto suportado pelo sistema.
 *
 * Autorização por ator (quem pode promover quem) é decisão de aplicação e
 * fica fora do domínio.
 */
export function validarTransicaoDePapel(
  papelAtual: unknown,
  novoPapel: unknown,
): Papel {
  validarPapel(papelAtual);
  return validarPapel(novoPapel);
}
