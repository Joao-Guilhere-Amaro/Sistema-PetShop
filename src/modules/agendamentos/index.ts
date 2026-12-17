import { relogioDoSistema } from "../../config/clock";
import type { Clock } from "../../domain/shared/clock";
import { AtualizarAgendamento } from "./application/use-cases/atualizar-agendamento";
import { BuscarAgendamento } from "./application/use-cases/buscar-agendamento";
import { CancelarAgendamento } from "./application/use-cases/cancelar-agendamento";
import { ConcluirAgendamento } from "./application/use-cases/concluir-agendamento";
import { ConfirmarAgendamento } from "./application/use-cases/confirmar-agendamento";
import { ConsultarDisponibilidade } from "./application/use-cases/consultar-disponibilidade";
import { CriarAgendamento } from "./application/use-cases/criar-agendamento";
import { CriarBloqueioAgenda } from "./application/use-cases/criar-bloqueio-agenda";
import { IniciarAgendamento } from "./application/use-cases/iniciar-agendamento";
import { ListarAgendamentos } from "./application/use-cases/listar-agendamentos";
import { ListarBloqueiosAgenda } from "./application/use-cases/listar-bloqueios-agenda";
import { RegistrarNaoComparecimento } from "./application/use-cases/registrar-nao-comparecimento";
import { RemoverBloqueioAgenda } from "./application/use-cases/remover-bloqueio-agenda";
import type { AgendamentoRepository } from "./application/ports/agendamento-repository";
import type { BloqueioAgendaRepository } from "./application/ports/bloqueio-agenda-repository";
import type { ConfiguracaoDaAgendaRepository } from "./application/ports/configuracao-da-agenda-repository";
import type { ReferenciasDoAgendamentoRepository } from "./application/ports/referencias-do-agendamento-repository";
import { AgendamentoController } from "./http/agendamento.controller";
import {
  criarAgendamentoRouter,
  criarBloqueioAgendaRouter,
} from "./http/agendamento.routes";
import { PrismaAgendamentoRepository } from "./infra/prisma-agendamento-repository";
import { PrismaBloqueioAgendaRepository } from "./infra/prisma-bloqueio-agenda-repository";
import { PrismaConfiguracaoDaAgendaRepository } from "./infra/prisma-configuracao-da-agenda-repository";
import { PrismaReferenciasDoAgendamentoRepository } from "./infra/prisma-referencias-do-agendamento-repository";

export { tratarErrosDeAgendamento } from "./http/agendamento-error-handler";

export interface DependenciasDoModuloAgendamentos {
  agendamentos?: AgendamentoRepository;
  referencias?: ReferenciasDoAgendamentoRepository;
  configuracao?: ConfiguracaoDaAgendaRepository;
  bloqueios?: BloqueioAgendaRepository;
  clock?: Clock;
}

/**
 * Composition root do módulo Agendamentos.
 *
 * Monta repositórios, casos de uso, controller e os routers de
 * `/api/v1/agendamentos` e `/api/v1/bloqueios-agenda`. Os testes injetam
 * repositórios em memória.
 */
export function criarModuloAgendamentos(
  dependencias: DependenciasDoModuloAgendamentos = {},
) {
  const agendamentos =
    dependencias.agendamentos ?? new PrismaAgendamentoRepository();
  const referencias =
    dependencias.referencias ?? new PrismaReferenciasDoAgendamentoRepository();
  const configuracao =
    dependencias.configuracao ?? new PrismaConfiguracaoDaAgendaRepository();
  const bloqueios =
    dependencias.bloqueios ?? new PrismaBloqueioAgendaRepository();
  const clock = dependencias.clock ?? relogioDoSistema;

  const controller = new AgendamentoController(
    new ListarAgendamentos(agendamentos),
    new BuscarAgendamento(agendamentos),
    new CriarAgendamento(agendamentos, referencias, configuracao, bloqueios),
    new AtualizarAgendamento(
      agendamentos,
      referencias,
      configuracao,
      bloqueios,
    ),
    new ConfirmarAgendamento(agendamentos),
    new CancelarAgendamento(agendamentos, clock),
    new IniciarAgendamento(agendamentos),
    new ConcluirAgendamento(agendamentos),
    new RegistrarNaoComparecimento(agendamentos),
    new ConsultarDisponibilidade(
      agendamentos,
      referencias,
      configuracao,
      bloqueios,
      clock,
    ),
    new ListarBloqueiosAgenda(bloqueios),
    new CriarBloqueioAgenda(bloqueios, agendamentos, referencias),
    new RemoverBloqueioAgenda(bloqueios),
  );

  return {
    router: criarAgendamentoRouter(controller),
    routerBloqueios: criarBloqueioAgendaRouter(controller),
    controller,
  };
}
