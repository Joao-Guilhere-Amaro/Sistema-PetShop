import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { ClienteController } from "./cliente.controller";

/**
 * Rotas do módulo Clientes.
 *
 * O composition root monta este router em `/api/v1/clientes`; cada rota
 * declara a célula (recurso, ação) da matriz de permissões.
 */
export function criarClienteRouter(controller: ClienteController) {
  const router = Router();

  router.get("/", autorizar(RECURSOS.CLIENTES, ACOES.LER), controller.listar);
  router.get(
    "/:id",
    autorizar(RECURSOS.CLIENTES, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.CLIENTES, ACOES.CRIAR),
    controller.criar,
  );
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.CLIENTES, ACOES.EDITAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.CLIENTES, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
