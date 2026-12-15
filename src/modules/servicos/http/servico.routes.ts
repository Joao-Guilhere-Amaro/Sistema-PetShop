import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { ServicoController } from "./servico.controller";

/** Rotas `/api/v1/servicos`. */
export function criarServicoRouter(controller: ServicoController) {
  const router = Router();

  router.get("/", autorizar(RECURSOS.SERVICOS, ACOES.LER), controller.listar);
  router.get(
    "/:id",
    autorizar(RECURSOS.SERVICOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.SERVICOS, ACOES.CRIAR),
    controller.criar,
  );
  // `/status` vem antes de `/:id` para casar a rota específica primeiro.
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.SERVICOS, ACOES.EDITAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.SERVICOS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
