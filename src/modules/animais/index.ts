import { relogioDoSistema } from "../../config/clock";
import { AlterarStatusAnimal } from "./application/use-cases/alterar-status-animal";
import { AtualizarAnimal } from "./application/use-cases/atualizar-animal";
import { BuscarAnimal } from "./application/use-cases/buscar-animal";
import { CriarAnimal } from "./application/use-cases/criar-animal";
import { ListarAnimaisDoCliente } from "./application/use-cases/listar-animais-do-cliente";
import { ListarAnimais } from "./application/use-cases/listar-animais";
import { AnimalController } from "./http/animal.controller";
import {
  criarAnimaisDoClienteRouter,
  criarAnimalRouter,
} from "./http/animal.routes";
import { PrismaAnimalRepository } from "./infra/prisma-animal-repository";
import { PrismaClienteDoAnimalRepository } from "./infra/prisma-cliente-do-animal-repository";

export { tratarErrosDeAnimais } from "./http/animal-error-handler";

/**
 * Composition root do módulo Animais.
 *
 * Devolve o router de `/animais` e o router aninhado de
 * `/clientes/:id/animais`; o `src/index.ts` monta os dois e o middleware de
 * erro correspondente.
 */
export function criarModuloAnimais() {
  const animais = new PrismaAnimalRepository();
  const clientes = new PrismaClienteDoAnimalRepository();
  const listarAnimais = new ListarAnimais(animais);

  const controller = new AnimalController(
    listarAnimais,
    new BuscarAnimal(animais),
    new CriarAnimal(animais, clientes, relogioDoSistema),
    new AtualizarAnimal(animais, relogioDoSistema),
    new AlterarStatusAnimal(animais, relogioDoSistema),
    new ListarAnimaisDoCliente(clientes, listarAnimais),
  );

  return {
    router: criarAnimalRouter(controller),
    routerClientes: criarAnimaisDoClienteRouter(controller),
    controller,
  };
}
