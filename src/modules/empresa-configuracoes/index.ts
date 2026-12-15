import { relogioDoSistema } from "../../config/clock";
import { AtualizarConfiguracaoAgendamento } from "./application/use-cases/atualizar-configuracao-agendamento";
import { AtualizarConfiguracaoRecibo } from "./application/use-cases/atualizar-configuracao-recibo";
import { AtualizarConfiguracaoSistema } from "./application/use-cases/atualizar-configuracao-sistema";
import { AtualizarEmpresa } from "./application/use-cases/atualizar-empresa";
import { ListarHorariosFuncionamento } from "./application/use-cases/listar-horarios-funcionamento";
import { ObterConfiguracaoAgendamento } from "./application/use-cases/obter-configuracao-agendamento";
import { ObterConfiguracaoRecibo } from "./application/use-cases/obter-configuracao-recibo";
import { ObterConfiguracaoSistema } from "./application/use-cases/obter-configuracao-sistema";
import { ObterEmpresa } from "./application/use-cases/obter-empresa";
import { SubstituirHorariosFuncionamento } from "./application/use-cases/substituir-horarios-funcionamento";
import { EmpresaConfiguracoesController } from "./http/empresa-configuracoes.controller";
import {
  criarConfiguracoesRouter,
  criarEmpresaRouter,
  criarHorariosRouter,
} from "./http/empresa-configuracoes.routes";
import { PrismaEmpresaConfiguracoesRepository } from "./infra/prisma-empresa-configuracoes-repository";

export { tratarErrosDeEmpresaConfiguracoes } from "./http/empresa-configuracoes-error-handler";

/**
 * Composition root do módulo Empresa e configurações.
 *
 * Devolve três routers (prefixos `/empresa`, `/configuracoes` e
 * `/horarios-funcionamento`); o `src/index.ts` monta cada um com o middleware
 * de erro correspondente, escopado no prefixo.
 */
export function criarModuloEmpresaConfiguracoes() {
  const repositorio = new PrismaEmpresaConfiguracoesRepository();

  const controller = new EmpresaConfiguracoesController(
    new ObterEmpresa(repositorio),
    new AtualizarEmpresa(repositorio, relogioDoSistema),
    new ObterConfiguracaoSistema(repositorio),
    new AtualizarConfiguracaoSistema(repositorio, relogioDoSistema),
    new ObterConfiguracaoAgendamento(repositorio),
    new AtualizarConfiguracaoAgendamento(repositorio, relogioDoSistema),
    new ObterConfiguracaoRecibo(repositorio),
    new AtualizarConfiguracaoRecibo(repositorio, relogioDoSistema),
    new ListarHorariosFuncionamento(repositorio),
    new SubstituirHorariosFuncionamento(repositorio),
  );

  return {
    routerEmpresa: criarEmpresaRouter(controller),
    routerConfiguracoes: criarConfiguracoesRouter(controller),
    routerHorarios: criarHorariosRouter(controller),
    controller,
  };
}
