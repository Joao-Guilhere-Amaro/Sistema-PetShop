import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { AnimalController } from "./animal.controller";

/** Rotas `/api/v1/animais`. */
export function criarAnimalRouter(controller: AnimalController) {
  const router = Router();

  router.get("/", autorizar(RECURSOS.ANIMAIS, ACOES.LER), controller.listar);
  router.get(
    "/:id",
    autorizar(RECURSOS.ANIMAIS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.ANIMAIS, ACOES.CRIAR),
    controller.criar,
  );
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.ANIMAIS, ACOES.EDITAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.ANIMAIS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}

/** Rota `/api/v1/clientes/:id/animais` (id do cliente vem do mount). */
export function criarAnimaisDoClienteRouter(controller: AnimalController) {
  const router = Router({ mergeParams: true });

  router.get(
    "/",
    autorizar(RECURSOS.ANIMAIS, ACOES.LER),
    controller.listarDoCliente,
  );

  return router;
}
