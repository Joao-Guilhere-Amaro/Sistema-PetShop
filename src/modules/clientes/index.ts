import { AlterarStatusCliente } from "./application/use-cases/alterar-status-cliente";
import { AtualizarCliente } from "./application/use-cases/atualizar-cliente";
import { BuscarCliente } from "./application/use-cases/buscar-cliente";
import { CriarCliente } from "./application/use-cases/criar-cliente";
import { ListarClientes } from "./application/use-cases/listar-clientes";
import { ClienteController } from "./http/cliente.controller";
import { criarClienteRouter } from "./http/cliente.routes";
import { PrismaClienteRepository } from "./infra/prisma-cliente-repository";

export { tratarErrosDeCliente } from "./http/cliente-error-handler";

/**
 * Composition root do módulo Clientes.
 *
 * Monta o repositório Prisma, os casos de uso, o controller e o router. O
 * `src/index.ts` registra o router em `/api/v1/clientes` e o middleware de erro
 * depois dele.
 */
export function criarModuloClientes() {
  const clientes = new PrismaClienteRepository();

  const controller = new ClienteController(
    new ListarClientes(clientes),
    new BuscarCliente(clientes),
    new CriarCliente(clientes),
    new AtualizarCliente(clientes),
    new AlterarStatusCliente(clientes),
  );

  return { router: criarClienteRouter(controller), controller };
}
