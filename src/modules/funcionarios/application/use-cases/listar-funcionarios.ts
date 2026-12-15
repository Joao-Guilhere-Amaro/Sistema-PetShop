import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  TAMANHO_MAXIMO_BUSCA,
  dataCalendarioOpcional,
} from "../../domain/funcionario.validacao";
import type {
  ListarFuncionariosInput,
  ListarFuncionariosSaida,
  OpcoesDeProjecao,
} from "../dto/funcionario.dto";
import { paraFuncionarioSaida } from "../dto/funcionario.dto";
import type { FuncionarioRepository } from "../ports/funcionario-repository";

const PAGE_PADRAO = 1;
const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 100;

/**
 * `GET /funcionarios`.
 *
 * Aplica os padrões e as faixas do contrato. A validação de forma já ocorreu na
 * borda (Zod); os guardas abaixo são defesa para chamadas diretas.
 */
export class ListarFuncionarios {
  constructor(private readonly funcionarios: FuncionarioRepository) {}

  async executar(
    input: ListarFuncionariosInput = {},
    opcoes: OpcoesDeProjecao = {},
  ): Promise<ListarFuncionariosSaida> {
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

    const admissaoDe = dataCalendarioOpcional(input.admissaoDe, "admissaoDe");
    const admissaoAte = dataCalendarioOpcional(
      input.admissaoAte,
      "admissaoAte",
    );
    if (admissaoDe !== null && admissaoAte !== null && admissaoDe > admissaoAte) {
      throw new ValorInvalidoError("periodo");
    }

    const { itens, total } = await this.funcionarios.listar({
      busca: busca.length > 0 ? busca : undefined,
      ativo: input.ativo,
      cargo: input.cargo?.trim() || undefined,
      admissaoDe: admissaoDe ?? undefined,
      admissaoAte: admissaoAte ?? undefined,
      page,
      limit,
      ordenarPor: input.ordenarPor ?? "nome",
      ordem: input.ordem ?? "asc",
    });

    return {
      itens: itens.map((funcionario) =>
        paraFuncionarioSaida(funcionario, opcoes),
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
