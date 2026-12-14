import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type {
  ListarServicosInput,
  ListarServicosSaida,
} from "../dto/servico.dto";
import { paraServicoSaida } from "../dto/servico.dto";
import type { ServicoRepository } from "../ports/servico-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/** `GET /servicos`. */
export class ListarServicos {
  constructor(private readonly servicos: ServicoRepository) {}

  async executar(
    input: ListarServicosInput = {},
  ): Promise<ListarServicosSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const { itens, total } = await this.servicos.listar({
      busca: input.busca?.trim() || undefined,
      ativo: input.ativo,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraServicoSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
