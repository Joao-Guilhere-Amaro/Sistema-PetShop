import { UsuarioNaoEncontradoError } from "../../domain/errors";
import type { UsuarioSaida } from "../dto/usuario.dto";
import { paraUsuarioSaida } from "../dto/usuario.dto";
import type { UsuarioRepository } from "../ports/usuario-repository";
import { validarIdUsuario } from "../validacao";

/** `GET /usuarios/:id`. */
export class BuscarUsuario {
  constructor(private readonly usuarios: UsuarioRepository) {}

  async executar(id: number): Promise<UsuarioSaida> {
    validarIdUsuario(id);

    const registro = await this.usuarios.buscarPorId(id);
    if (!registro) throw new UsuarioNaoEncontradoError(id);

    return paraUsuarioSaida(registro);
  }
}
