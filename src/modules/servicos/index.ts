import { relogioDoSistema } from "../../config/clock";
import { AlterarStatusServico } from "./application/use-cases/alterar-status-servico";
import { AtualizarServico } from "./application/use-cases/atualizar-servico";
import { BuscarServico } from "./application/use-cases/buscar-servico";
import { CriarServico } from "./application/use-cases/criar-servico";
import { ListarServicos } from "./application/use-cases/listar-servicos";
import { ServicoController } from "./http/servico.controller";
import { criarServicoRouter } from "./http/servico.routes";
import { PrismaServicoRepository } from "./infra/prisma-servico-repository";

export { tratarErrosDeServicos } from "./http/servico-error-handler";

/**
 * Composition root do módulo Serviços.
 *
 * Devolve o router de `/servicos`; o `src/index.ts` monta o router e o
 * middleware de erro correspondente, escopado só nesse prefixo.
 */
export function criarModuloServicos() {
  const servicos = new PrismaServicoRepository();

  const controller = new ServicoController(
    new ListarServicos(servicos),
    new BuscarServico(servicos),
    new CriarServico(servicos),
    new AtualizarServico(servicos, relogioDoSistema),
    new AlterarStatusServico(servicos, relogioDoSistema),
  );

  return {
    router: criarServicoRouter(controller),
    controller,
  };
}
