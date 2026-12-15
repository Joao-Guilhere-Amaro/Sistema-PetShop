import type { Clock } from "../../../../domain/shared/clock";
import {
  ConfiguracaoSistema,
  type ConfiguracaoSistemaData,
} from "../../../configuracoes/domain/configuracao-sistema.entity";
import {
  AtualizacaoVaziaError,
  ConfiguracaoNaoEncontradaError,
} from "../../domain/errors";
import { normalizarSistemaAtualizacao } from "../../domain/validacao";
import type {
  AtualizarConfiguracaoSistemaInput,
  ConfiguracaoSistemaSaida,
} from "../dto/empresa-configuracoes.dto";
import { paraConfiguracaoSistemaSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/** `PATCH /configuracoes`. Não altera agendamento nem recibo. */
export class AtualizarConfiguracaoSistema {
  constructor(
    private readonly repo: EmpresaConfiguracoesRepository,
    private readonly clock: Clock,
  ) {}

  async executar(
    input: AtualizarConfiguracaoSistemaInput,
  ): Promise<ConfiguracaoSistemaSaida> {
    const atual = await this.repo.buscarConfiguracaoSistema();
    if (!atual) throw new ConfiguracaoNaoEncontradaError("sistema");

    const dados = normalizarSistemaAtualizacao(input);
    if (Object.keys(dados).length === 0) throw new AtualizacaoVaziaError();

    const configuracao = new ConfiguracaoSistema({
      ...atual,
      ...dados,
      moeda: (dados.moeda !== undefined
        ? dados.moeda
        : atual.moeda) as ConfiguracaoSistemaData["moeda"],
      updatedAt: this.clock.agora(),
    });

    const salva = await this.repo.salvarConfiguracaoSistema(configuracao);
    return paraConfiguracaoSistemaSaida(salva);
  }
}
