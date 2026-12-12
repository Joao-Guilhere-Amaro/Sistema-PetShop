import { Router } from "express";

import type { ClienteController } from "./cliente.controller";

/**
 * Rotas do módulo Clientes.
 *
 * O composition root monta este router em `/api/v1/clientes`.
 */
export function criarClienteRouter(controller: ClienteController) {
  const router = Router();

  router.get("/", controller.listar);
  router.get("/:id", controller.buscar);
  router.post("/", controller.criar);
  router.patch("/:id/status", controller.alterarStatus);
  router.patch("/:id", controller.atualizar);

  return router;
}
