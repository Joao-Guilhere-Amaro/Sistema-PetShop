import { ConfiguracaoNaoEncontradaError } from "../../domain/errors";
import type { ConfiguracaoReciboSaida } from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoReciboSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `GET /configuracoes/recibo`. */
export class ObterConfiguracaoRecibo {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(): Promise<ConfiguracaoReciboSaida> {
    const configuracao = await this.repo.buscarConfiguracaoRecibo();
    if (!configuracao) throw new ConfiguracaoNaoEncontradaError("recibo");

    return paraConfiguracaoReciboSaida(configuracao);
  }
}
