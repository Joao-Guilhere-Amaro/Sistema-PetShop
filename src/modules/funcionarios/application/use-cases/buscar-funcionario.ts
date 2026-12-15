import { FuncionarioNaoEncontradoError } from "../../../../domain/funcionario/errors";
import type {
  FuncionarioSaida,
  OpcoesDeProjecao,
} from "../dto/funcionario.dto";
import { paraFuncionarioSaida } from "../dto/funcionario.dto";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import { validarIdFuncionario } from "../validacao";

/** `GET /funcionarios/:id`. */
export class BuscarFuncionario {
  constructor(private readonly funcionarios: FuncionarioRepository) {}

  async executar(
    id: number,
    opcoes: OpcoesDeProjecao = {},
  ): Promise<FuncionarioSaida> {
    validarIdFuncionario(id);

    const funcionario = await this.funcionarios.buscarPorId(id);
    if (!funcionario) throw new FuncionarioNaoEncontradoError(String(id));

    return paraFuncionarioSaida(funcionario, opcoes);
  }
}
