import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { TAMANHO_MAXIMO_BUSCA } from "../../domain/usuario.validacao";
import type {
  ListarUsuariosInput,
  ListarUsuariosSaida,
} from "../dto/usuario.dto";
import { paraUsuarioSaida } from "../dto/usuario.dto";
import type { UsuarioRepository } from "../ports/usuario-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/**
 * `GET /usuarios`.
 *
 * Aplica os padrões e as faixas do contrato. A validação de forma já ocorreu na
 * borda (Zod); os guardas abaixo são defesa para chamadas diretas.
 */
export class ListarUsuarios {
  constructor(private readonly usuarios: UsuarioRepository) {}

  async executar(
    input: ListarUsuariosInput = {},
  ): Promise<ListarUsuariosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const busca = input.busca?.trim() ?? "";
    if (busca.length > TAMANHO_MAXIMO_BUSCA) {
      throw new ValorInvalidoError("busca");
    }

    const { itens, total } = await this.usuarios.listar({
      busca: busca.length > 0 ? busca : undefined,
      papel: input.papel,
      ativo: input.ativo,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraUsuarioSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
