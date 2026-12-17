import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo Compras.
 *
 * O composition root usa o cliente padrão; os testes de integração injetam um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type ComprasDatabase = typeof db;

export const dbPadrao: ComprasDatabase = db;
