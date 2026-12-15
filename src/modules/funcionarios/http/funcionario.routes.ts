import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { FuncionarioController } from "./funcionario.controller";

/**
 * Rotas do módulo Funcionários.
 *
 * O composition root monta este router em `/api/v1/funcionarios`; cada rota
 * declara a célula (recurso, ação) da matriz de permissões:
 *
 * - `funcionarios.ler` → ADMIN, GERENTE, ATENDENTE (TOSADOR/VETERINARIO → 403);
 * - `funcionarios.criar`/`editar`/`desativar` → ADMIN, GERENTE.
 */
export function criarFuncionarioRouter(controller: FuncionarioController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.FUNCIONARIOS, ACOES.LER),
    controller.listar,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.FUNCIONARIOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.FUNCIONARIOS, ACOES.CRIAR),
    controller.criar,
  );
  // A rota específica de status precisa ser registrada antes de `/:id`.
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.FUNCIONARIOS, ACOES.DESATIVAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.FUNCIONARIOS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
