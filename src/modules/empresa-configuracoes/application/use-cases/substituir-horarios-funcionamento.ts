import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { normalizarHorarios, ordenarHorarios } from "../../domain/validacao";
import type {
  HorarioFuncionamentoSaida,
  SubstituirHorariosInput,
} from "../dto/empresa-configuracoes.dto";
import { paraHorarioFuncionamentoSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/**
 * `PUT /horarios-funcionamento`.
 *
 * Valida a lista inteira antes de persistir. A atomicidade (tudo ou nada) fica
 * no repositório; a lista vazia é válida e limpa todos os dias.
 */
export class SubstituirHorariosFuncionamento {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(
    input: SubstituirHorariosInput,
  ): Promise<HorarioFuncionamentoSaida[]> {
    if (!input || !Array.isArray(input.horarios)) {
      throw new ValorInvalidoError("horarios");
    }

    const normalizados = normalizarHorarios(input.horarios);
    const horarios = await this.repo.substituirHorarios(normalizados);

    return ordenarHorarios(horarios).map(paraHorarioFuncionamentoSaida);
  }
}
