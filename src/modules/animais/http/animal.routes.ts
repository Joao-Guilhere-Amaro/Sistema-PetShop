import { Router } from "express";

import type { AnimalController } from "./animal.controller";

/** Rotas `/api/v1/animais`. */
export function criarAnimalRouter(controller: AnimalController) {
  const router = Router();

  router.get("/", controller.listar);
  router.get("/:id", controller.buscar);
  router.post("/", controller.criar);
  router.patch("/:id/status", controller.alterarStatus);
  router.patch("/:id", controller.atualizar);

  return router;
}

/** Rota `/api/v1/clientes/:id/animais` (id do cliente vem do mount). */
export function criarAnimaisDoClienteRouter(controller: AnimalController) {
  const router = Router({ mergeParams: true });

  router.get("/", controller.listarDoCliente);

  return router;
}
