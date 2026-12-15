import type { Principal } from "../../../auth";
import { validarAlteracaoDePapel } from "../../../auth";
import { validarPapelUsuario } from "../../domain/usuario.validacao";
import { UsuarioNaoEncontradoError } from "../../domain/errors";
import type {
  AlterarPapelUsuarioInput,
  UsuarioSaida,
} from "../dto/usuario.dto";
import { paraUsuarioSaida } from "../dto/usuario.dto";
import type { UsuarioRepository } from "../ports/usuario-repository";
import { validarIdUsuario } from "../validacao";

/**
 * `PATCH /usuarios/:id/papel`.
 *
 * A política de objeto (`validarAlteracaoDePapel`) roda **dentro** da
 * transação da porta, com a contagem de ADMINs ativos bloqueada: rebaixar o
 * último ADMIN ativo responde 409 `ULTIMO_ADMIN` sem corrida entre a contagem
 * e a escrita. Repetir o papel atual é no-op.
 */
export class AlterarPapelUsuario {
  constructor(private readonly usuarios: UsuarioRepository) {}

  async executar(
    id: number,
    input: AlterarPapelUsuarioInput,
    ator: Principal,
  ): Promise<UsuarioSaida> {
    validarIdUsuario(id);
    const novoPapel = validarPapelUsuario(input.papel);

    const registro = await this.usuarios.alterarPapel(
      id,
      novoPapel,
      (alvo, adminsAtivos) => {
        validarAlteracaoDePapel(ator, alvo, novoPapel, adminsAtivos);
      },
    );

    if (!registro) throw new UsuarioNaoEncontradoError(id);

    return paraUsuarioSaida(registro);
  }
}
