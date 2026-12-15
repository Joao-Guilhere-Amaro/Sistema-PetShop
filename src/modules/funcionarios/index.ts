import type { FuncionarioRepository } from "./application/ports/funcionario-repository";
import { AlterarStatusFuncionario } from "./application/use-cases/alterar-status-funcionario";
import { AtualizarFuncionario } from "./application/use-cases/atualizar-funcionario";
import { BuscarFuncionario } from "./application/use-cases/buscar-funcionario";
import { CriarFuncionario } from "./application/use-cases/criar-funcionario";
import { ListarFuncionarios } from "./application/use-cases/listar-funcionarios";
import { FuncionarioController } from "./http/funcionario.controller";
import { criarFuncionarioRouter } from "./http/funcionario.routes";
import { PrismaFuncionarioRepository } from "./infra/prisma-funcionario-repository";

export { tratarErrosDeFuncionario } from "./http/funcionario-error-handler";

/**
 * Composition root do módulo Funcionários.
 *
 * Monta o repositório Prisma (ou o fake injetado pelos testes), os casos de uso,
 * o controller e o router. O `src/index.ts` registra o router em
 * `/api/v1/funcionarios` e o middleware de erro depois dele.
 */
export function criarModuloFuncionarios(
  funcionarios: FuncionarioRepository = new PrismaFuncionarioRepository(),
) {
  const controller = new FuncionarioController(
    new ListarFuncionarios(funcionarios),
    new BuscarFuncionario(funcionarios),
    new CriarFuncionario(funcionarios),
    new AtualizarFuncionario(funcionarios),
    new AlterarStatusFuncionario(funcionarios),
  );

  return { router: criarFuncionarioRouter(controller), controller };
}
