import { FuncionarioNaoEncontradoError } from "../../../../domain/funcionario/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { FuncionarioAtivoComDesligamentoError } from "../../domain/errors";
import type {
  AlterarStatusFuncionarioInput,
  AlterarStatusFuncionarioSaida,
} from "../dto/funcionario.dto";
import { paraDataIso } from "../dto/funcionario.dto";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import { validarIdFuncionario } from "../validacao";

/**
 * `PATCH /funcionarios/:id/status`.
 *
 * Altera **somente** `ativo` e `updatedAt` (decisão D2): nunca grava nem limpa
 * `desligamento`. É idempotente — repetir o valor atual devolve 200 com o
 * `updatedAt` inalterado, porque a porta de persistência não regrava.
 *
 * Reativar exige `desligamento` nulo; senão responde 422 para preservar a
 * invariante "desligamento preenchido ⇒ `ativo = false`".
 */
export class AlterarStatusFuncionario {
  constructor(private readonly funcionarios: FuncionarioRepository) {}

  async executar(
    id: number,
    input: AlterarStatusFuncionarioInput,
  ): Promise<AlterarStatusFuncionarioSaida> {
    validarIdFuncionario(id);
    if (typeof input.ativo !== "boolean") {
      throw new ValorInvalidoError("ativo");
    }

    const atual = await this.funcionarios.buscarPorId(id);
    if (!atual) throw new FuncionarioNaoEncontradoError(String(id));

    if (input.ativo && atual.desligamento !== null) {
      throw new FuncionarioAtivoComDesligamentoError();
    }

    const alterado = await this.funcionarios.alterarStatus(id, input.ativo);
    if (!alterado) throw new FuncionarioNaoEncontradoError(String(id));

    return {
      id: alterado.id,
      ativo: alterado.ativo,
      updatedAt: paraDataIso(alterado.updatedAt),
    };
  }
}
