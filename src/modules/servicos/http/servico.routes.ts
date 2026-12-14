import { Router } from "express";

import type { ServicoController } from "./servico.controller";

/** Rotas `/api/v1/servicos`. */
export function criarServicoRouter(controller: ServicoController) {
  const router = Router();

  router.get("/", controller.listar);
  router.get("/:id", controller.buscar);
  router.post("/", controller.criar);
  // `/status` vem antes de `/:id` para casar a rota específica primeiro.
  router.patch("/:id/status", controller.alterarStatus);
  router.patch("/:id", controller.atualizar);

  return router;
}
