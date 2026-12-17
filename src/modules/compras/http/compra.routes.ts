import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { CompraController } from "./compra.controller";

/** Rotas do módulo Compras em `/api/v1/compras`. */
export function criarCompraRouter(controller: CompraController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.COMPRAS, ACOES.LER),
    controller.listar,
  );
  router.get(
    "/:id/recebimentos",
    autorizar(RECURSOS.COMPRAS, ACOES.LER_HISTORICO),
    controller.listarRecebimentos,
  );
  router.post(
    "/:id/recebimentos",
    autorizar(RECURSOS.COMPRAS, ACOES.RECEBER),
    controller.receber,
  );
  router.post(
    "/:id/cancelamentos",
    autorizar(RECURSOS.COMPRAS, ACOES.CANCELAR),
    controller.cancelar,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.COMPRAS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.COMPRAS, ACOES.CRIAR),
    controller.criar,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.COMPRAS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
