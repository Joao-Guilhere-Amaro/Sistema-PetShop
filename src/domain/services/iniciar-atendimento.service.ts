import type { Animal } from "../animal/animal";
import {
  AnimalDeOutroClienteError,
  AnimalNaoEncontradoError,
} from "../animal/errors";
import type { Cliente } from "../cliente/cliente";
import { ClienteNaoEncontradoError } from "../cliente/errors";
import type { Funcionario } from "../funcionario/funcionario";
import { FuncionarioNaoEncontradoError } from "../funcionario/errors";
import type { AnimalRepository } from "../ports/animal-repository";
import type { ClienteRepository } from "../ports/cliente-repository";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import type { UsuarioRepository } from "../ports/usuario-repository";
import { validarId } from "../shared/validacao";
import type { Usuario } from "../usuario/usuario";
import { UsuarioNaoEncontradoError } from "../usuario/errors";

export interface IniciarAtendimentoCommand {
  solicitanteId: string;
  clienteId: string;
  animalId?: string | null;
  funcionarioId?: string | null;
}

export interface AtendimentoValidado {
  solicitante: Usuario;
  cliente: Cliente;
  animal: Animal | null;
  funcionario: Funcionario | null;
}

/**
 * Regras entre agregados para abrir um atendimento:
 * - solicitante precisa existir e estar ativo;
 * - cliente precisa existir e estar ativo;
 * - animal, quando informado, precisa estar ativo e pertencer ao cliente;
 * - funcionário, quando informado, não pode estar desligado.
 */
export class IniciarAtendimentoService {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly clientes: ClienteRepository,
    private readonly animais: AnimalRepository,
    private readonly funcionarios: FuncionarioRepository,
  ) {}

  async executar(
    command: IniciarAtendimentoCommand,
  ): Promise<AtendimentoValidado> {
    const solicitanteId = validarId(command.solicitanteId, "solicitanteId");
    const clienteId = validarId(command.clienteId, "clienteId");

    const solicitante = await this.usuarios.buscarPorId(solicitanteId);
    if (!solicitante) {
      throw new UsuarioNaoEncontradoError(solicitanteId);
    }
    solicitante.garantirPodeOperar();

    const cliente = await this.clientes.buscarPorId(clienteId);
    if (!cliente) throw new ClienteNaoEncontradoError(clienteId);
    cliente.garantirAtivo();

    let animal: Animal | null = null;
    if (command.animalId) {
      const animalId = validarId(command.animalId, "animalId");
      animal = await this.animais.buscarPorId(animalId);
      if (!animal) throw new AnimalNaoEncontradoError(animalId);
      animal.garantirAtivo();
      if (animal.responsavelId !== cliente.id) {
        throw new AnimalDeOutroClienteError(animal.id, cliente.id);
      }
    }

    let funcionario: Funcionario | null = null;
    if (command.funcionarioId) {
      const funcionarioId = validarId(
        command.funcionarioId,
        "funcionarioId",
      );
      funcionario = await this.funcionarios.buscarPorId(funcionarioId);
      if (!funcionario) {
        throw new FuncionarioNaoEncontradoError(funcionarioId);
      }
      funcionario.garantirAptoParaAtendimento();
    }

    return { solicitante, cliente, animal, funcionario };
  }
}
