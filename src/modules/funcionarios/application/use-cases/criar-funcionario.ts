import { ValorInvalidoError } from "../../../../domain/shared/errors";
import {
  COMISSAO_PADRAO,
  dataCalendarioOpcional,
  normalizarCargo,
  normalizarComissao,
  normalizarCpf,
  normalizarTelefone,
  validarNomeFuncionario,
} from "../../domain/funcionario.validacao";
import type {
  CriarFuncionarioInput,
  FuncionarioSaida,
} from "../dto/funcionario.dto";
import { paraFuncionarioSaida } from "../dto/funcionario.dto";
import type {
  FuncionarioCriacao,
  FuncionarioRepository,
} from "../ports/funcionario-repository";

/**
 * `POST /funcionarios`.
 *
 * A borda (Zod) garante forma e formato; este caso de uso aplica as regras de
 * domínio (CPF, telefone, nome, cargo, comissão e data de admissão) e normaliza
 * os dados antes de persistir. Todo funcionário nasce ativo e sem desligamento.
 */
export class CriarFuncionario {
  constructor(private readonly funcionarios: FuncionarioRepository) {}

  async executar(input: CriarFuncionarioInput): Promise<FuncionarioSaida> {
    const dados: FuncionarioCriacao = {
      nome: validarNomeFuncionario(input.nome),
      cpf: normalizarCpf(input.cpf),
      cargo: normalizarCargo(input.cargo),
      telefone: normalizarTelefone(input.telefone),
      comissao: this.comissao(input.comissao),
      admissao: dataCalendarioOpcional(input.admissao, "admissao"),
      ativo: true,
    };

    const funcionario = await this.funcionarios.criar(dados);

    return paraFuncionarioSaida(funcionario);
  }

  private comissao(valor: string | null | undefined): string {
    if (valor === undefined) return COMISSAO_PADRAO;
    if (valor === null) throw new ValorInvalidoError("comissao");

    return normalizarComissao(valor);
  }
}
