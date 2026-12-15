import { db } from "../../../../prisma/db";

/**
 * Cliente Prisma do módulo de autenticação.
 *
 * O composition root usa o cliente padrão; os testes de integração injetam um
 * cliente apontando para `TEST_DATABASE_URL`.
 */
export type AutenticacaoDatabase = typeof db;

export const dbPadrao: AutenticacaoDatabase = db;
