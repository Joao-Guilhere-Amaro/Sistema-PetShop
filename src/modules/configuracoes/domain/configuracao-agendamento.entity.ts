import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `ConfiguracaoAgendamento`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ConfiguracaoAgendamentoData = Pick<
  Models.public_ConfiguracaoAgendamento,
  | 'id'
  | 'duracaoPadraoMinutos'
  | 'intervaloEntreAgendamentosMinutos'
  | 'antecedenciaMinimaMinutos'
  | 'diasAntecedenciaMaxima'
  | 'limiteCancelamentoHoras'
  | 'permiteEncaixe'
  | 'confirmacaoAutomatica'
  | 'createdAt'
  | 'updatedAt'
>;

export type ConfiguracaoAgendamentoProps = ConfiguracaoAgendamentoData;

/**
 * Entidade de domínio correspondente ao model Prisma `ConfiguracaoAgendamento`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 */
export class ConfiguracaoAgendamento implements ConfiguracaoAgendamentoProps {
  id: ConfiguracaoAgendamentoData['id'];
  duracaoPadraoMinutos: ConfiguracaoAgendamentoData['duracaoPadraoMinutos'];
  intervaloEntreAgendamentosMinutos: ConfiguracaoAgendamentoData['intervaloEntreAgendamentosMinutos'];
  antecedenciaMinimaMinutos: ConfiguracaoAgendamentoData['antecedenciaMinimaMinutos'];
  diasAntecedenciaMaxima: ConfiguracaoAgendamentoData['diasAntecedenciaMaxima'];
  limiteCancelamentoHoras: ConfiguracaoAgendamentoData['limiteCancelamentoHoras'];
  permiteEncaixe: ConfiguracaoAgendamentoData['permiteEncaixe'];
  confirmacaoAutomatica: ConfiguracaoAgendamentoData['confirmacaoAutomatica'];
  createdAt: ConfiguracaoAgendamentoData['createdAt'];
  updatedAt: ConfiguracaoAgendamentoData['updatedAt'];

  constructor(props: ConfiguracaoAgendamentoProps) {
    this.id = props.id;
    this.duracaoPadraoMinutos = props.duracaoPadraoMinutos;
    this.intervaloEntreAgendamentosMinutos = props.intervaloEntreAgendamentosMinutos;
    this.antecedenciaMinimaMinutos = props.antecedenciaMinimaMinutos;
    this.diasAntecedenciaMaxima = props.diasAntecedenciaMaxima;
    this.limiteCancelamentoHoras = props.limiteCancelamentoHoras;
    this.permiteEncaixe = props.permiteEncaixe;
    this.confirmacaoAutomatica = props.confirmacaoAutomatica;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
