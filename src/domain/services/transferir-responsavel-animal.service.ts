import type { Animal } from "../animal/animal";
import { AnimalNaoEncontradoError } from "../animal/errors";
import { ClienteNaoEncontradoError } from "../cliente/errors";
import type { AnimalRepository } from "../ports/animal-repository";
import type { ClienteRepository } from "../ports/cliente-repository";
import type { Clock } from "../shared/clock";
import { validarId } from "../shared/validacao";

export interface TransferirResponsavelAnimalCommand {
  animalId: string;
  novoResponsavelId: string;
  motivo: string;
}

/**
 * Regra entre agregados: a troca de responsável exige um cliente existente e
 * ativo. O histórico é responsabilidade da entidade Animal.
 */
export class TransferirResponsavelAnimalService {
  constructor(
    private readonly animais: AnimalRepository,
    private readonly clientes: ClienteRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    command: TransferirResponsavelAnimalCommand,
  ): Promise<Animal> {
    const animalId = validarId(command.animalId, "animalId");
    const novoResponsavelId = validarId(
      command.novoResponsavelId,
      "novoResponsavelId",
    );

    const animal = await this.animais.buscarPorId(animalId);
    if (!animal) throw new AnimalNaoEncontradoError(animalId);

    const novoResponsavel =
      await this.clientes.buscarPorId(novoResponsavelId);
    if (!novoResponsavel) {
      throw new ClienteNaoEncontradoError(novoResponsavelId);
    }

    novoResponsavel.garantirAtivo();

    animal.transferirResponsavel(
      novoResponsavelId,
      this.clock.agora(),
      command.motivo,
    );
    await this.animais.salvar(animal);

    return animal;
  }
}
