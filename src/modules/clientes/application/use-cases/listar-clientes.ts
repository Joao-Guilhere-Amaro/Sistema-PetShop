import { ValorInvalidoError } from "../../../../domain/shared/errors";
import type { ListarClientesInput, ListarClientesSaida } from "../dto/cliente.dto";
import { paraClienteSaida } from "../dto/cliente.dto";
import type { ClienteRepository } from "../ports/cliente-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/**
 * `GET /clientes`.
 *
 * Aplica os padrões e as faixas do contrato. A validação de forma já ocorreu
 * na borda (Zod); os guardas abaixo são defesa para chamadas diretas.
 */
export class ListarClientes {
  constructor(private readonly clientes: ClienteRepository) {}

  async executar(
    input: ListarClientesInput = {},
  ): Promise<ListarClientesSaida> {
    const page = input.page ?? PAGE_PADRAO;
    const limit = input.limit ?? LIMITE_PADRAO;

    if (!Number.isInteger(page) || page < 1) {
      throw new ValorInvalidoError("page");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      throw new ValorInvalidoError("limit");
    }

    const criadoDe = this.dataOpcional(input.criadoDe, "criadoDe");
    const criadoAte = this.dataOpcional(input.criadoAte, "criadoAte");
    if (criadoDe && criadoAte && criadoDe.getTime() > criadoAte.getTime()) {
      throw new ValorInvalidoError("periodo");
    }

    const { itens, total } = await this.clientes.listar({
      busca: input.busca?.trim() || undefined,
      ativo: input.ativo,
      uf: input.uf?.trim().toUpperCase() || undefined,
      cidade: input.cidade?.trim() || undefined,
      criadoDe,
      criadoAte,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map(paraClienteSaida),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  private dataOpcional(
    valor: string | undefined,
    campo: string,
  ): Date | undefined {
    if (valor === undefined || valor.trim() === "") return undefined;

    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) throw new ValorInvalidoError(campo);

    return data;
  }
}
