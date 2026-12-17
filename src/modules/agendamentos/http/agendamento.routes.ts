import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { AgendamentoController } from "./agendamento.controller";

/** Rotas do módulo Agendamentos em `/api/v1/agendamentos`. */
export function criarAgendamentoRouter(controller: AgendamentoController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.LER),
    controller.listar,
  );
  // A rota específica vem antes de `/:id` para não ser lida como id.
  router.get(
    "/disponibilidade",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.LER),
    controller.disponibilidade,
  );
  router.get(
    "/:id",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.LER),
    controller.buscar,
  );
  router.post(
    "/",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.CRIAR),
    controller.criar,
  );
  router.patch(
    "/:id",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.atualizar,
  );
  router.post(
    "/:id/confirmacoes",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.confirmar,
  );
  router.post(
    "/:id/cancelamentos",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.cancelar,
  );
  router.post(
    "/:id/inicio",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.iniciar,
  );
  router.post(
    "/:id/conclusao",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.concluir,
  );
  router.post(
    "/:id/nao-comparecimento",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.naoComparecimento,
  );

  return router;
}

/** Rotas de bloqueios de agenda em `/api/v1/bloqueios-agenda`. */
export function criarBloqueioAgendaRouter(controller: AgendamentoController) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.LER),
    controller.listarBloqueios,
  );
  router.post(
    "/",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.CRIAR),
    controller.criarBloqueio,
  );
  router.delete(
    "/:id",
    autorizar(RECURSOS.AGENDAMENTOS, ACOES.EDITAR),
    controller.removerBloqueio,
  );

  return router;
}
