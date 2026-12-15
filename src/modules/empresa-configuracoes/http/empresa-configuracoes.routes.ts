import { Router } from "express";

import type { EmpresaConfiguracoesController } from "./empresa-configuracoes.controller";

/** Rotas `/api/v1/empresa`. */
export function criarEmpresaRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get("/", controller.obterEmpresaHandler);
  router.patch("/", controller.atualizarEmpresaHandler);

  return router;
}

/** Rotas `/api/v1/configuracoes` (inclui agendamento e recibo). */
export function criarConfiguracoesRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get("/", controller.obterConfiguracaoSistemaHandler);
  router.patch("/", controller.atualizarConfiguracaoSistemaHandler);
  router.get("/agendamento", controller.obterConfiguracaoAgendamentoHandler);
  router.patch(
    "/agendamento",
    controller.atualizarConfiguracaoAgendamentoHandler,
  );
  router.get("/recibo", controller.obterConfiguracaoReciboHandler);
  router.patch("/recibo", controller.atualizarConfiguracaoReciboHandler);

  return router;
}

/** Rotas `/api/v1/horarios-funcionamento`. */
export function criarHorariosRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get("/", controller.listarHorariosHandler);
  router.put("/", controller.substituirHorariosHandler);

  return router;
}
