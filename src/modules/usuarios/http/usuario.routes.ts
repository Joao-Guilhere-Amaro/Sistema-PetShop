import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { UsuarioController } from "./usuario.controller";

/**
 * Rotas do módulo Usuários.
 *
 * O composition root monta este router em `/api/v1/usuarios`; cada rota
 * declara a célula (recurso, ação) da matriz de permissões:
 *
 * - `usuarios.ler` → ADMIN, GERENTE;
 * - `usuarios.criar`/`editar`/`desativar` → ADMIN, GERENTE.
 *
 * A restrição de **alvo** (GERENTE não toca ADMIN; ninguém altera o próprio
 * papel nem desativa a si mesmo; último ADMIN ativo) é aplicada pelas
 * políticas de objeto nos casos de uso, não por `if` de papel na rota.
 */
export function criarUsuarioRouter(controller: UsuarioController) {
  const router = Router();

  router.get("/", autorizar(RECURSOS.USUARIOS, ACOES.LER), controller.listar);
  router.get(
    "/:id",
    autorizar(RECURSOS.USUARIOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.USUARIOS, ACOES.CRIAR),
    controller.criar,
  );

  // As rotas específicas (`/papel`, `/status`) vêm antes de `/:id`.
  router.patch(
    "/:id/papel",
    autorizar(RECURSOS.USUARIOS, ACOES.EDITAR),
    controller.alterarPapel,
  );
  router.patch(
    "/:id/status",
    autorizar(RECURSOS.USUARIOS, ACOES.DESATIVAR),
    controller.alterarStatus,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.USUARIOS, ACOES.EDITAR),
    controller.atualizar,
  );

  return router;
}
