import { AnimalNaoEncontradoError } from "../../../../domain/animal/errors";
import type { AnimalSaida } from "../dto/animal.dto";
import { paraAnimalSaida } from "../dto/animal.dto";
import type { AnimalRepository } from "../ports/animal-repository";
import { validarIdPositivo } from "../validacao";

/** `GET /animais/:id`. */
export class BuscarAnimal {
  constructor(private readonly animais: AnimalRepository) {}

  async executar(id: number): Promise<AnimalSaida> {
    validarIdPositivo(id, "id");

    const animal = await this.animais.buscarPorId(id);
    if (!animal) throw new AnimalNaoEncontradoError(String(id));

    return paraAnimalSaida(animal);
  }
}
