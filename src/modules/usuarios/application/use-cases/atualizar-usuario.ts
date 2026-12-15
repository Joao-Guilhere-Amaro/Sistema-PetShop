import type { Principal } from "../../../auth";
import { validarEdicaoDeUsuario } from "../../../auth";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  normalizarEmail,
  validarNomeUsuario,
} from "../../domain/usuario.validacao";
import { UsuarioNaoEncontradoError } from "../../domain/errors";
import type {
  AtualizarUsuarioInput,
  UsuarioSaida,
} from "../dto/usuario.dto";
import { paraUsuarioSaida } from "../dto/usuario.dto";
import type {
  UsuarioAtualizacao,
  UsuarioRepository,
} from "../ports/usuario-repository";
import { validarIdUsuario } from "../validacao";

/**
 * `PATCH /usuarios/:id`.
 *
 * Só altera dados cadastrais (`nome`, `email`). Papel e situação têm rotas
 * próprias e senha não entra em nenhuma delas. O e-mail é normalizado para
 * minúsculas antes da checagem de unicidade do banco.
 */
export class AtualizarUsuario {
  constructor(private readonly usuarios: UsuarioRepository) {}

  async executar(
    id: number,
    input: AtualizarUsuarioInput,
    ator: Principal,
  ): Promise<UsuarioSaida> {
    validarIdUsuario(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const atual = await this.usuarios.buscarPorId(id);
    if (!atual) throw new UsuarioNaoEncontradoError(id);

    validarEdicaoDeUsuario(ator, atual.usuario);

    const atualizado = await this.usuarios.atualizar(id, dados);
    if (!atualizado) throw new UsuarioNaoEncontradoError(id);

    return paraUsuarioSaida(atualizado);
  }

  private normalizar(input: AtualizarUsuarioInput): UsuarioAtualizacao {
    const dados: UsuarioAtualizacao = {};

    if (input.nome !== undefined) {
      dados.nome = validarNomeUsuario(input.nome);
    }
    if (input.email !== undefined) {
      dados.email = normalizarEmail(input.email);
    }

    return dados;
  }
}
