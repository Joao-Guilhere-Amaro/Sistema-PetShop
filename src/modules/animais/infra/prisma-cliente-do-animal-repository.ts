import type {
  ClienteDoAnimal,
  ClienteDoAnimalRepository,
} from "../application/ports/cliente-do-animal-repository";
import { dbPadrao, type AnimalDatabase } from "./database";

/** Leitura de `Cliente.id`/`Cliente.ativo` para as regras de Animais. */
export class PrismaClienteDoAnimalRepository
  implements ClienteDoAnimalRepository
{
  constructor(private readonly db: AnimalDatabase = dbPadrao) {}

  async buscarPorId(id: number): Promise<ClienteDoAnimal | null> {
    const cliente = await this.db.orm.public.Cliente.first({ id });

    return cliente ? { id: cliente.id, ativo: cliente.ativo } : null;
  }
}
