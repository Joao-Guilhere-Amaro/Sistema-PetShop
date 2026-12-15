import type { Clock } from "../../../../domain/shared/clock";
import { ConfiguracaoAgendamento } from "../../../configuracoes/domain/configuracao-agendamento.entity";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
} from "../../domain/errors";
import { normalizarAgendamentoAtualizacao } from "../../domain/validacao";
import type {
  AtualizarConfiguracaoAgendamentoInput,
  ConfiguracaoAgendamentoSaida,
} from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoAgendamentoSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `PATCH /configuracoes/agendamento`. */
export class AtualizarConfiguracaoAgendamento {
  constructor(
    private readonly repo: EmpresaConfiguracoesRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    input: AtualizarConfiguracaoAgendamentoInput,
  ): Promise<ConfiguracaoAgendamentoSaida> {
    const atual = await this.repo.buscarConfiguracaoAgendamento();
    if (!atual) throw new ConfiguracaoNaoEncontradaError("agendamento");

    const dados = normalizarAgendamentoAtualizacao(input);
    if (Object.keys(dados).length === 0) throw new AtualizacaoVaziaError();

    const configuracao = new ConfiguracaoAgendamento({
      ...atual,
      ...dados,
      updatedAt: this.clock.agora(),
    });

    const salva = await this.repo.salvarConfiguracaoAgendamento(configuracao);
    return paraConfiguracaoAgendamentoSaida(salva);
  }
}
