import { Router } from "express";

import type { AuthController } from "./auth.controller";

/**
 * Rotas públicas de autenticação, montadas em `/api/v1/auth`.
 *
 * Ficam antes do middleware `autenticar` no composition root: o login é a
 * única rota da API que não exige token.
 */
export function criarAuthRouter(controller: AuthController) {
  const router = Router();

  router.post("/login", controller.loginHandler);

  return router;
}
