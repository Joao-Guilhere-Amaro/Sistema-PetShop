import { db } from "../../../../../prisma/db";

/**
 * Cliente Prisma do módulo Fornecedores.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type FornecedorDatabase = typeof db;

export const dbPadrao: FornecedorDatabase = db;
