import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../../auth";
import type { CategoriaProdutoController } from "./categoria-produto.controller";

/** Rotas `/api/v1/categorias-produtos`. */
export function criarCategoriaProdutoRouter(
  controller: CategoriaProdutoController,
) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.CATEGORIAS_PRODUTOS, ACOES.LER),
    controller.listar,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.CATEGORIAS_PRODUTOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.CATEGORIAS_PRODUTOS, ACOES.CRIAR),
    controller.criar,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.CATEGORIAS_PRODUTOS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
