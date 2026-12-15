import type { Clock } from "../../../../domain/shared/clock";
import { ConfiguracaoRecibo } from "../../../configuracoes/domain/configuracao-recibo.entity";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
} from "../../domain/errors";
import { normalizarReciboAtualizacao } from "../../domain/validacao";
import type {
  AtualizarConfiguracaoReciboInput,
  ConfiguracaoReciboSaida,
} from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoReciboSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `PATCH /configuracoes/recibo`. */
export class AtualizarConfiguracaoRecibo {
  constructor(
    private readonly repo: EmpresaConfiguracoesRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    input: AtualizarConfiguracaoReciboInput,
  ): Promise<ConfiguracaoReciboSaida> {
    const atual = await this.repo.buscarConfiguracaoRecibo();
    if (!atual) throw new ConfiguracaoNaoEncontradaError("recibo");

    const dados = normalizarReciboAtualizacao(input);
    if (Object.keys(dados).length === 0) throw new AtualizacaoVaziaError();

    const configuracao = new ConfiguracaoRecibo({
      ...atual,
      ...dados,
      updatedAt: this.clock.agora(),
    });

    const salva = await this.repo.salvarConfiguracaoRecibo(configuracao);
    return paraConfiguracaoReciboSaida(salva);
  }
}
