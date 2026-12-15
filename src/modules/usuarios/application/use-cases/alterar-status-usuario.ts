import type { Principal } from "../../../auth";
import {
  validarDesativacaoDeUsuario,
  validarReativacaoDeUsuario,
} from "../../../auth";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { UsuarioNaoEncontradoError } from "../../domain/errors";
import type {
  AlterarStatusUsuarioInput,
  AlterarStatusUsuarioSaida,
} from "../dto/usuario.dto";
import { paraDataIso } from "../dto/usuario.dto";
import type { UsuarioRepository } from "../ports/usuario-repository";
import { validarIdUsuario } from "../validacao";

/**
 * `PATCH /usuarios/:id/status`.
 *
 * Idempotente: repetir o estado atual devolve 200 com `updatedAt` inalterado.
 * Desativar exige que o alvo não seja o próprio ator e que não seja o último
 * ADMIN ativo; a contagem e a escrita acontecem na mesma transação da porta,
 * sob bloqueio das linhas de ADMIN ativo. Reativar não tem a restrição de
 * autoalteração (não reduz acesso de ninguém).
 */
export class AlterarStatusUsuario {
  constructor(private readonly usuarios: UsuarioRepository) {}

  async executar(
    id: number,
    input: AlterarStatusUsuarioInput,
    ator: Principal,
  ): Promise<AlterarStatusUsuarioSaida> {
    validarIdUsuario(id);
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const registro = await this.usuarios.alterarStatus(
      id,
      input.ativo,
      (alvo, adminsAtivos) => {
        if (input.ativo) {
          validarReativacaoDeUsuario(ator, alvo);
        } else {
          validarDesativacaoDeUsuario(ator, alvo, adminsAtivos);
        }
      },
    );

    if (!registro) throw new UsuarioNaoEncontradoError(id);

    return {
      id: registro.usuario.id,
      ativo: registro.usuario.ativo,
      updatedAt: paraDataIso(registro.usuario.updatedAt),
    };
  }
}
