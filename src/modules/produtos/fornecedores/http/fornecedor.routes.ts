import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../../auth";
import type { FornecedorController } from "./fornecedor.controller";

/**
 * Rotas do módulo Fornecedores.
 *
 * O composition root monta este router em `/api/v1/fornecedores`; cada rota
 * declara a célula (recurso, ação) da matriz de permissões. Somente ADMIN e
 * GERENTE acessam: os demais papéis recebem 403.
 */
export function criarFornecedorRouter(controller: FornecedorController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.FORNECEDORES, ACOES.LER),
    controller.listar,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.FORNECEDORES, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.FORNECEDORES, ACOES.CRIAR),
    controller.criar,
  );
  // A rota específica vem antes de `/:id` para casar primeiro.
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.FORNECEDORES, ACOES.EDITAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.FORNECEDORES, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
