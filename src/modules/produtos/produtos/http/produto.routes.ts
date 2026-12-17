import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../../auth";
import type { ProdutoController } from "./produto.controller";

/** Rotas `/api/v1/produtos`. */
export function criarProdutoRouter(controller: ProdutoController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.PRODUTOS, ACOES.LER),
    controller.listar,
  );
  router.get(
    "/:id/movimentacoes",
    autorizar(RECURSOS.PRODUTOS, ACOES.LER),
    controller.listarMovimentacoes,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.PRODUTOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.PRODUTOS, ACOES.CRIAR),
    controller.criar,
  );
  // A rota específica vem antes de `/:id` para casar primeiro.
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.PRODUTOS, ACOES.EDITAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.PRODUTOS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
