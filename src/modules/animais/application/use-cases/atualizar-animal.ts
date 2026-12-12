import { AnimalNaoEncontradoError } from "../../../../domain/animal/errors";
import type { Clock } from "../../../../domain/shared/clock";
import type {
  AnimalSaida,
  AtualizarAnimalInput,
} from "../dto/animal.dto";
import { paraAnimalSaida } from "../dto/animal.dto";
import type { AnimalRepository } from "../ports/animal-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `PATCH /animais/:id`.
 *
 * A entidade do módulo aplica a atualização parcial; `clienteId` e `ativo` não
 * entram aqui (transferência/status têm rotas próprias).
 */
export class AtualizarAnimal {
  constructor(
    private readonly animais: AnimalRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    id: number,
    input: AtualizarAnimalInput,
  ): Promise<AnimalSaida> {
    validarIdPositivo(id, "id");

    const animal = await this.animais.buscarPorId(id);
    if (!animal) throw new AnimalNaoEncontradoError(String(id));

    animal.atualizar(input, this.clock.agora());

    const salvo = await this.animais.salvar(animal);
    if (!salvo) throw new AnimalNaoEncontradoError(String(id));

    return paraAnimalSaida(salvo);
  }
}
