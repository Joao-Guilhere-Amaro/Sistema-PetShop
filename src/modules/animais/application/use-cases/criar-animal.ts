import { ClienteInativoError } from "../../../../domain/cliente/errors";
import type { Clock } from "../../../../domain/shared/clock";
import {
  normalizarEspecie,
  normalizarNascimento,
  normalizarNome,
  normalizarPeso,
  normalizarSexo,
  normalizarTextoOpcional,
} from "../../domain/animal.validacao";
import type { AnimalDadosCriacao } from "../../domain/animal.types";
import { ClienteDoAnimalNaoEncontradoError } from "../../domain/errors";
import type { AnimalSaida, CriarAnimalInput } from "../dto/animal.dto";
import { paraAnimalSaida } from "../dto/animal.dto";
import type { AnimalRepository } from "../ports/animal-repository";
import type { ClienteDoAnimalRepository } from "../ports/cliente-do-animal-repository";
import { validarIdPositivo } from "../validacao";

/**
 * `POST /animais`.
 *
 * Exige cliente existente e ativo. A validação de domínio (nome, espécie,
 * sexo, nascimento e peso) acontece antes de tocar na persistência.
 */
export class CriarAnimal {
  constructor(
    private readonly animais: AnimalRepository,
    private readonly clientes: ClienteDoAnimalRepository,
    private readonly clock: Clock,
  ) {}

  async executar(input: CriarAnimalInput): Promise<AnimalSaida> {
    validarIdPositivo(input.clienteId, "clienteId");

    const agora = this.clock.agora();
    const dados: AnimalDadosCriacao = {
      nome: normalizarNome(input.nome),
      especie: normalizarEspecie(input.especie),
      raca: normalizarTextoOpcional(input.raca ?? null, "raca"),
      sexo: normalizarSexo(input.sexo ?? null),
      nascimento: normalizarNascimento(input.nascimento ?? null, agora),
      pesoKg: normalizarPeso(input.pesoKg ?? null),
      castrado: input.castrado ?? false,
      pelagem: normalizarTextoOpcional(input.pelagem ?? null, "pelagem"),
      observacoes: normalizarTextoOpcional(
        input.observacoes ?? null,
        "observacoes",
      ),
      alerta: normalizarTextoOpcional(input.alerta ?? null, "alerta"),
      clienteId: input.clienteId,
      ativo: true,
    };

    const cliente = await this.clientes.buscarPorId(input.clienteId);
    if (!cliente) throw new ClienteDoAnimalNaoEncontradoError();
    if (!cliente.ativo) throw new ClienteInativoError();

    const animal = await this.animais.criar(dados);

    return paraAnimalSaida(animal);
  }
}
