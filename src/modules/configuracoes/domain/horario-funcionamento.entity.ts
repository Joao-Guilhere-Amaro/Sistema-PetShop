import type { Models } from '../../../../prisma/contract';

/**
 * Dados escalares do model Prisma `HorarioFuncionamento`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type HorarioFuncionamentoData = Pick<
  Models.public_HorarioFuncionamento,
  'id' | 'diaSemana' | 'aberto' | 'abertura' | 'fechamento' | 'createdAt' | 'updatedAt'
>;

export type HorarioFuncionamentoProps = HorarioFuncionamentoData;

/**
 * Entidade de domínio correspondente ao model Prisma `HorarioFuncionamento`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 */
export class HorarioFuncionamento implements HorarioFuncionamentoProps {
  id: HorarioFuncionamentoData['id'];
  diaSemana: HorarioFuncionamentoData['diaSemana'];
  aberto: HorarioFuncionamentoData['aberto'];
  abertura: HorarioFuncionamentoData['abertura'];
  fechamento: HorarioFuncionamentoData['fechamento'];
  createdAt: HorarioFuncionamentoData['createdAt'];
  updatedAt: HorarioFuncionamentoData['updatedAt'];

  constructor(props: HorarioFuncionamentoProps) {
    this.id = props.id;
    this.diaSemana = props.diaSemana;
    this.aberto = props.aberto;
    this.abertura = props.abertura;
    this.fechamento = props.fechamento;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }
}
