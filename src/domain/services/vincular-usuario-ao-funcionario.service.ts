import type { Funcionario } from "../funcionario/funcionario";
import {
  FuncionarioNaoEncontradoError,
  UsuarioJaVinculadoAFuncionarioError,
} from "../funcionario/errors";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import type { UsuarioRepository } from "../ports/usuario-repository";
import type { Clock } from "../shared/clock";
import { validarId } from "../shared/validacao";
import { UsuarioNaoEncontradoError } from "../usuario/errors";

export interface VincularUsuarioAoFuncionarioCommand {
  funcionarioId: string;
  usuarioId: string;
}

/**
 * Regra entre agregados: garante o vínculo 1:1 funcionário ↔ usuário.
 * A entidade Funcionario protege o lado do funcionário; a porta
 * `buscarPorUsuarioId` protege o lado do usuário.
 */
export class VincularUsuarioAoFuncionarioService {
  constructor(
    private readonly funcionarios: FuncionarioRepository,
    private readonly usuarios: UsuarioRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    command: VincularUsuarioAoFuncionarioCommand,
  ): Promise<Funcionario> {
    const funcionarioId = validarId(command.funcionarioId, "funcionarioId");
    const usuarioId = validarId(command.usuarioId, "usuarioId");

    const funcionario = await this.funcionarios.buscarPorId(funcionarioId);
    if (!funcionario) {
      throw new FuncionarioNaoEncontradoError(funcionarioId);
    }

    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) throw new UsuarioNaoEncontradoError(usuarioId);

    const funcionarioDoUsuario =
      await this.funcionarios.buscarPorUsuarioId(usuarioId);
    if (funcionarioDoUsuario && funcionarioDoUsuario.id !== funcionario.id) {
      throw new UsuarioJaVinculadoAFuncionarioError(usuarioId);
    }

    funcionario.vincularUsuario(usuarioId, this.clock.agora());
    await this.funcionarios.salvar(funcionario);

    return funcionario;
  }
}
