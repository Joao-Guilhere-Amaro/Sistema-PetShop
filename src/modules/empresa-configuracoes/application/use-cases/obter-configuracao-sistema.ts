import { ConfiguracaoNaoEncontradaError } from "../../domain/errors";
import type { ConfiguracaoSistemaSaida } from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoSistemaSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `GET /configuracoes`. */
export class ObterConfiguracaoSistema {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(): Promise<ConfiguracaoSistemaSaida> {
    const configuracao = await this.repo.buscarConfiguracaoSistema();
    if (!configuracao) throw new ConfiguracaoNaoEncontradaError("sistema");

    return paraConfiguracaoSistemaSaida(configuracao);
  }
}
