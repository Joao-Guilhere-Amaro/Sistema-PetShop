import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `ConfiguracaoSistema`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ConfiguracaoSistemaData = Pick<
  Models.public_ConfiguracaoSistema,
  | 'id'
  | 'nomeSistema'
  | 'fusoHorario'
  | 'moeda'
  | 'tema'
  | 'permiteVendaSemEstoque'
  | 'alertaEstoqueBaixo'
  | 'diasAlertaVencimento'
  | 'createdAt'
  | 'updatedAt'
>;

export type ConfiguracaoSistemaProps = ConfiguracaoSistemaData;

/**
 * Entidade de domínio correspondente ao model Prisma `ConfiguracaoSistema`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 */
export class ConfiguracaoSistema implements ConfiguracaoSistemaProps {
  id: ConfiguracaoSistemaData['id'];
  nomeSistema: ConfiguracaoSistemaData['nomeSistema'];
  fusoHorario: ConfiguracaoSistemaData['fusoHorario'];
  moeda: ConfiguracaoSistemaData['moeda'];
  tema: ConfiguracaoSistemaData['tema'];
  permiteVendaSemEstoque: ConfiguracaoSistemaData['permiteVendaSemEstoque'];
  alertaEstoqueBaixo: ConfiguracaoSistemaData['alertaEstoqueBaixo'];
  diasAlertaVencimento: ConfiguracaoSistemaData['diasAlertaVencimento'];
  createdAt: ConfiguracaoSistemaData['createdAt'];
  updatedAt: ConfiguracaoSistemaData['updatedAt'];

  constructor(props: ConfiguracaoSistemaProps) {
    this.id = props.id;
    this.nomeSistema = props.nomeSistema;
    this.fusoHorario = props.fusoHorario;
    this.moeda = props.moeda;
    this.tema = props.tema;
    this.permiteVendaSemEstoque = props.permiteVendaSemEstoque;
    this.alertaEstoqueBaixo = props.alertaEstoqueBaixo;
    this.diasAlertaVencimento = props.diasAlertaVencimento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
