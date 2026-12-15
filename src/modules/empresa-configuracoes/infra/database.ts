import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo Empresa e configurações.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type EmpresaConfiguracoesDatabase = typeof db;

export const dbPadrao: EmpresaConfiguracoesDatabase = db;
