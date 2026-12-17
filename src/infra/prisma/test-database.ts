import { config as loadEnv } from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import type { Contract } from "../../../prisma/contract.d.js";
import contractJson from "../../../prisma/contract.json" with { type: "json" };

// Mesmo carregamento de `prisma/db.ts`: este shell pode exportar um
// `DATABASE_URL` global de outro projeto, então o `.env` local tem prioridade.
loadEnv({ override: true, quiet: true });

export interface VariaveisDeBanco {
  readonly DATABASE_URL?: string | undefined;
  readonly TEST_DATABASE_URL?: string | undefined;
}

export const contract = contractFromJson<Contract>(contractJson);

/**
 * Trava única de segurança dos testes de integração.
 *
 * Só permite rodar contra um banco separado: `TEST_DATABASE_URL` não pode
 * faltar, não pode ser igual a `DATABASE_URL` e o nome do banco precisa
 * terminar em `_test`.
 */
export function validarBancoDeTeste(
  env: VariaveisDeBanco = process.env,
): string {
  const url = env.TEST_DATABASE_URL;
  const dev = env.DATABASE_URL;

  if (!url) {
    throw new Error("TEST_DATABASE_URL ausente; abortando a integração.");
  }
  if (url === dev) {
    throw new Error(
      "TEST_DATABASE_URL não pode ser igual a DATABASE_URL; abortando a integração.",
    );
  }

  let nome: string;
  try {
    nome = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
  } catch {
    throw new Error(
      "TEST_DATABASE_URL não é uma URL válida; abortando a integração.",
    );
  }
  if (!nome.endsWith("_test")) {
    throw new Error(
      `Banco de teste inválido (${nome}); o nome precisa terminar em _test.`,
    );
  }

  return url;
}

/**
 * Opções do cliente de teste. A URL validada é sempre `TEST_DATABASE_URL`,
 * nunca `DATABASE_URL`.
 */
export function criarOpcoesDoClienteDeTeste(
  env: VariaveisDeBanco = process.env,
) {
  return { contract, url: validarBancoDeTeste(env) };
}

/** Cria o cliente Prisma apontando para `TEST_DATABASE_URL`. */
export function criarClienteDeTeste(env: VariaveisDeBanco = process.env) {
  return postgres(criarOpcoesDoClienteDeTeste(env));
}
