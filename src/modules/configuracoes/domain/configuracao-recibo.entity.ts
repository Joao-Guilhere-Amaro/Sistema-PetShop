import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `ConfiguracaoRecibo`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type ConfiguracaoReciboData = Pick<
  Models.public_ConfiguracaoRecibo,
  | 'id'
  | 'cabecalho'
  | 'rodape'
  | 'exibirLogo'
  | 'exibirCnpj'
  | 'exibirEndereco'
  | 'exibirTelefone'
  | 'observacoesPadrao'
  | 'createdAt'
  | 'updatedAt'
>;

export type ConfiguracaoReciboProps = ConfiguracaoReciboData;

/**
 * Entidade de domínio correspondente ao model Prisma `ConfiguracaoRecibo`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 */
export class ConfiguracaoRecibo implements ConfiguracaoReciboProps {
  id: ConfiguracaoReciboData['id'];
  cabecalho: ConfiguracaoReciboData['cabecalho'];
  rodape: ConfiguracaoReciboData['rodape'];
  exibirLogo: ConfiguracaoReciboData['exibirLogo'];
  exibirCnpj: ConfiguracaoReciboData['exibirCnpj'];
  exibirEndereco: ConfiguracaoReciboData['exibirEndereco'];
  exibirTelefone: ConfiguracaoReciboData['exibirTelefone'];
  observacoesPadrao: ConfiguracaoReciboData['observacoesPadrao'];
  createdAt: ConfiguracaoReciboData['createdAt'];
  updatedAt: ConfiguracaoReciboData['updatedAt'];

  constructor(props: ConfiguracaoReciboProps) {
    this.id = props.id;
    this.cabecalho = props.cabecalho;
    this.rodape = props.rodape;
    this.exibirLogo = props.exibirLogo;
    this.exibirCnpj = props.exibirCnpj;
    this.exibirEndereco = props.exibirEndereco;
    this.exibirTelefone = props.exibirTelefone;
    this.observacoesPadrao = props.observacoesPadrao;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
