import { EmpresaNaoConfiguradaError } from "../../domain/errors";
import type { EmpresaSaida } from "../dto/empresa-configuracoes.dto";
import { paraEmpresaSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `GET /empresa`. */
export class ObterEmpresa {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(): Promise<EmpresaSaida> {
    const empresa = await this.repo.buscarEmpresa();
    if (!empresa) throw new EmpresaNaoConfiguradaError();

    return paraEmpresaSaida(empresa);
  }
}
