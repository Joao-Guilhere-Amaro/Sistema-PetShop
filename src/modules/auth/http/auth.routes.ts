import { Router } from "express";

import type { LimitadorDeLogin } from "../application/ports/limitador-de-login";
import type { AuthController } from "./auth.controller";
import { limitarLogin } from "./limitador-de-login.middleware";

/**
 * Rotas públicas de autenticação, montadas em `/api/v1/auth`.
 *
 * Ficam antes do middleware `autenticar` no composition root: o login é a
 * única rota da API que não exige token. O limitador é aplicado só nele.
 */
export function criarAuthRouter(
  controller: AuthController,
  limitador: LimitadorDeLogin,
) {
  const router = Router();

  router.post("/login", limitarLogin(limitador), controller.loginHandler);

  return router;
}
