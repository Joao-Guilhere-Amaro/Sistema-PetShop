import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo Serviços.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type ServicoDatabase = typeof db;

export const dbPadrao: ServicoDatabase = db;
