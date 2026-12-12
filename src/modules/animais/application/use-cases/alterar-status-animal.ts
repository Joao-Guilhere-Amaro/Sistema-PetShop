import { AnimalNaoEncontradoError } from "../../../../domain/animal/errors";
import type { Clock } from "../../../../domain/shared/clock";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type {
  AlterarStatusAnimalInput,
  AlterarStatusAnimalSaida,
} from "../dto/animal.dto";
import { paraDataIso } from "../dto/animal.dto";
import type { AnimalRepository } from "../ports/animal-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `PATCH /animais/:id/status`.
 *
 * Idempotente: repetir o valor atual devolve 200 sem regravar `updatedAt`.
 */
export class AlterarStatusAnimal {
  constructor(
    private readonly animais: AnimalRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: AlterarStatusAnimalInput,
  ): Promise<AlterarStatusAnimalSaida> {
    validarIdPositivo(id, "id");
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const animal = await this.animais.buscarPorId(id);
    if (!animal) throw new AnimalNaoEncontradoError(String(id));

    const mudou = animal.alterarStatus(input.ativo, this.clock.agora());
    if (!mudou) {
      return {
        id: animal.id,
        ativo: animal.ativo,
        updatedAt: paraDataIso(animal.updatedAt),
      };
    }

    const salvo = await this.animais.salvar(animal);
    if (!salvo) throw new AnimalNaoEncontradoError(String(id));

    return {
      id: salvo.id,
      ativo: salvo.ativo,
      updatedAt: paraDataIso(salvo.updatedAt),
    };
  }
}
