import type {
  ClienteDoAnimal,
  ClienteDoAnimalRepository,
} from "../ports/cliente-do-animal-repository";

/** Fake da leitura mínima de cliente usada pelas regras de Animais. */
export class ClienteDoAnimalRepositorioEmMemoria
  implements ClienteDoAnimalRepository
{
  private readonly clientes = new Map<number, ClienteDoAnimal>();

  constructor(clientes: ClienteDoAnimal[] = []) {
    for (const cliente of clientes) {
      this.clientes.set(cliente.id, { ...cliente });
    }
  }

  adicionar(cliente: ClienteDoAnimal): void {
    this.clientes.set(cliente.id, { ...cliente });
  }

  async buscarPorId(id: number): Promise<ClienteDoAnimal | null> {
    return this.clientes.get(id) ?? null;
  }
}
