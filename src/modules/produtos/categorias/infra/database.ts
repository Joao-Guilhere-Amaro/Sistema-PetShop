import { db } from "../../../../../prisma/db";

/**
 * Cliente Prisma do submódulo Categorias.
 *
 * O composition root usa o cliente padrão; o teste de integração injeta um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type CategoriaProdutoDatabase = typeof db;

export const dbPadrao: CategoriaProdutoDatabase = db;
