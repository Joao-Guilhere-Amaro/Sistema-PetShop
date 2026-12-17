import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo Agendamentos.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type AgendamentosDatabase = typeof db;

export const dbPadrao: AgendamentosDatabase = db;
