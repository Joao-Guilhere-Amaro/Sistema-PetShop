import { ConfiguracaoNaoEncontradaError } from "../../domain/errors";
import type { ConfiguracaoAgendamentoSaida } from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoAgendamentoSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `GET /configuracoes/agendamento`. */
export class ObterConfiguracaoAgendamento {
  constructor(private readonly repo: EmpresaConfiguracoesRepository) {}

  async executar(): Promise<ConfiguracaoAgendamentoSaida> {
    const configuracao = await this.repo.buscarConfiguracaoAgendamento();
    if (!configuracao) throw new ConfiguracaoNaoEncontradaError("agendamento");

    return paraConfiguracaoAgendamentoSaida(configuracao);
  }
}
