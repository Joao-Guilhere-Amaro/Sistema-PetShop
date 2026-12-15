import { Router } from "express";

import { ACOES, RECURSOS, autorizar } from "../../auth";
import type { EmpresaConfiguracoesController } from "./empresa-configuracoes.controller";

/** Rotas `/api/v1/empresa`. */
export function criarEmpresaRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.EMPRESA, ACOES.LER),
    controller.obterEmpresaHandler,
  );
  router.patch(
    "/",
    autorizar(RECURSOS.EMPRESA, ACOES.EDITAR),
    controller.atualizarEmpresaHandler,
  );

  return router;
}

/** Rotas `/api/v1/configuracoes` (inclui agendamento e recibo). */
export function criarConfiguracoesRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.LER),
    controller.obterConfiguracaoSistemaHandler,
  );
  router.patch(
    "/",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.EDITAR),
    controller.atualizarConfiguracaoSistemaHandler,
  );
  router.get(
    "/agendamento",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.LER),
    controller.obterConfiguracaoAgendamentoHandler,
  );
  router.patch(
    "/agendamento",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.EDITAR),
    controller.atualizarConfiguracaoAgendamentoHandler,
  );
  router.get(
    "/recibo",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.LER),
    controller.obterConfiguracaoReciboHandler,
  );
  router.patch(
    "/recibo",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.EDITAR),
    controller.atualizarConfiguracaoReciboHandler,
  );

  return router;
}

/** Rotas `/api/v1/horarios-funcionamento`. */
export function criarHorariosRouter(
  controller: EmpresaConfiguracoesController,
) {
  const router = Router();

  router.get(
    "/",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.LER),
    controller.listarHorariosHandler,
  );
  router.put(
    "/",
    autorizar(RECURSOS.CONFIGURACOES, ACOES.EDITAR),
    controller.substituirHorariosHandler,
  );

  return router;
}
