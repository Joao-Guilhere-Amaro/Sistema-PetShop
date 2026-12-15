import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo Funcionários.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type FuncionarioDatabase = typeof db;

export const dbPadrao: FuncionarioDatabase = db;
