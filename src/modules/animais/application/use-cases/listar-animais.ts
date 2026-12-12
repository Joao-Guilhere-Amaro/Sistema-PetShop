import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type { ListarAnimaisInput, ListarAnimaisSaida } from "../dto/animal.dto";
import { paraAnimalSaida } from "../dto/animal.dto";
import type { AnimalRepository } from "../ports/animal-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/** `GET /animais`. */
export class ListarAnimais {
  constructor(private readonly animais: AnimalRepository) {}

  async executar(
    input: ListarAnimaisInput = {},
  ): Promise<ListarAnimaisSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const { itens, total } = await this.animais.listar({
      busca: input.busca?.trim() || undefined,
      clienteId: input.clienteId,
      especie: input.especie,
      sexo: input.sexo,
      ativo: input.ativo,
      castrado: input.castrado,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraAnimalSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
