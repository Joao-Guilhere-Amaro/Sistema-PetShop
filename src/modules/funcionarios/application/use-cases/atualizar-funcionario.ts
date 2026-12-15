import { FuncionarioNaoEncontradoError } from "../../../../domain/funcionario/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { FuncionarioAtivoComDesligamentoError } from "../../domain/errors";
import {
  dataCalendarioOpcional,
  normalizarCargo,
  normalizarComissao,
  normalizarCpf,
  normalizarTelefone,
  validarNomeFuncionario,
  validarPeriodo,
} from "../../domain/funcionario.validacao";
import type {
  AtualizarFuncionarioInput,
  FuncionarioSaida,
} from "../dto/funcionario.dto";
import { paraFuncionarioSaida } from "../dto/funcionario.dto";
import type {
  FuncionarioAtualizacao,
  FuncionarioRepository,
} from "../ports/funcionario-repository";
import { validarIdFuncionario } from "../validacao";

/**
 * `PATCH /funcionarios/:id`.
 *
 * Único caminho para `desligamento` (decisão D2). Garante as duas invariantes do
 * contrato antes de persistir: `desligamento >= admissao` e "desligamento
 * preenchido ⇒ `ativo = false`".
 */
export class AtualizarFuncionario {
  constructor(private readonly funcionarios: FuncionarioRepository) {}

  async executar(
    id: number,
    input: AtualizarFuncionarioInput,
  ): Promise<FuncionarioSaida> {
    validarIdFuncionario(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const atual = await this.funcionarios.buscarPorId(id);
    if (!atual) throw new FuncionarioNaoEncontradoError(String(id));

    const admissao =
      dados.admissao !== undefined ? dados.admissao : atual.admissao;
    const desligamento =
      dados.desligamento !== undefined
        ? dados.desligamento
        : atual.desligamento;

    validarPeriodo(admissao, desligamento);

    if (
      atual.ativo &&
      dados.desligamento !== undefined &&
      dados.desligamento !== null
    ) {
      throw new FuncionarioAtivoComDesligamentoError();
    }

    const atualizado = await this.funcionarios.atualizar(id, dados);
    if (!atualizado) throw new FuncionarioNaoEncontradoError(String(id));

    return paraFuncionarioSaida(atualizado);
  }

  private normalizar(
    input: AtualizarFuncionarioInput,
  ): FuncionarioAtualizacao {
    const dados: FuncionarioAtualizacao = {};

    if (input.nome !== undefined) {
      dados.nome = validarNomeFuncionario(input.nome);
    }
    if (input.cpf !== undefined) {
      dados.cpf = normalizarCpf(input.cpf);
    }
    if (input.cargo !== undefined) {
      dados.cargo = normalizarCargo(input.cargo);
    }
    if (input.telefone !== undefined) {
      dados.telefone = normalizarTelefone(input.telefone);
    }
    if (input.comissao !== undefined) {
      if (input.comissao === null) throw new ValorInvalidoError("comissao");
      dados.comissao = normalizarComissao(input.comissao);
    }
    if (input.admissao !== undefined) {
      dados.admissao = dataCalendarioOpcional(input.admissao, "admissao");
    }
    if (input.desligamento !== undefined) {
      dados.desligamento = dataCalendarioOpcional(
        input.desligamento,
        "desligamento",
      );
    }

    return dados;
  }
}
