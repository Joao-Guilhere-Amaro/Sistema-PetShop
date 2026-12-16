import type { FornecedorRepository } from "./application/ports/fornecedor-repository";
import { AlterarStatusFornecedor } from "./application/use-cases/alterar-status-fornecedor";
import { AtualizarFornecedor } from "./application/use-cases/atualizar-fornecedor";
import { BuscarFornecedor } from "./application/use-cases/buscar-fornecedor";
import { CriarFornecedor } from "./application/use-cases/criar-fornecedor";
import { ListarFornecedores } from "./application/use-cases/listar-fornecedores";
import { FornecedorController } from "./http/fornecedor.controller";
import { criarFornecedorRouter } from "./http/fornecedor.routes";
import { PrismaFornecedorRepository } from "./infra/prisma-fornecedor-repository";

export { tratarErrosDeFornecedor } from "./http/fornecedor-error-handler";

/**
 * Composition root do módulo Fornecedores.
 *
 * Monta o repositório Prisma, os casos de uso, o controller e o router. O
 * `src/index.ts` registra o router em `/api/v1/fornecedores` e o middleware de
 * erro depois dele. Os testes injetam um repositório em memória.
 */
export function criarModuloFornecedores(
  fornecedores: FornecedorRepository = new PrismaFornecedorRepository(),
) {
  const controller = new FornecedorController(
    new ListarFornecedores(fornecedores),
    new BuscarFornecedor(fornecedores),
    new CriarFornecedor(fornecedores),
    new AtualizarFornecedor(fornecedores),
    new AlterarStatusFornecedor(fornecedores),
  );

  return { router: criarFornecedorRouter(controller), controller };
}
