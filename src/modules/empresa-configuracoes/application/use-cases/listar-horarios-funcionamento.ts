import { ordenarHorarios } from "../../domain/validacao";
import type {
  HorarioFuncionamentoSaida,
  ListarHorariosInput,
} from "../dto/empresa-configuracoes.dto";
import { paraHorarioFuncionamentoSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `GET /horarios-funcionamento`. */
export class ListarHorariosFuncionamento {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(
    input: ListarHorariosInput = {},
  ): Promise<HorarioFuncionamentoSaida[]> {
    const horarios = await this.repo.listarHorarios(input);
    return ordenarHorarios(horarios).map(paraHorarioFuncionamentoSaida);
  }
}
