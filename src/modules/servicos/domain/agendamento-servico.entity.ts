import type { Models } from '../../../../prisma/contract';

import type { Agendamento } from './agendamento.entity';
import type { Servico } from './servico.entity';

/**
 * Dados escalares do model Prisma `AgendamentoServico`.
 *
 * Os tipos de cada campo são derivados do contrato Prisma, preservando
 * nomes, nulabilidade e codecs (inclusive Decimal como string).
 */
export type AgendamentoServicoData = Pick<
  Models.public_AgendamentoServico,
  'id' | 'agendamentoId' | 'servicoId' | 'precoAplicado' | 'duracaoMinutos' | 'createdAt' | 'updatedAt'
>;

/**
 * Relacionamentos do model Prisma `AgendamentoServico` no formato completo.
 *
 * Cada relação mantém a cardinalidade e a nulabilidade do contrato,
 * como no resultado de uma consulta que inclui todas elas.
 */
export interface AgendamentoServicoRelacionamentos {
  /** N:1; alvo: `Agendamento`. */
  agendamento: Agendamento;
  /** N:1; alvo: `Servico`. */
  servico: Servico;
}

export type AgendamentoServicoProps = AgendamentoServicoData & Partial<AgendamentoServicoRelacionamentos>;

/**
 * Entidade de domínio correspondente ao model Prisma `AgendamentoServico`.
 *
 * Não substitui os tipos gerados pelo Prisma: é uma representação adicional
 * da camada de domínio.
 * As relações são opcionais porque só existem quando carregadas
 * explicitamente (`undefined` = não carregada).
 */
export class AgendamentoServico implements AgendamentoServicoProps {
  id: AgendamentoServicoData['id'];
  agendamentoId: AgendamentoServicoData['agendamentoId'];
  servicoId: AgendamentoServicoData['servicoId'];
  precoAplicado: AgendamentoServicoData['precoAplicado'];
  duracaoMinutos: AgendamentoServicoData['duracaoMinutos'];
  createdAt: AgendamentoServicoData['createdAt'];
  updatedAt: AgendamentoServicoData['updatedAt'];
  agendamento?: Agendamento;
  servico?: Servico;

  constructor(props: AgendamentoServicoProps) {
    this.id = props.id;
    this.agendamentoId = props.agendamentoId;
    this.servicoId = props.servicoId;
    this.precoAplicado = props.precoAplicado;
    this.duracaoMinutos = props.duracaoMinutos;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.agendamento = props.agendamento;
    this.servico = props.servico;
  }
}
